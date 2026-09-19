/**
 * A spoken check at the right moment - the limits code keeps, and what may be
 * put in front of somebody.
 *
 *     node server/check-checkin.ts
 *
 * His rule, 19 September 2026: WHEN a check happens is the AI engine's call,
 * not a number in the code. So what this pins is everything that is NOT the
 * engine's call: how often it may be asked at all, the quiet after a check or
 * a "not now", that nobody is asked about with nothing to go on, and that
 * nothing a model writes reaches a screen unchecked - no verdicts, no empty
 * praise, quotes that are really theirs, and an ending that always teaches.
 */

import {
  AFTER_DONE_MS,
  AFTER_NOT_NOW_MS,
  ASK_AFTER_SOLVED_MS,
  ASK_EVERY_MS,
  DONE_CAP,
  NONE,
  OFFER_LIFE_MS,
  asked,
  cleanCheckin,
  cleanPicked,
  cleanWrap,
  describe,
  finished,
  known,
  live,
  mayAsk,
  newer,
  notNow,
  offered,
  type Person,
} from '../src/lib/checkin.ts';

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
const T = Date.UTC(2026, 8, 19, 12);

const GOOD_PICK = {
  offer: true,
  classic: 'Longest substring without repeating characters',
  level: 'medium',
  name: 'the longest calm stretch',
  idea: 'Sliding window (two pointers)',
  statement:
    'A day of temperature readings. Find the longest run of readings where no two are the same. You may not reorder anything.',
  crux: 'the run is a window whose left end only ever moves forwards',
  ask: ['What would you keep track of as you move along?', 'When does the left end have to move?', 'How far does it move?'],
  hook: 'You cracked a doubt about overlapping meetings yesterday. This one looks different on the surface.',
};

section('the limits - never the decision');
{
  ok('nobody we know nothing about is asked about', !mayAsk(NONE, T, 0, 'home'));
  ok('somebody with one doubt may be', mayAsk(NONE, T, 1, 'home'));
  const justAsked = asked(NONE, T);
  ok('asked once from Home, not again the same day', !mayAsk(justAsked, T + 3 * HOUR, 5, 'home'));
  ok('but again after the gap', mayAsk(justAsked, T + ASK_EVERY_MS, 5, 'home'));
  ok('a solved doubt is a moment sooner than Home', mayAsk(justAsked, T + ASK_AFTER_SOLVED_MS, 5, 'solved'));
  ok('but not two solved doubts minutes apart', !mayAsk(justAsked, T + 10 * 60 * 1000, 5, 'solved'));
  const picked = cleanPicked(GOOD_PICK, 'pk-1', T);
  ok('the example problem is accepted', picked !== null);
  if (picked) {
    const waiting = offered(NONE, picked, T);
    ok('an offer waiting is live', live(waiting, T + DAY)?.id === 'pk-1');
    ok('nobody is asked again while one is waiting', !mayAsk(waiting, T + 2 * DAY, 5, 'home'));
    ok('an offer nobody took goes stale', live(waiting, T + OFFER_LIFE_MS + 1) === null);
    const declined = notNow(waiting, T + HOUR);
    ok('not now takes it away', live(declined, T + 2 * HOUR) === null);
    ok('and nothing new comes for a while', !mayAsk(declined, T + AFTER_NOT_NOW_MS - HOUR, 5, 'solved'));
    ok('then it may again', mayAsk(declined, T + HOUR + AFTER_NOT_NOW_MS, 5, 'home'));
    const done = finished(waiting, 'Sliding window', T + HOUR);
    ok('finishing takes the offer away', live(done, T + 2 * HOUR) === null);
    ok('three quiet days after a check, even for a solved doubt', !mayAsk(done, T + HOUR + AFTER_DONE_MS - HOUR, 5, 'solved'));
    ok('then it may again', mayAsk(done, T + HOUR + AFTER_DONE_MS, 5, 'home'));
    ok('the idea is remembered so it is not repeated', done.done.includes('Sliding window'));
    const twice = finished(finished(done, 'sliding window', T + 5 * DAY), 'Prefix sums', T + 9 * DAY);
    ok('an idea is kept once, whatever its case', twice.done.filter((d) => d.toLowerCase() === 'sliding window').length === 1);
    let many = NONE;
    for (let i = 0; i < DONE_CAP + 10; i += 1) many = finished(many, `Idea ${i}`, T + i);
    ok('the covered list is capped', many.done.length === DONE_CAP && many.done[DONE_CAP - 1] === `Idea ${DONE_CAP + 9}`);
    ok('an offer older than a not now is not live', live({ ...waiting, notNowAt: T + 1 }, T + 2) === null);
  }
}

