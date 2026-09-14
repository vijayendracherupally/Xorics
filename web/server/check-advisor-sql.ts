/**
 * advisor.sql, EXECUTED - what Supabase's advisor found on 14 September.
 *
 *     node server/check-advisor-sql.ts
 *
 * Three databases, all real Postgres (PGlite, the same harness):
 *   LIVE   the files exactly as he ran them (git LIVE_AT), then advisor.sql -
 *          what his project becomes when he pastes it;
 *   FRESH  the files as they are now, then advisor.sql;
 *   BARE   the files as they are now, without it.
 * All three must be the same - every function's definition and who may call
 * it, every view, every column anybody may read. That is what makes
 * advisor.sql exactly the difference, and nothing else.
 *
 * Then, on FRESH, what it is for: nobody reads who wrote a write-up, the shelf
 * still carries account age, posting still works and still stops at three a
 * day, and the advisor's real rows are gone.
 */

import { execFileSync } from 'node:child_process';
import { as, boot, owner, person, refused, sqlFile, type Db } from './sql-harness.ts';

/** The last commit before these fixes. Every SQL file in it is what he ran. */
const LIVE_AT = 'fb3fe1b';

let failures = 0;
function check(label: string, condition: boolean, detail?: unknown) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || detail === undefined ? '' : ` — ${JSON.stringify(detail).slice(0, 2000)}`}`);
}

const atLive = (name: string) =>
  name === 'advisor.sql'
    ? sqlFile(name)
    : execFileSync('git', ['show', `${LIVE_AT}:web/supabase/${name}`], { encoding: 'utf8' });

type Shape = Record<string, string>;

/** Everything the advisor looks at, as one map: functions, views, who reads what. */
async function shape(db: Db): Promise<Shape> {
  const out: Shape = {};
  const take = (rows: Record<string, unknown>[]) => {
    for (const r of rows) out[String(r.k)] = String(r.v);
  };
  take(await owner(db, `
    select 'fn ' || p.proname || '(' || oidvectortypes(p.proargtypes) || ')' as k,
           pg_get_functiondef(p.oid)
             || ' anon=' || has_function_privilege('anon', p.oid, 'execute')
             || ' authed=' || has_function_privilege('authenticated', p.oid, 'execute') as v
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'`));
  take(await owner(db, `
    select 'view ' || c.relname as k,
           pg_get_viewdef(c.oid) || ' ' || coalesce(c.reloptions::text, '') as v
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'v'`));
  take(await owner(db, `
    select 'column ' || c.relname || '.' || a.attname as k,
           'anon=' || has_column_privilege('anon', c.oid, a.attnum, 'select')
             || ' authed=' || has_column_privilege('authenticated', c.oid, a.attnum, 'select') as v
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'v')`));
  take(await owner(db, `
    select 'table ' || c.relname as k,
           string_agg(r || ':' || pr || '=' || has_table_privilege(r, c.oid, pr), ' ' order by r, pr) as v
      from pg_class c join pg_namespace n on n.oid = c.relnamespace,
           unnest(array['anon', 'authenticated']) r,
           unnest(array['select', 'insert', 'update', 'delete']) pr
     where n.nspname = 'public' and c.relkind in ('r', 'v')
     group by c.relname`));
  return out;
}

function differ(a: Shape, b: Shape): string[] {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();
}

/* ---- 1. exactly the difference ------------------------------------------ */

console.log('\nwhat it changes');

const before = await boot('launch.sql', atLive);
check(
  'before it, anybody signed out could read who wrote a write-up (what the live probe found)',
  (await refused(as(before, null, (q) => q('select author from public.writeups')))) === null,
);

const live = await boot('advisor.sql', atLive);
check('it runs on his project as it is', true);
check('and runs a second time', (await refused(live.exec(sqlFile('advisor.sql')))) === null);

const fresh = await boot('advisor.sql');
const bare = await boot('launch.sql');
const [L, F, B] = [await shape(live), await shape(fresh), await shape(bare)];
const lf = differ(L, F);
check('his project after it = the files as they now are', lf.length === 0, lf.slice(0, 12));
const bf = differ(B, F);
check('and it changes nothing on a project built from them', bf.length === 0, bf.slice(0, 12));

/* ---- 2. who wrote it ----------------------------------------------------- */

console.log('\nwrite-ups');

const A = await person(fresh);
const Z = await person(fresh);
const round = JSON.stringify([{ what: 'technical', howLong: 'an hour', said: 'A graph problem dressed up as a grid.' }]);
const post = (uid: string, company: string, returning = '') =>
  as(fresh, uid, (q) => q(
    `insert into public.writeups (id, author, company, rounds, advice)
     values (gen_random_uuid(), $1, $2, $3::jsonb, 'Say the approach before you type.') ${returning}`,
    [uid, company, round],
  ));

