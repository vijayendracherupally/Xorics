/**
 * launch.sql, EXECUTED on real Postgres (PGlite) before he runs it.
 *
 *   node server/check-launch-sql.ts
 *
 * Three things go public with this file and each is checked by doing it:
 *  - spending: every limit in limits.ts is found by spending until the
 *    database says no, so the two cannot drift apart unnoticed;
 *  - recovery: a code is kept as a hash, works once, signs the other devices
 *    out, and five wrong tries lock the username even against the right code;
 *  - leaving: every table pointing at an account cascades, and the delete works
 *    only with the person's own name typed back.
 */

import { as, boot, owner, person, refused, sqlFile, type Db } from './sql-harness.ts';
import { EVERYONE, PER_DAY, PER_PERSON, SPENDS } from '../src/lib/limits.ts';
import { makeCode, normCode } from '../src/lib/code.ts';

let failures = 0;
function ok(name: string, pass: boolean, detail = '') {
  if (!pass) failures += 1;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || !detail ? '' : `  (${detail})`}`);
}
function section(name: string) {
  console.log(`\n${name}`);
}

async function spend(db: Db, uid: string | null, kind: string): Promise<boolean> {
  return as(db, uid, async (q) => (await q('select public.spend($1) as ok', [kind]))[0].ok === true);
}

/** Spend until refused (with a ceiling so a broken limit cannot hang the suite). */
async function drain(db: Db, uid: string, kind: string, ceiling = 1000): Promise<number> {
  let n = 0;
  while (n < ceiling && (await spend(db, uid, kind))) n += 1;
  return n;
}

async function named(db: Db, username: string): Promise<string> {
  const id = await person(db);
  await owner(db, 'update auth.users set email = $1, encrypted_password = $2 where id = $3', [
    `${username}@honest-room.vercel.app`,
    'old-hash',
    id,
  ]);
  return id;
}

async function reset(db: Db, login: string, code: string, password: string): Promise<string> {
  return as(db, null, async (q) =>
    String((await q('select public.reset_with_code($1, $2, $3) as r', [login, code, password]))[0].r),
  );
}

async function main() {
  section('it runs');
  const db = await boot('launch.sql');
  ok('after the whole chain', true);
  ok('and a second time over itself', (await refused(db.exec(sqlFile('launch.sql')))) === null);

  /* ---- spending ---- */
  section('spending, per person per day');
  ok('a signed-out caller cannot spend at all', (await refused(spend(db, null, 'read'))) !== null);

  const riya = await person(db);
  const readUsed = await drain(db, riya, 'read');
  ok(`read stops at PER_DAY.read (${PER_DAY.read})`, readUsed === PER_DAY.read, `stopped at ${readUsed}`);

  const arjun = await person(db);
  ok('somebody else is untouched by it', await spend(db, arjun, 'read'));

  // Every other kind, one person, until the per-person ceiling bites.
  const meera = await person(db);
  let total = 0;
  const reached: Record<string, number> = {};
  for (const kind of SPENDS) {
    reached[kind] = await drain(db, meera, kind);
    total += reached[kind];
  }
  const expected = SPENDS.reduce(
    (acc, kind) => {
      const room = Math.max(0, PER_PERSON - acc.total);
      const got = Math.min(PER_DAY[kind], room);
      acc.each[kind] = got;
      acc.total += got;
      return acc;
    },
    { total: 0, each: {} as Record<string, number> },
  );
  ok(
    `each kind stops at its own number until PER_PERSON (${PER_PERSON}) stops them all`,
    SPENDS.every((k) => reached[k] === expected.each[k]),
    JSON.stringify(reached),
  );
  ok('and the whole day comes to exactly PER_PERSON', total === PER_PERSON, `total ${total}`);

  ok(
    'a kind nobody knows about is an error, not a free pass',
    (await refused(spend(db, arjun, 'lunch'))) !== null,
  );

  section('spending, the whole product');
  const { rows } = await db.query<{ n: number }>(
    `select coalesce(sum(n), 0)::int as n from public.spend_counts where day = (now() at time zone 'Asia/Kolkata')::date`,
  );
  const filler = await person(db);
  await owner(
    db,
    `insert into public.spend_counts (day, user_id, what, n) values ((now() at time zone 'Asia/Kolkata')::date, $1, 'assess', $2)`,
    [filler, EVERYONE - rows[0].n],
  );
  const newcomer = await person(db);
  ok(`nobody spends once EVERYONE (${EVERYONE}) is reached`, !(await spend(db, newcomer, 'read')));

  section('spending, a new day');
  await owner(db, `update public.spend_counts set day = day - 1`);
  ok('yesterday is not counted against today', await spend(db, riya, 'read'));

  section('nobody can see the counts');
  ok(
    'not signed in',
    (await refused(as(db, null, (q) => q('select * from public.spend_counts')))) !== null,
  );
  ok(
    'not signed in as anybody either',
    (await refused(as(db, riya, (q) => q('select * from public.spend_counts')))) !== null,
  );

  /* ---- recovery ---- */
  section('keeping a recovery code');
  const priya = await named(db, 'priya_k');
  const code = makeCode();
  ok('a code looks like ABCD-EFGH-JKLM-NPQR', /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/.test(code), code);
  ok(
    'signed out, you cannot keep one',
    (await refused(as(db, null, (q) => q('select public.keep_recovery_code($1)', [code])))) !== null,
  );
  ok(
    'a code of the wrong length is refused',
    (await refused(as(db, priya, (q) => q('select public.keep_recovery_code($1)', ['ABCD-EFGH'])))) !== null,
  );
  const hasBefore = await as(db, priya, async (q) => (await q('select public.has_recovery_code() as h'))[0].h);
  ok('before: none kept', hasBefore === false);
  await as(db, priya, (q) => q('select public.keep_recovery_code($1)', [code]));
  const hasAfter = await as(db, priya, async (q) => (await q('select public.has_recovery_code() as h'))[0].h);
  ok('after: kept', hasAfter === true);
  const [stored] = await owner(db, 'select code_hash from public.recovery_codes where user_id = $1', [priya]);
  ok(
    'and only as a bcrypt hash',
    typeof stored?.code_hash === 'string' &&
      (stored.code_hash as string).startsWith('$2') &&
      !(stored.code_hash as string).includes(normCode(code)),
  );
  ok(
    'nobody can read the codes table',
    (await refused(as(db, priya, (q) => q('select * from public.recovery_codes')))) !== null &&
      (await refused(as(db, null, (q) => q('select * from public.recovery_codes')))) !== null,
  );

  section('the browser and the database compare codes the same way');
  const samples = [code, code.toLowerCase(), ` ${code.replace(/-/g, ' ')} `, 'abcd–efgh·jklm_npqr', 'ßtraße-1234'];
  let agree = true;
  for (const s of samples) {
    const [row] = await owner(db, 'select public.recovery_norm($1) as n', [s]);
    if (row.n !== normCode(s)) agree = false;
  }
  ok('recovery_norm matches normCode on every sample', agree);

  section('resetting a password');
  await owner(db, `insert into auth.sessions (user_id) values ($1)`, [priya]);
  await owner(db, `insert into auth.refresh_tokens (user_id) values ($1)`, [priya]);
  await owner(db, `insert into auth.sessions (user_id) values ($1)`, [arjun]);

  ok('too short a password is refused first', (await reset(db, 'priya_k', code, 'short')) === 'short-password');
  ok('the wrong code does not match', (await reset(db, 'priya_k', makeCode(), 'a-new-password')) === 'no-match');
  ok('nor does a username nobody has', (await reset(db, 'nobody_here', code, 'a-new-password')) === 'no-match');
  ok(
    'the right code, typed any old way, works',
    (await reset(db, '  Priya_K ', code.toLowerCase().replace(/-/g, ' '), 'a-new-password')) === 'ok',
  );
  const [pw] = await owner(
    db,
    `select encrypted_password = extensions.crypt('a-new-password', encrypted_password) as right from auth.users where id = $1`,
    [priya],
  );
  ok('the new password is what the account now checks against', pw.right === true);
  const [left] = await owner(
    db,
    `select (select count(*) from auth.sessions where user_id = $1)::int as mine_s,
            (select count(*) from auth.refresh_tokens where user_id = $1::text)::int as mine_r,
            (select count(*) from auth.sessions where user_id = $2)::int as theirs`,
    [priya, arjun],
  );
  ok('every device of theirs is signed out', left.mine_s === 0 && left.mine_r === 0);
  ok("and nobody else's", left.theirs === 1);
  ok('the code is used up', (await reset(db, 'priya_k', code, 'another-password')) === 'no-match');

  section('guessing');
  const kabir = await named(db, 'kabir');
  const his = makeCode();
  await as(db, kabir, (q) => q('select public.keep_recovery_code($1)', [his]));
  for (let i = 0; i < 5; i += 1) await reset(db, 'kabir', makeCode(), 'guessing-away');
  ok(
    'after five wrong tries even the right code waits',
    (await reset(db, 'kabir', his, 'a-real-password')) === 'too-many',
  );
  await owner(db, `update public.recovery_tries set at = at - interval '16 minutes' where login = 'kabir'`);
  ok('fifteen minutes later it works', (await reset(db, 'kabir', his, 'a-real-password')) === 'ok');
  ok(
    'the tries are invisible to everybody',
    (await refused(as(db, null, (q) => q('select * from public.recovery_tries')))) !== null,
  );

  /* ---- leaving ---- */
  section('deleting an account');
  const fks = await owner(
    db,
    `select conrelid::regclass::text as t, confdeltype as d from pg_constraint
      where contype = 'f' and confrelid = 'auth.users'::regclass`,
  );
  const stuck = fks.filter((f) => f.d !== 'c' && f.d !== 'n');
  ok(
    `every one of the ${fks.length} tables pointing at an account cascades or lets go`,
    fks.length > 10 && stuck.length === 0,
    stuck.map((f) => f.t).join(', '),
  );

  const leaving = await named(db, 'leaving_now');
  await spend(db, leaving, 'read');
  await as(db, leaving, (q) => q('select public.keep_recovery_code($1)', [makeCode()]));
  const wrong = await as(db, leaving, async (q) =>
    String((await q('select public.delete_my_account($1) as r', ['somebody_else']))[0].r),
  );
  ok('a name that is not theirs deletes nothing', wrong === 'wrong-name');
  ok(
    'signed out it is not even callable',
    (await refused(as(db, null, (q) => q('select public.delete_my_account($1)', ['leaving_now'])))) !== null,
  );
  const gone = await as(db, leaving, async (q) =>
    String((await q('select public.delete_my_account($1) as r', [' Leaving_Now ']))[0].r),
  );
  const [after] = await owner(
    db,
    `select (select count(*) from auth.users where id = $1)::int as users,
            (select count(*) from public.spend_counts where user_id = $1)::int as spent,
            (select count(*) from public.recovery_codes where user_id = $1)::int as codes`,
    [leaving],
  );
  ok('their own name, typed back, deletes it', gone === 'ok' && after.users === 0);
  ok('and what was theirs goes with it', after.spent === 0 && after.codes === 0);

  console.log(failures ? `\n${failures} failed` : '\nall good');
  process.exitCode = failures ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
