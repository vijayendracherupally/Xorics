/**
 * checks.sql, EXECUTED on real Postgres (PGlite) before he runs it.
 *
 *   node server/check-checks-sql.ts
 *
 * His rule, 15 September: nobody is put with another person on a username and
 * a password alone - a checked number, a checked inbox and "18 or older"
 * first. Everything here is checked by doing it: the switch, each check, every
 * limit, every place a room can be reached from, deleting while suspended, and
 * that the browser's reading of an address (contact.ts) is the database's.
 */

import { as, boot, owner, person, refused, sqlFile, type Row } from './sql-harness.ts';
import { emailKey, looksLikeEmail, phoneDigits } from '../src/lib/contact.ts';

let failures = 0;
function ok(name: string, pass: boolean, detail?: unknown) {
  if (!pass) failures += 1;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || detail === undefined ? '' : `  (${JSON.stringify(detail).slice(0, 400)})`}`);
}
function section(name: string) {
  console.log(`\n${name}`);
}

const db = await boot('checks.sql');

const run = (uid: string | null, sql: string, params: unknown[] = []) => as(db, uid, (q) => q(sql, params));
const one = async (uid: string | null, sql: string, params: unknown[] = []): Promise<unknown> =>
  (await run(uid, sql, params))[0]?.r;
const word = async (uid: string | null, sql: string, params: unknown[] = []) => String(await one(uid, sql, params));

async function account(name: string, phone?: string): Promise<string> {
  const id = await person(db);
  await owner(db, 'update auth.users set email = $1 where id = $2', [`${name}@honest-room.vercel.app`, id]);
  if (phone) await givePhone(id, phone);
  return id;
}
/** What Supabase does once the code from the text message is right. */
async function givePhone(id: string, phone: string) {
  await owner(db, 'update auth.users set phone = $1, phone_confirmed_at = now() where id = $2', [phone, id]);
}

const mine = async (uid: string) => (await one(uid, 'select public.my_checks() as r')) as Record<string, unknown>;
const canMeet = async (asker: string, who: string) => (await one(asker, 'select public.can_meet($1) as r', [who])) === true;
const sendCode = (uid: string, address: string) => word(uid, 'select public.send_email_code($1) as r', [address]);
const confirm = (uid: string, code: string) => word(uid, 'select public.confirm_email_code($1) as r', [code]);
const adult = (uid: string) => run(uid, 'select public.confirm_adult()');
const post = (uid: string) =>
  run(uid, 'insert into public.doubts (user_id, said) values ($1, $2) returning id', [
    uid,
    'I can write the recursion but I cannot see why the memo needs two dimensions',
  ]);
const sent = async () => owner(db, 'select url, body, headers from net.requests order by id');
const lastCode = async () => {
  const rows = await sent();
  return String((rows.at(-1)?.body as Row | undefined)?.subject ?? '').slice(0, 6);
};
const setSwitch = (on: boolean) => owner(db, 'update public.meeting_rules set checks_required = $1', [on]);

/** Everything, the way a person would do it: 18+, an inbox, a number. */
async function checked(name: string, phone: string, address: string): Promise<string> {
  const id = await account(name, phone);
  await adult(id);
  if ((await sendCode(id, address)) !== 'sent') throw new Error(`no code for ${address}`);
  if ((await confirm(id, await lastCode())) !== 'ok') throw new Error(`code refused for ${address}`);
  return id;
}

/* ---- it runs --------------------------------------------------------------- */

section('it runs');
ok('after the whole chain', true);
ok('and a second time over itself', (await refused(db.exec(sqlFile('checks.sql')))) === null);

/* ---- switched off ---------------------------------------------------------- */

section('switched off (how it arrives): nothing changes for anybody');
const bare = await account('bare');
ok('the switch arrives off', (await one(null, 'select public.checks_on() as r')) === false);
ok('an account with nothing checked may meet people', await canMeet(bare, bare));
ok('and can put a room up', (await refused(post(bare))) === null);
const bareState = await mine(bare);
ok('it is told the switch is off, and that it has not done the checks', bareState.required === false && bareState.complete === false, bareState);
await owner(db, 'update public.doubts set closed_at = now(), closed_why = $1 where user_id = $2', ['withdrew', bare]);

/* ---- who can touch what ---------------------------------------------------- */

section('nobody reads the checks, and signed out nobody asks');
for (const [label, sql] of [
  ['my_checks', 'select public.my_checks()'],
  ['send_email_code', "select public.send_email_code('a@example.com')"],
  ['confirm_email_code', "select public.confirm_email_code('123456')"],
  ['confirm_adult', 'select public.confirm_adult()'],
  ['can_meet', `select public.can_meet('${bare}')`],
] as const) {
  ok(`signed out cannot call ${label}`, (await refused(run(null, sql)))?.includes('permission denied') ?? false);
}
for (const table of ['person_checks', 'email_codes', 'email_sends', 'held_contacts', 'meeting_rules']) {
  ok(
    `signed in cannot read ${table}`,
    (await refused(run(bare, `select * from public.${table}`)))?.includes('permission denied') ?? false,
  );
}
for (const [label, sql] of [
  ['the switch', 'update public.meeting_rules set checks_required = false'],
  ['their own checks', `insert into public.person_checks (user_id, adult_at, email, email_key, email_at) values ('${bare}', now(), 'x@y.com', 'x@y.com', now())`],
] as const) {
  ok(`signed in cannot write ${label}`, (await refused(run(bare, sql)))?.includes('permission denied') ?? false);
}
ok('nor call the helpers behind them', (await refused(run(bare, `select public.checks_complete('${bare}')`)))?.includes('permission denied') ?? false);

/* ---- switched on ----------------------------------------------------------- */

section('switched on');
await setSwitch(true);
ok('anybody, signed out too, can see the switch is on', (await one(null, 'select public.checks_on() as r')) === true);
ok('an account with nothing checked may not meet people', !(await canMeet(bare, bare)));
ok(
  'and cannot put a room up',
  (await refused(post(bare)))?.includes('row-level security') ?? false,
);
const stillBare = await mine(bare);
ok('it is told the switch is on and what is missing', stillBare.required === true && stillBare.complete === false && stillBare.adult === false, stillBare);

/* ---- 18 or older ----------------------------------------------------------- */

section('18 or older');
await adult(bare);
ok('saying so is kept', (await mine(bare)).adult === true);
ok('saying it twice is fine', (await refused(adult(bare))) === null);

/* ---- the email ------------------------------------------------------------- */

section('an email code');
ok('with no sending key, email is switched off and nothing is sent', (await sendCode(bare, 'riya.sharma@gmail.com')) === 'email-off' && (await sent()).length === 0);
ok('and the page is told email is off', (await mine(bare)).email_on === false);
await owner(db, "insert into vault.decrypted_secrets (name, decrypted_secret) values ('resend_api_key', 're_test_key')");
ok('with the key, the page is told email is on', (await mine(bare)).email_on === true);

for (const bad of ['not an email', 'riya@honest-room.vercel.app', '+prep@gmail.com', 'riya@gmail', '']) {
  ok(`"${bad}" is not an address`, (await sendCode(bare, bad)) === 'bad-address');
}

ok('a real one gets a code', (await sendCode(bare, '  Riya.Sharma+prep@Gmail.com ')) === 'sent');
const request = (await sent()).at(-1) as Row;
const body = request.body as Row;
ok('sent to the email service', request.url === 'https://api.resend.com/emails');
ok('to the address as typed, in lower case', JSON.stringify(body.to) === JSON.stringify(['riya.sharma+prep@gmail.com']), body.to);
ok('from Xorics unless told otherwise', body.from === 'Xorics <codes@xorics.com>', body.from);
ok('with the key only in the header', (request.headers as Row).Authorization === 'Bearer re_test_key' && !JSON.stringify(body).includes('re_test_key'));
const riyaCode = await lastCode();
ok('the code is six digits', /^[0-9]{6}$/.test(riyaCode), riyaCode);
ok(
  'only its hash is kept',
  (await owner(db, 'select code_hash from public.email_codes where user_id = $1', [bare]))[0]?.code_hash !== riyaCode,
);
ok('the page knows a code is on its way, the address folded', (await mine(bare)).waiting_email === 'r•••@gmail.com', (await mine(bare)).waiting_email);
ok('a wrong code is wrong', (await confirm(bare, riyaCode === '000000' ? '111111' : '000000')) === 'wrong');
ok('the right one is right', (await confirm(bare, riyaCode)) === 'ok');
const riya = await mine(bare);
ok('the inbox is checked, and shown folded', riya.email === 'r•••@gmail.com' && riya.waiting_email === null, riya);
ok('asking again for the same inbox says it is already checked', (await sendCode(bare, 'riyasharma@gmail.com')) === 'already');
ok('and a used code is gone', (await confirm(bare, riyaCode)) === 'no-code');

section('one inbox, one account');
const other = await account('other');
for (const same of ['riyasharma@gmail.com', 'r.i.y.a.s.h.a.r.m.a@gmail.com', 'riya.sharma+new@googlemail.com']) {
  ok(`"${same}" is the same inbox, so it is taken`, (await sendCode(other, same)) === 'taken');
}
ok('a different inbox is fine', (await sendCode(other, 'riya.sharma@outlook.com')) === 'sent');

section('a code is hard to guess');
const guesser = await account('guesser');
await sendCode(guesser, 'guesser@example.com');
const guessCode = await lastCode();
const wrong = guessCode === '000000' ? '111111' : '000000';
for (let i = 0; i < 5; i += 1) await confirm(guesser, wrong);
ok('five wrong tries use it up, even for the right code next', (await confirm(guesser, guessCode)) === 'too-many');
ok('and then there is no code at all', (await confirm(guesser, guessCode)) === 'no-code');
await sendCode(guesser, 'guesser@example.com');
const lateCode = await lastCode();
await owner(db, "update public.email_codes set made_at = now() - interval '11 minutes' where user_id = $1", [guesser]);
ok('a code works for ten minutes', (await confirm(guesser, lateCode)) === 'expired');

section('limits on sending');
const sender = await account('sender');
const answers: string[] = [];
for (let i = 1; i <= 6; i += 1) answers.push(await sendCode(sender, `sender${i}@example.com`));
ok('five codes an hour per account, then no', JSON.stringify(answers) === JSON.stringify(['sent', 'sent', 'sent', 'sent', 'sent', 'too-many']), answers);
const shared: string[] = [];
for (const name of ['s1', 's2', 's3', 's4', 's5', 's6']) shared.push(await sendCode(await account(name), 'shared@example.com'));
ok('five a day to one inbox, whoever asks', shared.at(-1) === 'too-many' && shared.slice(0, 5).every((w) => w === 'sent'), shared);
await owner(db, "insert into public.email_sends (email_key, at) select 'flood@example.com', now() from generate_series(1, 95)");
ok('and a ceiling for the whole product', (await sendCode(await account('late'), 'late@example.com')) === 'busy');
await owner(db, "delete from public.email_sends where email_key = 'flood@example.com'");
const before = (await sent()).length;
await owner(db, "update vault.decrypted_secrets set decrypted_secret = 'Xorics <onboarding@resend.dev>' where name = 'resend_api_key'");
await owner(db, "insert into vault.decrypted_secrets (name, decrypted_secret) values ('email_from', 'Xorics <onboarding@resend.dev>')");
await owner(db, "update vault.decrypted_secrets set decrypted_secret = 're_test_key' where name = 'resend_api_key'");
await sendCode(await account('tester'), 'tester@example.com');
ok('a sender can be set in Vault for testing', ((await sent()).at(-1)?.body as Row).from === 'Xorics <onboarding@resend.dev>' && (await sent()).length === before + 1);
await owner(db, "delete from vault.decrypted_secrets where name = 'email_from'");

/* ---- the number ------------------------------------------------------------ */

section('the number, and all three together');
ok('an inbox and 18+ without a number is not enough', !(await canMeet(bare, bare)));
await givePhone(bare, '919876543210');
const all = await mine(bare);
ok('the checked number shows its last three digits', all.phone_end === '210', all);
ok('all three: complete', all.complete === true);
ok('may meet people, as anybody asking sees', await canMeet(other, bare));
ok('and can put a room up', (await refused(post(bare))) === null);

const phoneOnly = await person(db);
await givePhone(phoneOnly, '919811111111');
await adult(phoneOnly);
await sendCode(phoneOnly, 'phoneonly@example.com');
await confirm(phoneOnly, await lastCode());
ok('an account made straight at the auth API with a phone, no username, never meets anybody', !(await canMeet(bare, phoneOnly)));

/* ---- the lobby ------------------------------------------------------------- */

section('the lobby and the matcher');
const early = await account('early', '919822222222');
await owner(db, 'insert into public.doubts (user_id, said) values ($1, $2)', [early, 'A room put up before the switch went on']);
const seen = async (reader: string) =>
  (await run(reader, 'select user_id from public.doubts where closed_at is null')).map((r) => String(r.user_id));
const checkedReader = await checked('reader', '919833333333', 'reader@example.com');
ok('a checked reader sees the checked room', (await seen(checkedReader)).includes(bare));
ok('but not a room whose owner has not done the checks', !(await seen(checkedReader)).includes(early));
ok('its owner still sees their own', (await seen(early)).includes(early));
await setSwitch(false);
ok('switched off, everybody’s room is seen again', (await seen(checkedReader)).includes(early));
await setSwitch(true);
const mayWait = async (uid: string) => (await owner(db, 'select public.engine_may_wait($1) as r', [uid]))[0].r === true;
ok('the matcher skips somebody unchecked', !(await mayWait(early)));
ok('and takes somebody checked', await mayWait(bare));
ok(
  'somebody unchecked asking to be matched is told they are held',
  ((await one(early, 'select public.match_me() as r')) as Row).state === 'held',
);

/* ---- deleting does not end a suspension --------------------------------------- */

section('deleting an account does not dodge a suspension');
const dodger = await checked('dodger', '919844444444', 'dodger@example.com');
await owner(db, 'insert into public.standing (user_id, suspended_until) values ($1, $2)', [dodger, Date.now() + 86_400_000]);
ok('the wrong name deletes nothing', (await word(dodger, 'select public.delete_my_account($1) as r', ['someone'])) === 'wrong-name');
ok('the right name deletes it', (await word(dodger, 'select public.delete_my_account($1) as r', ['dodger'])) === 'ok');
const held = await owner(db, 'select what, ends_at from public.held_contacts');
ok('two fingerprints are left behind, and nothing readable', held.length === 2 && held.every((h) => /^[0-9a-f]{64}$/.test(String(h.what))), held);
ok('the account itself is gone', (await owner(db, 'select 1 from auth.users where id = $1', [dodger])).length === 0);

const back = await account('back', '919844444444');
await adult(back);
ok('the same inbox on a new account is held', (await sendCode(back, 'dodger@example.com')) === 'held');
await sendCode(back, 'dodger.new@example.com');
await confirm(back, await lastCode());
const backState = await mine(back);
ok('the same number on a new account cannot meet anybody', backState.complete === false && backState.held === true, backState);
await owner(db, "update public.held_contacts set ends_at = now() - interval '1 second'");
ok('once the suspension would have ended, it can', (await mine(back)).complete === true);

const watched = await checked('watched', '919855555555', 'watched@example.com');
await owner(db, "insert into public.safety (user_id, watch_until) values ($1, now() + interval '30 days')", [watched]);
await word(watched, 'select public.delete_my_account($1) as r', ['watched']);
ok('a watched account leaves them behind too', (await owner(db, 'select 1 from public.held_contacts where ends_at > now()')).length === 2);

const leaver = await checked('leaver', '919866666666', 'leaver@example.com');
const heldBefore = (await owner(db, 'select 1 from public.held_contacts')).length;
await word(leaver, 'select public.delete_my_account($1) as r', ['leaver']);
ok('an account in good standing leaves nothing', (await owner(db, 'select 1 from public.held_contacts')).length === heldBefore);
ok('signed out deletes nothing', (await word(null, "select public.delete_my_account('x') as r").catch(() => 'refused')) === 'refused');

/* ---- the browser reads addresses the same way -------------------------------- */

section('the browser and the database read a number and an address the same way');
const ADDRESSES = [
  'riya@gmail.com',
  'Riya.Sharma+prep@Gmail.com',
  ' r.i.y.a@googlemail.com ',
  'arjun_k@iitb.ac.in',
  'arjun+work@outlook.com',
  'first.last@college.edu.in',
  'x@y.co',
  'no-at-sign.com',
  'two@@example.com',
  'a@b',
  'riya@honest-room.vercel.app',
  '+tag@gmail.com',
  '.@gmail.com',
  'meera@sub.domain.example.org',
  'MEERA@EXAMPLE.COM',
  'name with space@example.com',
  'ok%sign@example.com',
  `${'a'.repeat(250)}@example.com`,
];
const sqlRead = await owner(
  db,
  'select a, public.looks_like_email(a) as ok, public.email_key(a) as key from unnest($1::text[]) a',
  [ADDRESSES],
);
const disagree = sqlRead.filter(
  (r) => r.ok !== looksLikeEmail(String(r.a)) || (r.ok && r.key !== emailKey(String(r.a))),
);
ok(`${ADDRESSES.length} addresses: the same answer and the same inbox`, disagree.length === 0, disagree);

const PHONES: [string, string | null][] = [
  ['9876543210', '9876543210'],
  ['+91 98765 43210', '9876543210'],
  ['09876543210', '9876543210'],
  ['91-98765-43210', '9876543210'],
  ['5876543210', null],
  ['98765', null],
  ['+1 415 555 0100', null],
  ['9123456789', '9123456789'],
];
const phoneWrong = PHONES.filter(([raw, want]) => phoneDigits(raw) !== want);
ok('Indian mobile numbers, however they are typed', phoneWrong.length === 0, phoneWrong);

/* ---- what the advisor looks at ---------------------------------------------- */

section("what Supabase's advisor looks at");
const noPath = await owner(db, `
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) c where c like 'search_path=%')`);
ok('every function has a fixed search path', noPath.length === 0, noPath);
const open = (
  await owner(db, `
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
   order by 1`)
).map((r) => String(r.proname));
ok(
  'signed out may call only checks_on beyond the four already open',
  JSON.stringify(open) === JSON.stringify(['checks_on', 'decide_writeup', 'reset_with_code', 'writeup_about', 'writeups_waiting']),
  open,
);

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exitCode = failures === 0 ? 0 : 1;