section('what the engine may put in front of somebody');
{
  const picked = cleanPicked(GOOD_PICK, 'pk-1', T);
  ok('the idea is named like a textbook, no brackets', picked?.idea === 'Sliding window');
  ok('the id and the time are ours, not the model\'s', picked?.id === 'pk-1' && picked?.madeAt === T);
  ok('"not now" from the engine is a real answer', cleanPicked({ ...GOOD_PICK, offer: false }, 'x', T) === null);
  ok('a thin statement is not a problem', cleanPicked({ ...GOOD_PICK, statement: 'Find the window.' }, 'x', T) === null);
  ok(
    'code in a problem meant to be talked through is refused',
    cleanPicked({ ...GOOD_PICK, statement: 'Write a function f(a) that returns the longest run of readings with no repeats in the array.' }, 'x', T) === null,
  );
  ok('no crux, no problem', cleanPicked({ ...GOOD_PICK, crux: '' }, 'x', T) === null);
  ok('fewer than two questions, no problem', cleanPicked({ ...GOOD_PICK, ask: ['What would you track?'] }, 'x', T) === null);
  const praising = cleanPicked({ ...GOOD_PICK, ask: [...GOOD_PICK.ask, 'Excellent - what next?'] }, 'x', T);
  ok('a question that praises is dropped, the rest stay', praising?.ask.length === 3);
  const verdictHook = cleanPicked({ ...GOOD_PICK, hook: 'You have always struggled with windows, so try this.' }, 'x', T);
  ok('a hook that says what somebody is goes, the problem stays', verdictHook !== null && verdictHook.hook === '');
  ok('an unknown level becomes medium', cleanPicked({ ...GOOD_PICK, level: 'expert' }, 'x', T)?.level === 'medium');
  ok('a problem statement may say "you cannot"', cleanPicked({ ...GOOD_PICK, statement: 'A row of houses with some money in each. You cannot take from two houses next to each other. What is the most you can take?' }, 'x', T) !== null);
  ok('the name loses its quotes and full stop', cleanPicked({ ...GOOD_PICK, name: '"The calm stretch."' }, 'x', T)?.name === 'The calm stretch');
}

