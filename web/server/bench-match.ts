// Scratch benchmark (not a suite): what one match_me call costs with N waiting.
import { as, boot, owner, person } from './sql-harness.ts';
const AREAS = ['dp', 'graphs', 'trees', 'arrays', 'strings', 'recursion'];
const file = process.argv[2] ?? 'checks.sql';
const scaled = file === 'scale.sql';
for (const n of [10, 40, 80, 200]) {
  if (!scaled && n > 80) break;
  const db = await boot(file);
  const ids: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const uid = await person(db);
    const id = await as(db, uid, (q) => q(`insert into public.doubts (user_id, said) values ($1, $2) returning id`, [uid, 'why does the window move'])).then((r) => r[0].id as string);
    await as(db, uid, (q) => q(`select public.file_doubt($1, $2, 'medium', 'why')`, [id, AREAS[i % AREAS.length]]));
    ids.push(uid);
  }
  for (const uid of ids) await as(db, uid, (q) => q(`select public.match_me() as r`));
  await owner(db, `delete from public.proposals`);
  const time = async (fn: () => Promise<unknown>, rounds: number) => {
    const t0 = performance.now();
    for (let i = 0; i < rounds; i += 1) await fn();
    return (performance.now() - t0) / rounds;
  };
  let k = 0;
  const cheap = await time(() => as(db, ids[k++ % n], (q) => q(`select public.match_me() as r`)), 10);
  // A full pairing run each time: the clock reset and nobody paired yet.
  const full = scaled
    ? await time(async () => {
        await owner(db, `update public.engine_clock set paired_at = 'epoch'`);
        await owner(db, `delete from public.proposals`);
        await as(db, ids[k++ % n], (q) => q(`select public.match_me() as r`));
      }, 5)
    : cheap;
  const rooms = await time(() => as(db, ids[k++ % n], (q) => q(`select public.${scaled ? 'rooms_now' : 'rooms_for_me'}() as r`)), 5);
  const count = scaled ? await time(() => as(db, null, (q) => q(`select public.lobby_count() as r`)), 5) : 0;
  console.log(`N=${n}: match_me ${cheap.toFixed(1)} ms (a pairing run ${full.toFixed(1)} ms), rooms ${rooms.toFixed(1)} ms, count ${count.toFixed(1)} ms`);
  await db.close();
}
