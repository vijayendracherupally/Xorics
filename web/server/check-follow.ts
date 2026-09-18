/**
 * No doubt left hanging - what is held, for how long, and the one reminder.
 *
 *     node server/check-follow.ts
 *
 * His promise, 18 September 2026: a doubt a room did not solve is kept until it
 * is - re-asked, answered, or a reality check - and it stays on Home with ONE
 * reminder the next morning. The rules that matter most are the ones that stop
 * it becoming a guilt counter: at most three, one reminder each, never after
 * four days, and a doubt let go on one device stays gone on the other.
 */

import {
  AFTER_MAX,
  MOST,
  REMIND_WITHIN_MS,
  SAID_MAX,
  cleanLeans,
  cleanList,
  drop,
  due,
  keep,
  keyOf,
  markReminded,
  morningAfter,
  newer,
  sameWords,
  withLeans,
  type Open,
} from '../src/lib/follow.ts';

let failed = 0;
function ok(name: string, pass: boolean, detail?: string) {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || !detail ? '' : ` — ${detail}`}`);
  if (!pass) failed += 1;
}
function section(name: string) {
  console.log(`\n${name}`);
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// A fixed evening, local time: 11pm on a Tuesday.
const NIGHT = new Date(2026, 8, 15, 23, 0, 0, 0).getTime();
const d = (said: string, id: string | null = null, asks: string[] = []) => ({ id, said, asks });

section('holding a doubt');
{
  const one = keep([], d('why does the window shrink from the left', 'row-1', ['sliding window left side']), NIGHT);
  ok('one room not solving it holds it', one.length === 1 && one[0].id === 'row-1');
  ok('its reminder is the next morning, not twenty-four hours later', one[0].remindAt === morningAfter(NIGHT));
  ok('and has not gone yet', !one[0].reminded);
  ok('nothing about what it builds on is assumed', one[0].leans === null);

  const again = keep(one, d('why does the window shrink from the left', 'row-1'), NIGHT + HOUR);
  ok('the same row again replaces, never duplicates', again.length === 1 && again[0].at === NIGHT + HOUR);

  const backUp = keep(one, d('Why does the window   shrink from the left', 'row-2'), NIGHT + 2 * HOUR);
  ok('put back up it gets a new row - the same words still replace', backUp.length === 1 && backUp[0].id === 'row-2');

  const byCode = keep([], d('a room by code, never posted', null), NIGHT);
  ok('one never posted is held by its words', byCode.length === 1 && keyOf(byCode[0]).startsWith('said:'));

  ok('empty words hold nothing', keep([], d('   ', 'row-9'), NIGHT).length === 0);

  let many: Open[] = [];
  for (let i = 0; i < 5; i += 1) many = keep(many, d(`doubt number ${i}`, `row-${i}`), NIGHT + i * HOUR);
  ok(`at most ${MOST} - a backlog is a guilt counter`, many.length === MOST);
  ok('newest first, and the oldest is what drops off', many[0].id === 'row-4' && !many.some((o) => o.id === 'row-0'));

  const long = keep([], { ...d('x'.repeat(5000), 'row-l'), after: 'y'.repeat(5000) }, NIGHT);
  ok('their words travel cut to a card', long[0].said.length === SAID_MAX);
  ok('and what they said after, likewise', long[0].after.length === AFTER_MAX);

  const gone = drop(many, keyOf(many[1]));
  ok('solved or let go, it is no longer held', gone.length === MOST - 1 && !gone.some((o) => o.id === many[1].id));
}

section('the one reminder');
{
  const held = keep([], d('knapsack table two dimensions', 'row-k'), NIGHT);
  ok('nothing is due that night', due(held, NIGHT + HOUR) === null);
  const morning = morningAfter(NIGHT);
  ok('it is due in the morning', due(held, morning)?.id === 'row-k');
  const once = markReminded(held, keyOf(held[0]));
  ok('once it has gone it never goes again', due(once, morning + DAY) === null);
  ok('four days on it is not sent even if it never went - a reminder that late is a reproach', due(held, NIGHT + REMIND_WITHIN_MS + HOUR) === null);
  ok('but the doubt itself is still held', held.length === 1);
}

section('what the morning is');
{
  ok('11pm -> 7am the next day', new Date(morningAfter(NIGHT)).getDate() === 16 && new Date(morningAfter(NIGHT)).getHours() === 7);
  const fourAm = new Date(2026, 8, 16, 4, 0, 0, 0).getTime();
  ok('4am -> not 7am the same day (under six hours), the day after', new Date(morningAfter(fourAm)).getDate() === 17);
  const afternoon = new Date(2026, 8, 16, 16, 0, 0, 0).getTime();
  ok('4pm -> 7am tomorrow', new Date(morningAfter(afternoon)).getDate() === 17);
}

section('what it builds on - the reality check');
{
  ok('a gap with nothing named is no gap', cleanLeans({ on: [], gap: true })?.gap === false);
  ok('three at most, trimmed, no duplicates', JSON.stringify(cleanLeans({ on: ['Recursion.', 'Recursion', ' Sorting ', 'Hashing', 'Graphs'], gap: true })?.on) === '["Recursion","Sorting","Hashing"]');
  {
    const long = cleanLeans({ on: ['Hash map for the last seen index of every character in the window'], gap: true })?.on[0] ?? '';
    ok('an overlong name is shortened at a word, never cut through one', long.length <= 48 && /\w$/.test(long) && !/charact$/.test(long), long);
  }
  ok('nothing at all is null', cleanLeans(null) === null && cleanLeans('recursion') === null);
  const held = keep([], d('dp on trees', 'row-t'), NIGHT);
  const found = withLeans(held, keyOf(held[0]), { on: ['Recursion'], gap: true });
  ok('what the check found is kept with the doubt', found[0].leans?.gap === true);
  const again = keep(found, d('dp on trees', 'row-t'), NIGHT + DAY);
  ok('and is not asked again for the same words', again[0].leans?.gap === true);
}

section('storage and two devices');
{
  const good = keep([], d('binary search on answer', 'row-b', ['binary search on the answer']), NIGHT);
  ok('a list survives a round trip', JSON.stringify(cleanList(JSON.parse(JSON.stringify(good)))) === JSON.stringify(good));
  ok('garbage is an empty list', cleanList('nope').length === 0 && cleanList([1, null, {}]).length === 0);
  ok('a half entry is dropped, not repaired', cleanList([{ said: 'no time' }]).length === 0);
  ok(
    'duplicates collapse',
    cleanList([...good, ...good]).length === 1,
  );
  const phone = { list: good, changed: NIGHT + DAY };
  const laptop = { list: [], changed: NIGHT + 2 * DAY };
  ok('let go on the laptop later, it stays gone when the phone syncs', newer(phone, laptop).list.length === 0);
  ok('and the other way round, the later one wins whole', newer(laptop, { list: good, changed: NIGHT + 3 * DAY }).list.length === 1);
  ok('nothing on either side is nothing', newer(null, null).list.length === 0);
  ok('the same words however spaced are the same doubt', sameWords('why  does it\nwork', 'Why does it work'));
}

console.log(failed === 0 ? '\nall passed' : `\n${failed} FAILED`);
process.exitCode = failed === 0 ? 0 : 1;
