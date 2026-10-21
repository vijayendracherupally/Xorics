/**
 * engine.sql, EXECUTED - on real Postgres, before he ever pastes it.
 *
 *     node server/check-engine-sql.ts
 *
 * Every other SQL file in this project reached his project having been read,
 * not run. This one runs here first, in PGlite (the Postgres engine compiled to
 * WebAssembly) with Supabase's roles and default grants stubbed - see
 * `sql-harness.ts` - and three things are proved:
 *
 *  1. IT RUNS, after the other six, and it runs twice. He re-runs files.
 *  2. IT AGREES WITH engine.ts AND trust.ts. The pure functions in the file are
 *     handed exactly the same people as the TypeScript, hundreds of random
 *     ones, and must reach the same answer to the last digit. The TypeScript is
 *     the specification with the readable tests; this is what makes the SQL
 *     answerable to it. (It found a NULL = 'edge' that fell through two levels.)
 *  3. IT DOES WHAT IT SAYS TO REAL ROWS: nobody signed in can read a hidden
 *     number or call the engine's own functions; a post is filed and counted
 *     once; a room that helped raises the number and credits whoever explained
 *     it; two browsers become a room only when both have said yes; somebody
 *     owing an answer or suspended is held; a blocked pair never meets; and
 *     reports are judged from the whole history, not one person's say.
 *
 * EVERY MATCHMAKING SCENARIO CLEARS THE LOBBY FIRST, for the same reason
 * check-door.ts gives every scenario its own topic: people left waiting from the
 * last one get paired into the next, and the test then fails for reasons that
 * have nothing to do with what it is testing. That cost one run to learn.
 */

import { CHAIN, as, boot, owner, person, refused, sqlFile, type Db } from './sql-harness.ts';
import { allowed, evaluate, isFit, pairUp, play, roomsFor, type History, type Person } from '../src/lib/engine.ts';
import { judge, type Evidence, type Report } from '../src/lib/trust.ts';
import { AREAS, KINDS, LEVELS, type Area } from '../src/lib/filing.ts';
import { pairKey } from '../src/lib/matching.ts';

