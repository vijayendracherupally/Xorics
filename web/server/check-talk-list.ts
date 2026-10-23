/**
 * Conversations as a list somebody uses every day (src/lib/talk-list.ts).
 *
 *   node server/check-talk-list.ts
 */

import {
  agoOf,
  asText,
  cleanTitle,
  dayOf,
  filtered,
  grouped,
  kindsIn,
  lengthOf,
  matches,
  rhythm,
  stamp,
  stillOpen,
  type Kept,
} from '../src/lib/talk-list.ts';

let failures = 0;
function ok(name: string, pass: boolean, detail?: unknown) {
  if (!pass) failures += 1;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || detail === undefined ? '' : `  (${JSON.stringify(detail).slice(0, 300)})`}`);
}

// 23 Oct 2026, 9pm in India.
const NOW = Date.parse('2026-10-23T15:30:00Z');
const H = 3600_000;
const D = 24 * H;
const at = (ms: number) => new Date(NOW - ms).toISOString();
function talk(id: string, ago: number, o: Partial<Kept> = {}): Kept {
  return { id, startedAt: at(ago), title: null, summary: null, open: null, source: 'open', seconds: 300, lines: [], ...o };
}

console.log('\nwhen');
{
  ok('8pm and 11pm in India are one day', dayOf('2026-10-23T14:30:00Z') === dayOf('2026-10-23T17:59:00Z'));
  ok('00:30 in India is the next day, though it is still the 22nd in London', dayOf('2026-10-22T19:00:00Z') === dayOf('2026-10-23T05:00:00Z'));
  const g = grouped([talk('old', 40 * D), talk('t', 2 * H), talk('y', 22 * H), talk('w', 3 * D), talk('m', 12 * D)], NOW);
  ok('grouped today, yesterday, this week, this month, earlier', g.map((x) => x.key).join() === 'today,yesterday,week,month,earlier', g.map((x) => x.key));
  ok('empty groups are left out', grouped([talk('t', H)], NOW).length === 1);
  const two = grouped([talk('a', 5 * H), talk('b', H)], NOW)[0].talks.map((t) => t.id);
  ok('newest first inside a group', two.join() === 'b,a', two);
  ok('"Just now"', agoOf(at(20_000), NOW) === 'Just now');
  ok('"12 min ago"', agoOf(at(12 * 60_000), NOW) === '12 min ago');
  ok('"3 h ago" the same day', agoOf(at(3 * H), NOW) === '3 h ago');
  ok('"Yesterday"', agoOf(at(22 * H), NOW) === 'Yesterday');
  ok('"3 days ago"', agoOf(at(3 * D), NOW) === '3 days ago');
  ok('a date after a week', /\d+ \w+/.test(agoOf(at(20 * D), NOW)), agoOf(at(20 * D), NOW));
  ok('lengths: under a minute, 12 min, 1 h 5 min', lengthOf(40) === 'Under a minute' && lengthOf(720) === '12 min' && lengthOf(3900) === '1 h 5 min');
  ok('a line at 75s is 1:15', stamp(75_000) === '1:15');
}

console.log('\nfind');
{
  const t = talk('f', H, {
    title: 'Floyd’s cycle, finally',
    summary: 'Why the fast and slow pointers meet.',
    open: 'Where the cycle starts',
    source: 'solved',
    lines: [{ who: 'you', text: 'I used a hashmap at first', at: 0 }],
  });
  ok('finds a word in the title, ignoring the apostrophe', matches(t, 'floyds'));
  ok('finds words from different places', matches(t, 'pointers hashmap'));
  ok('every word must be there', !matches(t, 'pointers heap'));
  ok('case and punctuation do not matter', matches(t, 'FAST, slow!'));
  ok('the kind is searchable', matches(t, 'solved'));
  ok('an empty search finds everything', matches(t, '   '));
  const list = [t, talk('s', 2 * H, { source: 'stuck', title: 'DP' }), talk('d', 3 * H, { source: 'day', open: 'B' })];
  ok('"still open" filter', filtered(list, 'open', '').map((x) => x.id).join() === 'f,d');
  ok('a kind filter', filtered(list, 'stuck', '').map((x) => x.id).join() === 's');
  ok('filter and search together', filtered(list, 'open', 'cycle').map((x) => x.id).join() === 'f');
  ok('kinds offered are only the ones used', kindsIn(list).length === 3 && !kindsIn(list).includes('learn'));
  ok('still open, newest first', stillOpen(list).map((x) => x.id).join() === 'f,d');
}

console.log('\ntheir week');
{
  const r = rhythm([talk('a', H, { seconds: 600 }), talk('b', 2 * H, { seconds: 300 }), talk('c', 3 * D, { seconds: 1200 }), talk('old', 10 * D)], NOW);
  ok('seven days, oldest first, today last', r.days.length === 7 && r.days[6].today && !r.days[0].today);
  ok('today: two conversations, 15 minutes', r.days[6].count === 2 && r.days[6].minutes === 15, r.days[6]);
  ok('three days ago: 20 minutes', r.days[3].minutes === 20, r.days[3]);
  ok('older than the week is not counted', r.count === 3 && r.minutes === 35, r);
  ok('days talked', r.daysTalked === 2);
  ok('23 Oct 2026 is a Friday', r.days[6].label === 'Fri', r.days[6].label);
}

console.log('\nkeeping');
{
  const t = talk('x', H, { summary: 'A note.', open: 'Still this', lines: [{ who: 'xo', text: 'Hey!', at: 0 }, { who: 'you', text: 'Hi', at: 4000 }] });
  const txt = asText(t, 'A title');
  ok('copied out: title, note, open, then every line with its time', txt.startsWith('A title\nA note.\nStill open: Still this\n\nXorics (0:00): Hey!\nYou (0:04): Hi'), txt);
  ok('a title is one line', cleanTitle('  Why   mid\nworks ') === 'Why mid works');
  ok('an empty title is refused', cleanTitle(' ') === null);
  ok('a long title is cut', (cleanTitle('x'.repeat(300)) ?? '').length === 120);
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
