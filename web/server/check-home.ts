/**
 * Home's scene (src/lib/home-scene.ts): what Xorics says first, and what you
 * could say back. His 24 Oct note: a newcomer on a blank Home "never knew
 * what happens in the platform".
 */

import { AWAY_DAYS, dayOf, SAY, sayLines, xoLine, type SceneCtx } from '../src/lib/home-scene.ts';

let failed = 0;
function ok(name: string, cond: boolean, detail?: unknown) {
  if (cond) console.log(`  ok    ${name}`);
  else {
    failed++;
    console.log(`  FAIL  ${name}${detail === undefined ? '' : `  ->  ${JSON.stringify(detail)}`}`);
  }
}

const base: SceneCtx = { name: 'Asha', hour: 19, talks: 4, leftOpen: null, daysAway: 0, room: null };

console.log('what Xorics says first');
{
  const first = xoLine({ ...base, talks: 0, leftOpen: { id: 'x', open: 'y' }, room: { said: 'z', asks: [] } });
  ok('the first time, it says who it is and that it talks', /I'm Xorics/.test(first.text) && /out loud/.test(first.text), first);
  ok('the first time, by name', first.text.startsWith('Hey Asha!'));
  ok('the first time comes before everything else', !first.pick && !first.room);
  const room = xoLine({ ...base, room: { said: 'why do pointers meet', asks: [] }, leftOpen: { id: 'x', open: 'y' } });
  ok('their room up: offers to think it through while they wait', room.room === true && /while you wait/.test(room.text));
  const open = xoLine({ ...base, leftOpen: { id: 't1', open: 'Where the cycle actually starts.' } });
  ok('something left open: offers to pick it up', open.pick === 't1' && /stopped at where the cycle actually starts\. Want/.test(open.text), open.text);
  const long = xoLine({ ...base, leftOpen: { id: 't1', open: 'x'.repeat(200) } });
  ok('a long open item is cut', long.text.length < 140 && long.text.includes('…'));
  const away = xoLine({ ...base, daysAway: AWAY_DAYS + 2 });
  ok('back after days: says how long', /It's been 5 days/.test(away.text), away.text);
  ok('one missed day is not news', !/It's been/.test(xoLine({ ...base, daysAway: 1 }).text));
  ok('late at night', /Up late/.test(xoLine({ ...base, hour: 2 }).text));
  ok('morning', /Morning/.test(xoLine({ ...base, hour: 9 }).text));
  ok('evening', /Evening/.test(xoLine({ ...base, hour: 19 }).text));
  ok('no name: still a greeting', xoLine({ ...base, name: '', talks: 0 }).text.startsWith('Hey! I'));
}

console.log('\nwhat you could say');
{
  const today = dayOf(Date.parse('2026-10-24T14:30:00Z'));
  const a = sayLines(today);
  ok('three lines', a.length === 3 && a.every(Boolean), a);
  ok('the same all day', JSON.stringify(sayLines(today)) === JSON.stringify(a));
  ok('three different kinds', new Set(a.map((l) => Object.entries(SAY).find(([, v]) => v.includes(l))?.[0])).size === 3, a);
  const b = sayLines(today, 1);
  ok('a shuffle changes them', JSON.stringify(b) !== JSON.stringify(a), [a, b]);
  ok('another day changes them', JSON.stringify(sayLines(today + 1)) !== JSON.stringify(a));
  const all = Object.values(SAY).flat();
  ok('every line fits a bubble', all.every((l) => l.length <= 56), all.filter((l) => l.length > 56));
  ok('never interview or placement prep', all.every((l) => !/interview|placement|offer|company/i.test(l)));
  ok('never one language', all.every((l) => !/\b(c\+\+|java|python|javascript)\b/i.test(l)));
  let every = true;
  for (let d = 0; d < 40; d++) for (let t = 0; t < 8; t++) if (new Set(sayLines(d, t)).size !== 3) every = false;
  ok('never the same line twice at once', every);
  ok('India’s midnight turns the day', dayOf(Date.parse('2026-10-24T18:29:00Z')) !== dayOf(Date.parse('2026-10-24T18:31:00Z')));
}

console.log('the three questions, until answered (27 Oct)');
{
  const fresh = xoLine({ ...base, talks: 0, untold: true });
  ok('a newcomer is told three quick questions come first', /I'm Xorics/.test(fresh.text) && /Three quick questions first/.test(fresh.text), fresh);
  const later = xoLine({ ...base, untold: true, leftOpen: { id: 'x', open: 'y' } });
  ok('still untold: asked before anything left open', /Three quick questions before anything else/.test(later.text) && !later.pick, later);
  const room = xoLine({ ...base, untold: true, room: { said: 'z', asks: [] } });
  ok('a room up still comes first', Boolean(room.room), room);
  ok('told: never mentioned', !/quick questions/.test(xoLine({ ...base, untold: false }).text));
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
if (failed) process.exit(1);