let failures = 0;
function check(label: string, condition: boolean, detail?: unknown) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || detail === undefined ? '' : ` — ${JSON.stringify(detail).slice(0, 5000)}`}`);
}

/** The first column of the first row - NULL when there is no row, never undefined. */
async function one<T = unknown>(db: Db, sql: string, params: unknown[] = []): Promise<T> {
  const rows = await owner(db, `select (${sql}) as v`, params);
  return rows[0].v as T;
}

/** A seeded generator, so a failure can be run again exactly. */
function random(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
    between: (lo: number, hi: number) => lo + next() * (hi - lo),
    chance: (p: number) => next() < p,
  };
}

const T_MS = 1_800_000_000_000;
const DAY = 86_400_000;
const FEW_AREAS: Area[] = ['dp', 'graphs', 'trees'];
const VOCAB = ['coin', 'change', 'dfs', 'graph', 'memo', 'table', 'window', 'heap'];

function someone(r: ReturnType<typeof random>, id: string): Person {
  const skills: Person['skills'] = {};
  for (const a of FEW_AREAS) if (r.chance(0.5)) skills[a] = { r: r.between(1100, 2000), rd: r.between(60, 350) };
  const opened = T_MS - Math.floor(r.between(0, 600_000));
  return {
    id,
    openedAt: opened,
    hereSince: Math.max(opened, T_MS - Math.floor(r.between(0, 200_000))),
    avoid: [],
    words: VOCAB.filter(() => r.chance(0.25)),
    file: r.chance(0.7)
      ? { area: r.pick(FEW_AREAS), level: r.pick(LEVELS), kind: r.chance(0.8) ? r.pick(KINDS) : null }
      : null,
    skills,
    base: { r: r.between(1300, 1700), rd: r.between(250, 350) },
    reliability: r.between(0.2, 1),
    mood: r.pick(['new', 'bad', 'good', 'steady'] as const),
    giving: Math.floor(r.between(0, 4)),
    watch: r.chance(0.1),
  };
}

function history(r: ReturnType<typeof random>): History {
  const h: History = {};
  if (r.chance(0.05)) h.blocked = true;
  if (r.chance(0.12)) h.notAgainAt = T_MS - Math.floor(r.between(0, 40 * DAY));
  if (r.chance(0.1)) h.kept = true;
  if (r.chance(0.06)) h.lapsedAt = T_MS - Math.floor(r.between(0, 120_000));
  return h;
}

type Answer = { state: string; partner?: string; nudge?: string[] };

/**
 * Which file the chain is run to. engine.sql by default; `ENGINE_UNTIL=scale.sql`
 * runs every check here against the database as it stands after scale.sql (21
 * Oct), which rewrote the matchmaker for two hundred people and must still
 * agree with engine.ts to the last digit.
 */
const UNTIL = process.env.ENGINE_UNTIL ?? 'engine.sql';

/**
 * Every ask in these scenarios stands for a moment seconds apart. Since
 * scale.sql the pairing runs at most every 1.5 seconds, so its clock is wound
 * back before each one - check-scale-sql.ts tests the clock itself.
 */
async function apart(db: Db) {
  if (UNTIL !== 'scale.sql') return;
  await owner(db, `update public.engine_clock set paired_at = 'epoch', took_ms = 0`);
}

async function main() {
  /* ------------------------------------------------------------------ 1 */
  console.log('It runs\n');
  let db: Db;
  try {
    db = await boot(UNTIL);
    check('engine.sql runs on real Postgres after the other six', true);
  } catch (error) {
    check('engine.sql runs on real Postgres after the other six', false, String(error));
    process.exit(1);
  }
  const again = await refused(db.exec(sqlFile('engine.sql')));
  check('and runs again on top of itself - he re-runs files', again === null, again);
  const people = await refused(db.exec(sqlFile('people.sql')));
  check('and people.sql still runs after it', people === null, people);
  await db.exec(sqlFile('engine.sql'));
  // And whatever came after it in the chain, so what is tested below is the
  // database as it stands at UNTIL rather than engine.sql's own versions.
  for (const later of CHAIN.slice(CHAIN.indexOf('engine.sql') + 1, CHAIN.indexOf(UNTIL) + 1)) await db.exec(sqlFile(later));

  const domain = /create domain public\.engine_area as text check \(value in \(([\s\S]*?)\)\);/.exec(sqlFile('engine.sql'));
  const sqlAreas = domain ? [...domain[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : [];
  check('the area list in the database is the one in filing.ts', JSON.stringify([...sqlAreas].sort()) === JSON.stringify([...AREAS].sort()), sqlAreas);

  /* ------------------------------------------------------------------ 2 */
  console.log('\nIt agrees with engine.ts and trust.ts');
  const rnd = random(20260913);

  let stepOff = 0;
  for (const r of [1100, 1500, 1900]) {
    for (const rd of [60, 200, 350]) {
      for (const level of LEVELS) {
        for (const outcome of ['asked', 'helped', 'some', 'solved', 'gave', 'gave-some'] as const) {
          const ts = play({ r, rd }, level, outcome);
          const rows = await owner(db, 'select new_r, new_rd from public.engine_step($1, $2, $3, $4)', [r, rd, level, outcome]);
          stepOff = Math.max(stepOff, Math.abs(ts.r - Number(rows[0].new_r)), Math.abs(ts.rd - Number(rows[0].new_rd)));
        }
      }
    }
  }
  check('every game moves the number the same way, 162 cases', stepOff < 1e-9, stepOff);

  let allowedWrong = 0;
  for (const crowd of [1, 2, 3, 5, 6, 12, 13, 40]) {
    for (const waited of [0, 1, 2, 3.9, 4, 6, 8, 15, 21, 22, 30, 45, 61, 90, 101, 150, 400]) {
      if (allowed(waited, crowd) !== (await one<number>(db, 'select public.engine_allowed($1, $2)', [waited, crowd]))) allowedWrong += 1;
    }
  }
  check('patience opens the same choices at the same moments, 136 cases', allowedWrong === 0, allowedWrong);

  let fitWrong: unknown = null;
  let fits = 0;
  for (let i = 0; i < 400; i += 1) {
    const a = someone(rnd, `a${i}`);
    const b = someone(rnd, `b${i}`);
    if (rnd.chance(0.05)) a.avoid = [pairKey(a.id, b.id)];
    const h = history(rnd);
    const ts = evaluate(a, b, h, T_MS);
    const sql = await one<{ never?: string; level?: number; score?: number }>(
      db, 'select public.engine_fit($1::jsonb, $2::jsonb, $3::jsonb, $4)', [JSON.stringify(a), JSON.stringify(b), JSON.stringify(h), T_MS]);
    const same = isFit(ts)
      ? sql.level === ts.level && Math.abs((sql.score ?? NaN) - ts.score) < 1e-9
      : sql.never === ts;
    if (isFit(ts)) fits += 1;
    if (!same && !fitWrong) fitWrong = { a, b, h, ts, sql };
  }
  check(`every pair ranks the same, 400 random pairs (${fits} rankable)`, fitWrong === null, fitWrong);

  let pairWrong: unknown = null;
  for (let i = 0; i < 60; i += 1) {
    const crowd = Array.from({ length: 2 + Math.floor(rnd.between(0, 8)) }, (_, k) => someone(rnd, `p${i}-${k}`));
    const hist: Record<string, History> = {};
    for (const x of crowd) for (const y of crowd) if (x.id < y.id && rnd.chance(0.3)) hist[pairKey(x.id, y.id)] = history(rnd);
    const ts = pairUp(crowd, (x, y) => hist[pairKey(x, y)] ?? {}, T_MS);
    const sql = await one<unknown[]>(db, 'select public.engine_pair_up($1::jsonb, $2::jsonb, $3)', [JSON.stringify(crowd), JSON.stringify(hist), T_MS]);
    if (JSON.stringify(sql) !== JSON.stringify(ts) && !pairWrong) pairWrong = { crowd, hist, ts, sql };
  }
  check('every room full of people is paired the same, 60 random lobbies', pairWrong === null, pairWrong);

  let roomsWrong: unknown = null;
  for (let i = 0; i < 40; i += 1) {
    const viewer = someone(rnd, `v${i}`);
    const owners = Array.from({ length: 1 + Math.floor(rnd.between(0, 7)) }, (_, k) => someone(rnd, `o${i}-${k}`));
    const hist: Record<string, History> = {};
    for (const o of owners) if (rnd.chance(0.4)) hist[pairKey(viewer.id, o.id)] = history(rnd);
    const ts = roomsFor(viewer, owners, (x, y) => hist[pairKey(x, y)] ?? {}, T_MS);
    const sql = await one<string[]>(db, 'select public.engine_rooms_for($1::jsonb, $2::jsonb, $3::jsonb, $4)', [JSON.stringify(viewer), JSON.stringify(owners), JSON.stringify(hist), T_MS]);
    if (JSON.stringify(sql) !== JSON.stringify(ts) && !roomsWrong) roomsWrong = { viewer, owners, hist, ts, sql };
  }
  check('every Rooms list comes out in the same order, 40 random readers', roomsWrong === null, roomsWrong);

  let judgeWrong: unknown = null;
  for (let i = 0; i < 300; i += 1) {
    const rooms = Math.floor(rnd.between(0, 30));
    const answered = Math.floor(rnd.between(0, rooms + 1));
    const reports: Report[] = Array.from({ length: Math.floor(rnd.between(0, 7)) }, (_, k) => ({
      reporter: `r${k}`,
      severity: rnd.pick(['severe', 'spam', 'time', 'other'] as const),
      at: T_MS - Math.floor(rnd.between(0, 30 * DAY)),
      credible: rnd.chance(0.2) ? 0.5 : 1,
    }));
    const e: Evidence = {
      reports,
      blockers: Math.floor(rnd.between(0, 5)),
      rooms,
      answered,
      good: Math.floor(rnd.between(0, answered + 1)),
      strikes: Math.floor(rnd.between(0, 4)),
      lastStrikeAt: rnd.chance(0.4) ? T_MS - Math.floor(rnd.between(0, 20 * DAY)) : null,
    };
    const ts = judge(e);
    const sql = await one<{ state: string; days?: number }>(db, 'select public.engine_decide($1::jsonb)', [JSON.stringify(e)]);
    if ((sql.state !== ts.state || (ts.state === 'suspend' && sql.days !== ts.days)) && !judgeWrong) judgeWrong = { e, ts, sql };
  }
  check('every history is judged the same, 300 random ones', judgeWrong === null, judgeWrong);

  /* ------------------------------------------------------------------ 3 */
  console.log('\nNobody signed in can see or touch it');
  const reader = await person(db);
  for (const table of ['doubt_facts', 'skills', 'skill_base', 'engine_games', 'lobby_here', 'proposals', 'block_log', 'safety', 'safety_log']) {
    const signedIn = await refused(as(db, reader, (q) => q(`select * from public.${table}`)));
    const anon = await refused(as(db, null, (q) => q(`select * from public.${table}`)));
    check(`${table}: refused to somebody signed in, and to nobody`, Boolean(signedIn && anon), { signedIn, anon });
  }
  for (const [fn, args] of [
    ['engine_person', `'${reader}'::uuid, now()`],
    ['engine_history', `'${reader}'::uuid, '${reader}'::uuid, now()`],
    ['engine_evidence', `'${reader}'::uuid`],
    ['engine_judge', `'${reader}'::uuid`],
    ['engine_play', `'${reader}'::uuid, 'dp', 'easy', 'solved', 'x'`],
    ['engine_skill', `'${reader}'::uuid, 'dp', now()`],
  ] as const) {
    const why = await refused(as(db, reader, (q) => q(`select public.${fn}(${args})`)));
    check(`${fn}: not callable from a browser`, Boolean(why && /permission denied/i.test(why)), why);
  }
  const anonMatch = await refused(as(db, null, (q) => q(`select public.match_me()`)));
  check('the matchmaker refuses somebody not signed in', Boolean(anonMatch), anonMatch);
  const none = await as(db, reader, (q) => q(`select public.match_me() as r`));
  check('somebody signed in with no room up is told so', (none[0].r as Answer).state === 'none', none);

  /* ------------------------------------------------------------------ 4 */
  console.log('\nA post is filed, and counted once');
  const [ann, ben, cal, dev, hal] = [await person(db), await person(db), await person(db), await person(db), await person(db)];
  const post = (uid: string, said: string) =>
    as(db, uid, (q) => q(`insert into public.doubts (user_id, said) values ($1, $2) returning id`, [uid, said])).then((r) => r[0].id as string);
  const skill = (uid: string, area: string) => one<number>(db, `select rating from public.skills where user_id = $1 and area = $2`, [uid, area]);

  const annDoubt = await post(ann, 'I get the recursion for house robber but not why the table works');
  await as(db, ann, (q) => q(`select public.file_doubt($1, 'dp', 'easy', 'why')`, [annDoubt]));
  await as(db, ann, (q) => q(`select public.file_doubt($1, 'dp', 'easy', 'why')`, [annDoubt]));
  check('it is filed', (await one<number>(db, `select count(*)::int from public.doubt_facts where doubt_id = $1`, [annDoubt])) === 1);
  check('asking is counted exactly once, however often it is filed', (await one<number>(db, `select count(*)::int from public.engine_games where user_id = $1 and outcome = 'asked'`, [ann])) === 1);
  const annDp = await skill(ann, 'dp');
  check('stuck on an easy one: a real move for somebody we know nothing about', annDp < 1500 && annDp > 1250, annDp);
  const halDoubt = await post(hal, 'the hard one about segment trees');
  await as(db, hal, (q) => q(`select public.file_doubt($1, 'trees', 'hard', 'idea')`, [halDoubt]));
  check('stuck on a hard one never raises the number', (await skill(hal, 'trees')) <= 1500 + 1e-9, await skill(hal, 'trees'));

  const benDoubt = await post(ben, 'something about quantum computing');
  await as(db, ben, (q) => q(`select public.file_doubt($1, 'quantum', 'hard', 'idea')`, [benDoubt]));
  check('an area we do not know files nothing', (await one<number>(db, `select count(*)::int from public.doubt_facts where doubt_id = $1`, [benDoubt])) === 0);
  await as(db, ben, (q) => q(`select public.file_doubt($1, 'graphs', 'hard', 'idea')`, [annDoubt]));
  check('nobody can file somebody else\'s doubt', (await one<string>(db, `select area::text from public.doubt_facts where doubt_id = $1`, [annDoubt])) === 'dp');

  await as(db, ann, (q) => q(`update public.doubts set closed_at = now(), closed_why = 'sat' where id = $1`, [annDoubt]));
  const reposted = await post(ann, 'I get the recursion for house robber but not why the table works');
  await as(db, ann, (q) => q(`select public.file_doubt($1, 'dp', 'easy', 'why')`, [reposted]));
  check('the same words put back up keep their filing', (await one<boolean>(db, `select carried from public.doubt_facts where doubt_id = $1`, [reposted])) === true);
  check('and are not counted as being stuck twice', (await one<number>(db, `select count(*)::int from public.engine_games where user_id = $1 and outcome = 'asked'`, [ann])) === 1);

  const calDoubt = await post(cal, 'bfs versus dfs on a grid');
  await as(db, cal, (q) => q(`select public.file_doubt($1, 'graphs', 'medium', 'idea')`, [calDoubt]));
  const calBefore = await skill(cal, 'graphs');
  await as(db, cal, (q) => q(`update public.doubts set closed_at = now(), closed_why = 'solved' where id = $1`, [calDoubt]));
  const calAfter = await skill(cal, 'graphs');
  check('taking it down as sorted is beating the problem', calAfter > calBefore, { calBefore, calAfter });

  console.log('\nSign-up is a starting point, once');
  await as(db, dev, (q) => q(`select public.seed_skills('solid', array['arrays','nonsense'], array['graphs','arrays'])`));
  const devBase = (await owner(db, `select rating, rd from public.skill_base where user_id = $1`, [dev]))[0];
  check('"solid" starts at 1700, a little surer than nothing', Number(devBase.rating) === 1700 && Number(devBase.rd) === 300, devBase);
  check('an area they are comfortable in starts higher', (await skill(dev, 'arrays')) === 1850);
  check('an area they have not touched starts lower', (await skill(dev, 'graphs')) === 1550);
  check('a made-up area is simply ignored', (await one<number>(db, `select count(*)::int from public.skills where user_id = $1`, [dev])) === 2);
  await as(db, dev, (q) => q(`select public.seed_skills('new', array['dp'], array[]::text[])`));
  check('and saying it again changes nothing', Number((await owner(db, `select rating from public.skill_base where user_id = $1`, [dev]))[0].rating) === 1700);

  console.log('\nA room never counts against you, and the one who explained it gets credit');
  const room = 'mroom1';
  await owner(db, `insert into public.sittings (user_id, room_id, partner, began_at) values ($1, $3, $2, now()), ($2, $3, $1, now())`, [ann, ben, room]);
  await owner(db, `update public.doubts set closed_at = now() - interval '1 minute', closed_why = 'sat' where id = $1`, [reposted]);
  const annBefore = await skill(ann, 'dp');
  await as(db, ann, (q) => q(`select public.answer_sitting($1, 'yes', 'yes', 'yes', true)`, [room]));
  const annAfter = await skill(ann, 'dp');
  check('a room that helped raised her number', annAfter > annBefore, { annBefore, annAfter });
  const benDp = await skill(ben, 'dp');
  check('and the person who explained it was credited in that area', benDp > 1500, benDp);
  const benPerson = await one<Person>(db, `select public.engine_person($1, now())`, [ben]);
  check('his reliability now carries her private "he worked at it"', Math.abs(benPerson.reliability - (1 + 1.5) / 3) < 1e-9, benPerson.reliability);
  check('and he is still new - one room is not a history', benPerson.mood === 'new', benPerson.mood);
  await as(db, ben, (q) => q(`select public.answer_sitting($1, 'yes', 'no', 'yes', false)`, [room]));
  check('"it did not help" counts nothing against anybody', (await one<number>(db, `select count(*)::int from public.engine_games where source = (select id::text from public.sittings where user_id = $1 and room_id = $2)`, [ben, room])) === 0);

  /* ------------------------------------------------------------------ 5 */
  console.log('\nTwo browsers become a room only when both have said yes');
  const db2 = await boot(UNTIL);
  const clear = async () => {
    await owner(db2, `update public.doubts set closed_at = now(), closed_why = 'withdrew' where closed_at is null`);
    await owner(db2, `update public.proposals set state = 'lapsed' where state = 'pending'`);
    await owner(db2, `delete from public.lobby_here`);
  };
  const fresh = async (label: string, area: string | null) => {
    const uid = await person(db2);
    const id = await as(db2, uid, (q) => q(`insert into public.doubts (user_id, said) values ($1, $2) returning id`, [uid, label])).then((r) => r[0].id as string);
    if (area) await as(db2, uid, (q) => q(`select public.file_doubt($1, $2, 'medium', 'idea')`, [id, area]));
    return uid;
  };
  const match = async (uid: string, refusals: string[] = []) =>
    (await apart(db2), as(db2, uid, (q) => q(`select public.match_me($1::text[], '{}'::text[]) as r`, [refusals])).then((r) => r[0].r as Answer));
  const settleIn = (uids: string[], ago = '20 seconds') =>
    owner(db2, `update public.lobby_here set here_since = now() - $2::interval where user_id = any($1::uuid[])`, [uids, ago]);

  const pat = await fresh('pat', 'dp');
  const quinn = await fresh('quinn', 'graphs');
  check('the first to arrive waits', (await match(pat)).state === 'waiting');
  check('so does the second, the instant they arrive, with nothing in common', (await match(quinn)).state === 'waiting');
  await settleIn([pat, quinn]);
  const proposed = await match(pat);
  check('a few seconds later, with nobody else coming, they are proposed', proposed.state === 'proposed' && proposed.partner === quinn, proposed);
  check('and the other is to be told to look now', JSON.stringify(proposed.nudge) === JSON.stringify([quinn]), proposed.nudge);
  const yes = await match(quinn);
  check('the other saying yes makes it a room', yes.state === 'go' && yes.partner === pat, yes);
  const go = await match(pat);
  check('and the first finds out on their next look', go.state === 'go' && go.partner === quinn, go);
  check('neither is waiting any more', (await one<number>(db2, `select count(*)::int from public.lobby_here where user_id = any($1::uuid[])`, [[pat, quinn]])) === 0);

  await clear();
  const ray = await fresh('ray', 'trees');
  const sam = await fresh('sam', 'heaps');
  await match(sam);
  await match(ray);
  await settleIn([ray, sam]);
  check('ray is proposed to sam', (await match(ray)).state === 'proposed');
  await owner(db2, `update public.proposals set made_at = now() - interval '13 seconds' where state = 'pending'`);
  const lapsed = await match(ray);
  check('SAM NEVER SAID YES - IT LAPSES, AND NOBODY IS BLAMED', lapsed.state === 'waiting', lapsed);
  check('no no-show is recorded for a room that never began', (await one<number>(db2, `select count(*)::int from public.no_shows`)) === 0);
  check('and the same two are not proposed again straight away', (await match(ray)).state === 'waiting');

  await clear();
  const tia = await fresh('tia', 'dp');
  await owner(db2, `insert into public.sittings (user_id, room_id, began_at) values ($1, 'owed1', now() - interval '5 minutes')`, [tia]);
  check('somebody who owes an answer about their last room is held, not matched', (await match(tia)).state === 'held');
  await as(db2, tia, (q) => q(`select public.answer_sitting('owed1', 'dropped', null, null, false)`));
  check('and the moment they answer, they are back - nothing lasts', (await match(tia)).state === 'waiting');

  await clear();
  const uma = await fresh('uma', 'dp');
  const vic = await fresh('vic', 'dp');
  await as(db2, uma, (q) => q(`select public.block_user($1)`, [vic]));
  await match(uma);
  await match(vic);
  await settleIn([uma, vic], '10 minutes');
  check('a blocked pair is never proposed, however long they wait', (await match(uma)).state === 'waiting');
  check('from either side', (await match(vic)).state === 'waiting');

  await clear();
  const una = await fresh('una', 'dp');
  const turned = await fresh('turned', 'graphs');
  await match(turned);
  await match(una, [pairKey(una, turned)]);
  await settleIn([una, turned], '10 minutes');
  check('"not this one" at the door is honoured by the matchmaker too', (await match(una, [pairKey(una, turned)])).state === 'waiting');
  const without = await match(una);
  check('and it is only that - without it, the same two are proposed', without.state === 'proposed' && without.partner === turned, without);

  await clear();
  const wes = await fresh('wes', 'stacks');
  const xan = await fresh('xan', 'math');
  await match(xan);
  await match(wes);
  await settleIn([wes, xan]);
  check('wes is proposed to xan', (await match(wes)).state === 'proposed');
  await as(db2, wes, (q) => q(`select public.step_out()`));
  check('stepping out lapses it at once, so xan is not left waiting on a busy person', (await one<number>(db2, `select count(*)::int from public.proposals where state = 'pending'`)) === 0);
  check('and wes is no longer in the lobby', (await one<number>(db2, `select count(*)::int from public.lobby_here where user_id = $1`, [wes])) === 0);

  console.log('\nThe swap comes first, and the browser that asks can pair other people');
  const db3 = await boot(UNTIL);
  const mk = async (area: string, opened: string) => {
    const uid = await person(db3);
    const id = await as(db3, uid, (q) => q(`insert into public.doubts (user_id, said) values ($1, $2) returning id`, [uid, area])).then((r) => r[0].id as string);
    await owner(db3, `update public.doubts set opened_at = now() - $2::interval where id = $1`, [id, opened]);
    await as(db3, uid, (q) => q(`select public.file_doubt($1, $2, 'medium', 'why')`, [id, area]));
    return uid;
  };
  const m3 = async (uid: string) => (await apart(db3), as(db3, uid, (q) => q(`select public.match_me() as r`)).then((r) => r[0].r as Answer));
  const yan = await mk('dp', '10 minutes');
  const zed = await mk('graphs', '9 minutes');
  const odd = await mk('trees', '1 minute');
  // Both arrive as strangers, so nothing pairs them yet...
  check('two strangers arriving together wait', (await m3(yan)).state === 'waiting' && (await m3(zed)).state === 'waiting');
  // ...then the numbers say each can crack the other's problem.
  await owner(db3, `insert into public.skills (user_id, area, rating, rd) values ($1, 'graphs', 1900, 80), ($2, 'dp', 1900, 80)
                    on conflict (user_id, area) do update set rating = excluded.rating, rd = excluded.rd`, [yan, zed]);
  await owner(db3, `update public.lobby_here set here_since = now() - interval '20 seconds'`);
  const oddAsks = await m3(odd);
  check('the third browser pairs the two who are a swap, and waits itself', oddAsks.state === 'waiting', oddAsks);
  check('and says who to tell', [...(oddAsks.nudge ?? [])].sort().join() === [yan, zed].sort().join(), oddAsks.nudge);
  check('the swap was made at the first choice', (await one<number>(db3, `select level from public.proposals where state = 'pending'`)) === 1);
  const yanSees = await m3(yan);
  check('each of them still has to say yes', yanSees.state === 'proposed' && yanSees.partner === zed, yanSees);
  check('and when both have, it is a room', (await m3(zed)).state === 'go');
  const order = await as(db3, odd, (q) => q(`select public.rooms_for_me() as r`)).then((r) => r[0].r as string[]);
  check('the Rooms list answers, in ids only', Array.isArray(order), order);

  /* ------------------------------------------------------------------ 6 */
  console.log('\nReports are judged from the whole of it, by us');
  const db4 = await boot(UNTIL);
  const suspendedUntil = (uid: string) => one<number | null>(db4, `select suspended_until from public.standing where user_id = $1`, [uid]);
  const kay = await person(db4);
  const rooms = async (uid: string, n: number) => {
    for (let i = 0; i < n; i += 1) await owner(db4, `insert into public.sittings (user_id, room_id, began_at) values ($1, $2, now() - interval '1 day')`, [uid, `h-${uid}-${i}`]);
  };
  await rooms(kay, 10);
  const reporters: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    const r = await person(db4);
    await rooms(r, 4);
    reporters.push(r);
  }
  const report = (from: string, who: string, reason: string) => as(db4, from, (q) => q(`select public.report_user($1, $2)`, [who, reason]));
  await report(reporters[0], kay, 'They were abusive or harassing - kept swearing');
  check('one report: watched, nothing more', (await one<string>(db4, `select decided from public.safety_log where user_id = $1 order by id desc limit 1`, [kay])) === 'watch');
  check('and not suspended', (await suspendedUntil(kay)) === null);
  await report(reporters[1], kay, 'They were abusive or harassing');
  check('two, out of ten rooms: still watched, not suspended', (await suspendedUntil(kay)) === null);
  await report(reporters[2], kay, 'They shared something sexual');
  const until = Number(await suspendedUntil(kay));
  check('three different people: suspended, for a day', Math.abs(until - (Date.now() + DAY)) < 60_000, until - Date.now());
  check('once - the block that comes with a report does not suspend them again', (await one<number>(db4, `select jsonb_array_length(strikes) from public.safety where user_id = $1`, [kay])) === 1);
  const canPost = await as(db4, kay, (q) => q(`select public.not_suspended() as ok`)).then((r) => r[0].ok);
  check('and the gate that already existed enforces it', canPost === false);
  const kayPost = await refused(as(db4, kay, (q) => q(`insert into public.doubts (user_id, said) values ($1, 'hi')`, [kay])));
  check('a doubt from them is refused by the database itself', Boolean(kayPost), kayPost);
  const ev = await one<Evidence>(db4, `select public.engine_evidence($1)`, [kay]);
  const sqlSays = await one<{ state: string }>(db4, `select public.engine_decide($1::jsonb)`, [JSON.stringify(ev)]);
  check('the evidence in the tables is judged the same by trust.ts - already paid for, so watched', judge(ev).state === sqlSays.state && sqlSays.state === 'watch', { ev, ts: judge(ev), sqlSays });
  const log = await one<Record<string, unknown>>(db4, `select evidence from public.safety_log where user_id = $1 and decided = 'suspend'`, [kay]);
  check('the log keeps the counts and never who reported', !JSON.stringify(log).includes(reporters[0]) && log.reporters === 3, log);

  const lee = await person(db4);
  await rooms(lee, 3);
  const blocker = await person(db4);
  await as(db4, blocker, (q) => q(`select public.block_user($1)`, [lee]));
  check('ONE PERSON BLOCKING SOMEBODY DOES NOTHING TO THEM', (await one<boolean>(db4, `select coalesce((select watch_until > now() from public.safety where user_id = $1), false)`, [lee])) === false);
  for (let i = 0; i < 2; i += 1) {
    const other = await person(db4);
    await as(db4, other, (q) => q(`select public.block_user($1)`, [lee]));
  }
  check('three different people blocking: watched', (await one<boolean>(db4, `select watch_until > now() from public.safety where user_id = $1`, [lee])) === true);
  check('and still not suspended - blocks alone never suspend', (await suspendedUntil(lee)) === null);

  const mo = await person(db4);
  await rooms(mo, 2);
  for (let i = 0; i < 4; i += 1) {
    const r = await person(db4);
    await report(r, mo, 'They were wasting my time');
  }
  check('"wasting my time" four times over is engagement, and costs nothing here', (await suspendedUntil(mo)) === null);

  const [eve, fay] = [await person(db4), await person(db4)];
  const [lo, hi] = eve < fay ? [eve, fay] : [fay, eve];
  await owner(db4, `insert into public.kept (a, b, room_id) values ($1, $2, 'k1')`, [lo, hi]);
  await as(db4, eve, (q) => q(`select public.block_user($1)`, [fay]));
  check('a block still ends a keep, as people.sql made it', (await one<number>(db4, `select count(*)::int from public.kept`)) === 0);
  check('and now says who blocked whom, privately', (await one<number>(db4, `select count(*)::int from public.block_log where blocker = $1 and blocked = $2`, [eve, fay])) === 1);

  console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();