check('a write-up posts without asking for anything back (what the site now does)', (await refused(post(A, 'Hyland'))) === null);
check('or with only its id back', (await refused(post(A, 'Zoho', 'returning id'))) === null);
check(
  'but never with the whole row back - it would carry the author',
  (await refused(post(Z, 'Infosys', 'returning *')))?.includes('permission denied') ?? false,
);
check('a third in a day is fine', (await refused(post(A, 'TCS'))) === null);
check(
  'a fourth is not - three a day still counts, without reading author',
  (await refused(post(A, 'Wipro')))?.includes('writeup:too-many') ?? false,
);

const whoWrote = (uid: string | null) => refused(as(fresh, uid, (q) => q('select author from public.writeups')));
check('signed out, nobody reads who wrote one', (await whoWrote(null))?.includes('permission denied') ?? false);
check('signed in, nobody else either', (await whoWrote(Z))?.includes('permission denied') ?? false);
check('not even its writer', (await whoWrote(A))?.includes('permission denied') ?? false);
check(
  'nor why one was taken down',
  (await refused(as(fresh, null, (q) => q('select hidden_why, hidden_at, reviewed_at from public.writeups'))))?.includes('permission denied') ?? false,
);
check(
  'the public columns still read from the table',
  (await refused(as(fresh, null, (q) => q('select id, company, rounds, created_at from public.writeups')))) === null,
);

const shelf = await as(fresh, null, (q) => q('select * from public.writeups_public order by created_at'));
check('the shelf reads signed out', shelf.length === 3, shelf.length);
check(
  'with account age and how many from that account',
  shelf.every((r) => typeof r.author_days === 'number' && Number(r.author_writeups) === 3),
  shelf.map((r) => [r.author_days, r.author_writeups]),
);
check('and nothing that names the account', !Object.keys(shelf[0] ?? {}).some((k) => k === 'author' || k.startsWith('hidden')));

const [hide, keep] = [String(shelf[0].id), String(shelf[1].id)];
await owner(fresh, 'update public.writeups set hidden = true where id = $1', [hide]);
const count = async () =>
  Number((await as(fresh, null, (q) => q('select count(*) as n from public.writeups_public')))[0].n);
check('a hidden one leaves the shelf', (await count()) === 2);
const about = await as(fresh, null, (q) => q('select * from public.writeup_about($1)', [hide]));
check('and nothing is said about its account', about.length === 1 && about[0].author_days === null, about);

check(
  'its writer can still change one',
  (await refused(as(fresh, A, (q) => q(`update public.writeups set advice = 'Practise out loud.' where id = $1`, [keep])))) === null,
);
check(
  'but not hide it',
  (await refused(as(fresh, A, (q) => q('update public.writeups set hidden = true where id = $1', [keep]))))?.includes('writeup:not-yours') ?? false,
);
check(
  'nobody else can change it',
  (await as(fresh, Z, (q) => q(`update public.writeups set advice = 'x' where id = $1 returning id`, [keep]))).length === 0,
);
check(
  'nobody else can delete it',
  (await as(fresh, Z, (q) => q('delete from public.writeups where id = $1 returning id', [keep]))).length === 0,
);
check(
  'its writer can',
  (await as(fresh, A, (q) => q('delete from public.writeups where id = $1 returning id', [keep]))).length === 1,
);

/* ---- 3. the advisor's rows ----------------------------------------------- */

console.log("\nthe advisor's rows");

const names = async (sql: string) => (await owner(fresh, sql)).map((r) => String(r.proname ?? r.relname));

const noPath = await names(`
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) c where c like 'search_path=%')`);
check('no function without a fixed search path (lint 0011)', noPath.length === 0, noPath);

const ownerViews = await names(`
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('v', 'm')
     and not coalesce(array_to_string(c.reloptions, ',') ~ 'security_invoker=(on|true)', false)`);
check('no view runs as its owner (lint 0010, CRITICAL)', ownerViews.length === 0, ownerViews);

const authViews = await names(`
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('v', 'm') and pg_get_viewdef(c.oid) ~* 'auth\\.users'`);
check('no view reads auth.users (lint 0002, CRITICAL)', authViews.length === 0, authViews);

const open = await names(`
  select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
   order by 1`);
check(
  'signed out may call only the four meant to be open (admin.sql adds the /stats three)',
  JSON.stringify(open) === JSON.stringify(['decide_writeup', 'reset_with_code', 'writeup_about', 'writeups_waiting']),
  open,
);

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
