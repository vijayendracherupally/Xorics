/**
 * scale.sql, EXECUTED on real Postgres (PGlite) before he runs it.
 *
 *   node server/check-scale-sql.ts
 *
 * scale.sql rewrote the matchmaker for two hundred people at once and gave the
 * site two questions to ask instead of joining the lobby live. The rules
 * themselves are held to engine.ts by the engine suite run against this file:
 *
 *   ENGINE_UNTIL=scale.sql node server/check-engine-sql.ts
 *
 * This one checks what is new: what pairs have between them, read for a whole
 * group at once, is what engine_history reads pair by pair; the pairing runs
 * once at a time and paces itself; who is here and how many; the higher
 * ceiling on the day's reading; and who may call what.
 */

import { as, boot, owner, person, refused, sqlFile } from './sql-harness.ts';
import { EVERYONE } from '../src/lib/limits.ts';

let failures = 0;
function ok(name: string, pass: boolean, detail?: unknown) {
  if (!pass) failures += 1;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || detail === undefined ? '' : `  (${JSON.stringify(detail).slice(0, 600)})`}`);
}
function section(name: string) {
  console.log(`\n${name}`);
}

/** A seeded generator, so a failure can be run again exactly. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const db = await boot('scale.sql');
const run = (uid: string | null, sql: string, params: unknown[] = []) => as(db, uid, (q) => q(sql, params));
const one = async (uid: string | null, sql: string, params: unknown[] = []) => (await run(uid, sql, params))[0]?.r;
const val = async (sql: string, params: unknown[] = []) => (await owner(db, `select (${sql}) as v`, params))[0].v;

type Answer = { state: string; partner?: string; nudge?: string[] };
const match = async (uid: string) => (await one(uid, 'select public.match_me() as r')) as Answer;
const wind = () => owner(db, `update public.engine_clock set paired_at = 'epoch', took_ms = 0`);
const clearLobby = async () => {
  await owner(db, `update public.doubts set closed_at = now(), closed_why = 'withdrew' where closed_at is null`);
  await owner(db, `delete from public.proposals`);
  await owner(db, `delete from public.lobby_here`);
};
async function waiter(label = 'why does the window shrink'): Promise<string> {
  const uid = await person(db);
  await run(uid, 'insert into public.doubts (user_id, said) values ($1, $2)', [uid, label]);
  return uid;
}
/** Here for a while, so patience has opened up to anybody. */
const settle = (uids: string[], ago = '10 minutes') =>
  owner(db, `update public.lobby_here set here_since = now() - $2::interval where user_id = any($1::uuid[])`, [uids, ago]);

/* ---- it runs --------------------------------------------------------------- */

section('it runs');
ok('after the whole chain', true);
ok('and a second time over itself', (await refused(db.exec(sqlFile('scale.sql')))) === null);
ok('and engine.sql then scale.sql again, the way he re-runs files', (await refused(db.exec(sqlFile('engine.sql') + '\n' + sqlFile('checks.sql') + '\n' + sqlFile('scale.sql')))) === null);

/* ---- what pairs have between them, all at once ------------------------------- */

section('engine_histories reads what engine_history reads, pair by pair');
{
  const rnd = random(20261021);
  const people: string[] = [];
  for (let i = 0; i < 12; i += 1) people.push(await person(db));
  const pick = () => people[Math.floor(rnd() * people.length)];
  for (let i = 0; i < 40; i += 1) {
    const [x, y] = [pick(), pick()];
    if (x === y) continue;
    const kind = Math.floor(rnd() * 4);
    if (kind === 0) await run(x, 'select public.block_user($1)', [y]);
    if (kind === 1) {
      await owner(db, `insert into public.sittings (user_id, room_id, partner, began_at, answered_at, happened, again)
                       values ($1, $3, $2, now() - interval '3 days', now() - $4::interval, 'yes', $5)
                       on conflict do nothing`, [x, y, `r${i}`, `${1 + Math.floor(rnd() * 40)} days`, rnd() < 0.7 ? false : true]);
    }
    if (kind === 2) {
      const [a, b] = x < y ? [x, y] : [y, x];
      await owner(db, `insert into public.kept (a, b, room_id) values ($1, $2, $3) on conflict do nothing`, [a, b, `k${i}`]);
    }
    if (kind === 3) {
      const [a, b] = x < y ? [x, y] : [y, x];
      await owner(db, `insert into public.proposals (a, b, level, state, made_at) values ($1, $2, 3, 'lapsed', now() - $3::interval)`, [a, b, `${Math.floor(rnd() * 120)} seconds`]);
    }
  }
  const all = (await val(`public.engine_histories($1::uuid[], now())`, [people])) as Record<string, Record<string, unknown>>;
  let wrong: unknown = null;
  let compared = 0;
  for (const x of people) {
    for (const y of people) {
      if (x >= y) continue;
      const single = (await val(`public.engine_history($1, $2, now())`, [x, y])) as Record<string, unknown>;
      const key = String(await val(`public.engine_key($1, $2)`, [x, y]));
      // engine_history writes false out loud; engine_histories leaves a pair
      // with nothing out altogether. engine_fit reads both the same way.
      const meaningful = Object.fromEntries(Object.entries(single).filter(([, v]) => v !== false));
      const got = all[key] ?? {};
      const gotMeaningful = Object.fromEntries(Object.entries(got).filter(([, v]) => v !== false));
      compared += 1;
      if (JSON.stringify(meaningful, Object.keys(meaningful).sort()) !== JSON.stringify(gotMeaningful, Object.keys(gotMeaningful).sort()) && !wrong) {
        wrong = { key, single, got };
      }
    }
  }
  ok(`the same for every one of ${compared} pairs, blocks, kept, "not again" and lapsed`, wrong === null, wrong);
  ok('some pairs had something between them', Object.keys(all).length > 5, Object.keys(all).length);
}

/* ---- the matchmaker -------------------------------------------------------- */

section('the matchmaker paces itself');
await clearLobby();
{
  const a = await waiter();
  const b = await waiter();
  await wind();
  ok('the first to ask waits', (await match(a)).state === 'waiting');
  await settle([a, b]);
  await match(b); // counted as here; this run pairs them, or the clock says not yet
  await owner(db, `delete from public.proposals`);
  await owner(db, `update public.engine_clock set paired_at = now()`);
  const soon = await match(a);
  ok('asked again within 1.5 seconds of a run: counted as here, not paired', soon.state === 'waiting' && (await val(`(select count(*)::int from public.proposals)`)) === 0, soon);
  ok('and still in the lobby', (await val(`(select count(*)::int from public.lobby_here where user_id = $1)`, [a])) === 1);
  await owner(db, `update public.engine_clock set paired_at = now() - interval '2 seconds', took_ms = 1000`);
  ok('a run that took a second holds the next one off for three', (await match(a)).state === 'waiting' && (await val(`(select count(*)::int from public.proposals)`)) === 0);
  await owner(db, `update public.engine_clock set paired_at = now() - interval '3100 milliseconds'`);
  const later = await match(a);
  ok('after that, the next ask pairs them', later.state === 'proposed' && later.partner === b, later);
  const took = Number(await val(`(select took_ms from public.engine_clock)`));
  ok('and the run wrote down how long it took', Number.isFinite(took) && took >= 0, took);
  await wind();
  ok('the other saying yes is a room, at once - saying yes never waits on the clock', (await match(b)).state === 'go');
  await owner(db, `update public.engine_clock set paired_at = now()`);
  ok('and the first finds out on their next ask, clock or no clock', (await match(a)).state === 'go');
}

section('a pairing that lapsed is not said yes to');
await clearLobby();
{
  const a = await waiter();
  const b = await waiter();
  await match(a);
  await match(b);
  await settle([a, b]);
  await wind();
  const proposed = await match(a);
  ok('proposed', proposed.state === 'proposed', proposed);
  await owner(db, `update public.proposals set made_at = now() - interval '13 seconds'`);
  await owner(db, `update public.engine_clock set paired_at = now()`);
  const late = await match(b);
  ok('twelve seconds on, the other\'s yes does not make a room', late.state === 'waiting', late);
  ok('and nobody is in a room', (await val(`(select count(*)::int from public.proposals where state = 'on')`)) === 0);
}

section('forty at a time');
await clearLobby();
{
  const crowd: string[] = [];
  for (let i = 0; i < 46; i += 1) crowd.push(await waiter());
  for (const uid of crowd) await match(uid);
  // The order they arrived in: the first six have waited longest.
  for (let i = 0; i < crowd.length; i += 1) {
    await owner(db, `update public.lobby_here set here_since = now() - $2::interval where user_id = $1`, [crowd[i], `${600 - i} seconds`]);
  }
  await owner(db, `delete from public.proposals`);
  await wind();
  const t0 = performance.now();
  await match(crowd[45]);
  const ms = performance.now() - t0;
  const inPairs = (await owner(db, `select a, b from public.proposals where state = 'pending'`)).flatMap((r) => [String(r.a), String(r.b)]);
  ok('everybody who could be was paired, from the forty who waited longest', inPairs.length === 40, inPairs.length);
  ok('and the six who came last wait for the next run', crowd.slice(40).every((u) => !inPairs.includes(u)));
  ok(`one run for forty people took ${ms.toFixed(0)} ms here`, ms < 10_000, ms);
}

/* ---- who is here ------------------------------------------------------------ */

section('rooms_now: who is here, for this reader');
await clearLobby();
{
  const reader = await waiter('the reader');
  const here = await waiter('here now');
  const away = await waiter('went away');
  const blocked = await waiter('blocked');
  const refuser = await waiter('turned the reader away');
  const going = await waiter('on the way into a room');
  const partner = await waiter('their partner');
  for (const uid of [reader, here, away, blocked, refuser, going, partner]) await match(uid);
  await owner(db, `update public.lobby_here set seen_at = now() - interval '2 minutes' where user_id = $1`, [away]);
  await run(reader, 'select public.block_user($1)', [blocked]);
  const key = String(await val(`public.engine_key($1, $2)`, [reader, refuser]));
  await owner(db, `update public.lobby_here set avoid = array[$2] where user_id = $1`, [refuser, key]);
  const [a, b] = going < partner ? [going, partner] : [partner, going];
  await owner(db, `delete from public.proposals`);
  await owner(db, `insert into public.proposals (a, b, level, state, a_ok, b_ok) values ($1, $2, 3, 'on', true, true)`, [a, b]);

  const seen = (await one(reader, 'select public.rooms_now() as r')) as { here: string[]; order: string[] };
  ok('somebody here now is listed', seen.here.includes(here), seen);
  ok('not the reader themself', !seen.here.includes(reader));
  ok('not somebody gone quiet for ninety seconds', !seen.here.includes(away));
  ok('not somebody the reader blocked', !seen.here.includes(blocked));
  ok('not somebody who turned the reader away at a door', !seen.here.includes(refuser));
  ok('not two people already on their way into a room', !seen.here.includes(going) && !seen.here.includes(partner));
  ok('the order is the people here, best for this reader first', seen.order.length === seen.here.length && seen.order.every((id) => seen.here.includes(id)), seen);
  const other = (await one(here, 'select public.rooms_now() as r')) as { here: string[] };
  ok('the person they blocked does not see them either', !(((await one(blocked, 'select public.rooms_now() as r')) as { here: string[] }).here.includes(reader)));
  ok('somebody else still sees the reader', other.here.includes(reader), other);
  const watcher = await person(db);
  const watched = (await one(watcher, 'select public.rooms_now() as r')) as { here: string[] };
  ok('somebody with no room up can read it too', watched.here.includes(here) && watched.here.includes(reader), watched);
  ok('signed out, it refuses', (await refused(run(null, 'select public.rooms_now()'))) !== null);

  ok('lobby_count counts the same people, signed out too', Number(await one(null, 'select public.lobby_count() as r')) === 4, await one(null, 'select public.lobby_count() as r'));

  // The checks before meeting anybody, switched on: somebody unchecked is
  // neither listed nor counted - the rule the doubts table reads by.
  await owner(db, `update public.meeting_rules set checks_required = true`);
  ok('with the checks switched on, nobody unchecked is listed', ((await one(watcher, 'select public.rooms_now() as r')) as { here: string[] }).here.length === 0);
  ok('or counted', Number(await one(null, 'select public.lobby_count() as r')) === 0);
  await owner(db, `update public.meeting_rules set checks_required = false`);
  ok('the site that is live while this runs still gets its Rooms order', Array.isArray(await one(reader, 'select public.rooms_for_me() as r')));
}

/* ---- the day's reading ------------------------------------------------------ */

section("the whole product's day");
{
  const today = `(now() at time zone 'Asia/Kolkata')::date`;
  await owner(db, `delete from public.spend_counts`);
  const filler = await person(db);
  const spender = await person(db);
  const spend = async () => (await one(spender, `select public.spend('read') as r`)) === true;
  await owner(db, `insert into public.spend_counts (day, user_id, what, n) values (${today}, $1, 'assess', 6000)`, [filler]);
  ok('past the old 6,000, people can still read', await spend());
  // The spender's own one counts too.
  await owner(db, `update public.spend_counts set n = $2 - 2 where user_id = $1`, [filler, EVERYONE]);
  ok(`the last one before ${EVERYONE} goes through`, await spend());
  ok(`at ${EVERYONE}, nobody else does - limits.ts and the database agree`, !(await spend()));
}

/* ---- who may call what ------------------------------------------------------ */

section('who may call what');
const somebody = await person(db);
ok('nobody calls engine_histories but the database itself', (await refused(run(somebody, `select public.engine_histories(array[$1::uuid], now())`, [somebody]))) !== null);
ok('nobody reads the matchmaker\'s clock', (await refused(run(somebody, 'select * from public.engine_clock'))) !== null);
ok('signed out, nobody asks the matchmaker', (await refused(run(null, 'select public.match_me()'))) !== null);
const openHelpers = await owner(db, `
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.proname like 'engine\\_%'
     and not p.prosecdef
     and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`);
ok('none of the engine\'s arithmetic can be called from outside', openHelpers.length === 0, openHelpers);
const pairs = await refused(run(null, `select public.engine_pair_up('[]'::jsonb, '{}'::jsonb, 0)`));
ok('signed out, nobody runs the pairing by hand', pairs !== null && /permission denied/i.test(pairs), pairs);
const noPath = await owner(db, `
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) c where c like 'search_path=%')`);
ok('every function still has a fixed search path', noPath.length === 0, noPath);

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
