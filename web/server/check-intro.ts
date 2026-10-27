/**
 * Who somebody is, read out of them saying it.
 *
 *     node server/check-intro.ts
 *
 * The first thing the product ever writes about a person is written here, at
 * sign-up, and everything read later is read against it. So the rule that
 * matters is the one on every other reading, applied hardest: take, do not
 * invent, and never a judgement. A line that fails is dropped whole.
 */

import {
  INTRO_AT_LEAST,
  LINE_MAX,
  MAX_LINES,
  NOTHING_READ,
  PROMPTS,
  ASKED_ALOUD,
  askedAloud,
  asked,
  cleanIntro,
  joined,
  talkSaid,
  talkShown,
  quoteAdds,
  notYet,
} from '../src/lib/intro.ts';

let failed = 0;
function ok(name: string, pass: boolean) {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}`);
  if (!pass) failed += 1;
}
function section(name: string) {
  console.log(`\n${name}`);
}

const SAID =
  "I'm preparing for Amazon and Flipkart SDE interviews in December, I've done about 150 LeetCode problems, mostly arrays, and when I get stuck I usually look at the solution after twenty minutes. I want to get better at explaining out loud.";

section('the four questions');
ok('there are four, easiest first', PROMPTS.map((p) => p.key).join() === 'now,learning,stuck,want');
ok('nothing is read below a sentence', INTRO_AT_LEAST >= 6);
// 24 Sep, his words: a first-year student does not know which company, "and
// we don't even care about the company". Xorics was never interview prep.
ok(
  'none of them asks about companies, interviews or placements',
  !PROMPTS.some((p) => /compan|interview|placement|recruit|offer|role/i.test(`${p.ask} ${p.hint} ${p.example}`)),
);
ok('the story question is still there - the engine starts from it', PROMPTS.some((p) => p.key === 'stuck' && /problem/.test(p.ask)));
ok(
  'none of them asks how good somebody is',
  !PROMPTS.some((p) => /strong|weak|good at|rating|how many|level/i.test(`${p.ask} ${p.hint}`)),
);
ok('every question has a hint and an example in somebody’s own voice', PROMPTS.every((p) => p.hint && /^Like: “/.test(p.example)));
ok('the accent phrase is really in the question', PROMPTS.every((p) => p.ask.includes(p.lit)));

section('read as one, never line by line');
{
  const answers = ['first year CSE', '', 'rotated array binary search, watched a video', 'explaining out loud'];
  const shown = asked(answers);
  ok('each answer goes under the question it was said to', shown.includes(`Asked: ${PROMPTS[0].ask}\nThey said: first year CSE`));
  ok('an unanswered question is left out, not sent empty', !shown.includes(PROMPTS[1].ask));
  ok('their words alone, for checking quotes', joined(answers) === 'first year CSE\nrotated array binary search, watched a video\nexplaining out loud');
  ok('nothing at all is nothing', asked(['', ' ', '', '']) === '' && joined(['', '', '', '']) === '');
}

section('a good reply survives, with its receipts');
{
  const r = cleanIntro(
    {
      lines: [
        { text: 'Amazon and Flipkart SDE interviews, in December', part: 'now', quote: 'Amazon and Flipkart SDE interviews in December' },
        { text: 'About 150 LeetCode problems, mostly arrays.', part: 'learning', quote: "I've done about 150 LeetCode problems, mostly arrays" },
        { text: 'Looks at the solution after twenty minutes stuck', part: 'stuck', quote: 'look at the solution after twenty minutes' },
      ],
      covered: ['now', 'learning', 'stuck'],
    },
    SAID,
  );
  ok('three lines kept', r.lines.length === 3);
  ok('the trailing full stop goes', r.lines[1].text === 'About 150 LeetCode problems, mostly arrays');
  ok('a quote that is really in there is kept', r.lines[0].quote === 'Amazon and Flipkart SDE interviews in December');
  ok('each line keeps which prompt it answers', r.lines.map((l) => l.part).join() === 'now,learning,stuck');
  ok('covered is what they answered', r.covered.join() === 'now,learning,stuck');
  ok('and the one they did not is what is left to ask', notYet(r.covered).map((p) => p.key).join() === 'want');
}

section('take, do not invent');
{
  const r = cleanIntro(
    {
      lines: [{ text: 'Around 150 problems', part: 'learning', quote: 'I have solved one hundred and fifty problems so far' }],
      covered: [],
    },
    SAID,
  );
  ok('a paraphrased quote is dropped, the line is not', r.lines.length === 1 && r.lines[0].quote === undefined);
}

section('never a judgement');
{
  const r = cleanIntro(
    {
      lines: [
        { text: 'You are behind on graphs', part: 'learning', quote: '' },
        { text: 'You have not practised enough', part: 'learning', quote: '' },
        { text: 'You never explain your approach', part: 'stuck', quote: '' },
        { text: 'Wants to explain out loud', part: 'want', quote: 'I want to get better at explaining out loud' },
      ],
      covered: ['learning', 'stuck', 'want'],
    },
    SAID,
  );
  ok('every verdict is dropped whole', r.lines.length === 1 && r.lines[0].text === 'Wants to explain out loud');
}

section('the shape is forgiven, the content is not');
ok('null is nothing', cleanIntro(null, SAID).lines.length === 0);
ok('a string is nothing', cleanIntro('lines: amazon', SAID).lines.length === 0);
ok('an array is nothing', cleanIntro([{ text: 'x' }], SAID).lines.length === 0);
ok('NOTHING_READ is empty', NOTHING_READ.lines.length === 0 && NOTHING_READ.covered.length === 0);
{
  const r = cleanIntro({ lines: [{ text: 'Amazon in December' }, { text: '' }, { nope: 1 }], covered: null }, SAID);
  ok('missing fields are fine, empty lines are not', r.lines.length === 1 && r.lines[0].part === undefined);
}
{
  const r = cleanIntro(
    { lines: [{ text: 'Amazon in December', part: 'mood' }], covered: ['now', 'mood', 7] },
    SAID,
  );
  ok('an unknown part is ignored', r.lines[0].part === undefined);
  ok('an unknown covered entry is ignored', r.covered.join() === 'now');
}
{
  const r = cleanIntro({ lines: [{ text: 'Wants to explain out loud', part: 'want' }], covered: ['now'] }, SAID);
  ok('a line that answers a prompt covers it, in prompt order', r.covered.join() === 'now,want');
}

section('a line starts like a line');
{
  const r = cleanIntro({ lines: [{ text: 'second year CSE, started this summer' }, { text: 'dp is scary' }, { text: 'iOS apps on the side' }] }, SAID);
  ok('a real first word is capitalised', r.lines[0].text === 'Second year CSE, started this summer');
  ok('a short term is left as it is', r.lines[1].text === 'dp is scary');
  ok('a mixed-case name is left as it is', r.lines[2].text === 'iOS apps on the side');
}

section('a quote only when it adds something');
ok('the same words twice are shown once', !quoteAdds('Mostly arrays and strings, just started recursion', 'mostly arrays and strings, just started recursion'));
ok('filler in the quote does not make it different', !quoteAdds('Want to get better at explaining the approach', 'uh I want to get better at explaining the approach'));
ok(
  'how they actually put it is kept',
  quoteAdds('Binary search on a rotated array, watched a video', 'last week a binary search on a rotated array beat me, I couldn’t find the pivot so I watched a video'),
);
ok('no quote, nothing to show', !quoteAdds('Anything', undefined));

section('a handful, and each one a line');
{
  const many = Array.from({ length: 9 }, (_, i) => ({ text: `Line number ${i} about arrays`, part: 'learning' }));
  ok(`at most ${MAX_LINES}`, cleanIntro({ lines: many }, SAID).lines.length === MAX_LINES);
  ok(
    'a paragraph is not a line',
    cleanIntro({ lines: [{ text: 'x'.repeat(LINE_MAX + 1) }] }, SAID).lines.length === 0,
  );
  const dupes = cleanIntro(
    { lines: [{ text: 'Amazon interviews in December' }, { text: 'amazon interviews, in december!' }] },
    SAID,
  );
  ok('the same line twice is one line', dupes.lines.length === 1);
}

section('asked by Xorics, in a conversation (27 Oct)');
{
  ok('three, easiest first, the story last', ASKED_ALOUD.join() === 'now,learning,stuck');
  ok(
    'each is concrete enough to answer out loud - never "where are you right now"',
    askedAloud().length === 3 && askedAloud().every((q) => q.length > 30 && !/where are you right now/i.test(q)),
  );
  const talk = [
    { who: 'xo' as const, text: 'Hey! Three quick questions first. Where are you right now?' },
    { who: 'you' as const, text: 'second year CSE' },
    { who: 'xo' as const, text: 'Nice. What are you learning these days?' },
    { who: 'you' as const, text: 'recursion, and it is melting my brain' },
  ];
  ok('only their words are theirs', talkSaid(talk) === 'second year CSE\nrecursion, and it is melting my brain');
  ok(
    'the reading sees who said what',
    talkShown(talk).startsWith('Xorics said: Hey!') && talkShown(talk).includes('They said: second year CSE'),
  );
  ok(
    'a quote from what Xorics said is not theirs',
    cleanIntro({ lines: [{ text: 'Learning recursion', quote: 'What are you learning these days' }] }, talkSaid(talk)).lines[0]
      .quote === undefined,
  );
  ok(
    'a quote from what they said is',
    cleanIntro({ lines: [{ text: 'Learning recursion', quote: 'recursion, and it is melting my brain' }] }, talkSaid(talk))
      .lines[0].quote === 'recursion, and it is melting my brain',
  );
}

console.log(failed === 0 ? '\nall passed' : `\n${failed} FAILED`);
// exitCode, not exit(): see check-waiting.ts - on Windows an immediate exit
// while stdout is a pipe can lose the results.
process.exitCode = failed === 0 ? 0 : 1;
