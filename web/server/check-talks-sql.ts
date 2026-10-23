/**
 * talks.sql, EXECUTED on real Postgres (PGlite) before he runs it.
 *
 *   node server/check-talks-sql.ts
 *
 * A conversation with Xorics is the most private thing the product keeps:
 * somebody talking about a bad contest, or about not being able to go on.
 * So: only its owner reads, changes or deletes it; a signed-out visitor is
 * refused outright; nobody can file one under somebody else; and deleting the
 * account takes every one with it.
 */

import { as, boot, owner, person, refused, sqlFile } from './sql-harness.ts';

let failures = 0;
function ok(name: string, pass: boolean, detail?: unknown) {
  if (!pass) failures += 1;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || detail === undefined ? '' : `  (${JSON.stringify(detail).slice(0, 400)})`}`);
}

const db = await boot('scale.sql');
await db.exec(sqlFile('talks.sql'));
// And again: it must be safe to run twice.
await db.exec(sqlFile('talks.sql'));
ok('runs after the whole chain, twice', true);

const a = await person(db);
const b = await person(db);
const run = (uid: string | null, sql: string, params: unknown[] = []) => as(db, uid, (q) => q(sql, params));

const id = '0b9c3a52-5d0e-4d5f-9b1c-3a6f1e7d2c11';
const lines = JSON.stringify([
  { who: 'xo', text: 'Hey! What’s on your mind?', at: 0 },
  { who: 'you', text: 'Why do the fast and slow pointers meet?', at: 1200 },
]);

console.log('\nkeeping one');
await run(a, `insert into public.talks (id, title, summary, source, voice, lines, seconds) values ($1, 'Why Floyd’s pointers meet', 'Talked it through.', 'stuck', 'Sulafat', $2::jsonb, 95)`, [id, lines]);
const mine = await run(a, 'select id, owner, title, jsonb_array_length(lines) as n from public.talks');
ok('the owner reads it back', mine.length === 1 && mine[0].owner === a && Number(mine[0].n) === 2, mine);
ok('owner is filled in from who is signed in', mine[0]?.owner === a);

console.log('\nnobody else');
ok('another account reads nothing', (await run(b, 'select id from public.talks')).length === 0);
ok('a signed-out visitor is refused outright', (await refused(run(null, 'select id from public.talks'))) !== null);
ok(
  'a signed-out visitor cannot add one',
  (await refused(run(null, `insert into public.talks (id, owner) values (gen_random_uuid(), $1)`, [a]))) !== null,
);
ok(
  'nobody can file one under somebody else',
  (await refused(run(b, `insert into public.talks (id, owner) values (gen_random_uuid(), $1)`, [a]))) !== null,
);
await run(b, `update public.talks set title = 'mine now' where id = $1`, [id]);
ok('another account cannot change it', (await owner(db, 'select title from public.talks where id = $1', [id]))[0].title === 'Why Floyd’s pointers meet');
await run(b, `delete from public.talks where id = $1`, [id]);
ok('another account cannot delete it', (await owner(db, 'select count(*)::int as n from public.talks')).at(0)?.n === 1);
ok(
  'nor hand it to themselves',
  (await refused(run(a, `update public.talks set owner = $2 where id = $1`, [id, b]))) !== null,
);

console.log('\nwhat it will not hold');
ok(
  'an unknown way in is refused',
  (await refused(run(a, `insert into public.talks (id, source) values (gen_random_uuid(), 'spam')`))) !== null,
);
ok(
  'lines must be a list',
  (await refused(run(a, `insert into public.talks (id, lines) values (gen_random_uuid(), '{"a":1}'::jsonb)`))) !== null,
);
ok(
  'a title is short',
  (await refused(run(a, `insert into public.talks (id, title) values (gen_random_uuid(), repeat('x', 200))`))) !== null,
);

console.log('\nthe owner changes and deletes');
await run(a, `update public.talks set summary = 'It clicked.', updated_at = now() where id = $1`, [id]);
ok('the owner can change it', (await run(a, 'select summary from public.talks'))[0]?.summary === 'It clicked.');
await run(a, `insert into public.talks (id) values (gen_random_uuid())`);
await run(a, `delete from public.talks where id = $1`, [id]);
ok('the owner can delete one', (await run(a, 'select id from public.talks')).length === 1);

console.log('\nleaving');
await owner(db, 'delete from auth.users where id = $1', [a]);
ok('deleting the account deletes every conversation', (await owner(db, 'select count(*)::int as n from public.talks')).at(0)?.n === 0);

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