section('how it ends - it always teaches');
{
  const said = 'so I would keep a set of what is inside the window and move the left end forward whenever I see a repeat';
  const GOOD_WRAP = {
    well: [
      { text: 'You said what the window holds before thinking about loops.', quote: 'keep a set of what is inside the window' },
      { text: 'You moved the left end only forwards.', quote: 'this was never said by them at all, not once' },
      { text: 'Great job on the whole thing!', quote: '' },
      { text: 'You are clearly good at this.', quote: '' },
    ],
    next: 'Before moving a pointer, say out loud what is true of the window.',
    idea: { name: 'Sliding window (a technique)', explain: 'A window has two ends. The right end grows it; the left end shrinks it only when the window stops being valid. You are clearly new to this. Because each end only moves forwards, the whole thing is one pass.' },
    steps: ['Grow the window from the right.', 'When a repeat comes in, move the left end past the earlier copy.', 'Keep the longest length seen.'],
    note: 'reads like the window was defined before the loop',
  };
  const w = cleanWrap(GOOD_WRAP, said);
  ok('an ending with the teaching in it is accepted', w !== null);
  ok('empty praise is dropped', !w?.well.some((x) => /great job/i.test(x.text)));
  ok('a verdict about the person is dropped', !w?.well.some((x) => /clearly good/i.test(x.text)));
  ok('two real things they did stay', w?.well.length === 2);
  ok('a quote they really said is kept, in their characters', w?.well[0].quote === 'keep a set of what is inside the window');
  ok('a quote they never said is emptied, the point stays', w?.well[1].quote === '' && w?.well[1].text.startsWith('You moved'));
  ok('the idea is named like a textbook', w?.idea.name === 'Sliding window');
  ok('a judging sentence inside the explanation is cut, the teaching stays', !/clearly new/i.test(w?.idea.explain ?? '') && /one pass/.test(w?.idea.explain ?? ''));
  ok('no steps, no ending - it has to teach', cleanWrap({ ...GOOD_WRAP, steps: ['Just one step.'] }, said) === null);
  ok('no idea, no ending', cleanWrap({ ...GOOD_WRAP, idea: { name: '', explain: '' } }, said) === null);
  ok('saying very little still gets the teaching', cleanWrap({ ...GOOD_WRAP, well: [] }, said)?.well.length === 0);
  ok('a record note that is a verdict goes', cleanWrap({ ...GOOD_WRAP, note: 'you are a slow starter' }, said)?.note === '');
  ok('a next step that judges goes', cleanWrap({ ...GOOD_WRAP, next: "You don't understand windows yet." }, said)?.next === '');
}

section('what the engine is told');
{
  const person: Person = {
    lines: [{ text: 'gets stuck saying what a window holds', source: 'agreed', times: 2, said: ['i never know when to move the left side'] }],
    doubts: [
      { said: 'when does the left end of a sliding window move', asks: ['When the left end moves'], at: T - DAY, closed: 'solved' },
      { said: 'merge overlapping meetings', asks: [], at: T - 3 * DAY, closed: 'sat' },
    ],
    open: [],
    done: ['Prefix sums'],
    reason: 'solved',
  };
  const text = describe(person, T);
  ok('knows how much there is', known(person) === 3);
  ok('says why it is being asked now', text.includes('just said a doubt is solved'));
  ok('their doubts, in their words, with how each ended', text.includes('yesterday, solved') && text.includes('talked through with somebody'));
  ok('their record, with their own words', text.includes('i never know when to move the left side'));
  ok('what earlier checks covered, so it is not repeated', text.includes('Prefix sums'));
  ok('never longer than the cap', describe({ ...person, doubts: Array.from({ length: 50 }, () => person.doubts[0]) }, T).length <= 6000);
}

section('two devices, and storage nobody should trust');
{
  const a = { ...NONE, askedAt: T, changed: T };
  const b = { ...NONE, askedAt: T + HOUR, changed: T + HOUR };
  ok('the later change wins whole', newer(a, b) === b && newer(b, a) === b);
  ok('nothing on the other side keeps this one', newer(a, null) === a);
  ok('rubbish is nothing', cleanCheckin('nope') === null && cleanCheckin(null) === null);
  const stored = cleanCheckin({ offer: { ...GOOD_PICK, id: 'pk-9', madeAt: T }, askedAt: T, done: ['A', 7, ''], changed: T });
  ok('a stored offer comes back whole', stored?.offer?.id === 'pk-9' && stored.offer.madeAt === T);
  ok('only real ideas survive', stored?.done.length === 1 && stored.done[0] === 'A');
  const broken = cleanCheckin({ offer: { name: 'half an offer' }, askedAt: 'soon' });
  ok('half an offer is no offer, and a bad time is zero', broken?.offer === null && broken?.askedAt === 0);
}

console.log(failed === 0 ? '\nall passed' : `\n${failed} FAILED`);
process.exitCode = failed === 0 ? 0 : 1;
