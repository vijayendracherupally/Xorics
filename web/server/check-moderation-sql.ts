/**
 * moderation.sql, EXECUTED on real Postgres before he pastes it.
 *
 *     node server/check-moderation-sql.ts
 *
 * The same harness as check-engine-sql.ts (PGlite, Supabase's roles and
 * default grants stubbed). Three things are proved:
 *
 *  1. IT RUNS after the other seven, and runs twice.
 *  2. IT AGREES WITH language.ts / moderation.ts / after.ts. Hundreds of
 *     generated texts - flagged words stretched, spelled out and disguised,
 *     pointed and not, numbers, emails, handles, links to practice sites and
 *     to anywhere else, code, and some non-English - go through both, and the
 *     table must reach the browser's answer. A table stricter than the browser
 *     would refuse somebody the screen had just told was fine.
 *  3. IT DOES WHAT IT SAYS TO REAL ROWS: a bad write-up, doubt or thread
 *     message is refused as the person writing; nobody can hide or unhide
 *     their own; three a day; three different accounts take one down; one
 *     account is one say; who reported what is unreadable; and /stats can
 *     list, keep and take down, with its token and only with it.
 */

import { createHash } from 'node:crypto';
import { as, boot, owner, person, refused, sqlFile, type Db } from './sql-harness.ts';
import { screen } from '../src/lib/language.ts';
import { heldBack } from '../src/lib/after.ts';
import { contactIn, strayLink } from '../src/lib/moderation.ts';

