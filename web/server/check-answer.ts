/**
 * The worked answer and the reality check - what may reach a screen.
 *
 *     node server/check-answer.ts
 *
 * His picks, 18 September 2026: the answer is a LADDER, climbed one rung at a
 * time; what to learn first shows only when a model sees a gap, about the
 * problem and never the person. The rule that matters most is the one about
 * WORDS: teaching ("you have to move the left pointer") stays, and judging
 * ("you clearly don't understand recursion") goes - whichever model wrote it.
 */

import {
  RUNGS,
  cleanFirst,
  cleanLadder,
  judges,
  nextRung,
  sameTopic,
  showing,
  topicName,
  unjudged,
} from '../src/lib/answer.ts';
import { cleanLeans } from '../src/lib/follow.ts';

let failed = 0;
function ok(name: string, pass: boolean, detail?: string) {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || !detail ? '' : ` — ${detail}`}`);
  if (!pass) failed += 1;
}
function section(name: string) {
  console.log(`\n${name}`);
}

const LADDER = {
  nudge: 'What does the window need to know about the characters already inside it?',
  approach: [
    'Keep a map from each character to the last index it was seen at.',
    'Move the right end one step at a time.',
    'When the new character was seen inside the window, jump the left end past its last index.',
    'The answer is the widest window seen.',
  ],
  solution: {
    explain:
      'The left end never has to move one step at a time. You have to jump it straight past the repeat, because nothing between the old left end and the repeat can start a longer window.',
    code: 'def longest(s):\n    last = {}\n    left = best = 0\n    for right, ch in enumerate(s):\n        if last.get(ch, -1) >= left:\n            left = last[ch] + 1\n        last[ch] = right\n        best = max(best, right - left + 1)\n    return best\n',
    language: 'Python',
    cost: 'O(n) time, O(k) space',
  },
};

section('the ladder');
{
  const l = cleanLadder(LADDER);
  ok('a whole ladder comes through', l !== null);
  ok('every step of the approach survives', l?.approach.length === 4);
  ok('teaching stays: "you have to jump it" is how people explain', Boolean(l?.solution.explain.includes('You have to jump it')));
  ok('the code is kept exactly, indentation and all', l?.solution.code === LADDER.solution.code.trimEnd());
  ok('the language is lower case', l?.solution.language === 'python');
  ok('a missing rung is no ladder - climbing to nothing is worse', cleanLadder({ ...LADDER, approach: [] }) === null);
  ok('no code is no ladder', cleanLadder({ ...LADDER, solution: { ...LADDER.solution, code: '' } }) === null);
  ok('no nudge is no ladder', cleanLadder({ ...LADDER, nudge: '' }) === null);
  ok('garbage is no ladder', cleanLadder('nope') === null && cleanLadder(null) === null);
  ok('a missing language is Python, the default the prompt names', cleanLadder({ ...LADDER, solution: { ...LADDER.solution, language: '' } })?.solution.language === 'python');
  const judged = cleanLadder({
    ...LADDER,
    nudge: 'You clearly have not practised enough sliding window. What does the window need to know?',
  });
  ok('a judging sentence is taken out of a rung', judged?.nudge === 'What does the window need to know?', judged?.nudge);
  const onlyJudging = cleanLadder({ ...LADDER, nudge: 'You are overthinking this.' });
  ok('and a rung that was nothing but judgement is a missing rung', onlyJudging === null);
}

section('climbing it');
{
  ok('three rungs, in order', RUNGS.join(',') === 'nudge,approach,solution');
  ok('the nudge comes first', nextRung(null) === 'nudge');
  ok('then the approach', nextRung('nudge') === 'approach');
  ok('then the solution', nextRung('approach') === 'solution');
  ok('and nothing after it', nextRung('solution') === null);
  ok('at the nudge, the approach is not showing', !showing('approach', 'nudge'));
  ok('at the solution, everything is', RUNGS.every((r) => showing(r, 'solution')));
  ok('before anything, nothing is', !showing('nudge', null));
}

section('teaching stays, judging goes');
{
  const teaching = [
    'You have to sort it first.',
    "You don't need a second loop here.",
    'You can stop as soon as the sum passes the target.',
    'The obvious approach is quadratic.',
    'You are looking for the widest window.',
    'If you move the left pointer too early, you lose a valid window.',
  ];
  for (const t of teaching) ok(`kept: "${t}"`, !judges(t));
  const judging = [
    'You clearly do not understand recursion.',
    "You're not ready for dynamic programming.",
    'You always forget the base case.',
    'You never check the edge cases.',
    "You don't know how hashing works.",
    'You are overcomplicating this.',
    'You are struggling with the basics.',
    'Your basics are weak.',
    'This is easy for anyone.',
    'You are close!',
  ];
  for (const t of judging) ok(`dropped: "${t}"`, judges(t));
  ok(
    'a paragraph loses only the judging sentence',
    unjudged('Sort the array. You clearly never learned sorting. Then walk two pointers inwards.') ===
      'Sort the array. Then walk two pointers inwards.',
  );
}

section('what to learn first');
{
  const gap = cleanFirst({
    gap: true,
    steps: [
      {
        topic: 'Recursion.',
        why: 'Every memoised solution is a recursive one with a table beside it.',
        idea: 'A function that calls itself on a smaller input, with a case small enough to answer directly.',
        tryThis: 'Fibonacci',
      },
      { topic: 'Hash maps', why: 'The memo is one.', idea: 'Store answers by their inputs.', tryThis: 'Two Sum' },
    ],
  });
  ok('a gap comes through with what it builds on, most basic first', gap?.gap === true && gap.on.join(',') === 'Recursion,Hash maps');
  ok('a step with no idea is not a step', cleanFirst({ gap: true, steps: [{ topic: 'Graphs', idea: '' }] })?.gap === false);
  ok('"no gap" is a real answer, and carries nothing', (() => {
    const f = cleanFirst({ gap: false, steps: [{ topic: 'Recursion', idea: 'x' }] });
    return f?.gap === false && f.steps.length === 0 && f.on.length === 0;
  })());
  ok('three at most', cleanFirst({ gap: true, steps: Array.from({ length: 6 }, (_, i) => ({ topic: `T${i}`, idea: 'an idea' })) })?.steps.length === 3);
  const judged = cleanFirst({
    gap: true,
    steps: [{ topic: 'Recursion', why: 'You clearly never learned recursion. The memo is built on it.', idea: 'Calls itself.', tryThis: 'Fibonacci' }],
  });
  ok('said about the problem, never the person', judged?.steps[0].why === 'The memo is built on it.', judged?.steps[0].why);
  ok('garbage is null', cleanFirst(undefined) === null);
}

section('the doubt itself is never something to learn first (found on a real model, 18 September)');
{
  // What the model really sent back for "when does the left side of a sliding
  // window move": sliding window, as the thing to learn before sliding window.
  const real = cleanFirst({
    about: 'Sliding window',
    gap: true,
    steps: [
      { topic: 'Sliding window (two‑pointer technique)', why: 'x', idea: 'Keep two indices.', tryThis: 'Max sum of k' },
      { topic: 'Hash map (or array) for last seen index of characters', why: 'y', idea: 'Store indices.', tryThis: 'Two Sum' },
      { topic: 'Complexity analysis of sliding-window solutions', why: 'z', idea: 'Count the moves.', tryThis: 'none' },
    ],
  });
  ok('the technique the doubt is about is dropped', !real?.on.some((t) => /sliding/i.test(t)), JSON.stringify(real?.on));
  ok('and a part of it is dropped too', !real?.on.some((t) => /complexity/i.test(t)));
  ok('something genuinely earlier stays', real?.on.length === 1 && /hash map/i.test(real.on[0]), JSON.stringify(real?.on));
  ok('and its name lost the brackets rather than being cut mid-word', real?.on[0] === 'Hash map for last seen index of characters', real?.on[0]);
  const onlyItself = cleanFirst({ about: 'Coin change', gap: true, steps: [{ topic: 'Coin change DP', idea: 'a table' }] });
  ok('a gap that was only ever the doubt itself is no gap', onlyItself?.gap === false);
  const realGap = cleanFirst({
    about: 'Coin change',
    gap: true,
    steps: [{ topic: 'Recursion', why: 'The memo is recursion with a table.', idea: 'A function calling itself.', tryThis: 'Fibonacci' }],
  });
  ok('recursion under coin change is a real gap and stays', realGap?.gap === true && realGap.on[0] === 'Recursion');
  ok('same topic, whatever the plural', sameTopic('Hash maps', 'hash map'));
  ok('a name starts with a capital, however the model sent it', topicName('function calls') === 'Function calls');
  ok('different topics are different', !sameTopic('Recursion', 'Coin change'));
  ok('a name is never cut in the middle of a word', !/chara$/.test(topicName('Hash map for the last seen index of characters in the current window')));
  ok('the read before a room follows the same rule', JSON.stringify(cleanLeans({ about: 'Sliding window', on: ['Sliding window', 'Hash maps'], gap: true })?.on) === '["Hash maps"]');
  ok('and with nothing left, no gap', cleanLeans({ about: 'Sliding window', on: ['Sliding window'], gap: true })?.gap === false);
}

console.log(failed === 0 ? '\nall passed' : `\n${failed} FAILED`);
process.exitCode = failed === 0 ? 0 : 1;
