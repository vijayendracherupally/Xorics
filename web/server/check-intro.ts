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
  cleanIntro,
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

section('the four prompts');
ok('there are four, in the order a person would say them', PROMPTS.map((p) => p.key).join() === 'goal,where,stuck,want');
ok('nothing is read below a sentence', INTRO_AT_LEAST >= 6);
ok('they are about coding interview prep, not about anything at all', PROMPTS.some((p) => /DSA/.test(p.say)) && PROMPTS.some((p) => /problem/.test(p.say)));
ok('none of them asks how good somebody is', !PROMPTS.some((p) => /strong|weak|good at|rating|how many/i.test(p.say)));

section('a good reply survives, with its receipts');
{
  const r = cleanIntro(
    {
      lines: [
        { text: 'Amazon and Flipkart SDE interviews, in December', part: 'goal', quote: 'Amazon and Flipkart SDE interviews in December' },
        { text: 'About 150 LeetCode problems, mostly arrays.', part: 'where', quote: "I've done about 150 LeetCode problems, mostly arrays" },
        { text: 'Looks at the solution after twenty minutes stuck', part: 'stuck', quote: 'look at the solution after twenty minutes' },
      ],
      covered: ['goal', 'where', 'stuck'],
    },
    SAID,
  );
  ok('three lines kept', r.lines.length === 3);
  ok('the trailing full stop goes', r.lines[1].text === 'About 150 LeetCode problems, mostly arrays');
  ok('a quote that is really in there is kept', r.lines[0].quote === 'Amazon and Flipkart SDE interviews in December');
  ok('each line keeps which prompt it answers', r.lines.map((l) => l.part).join() === 'goal,where,stuck');
  ok('covered is what they answered', r.covered.join() === 'goal,where,stuck');
  ok('and the one they did not is what is left to ask', notYet(r.covered).map((p) => p.key).join() === 'want');
}

section('take, do not invent');
{
  const r = cleanIntro(
    {
      lines: [{ text: 'Around 150 problems', part: 'where', quote: 'I have solved one hundred and fifty problems so far' }],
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
        { text: 'You are behind on graphs', part: 'where', quote: '' },
        { text: 'You have not practised enough', part: 'where', quote: '' },
        { text: 'You never explain your approach', part: 'stuck', quote: '' },
        { text: 'Wants to explain out loud', part: 'want', quote: 'I want to get better at explaining out loud' },
      ],
      covered: ['where', 'stuck', 'want'],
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
    { lines: [{ text: 'Amazon in December', part: 'mood' }], covered: ['goal', 'mood', 7] },
    SAID,
  );
  ok('an unknown part is ignored', r.lines[0].part === undefined);
  ok('an unknown covered entry is ignored', r.covered.join() === 'goal');
}
{
  const r = cleanIntro({ lines: [{ text: 'Wants to explain out loud', part: 'want' }], covered: ['goal'] }, SAID);
  ok('a line that answers a prompt covers it, in prompt order', r.covered.join() === 'goal,want');
}

section('a handful, and each one a line');
{
  const many = Array.from({ length: 9 }, (_, i) => ({ text: `Line number ${i} about arrays`, part: 'where' }));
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

console.log(failed === 0 ? '\nall passed' : `\n${failed} FAILED`);
// exitCode, not exit(): see check-waiting.ts - on Windows an immediate exit
// while stdout is a pipe can lose the results.
process.exitCode = failed === 0 ? 0 : 1;