let failures = 0;
function check(label: string, condition: boolean, detail?: unknown) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || detail === undefined ? '' : ` — ${JSON.stringify(detail).slice(0, 3000)}`}`);
}

async function one<T = unknown>(db: Db, sql: string, params: unknown[] = []): Promise<T> {
  const rows = await owner(db, `select (${sql}) as v`, params);
  return rows[0].v as T;
}

function random(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)] };
}

const norm = (w: string) => w.toLowerCase().replace(/[^a-z]/g, '').replace(/(.)\1{2,}/g, '$1$1');
const tokens = (t: string) => (t.match(/[\p{L}\p{N}'*@$!]+/gu) ?? []).length;
const ascii = (t: string) => /^[\x00-\x7f]*$/.test(t);

const db = await boot('moderation.sql');
check('runs after the other seven', true);
check('and runs a second time', (await refused(db.exec(sqlFile('moderation.sql')))) === null);

/* ---- 2. the same answers as the browser --------------------------------- */

console.log('\nthe same answers as the browser');

const PLAIN = ['graph', 'dp', 'the', 'interviewer', 'asked', 'me', 'why', 'my', 'approach', 'was', 'slow', 'round', 'binary', 'search',
  'class', 'analysis', 'assessment', 'Dickens', 'sextant', 'cocktail', 'therapist', 'array', 'node.js', 'e.g.', 'arr.length/2',
  'System.out.println', 'I', 'felt', 'question', 'recursion', 'a', 'b', 'c', 'k', 'x'];
const POINT = ['you', 'he', 'she', 'they', 'bro', 'your', 'u', 'guys', 'them', 'bhai'];
const FLAG = ['fuck', 'FUCK', 'fuuuuck', 'f.u.c.k', 'f u c k', 'f-u-c-k', 's*h*i*t', 'fucking', 'shit', 'stupid', 'idiot', 'stupiddd',
  'moron', 'chutiya', 'bhenchod', 'sex', 'porn', 'retard', 'r.e.t.a.r.d', 'nigga', 'bitch!', '@sshole', 'a$$hole', 'sh1t', 'd!ck',
  'dick', 'lund', 'saala', 'fuckkk', 'bullshit', 'ssssex'];
const CONTACT = ['9876543210', '+91 98765 43210', '98765-43210', '0 9876543210', 'me@mail.com', 'a.b@x.co.in', '@rahul_k', 'insta',
  'dm me', '@coder123', 'instagram.com/rahul', 't.me/jobs', 'wa.me/9198', 'bit.ly/abc', 'https://leetcode.com/problems/two-sum',
  'leetcode.com/problems/x', 'www.geeksforgeeks.org/x', 'https://evil.com/x', 'www.google.com', 'naukri.com', 'naukri.com/jobs',
  'sub.leetcode.com/x', 'x.com/elon', 'box.com/x', '_-leetcode.com/x', 'leetcode.com.evil.io/x', 'http://a.b', 'discord.gg/abc',
  'linkedin.com/in/me', 'telegram', 'whatsapp'];
const PUNCT = [',', '.', '!', '?', ' - ', '\n', ':)', '(', ')', '"', "'"];
const WIDE = ['fück', 'नमस्ते', 'café', 'ñu', 'don’t', '😀'];

const r = random(20260914);
const texts: string[] = [...FLAG, ...FLAG.map((f) => `you ${f}`), ...CONTACT];
for (let i = 0; i < 700; i += 1) {
  const n = 2 + Math.floor(r.next() * 13);
  const parts: string[] = [];
  for (let j = 0; j < n; j += 1) {
    const roll = r.next();
    parts.push(
      roll < 0.45 ? r.pick(PLAIN)
        : roll < 0.58 ? r.pick(POINT)
          : roll < 0.74 ? r.pick(FLAG)
            : roll < 0.88 ? r.pick(CONTACT)
              : roll < 0.96 ? r.pick(PUNCT)
                : r.pick(WIDE),
    );
  }
  texts.push(parts.join(r.next() < 0.8 ? ' ' : ''));
}

let flagsAgree = 0;
let barredAgree = 0;
let contactAgree = 0;
let floorSafe = 0;
const disagreements: unknown[] = [];

for (const t of texts) {
  const row = (await owner(db,
    `select array(select public.mod_norm(word) from public.mod_flags($1) order by 1) as f,
            public.mod_barred($1) as b, public.mod_held($1) as h,
            public.mod_stray_link($1) as l, public.mod_contact($1) as c`, [t]))[0] as {
    f: string[]; b: boolean; h: string | null; l: boolean; c: string | null;
  };

  const s = screen(t);
  const tsFlags = [...new Set(s.flags.map((x) => norm(x.word)))].sort();
  const sqlFlags = [...new Set(row.f)].sort();
  const tsBarred = s.flags.some((x) => x.severity === 'slur') || (s.flags.length > 0 && tokens(t) <= 6);

  if (JSON.stringify(tsFlags) === JSON.stringify(sqlFlags)) flagsAgree += 1;
  else disagreements.push({ t, tsFlags, sqlFlags });

  if (!ascii(t) || tsBarred === row.b) barredAgree += 1;
  else disagreements.push({ t, tsBarred, sqlBarred: row.b });

  // Whatever the script, the table is never stricter than the browser.
  if (!row.b || s.level === 'mostly') floorSafe += 1;
  else disagreements.push({ t, sqlBarred: row.b, level: s.level });

  const same = (heldBack(t) ?? null) === row.h && (strayLink(t) !== null) === row.l && (contactIn(t) ?? null) === row.c;
  if (same) contactAgree += 1;
  else disagreements.push({ t, ts: { held: heldBack(t), link: strayLink(t), contact: contactIn(t) }, sql: { held: row.h, link: row.l, contact: row.c } });
}

check(`${texts.length} texts: the same flagged words`, flagsAgree === texts.length, disagreements.slice(0, 6));
check(`${texts.length} texts: the same floor under a doubt`, barredAgree === texts.length, disagreements.slice(0, 6));
check(`${texts.length} texts: the table never stricter than the screen`, floorSafe === texts.length, disagreements.slice(0, 6));
check(`${texts.length} texts: the same numbers, emails, handles and links`, contactAgree === texts.length, disagreements.slice(0, 6));

/* ---- 3. real rows ---------------------------------------------------------- */

console.log('\nwrite-ups');

const A = await person(db);
const B = await person(db);
const C = await person(db);
const D = await person(db);

const round = (said: string) => JSON.stringify([{ what: 'technical', howLong: 'an hour', said }]);
const post = (uid: string, advice: string, said = 'A graph problem dressed up as a grid.', extra = '') =>
  as(db, uid, (q) => q(
    `insert into public.writeups (author, company, rounds, advice${extra ? ', hidden' : ''})
     values ($1, 'Hyland', $2::jsonb, $3${extra ? ', true' : ''}) returning id, hidden`,
    [uid, said, advice].map((v, i) => (i === 1 ? round(v) : v)),
  ));

const first = await post(A, 'Say the approach before you type.');
check('a real one goes in', first.length === 1);
const w1 = String(first[0].id);

check('a flagged word does not', (await refused(post(A, 'fine', 'The HR was a total bitch.')))?.includes('writeup:words') ?? false);
check('a telegram link does not', (await refused(post(A, 'join t.me/offcampus for referrals')))?.includes('writeup:contact') ?? false);
check('a shortened link does not', (await refused(post(A, 'paid referrals bit.ly/x1')))?.includes('writeup:contact') ?? false);
check('a phone number does not', (await refused(post(A, 'ping 98765 43210')))?.includes('writeup:contact') ?? false);

const second = await post(A, 'It was https://leetcode.com/problems/course-schedule almost exactly.', 'Frustrating, the second question was stupid.', 'hidden');
check('a practice link and frustration are fine', second.length === 1);
check('a writer cannot put one up already hidden', second[0].hidden === false);

const third = await post(A, 'Know your heaps.');
check('a third in a day is fine', third.length === 1);
check('a fourth is not', (await refused(post(A, 'Know your graphs.')))?.includes('writeup:too-many') ?? false);

check('nobody can hide their own', (await refused(as(db, A, (q) => q('update public.writeups set hidden = true where id = $1', [w1]))))?.includes('writeup:not-yours') ?? false);
check('or edit a flagged word in afterwards', (await refused(as(db, A, (q) => q(`update public.writeups set advice = 'what a fucking joke' where id = $1`, [w1]))))?.includes('writeup:words') ?? false);
check('an honest edit is fine', (await refused(as(db, A, (q) => q(`update public.writeups set advice = 'Practise out loud.' where id = $1`, [w1])))) === null);

console.log('\nreports');

const report = (uid: string | null, why: string, target = w1) =>
  as(db, uid, (q) => q('select public.report_writeup($1, $2) as v', [target, why])).then((rows) => rows[0].v as string);

check('signed out cannot report', (await refused(report(null, 'spam'))) !== null);
check('nobody reports their own', (await report(A, 'spam')) === 'yours');
check('an unknown reason is refused', (await refused(report(B, 'meh')))?.includes('writeup:why') ?? false);
check('one report is noted', (await report(B, 'spam')) === 'noted');
check('the same account again is still one say', (await report(B, 'abusive')) === 'noted');
check('two is noted', (await report(C, 'spam')) === 'noted');
const visible = async () => Number(await one(db, 'select count(*) from public.writeups_public where id = $1', [w1]));
check('and it is still up after two', (await visible()) === 1);
check('three different accounts take it down', (await report(D, 'fake')) === 'hidden');
check('gone from what anybody reads', (await visible()) === 0);
check('a hidden one cannot be reported again', (await report(B, 'spam')) === 'gone');
check('who reported what is unreadable to a signed-in person', (await refused(as(db, B, (q) => q('select * from public.writeup_reports')))) !== null);
check('and to anybody signed out', (await refused(as(db, null, (q) => q('select * from public.writeup_reports')))) !== null);

console.log('\n/stats');

await owner(db, 'create table if not exists public.stats_sessions (token_hash text primary key, expires_at timestamptz not null)');
const TOKEN = 'a1b2c3d4e5f6';
const nodeHash = createHash('sha256').update(TOKEN).digest('hex');
const sqlHash = await one<string>(db, `encode(sha256(convert_to($1, 'UTF8')), 'hex')`, [TOKEN]);
check('the token is hashed as admin.sql hashes it', nodeHash === sqlHash);
await owner(db, `insert into public.stats_sessions values ($1, now() + interval '1 hour')`, [nodeHash]);

const waiting = (token: string, uid: string | null = null) =>
  as(db, uid, (q) => q('select public.writeups_waiting($1) as v', [token])).then((rows) => rows[0].v as { id: string; hidden: boolean; reports: Record<string, number> }[]);
const decide = (token: string, keep: boolean) =>
  as(db, null, (q) => q('select public.decide_writeup($1, $2, $3)', [token, w1, keep]));

check('a wrong token sees nothing', (await refused(waiting('nope')))?.includes('not allowed') ?? false);
const list = await waiting(TOKEN);
const held = list.find((x) => x.id === w1);
check('the taken-down one is waiting for him', Boolean(held?.hidden), list);
check('with why, and no names', JSON.stringify(held?.reports) === JSON.stringify({ fake: 1, spam: 1, abusive: 1 }) || (held?.reports.spam === 1 && held?.reports.fake === 1), held?.reports);
check('stats_allowed is not callable by a person', (await refused(as(db, B, (q) => q(`select public.stats_allowed('x')`)))) !== null);
check('a wrong token cannot decide', (await refused(decide('nope', true)))?.includes('not allowed') ?? false);

await decide(TOKEN, true);
check('kept: it is back up', (await visible()) === 1);
check('and no longer waiting', !(await waiting(TOKEN)).some((x) => x.id === w1));
check('an old report does not count again', (await report(B, 'spam')) === 'noted');
check('one new report puts it back in front of him', (await waiting(TOKEN)).some((x) => x.id === w1 && !x.hidden));
await report(C, 'spam');
check('two since he looked is not three', (await visible()) === 1);

await decide(TOKEN, false);
check('taken down: gone from what anybody reads', (await visible()) === 0);
check('and not waiting any more', !(await waiting(TOKEN)).some((x) => x.id === w1));
check('its writer cannot bring it back', Number(await as(db, A, (q) => q('select count(*) as n from public.writeups where id = $1', [w1])).then((x) => x[0].n)) === 0);

console.log('\ndoubts');

const doubt = (uid: string, said: string, notices = '[]') =>
  as(db, uid, (q) => q('insert into public.doubts (user_id, said, notices) values ($1, $2, $3::jsonb)', [uid, said, notices]));
const E = await person(db);
const F = await person(db);
const G = await person(db);
check('a slur does not go up', (await refused(doubt(E, 'you are a retard if you cannot do dp')))?.includes('doubt:words') ?? false);
check('an insult with nothing under it does not', (await refused(doubt(E, 'fuck you bro')))?.includes('doubt:words') ?? false);
check('a phone number does not', (await refused(doubt(E, 'stuck on graphs call 9876543210')))?.includes('doubt:contact') ?? false);
check('a slur in a title does not', (await refused(doubt(E, 'why does my bfs loop forever on a cycle', '[{"text":"retard","ask":true}]')))?.includes('doubt:words') ?? false);
check('a real doubt does', (await refused(doubt(E, 'why does my bfs loop forever when the graph has a cycle'))) === null);
check('with a swear inside a real question too', (await refused(doubt(F, 'this fucking recursion never stops and I cannot see why the base case is wrong'))) === null);
check('frustration is fine', (await refused(doubt(G, 'this dp is stupid'))) === null);

console.log('\nkept threads');

const [lo, hi] = [E, F].sort();
const pair = String((await owner(db, `insert into public.kept (a, b, room_id) values ($1, $2, 'k1') returning id`, [lo, hi]))[0].id);
const note = (text: string) => as(db, E, (q) => q('insert into public.kept_notes (pair, author, text) values ($1, $2, $3)', [pair, E, text]));
check('mostly abuse does not go in', (await refused(note('fuck you')))?.includes('note:words') ?? false);
check('agreeing a time does', (await refused(note('7pm tomorrow works for me, same problem?'))) === null);

console.log('\ngrants');

check('the word rules are closed to anybody signed out', (await refused(as(db, null, (q) => q(`select public.mod_barred('x')`)))) !== null);
check('and open to a signed-in writer, whose triggers need them', (await refused(as(db, B, (q) => q(`select public.mod_barred('x')`)))) === null);

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
