/**
 * Reading is pure, so it is testable without a browser, a microphone or a
 * network. Run it with:  node server/check-reading.ts
 *
 * What is being protected here is not cleverness - the heuristic is deliberately
 * simple and will be replaced by a model. It is the two rules that must survive
 * that replacement:
 *
 *   - most of a sentence stays dark, so the few lit words mean something
 *   - nothing the system notices is ever phrased as a finding about a person
 */

import {
  applyRepair,
  named,
  notice,
  quoted,
  repairs,
  weigh,
  wordCount,
} from '../src/lib/reading.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const CHANGE =
  "so I'm on coin change, and I already did the recursive version and it works, " +
  "but it times out on the big inputs and I think I'm supposed to memoise it, " +
  "I just don't get why that fixes anything";

console.log('\nweighing');
{
  const tokens = weigh(CHANGE);
  const words = tokens.filter((t) => !t.gap);
  const lit = words.filter((t) => t.weight !== 'drop');
  const keys = words.filter((t) => t.weight === 'key');

  check('the transcript survives intact', tokens.map((t) => t.text).join('') === CHANGE);
  check(
    'most of it stays dark',
    lit.length / words.length < 0.45,
    `${lit.length} of ${words.length} lit`,
  );
  check('something is lit at all', lit.length > 4, `${lit.length} lit`);
  check('the wall carries the accent', keys.length > 0);
  check(
    'the problem name is kept',
    words.some((t) => t.text.toLowerCase() === 'coin' && t.weight === 'kept'),
  );
  check(
    'a technique is kept',
    words.some((t) => t.text.toLowerCase() === 'recursive' && t.weight === 'kept'),
  );
  check(
    'word boundaries hold',
    weigh('anywhere cantilever')
      .filter((t) => !t.gap)
      .every((t) => t.weight === 'drop'),
    'why/cant matched inside a longer word',
  );
  check('empty in, empty out', weigh('').length === 0);
}

console.log('\nnoticing');
{
  const notices = notice(CHANGE);
  const texts = notices.map((n) => n.text);

  check('it says the shape without being told', texts.includes('unbounded knapsack'));
  check('it spots solved-but-slow', texts.includes('solved, but too slow'));
  check('it names one wall', notices.filter((n) => n.wall).length === 1);
  check('it stays brief', notices.length <= 4, `${notices.length} notices`);
  check(
    'guesses are marked as guesses',
    notices.filter((n) => n.wall).every((n) => !n.confident),
  );

  // The humility rule, enforced. If a future edit reintroduces verdict
  // language, this is the thing that should stop it.
  const VERDICT = /\byou (are|have|always|never|cannot|can't|don't)\b/i;
  check(
    'nothing is phrased as a verdict about the person',
    notices.every((n) => !VERDICT.test(n.text)),
    notices.map((n) => n.text).join(' | '),
  );

  check('a short mumble gets no notices', notice('um so').length === 0);
  check(
    'a different wall reads differently',
    notice('I freeze when someone is watching and I go blank out loud').some((n) => n.wall),
  );

  // Being told we are wrong has to leave somebody better off than not saying
  // anything. If a refusal produced nothing at all, the way to say no would be
  // a punishment for using it.
  {
    const both = "I don't get why it works and I go blank and have no idea where to begin";
    const first = notice(both).find((n) => n.wall);
    check('it leads with one wall when two match', first !== undefined);

    const next = notice(both, [first!.text]).find((n) => n.wall);
    check('refusing a wall offers the next one', next !== undefined && next.text !== first!.text);

    const none = notice(both, [
      'reads like an explanation gap rather than a coding one',
      'reads like it goes wrong when somebody is listening',
      'reads like it goes wrong before any code is written',
    ]);
    check('refusing every wall proposes none', none.every((n) => !n.wall));
    check('the rest of the reading survives it', none.length > 0 || wordCount(both) === 0);
  }
}

console.log('\ncounting');
{
  check('words are counted', wordCount('one two three') === 3);
  check("apostrophes do not split a word", wordCount("don't") === 1);
}

console.log(`
repairing what the microphone got wrong`);
{
  const heard = "I'm on going chains and I can't get the riding window either";
  const found = repairs(heard);

  check(
    'it spots a known mis-hear',
    found.some((r) => r.meant === 'coin change'),
  );
  check(
    'it spots one seen in a real session',
    found.some((r) => r.meant === 'sliding window'),
  );
  check('it offers at most two at a time', found.length <= 2, `${found.length} offered`);

  const fixed = applyRepair(heard, { heard: 'going chains', meant: 'coin change' });
  check(
    'applying one rewrites only that phrase',
    fixed === "I'm on coin change and I can't get the riding window either",
    fixed,
  );
  check(
    'the repaired text then reads as the real problem',
    notice(fixed).some((n) => n.text === 'unbounded knapsack'),
  );
  check('a clean transcript needs no repair', repairs(CHANGE).length === 0);
  check(
    'it stops nagging once the right phrase is present',
    repairs('coin change, and earlier the going chains attempt').length === 0,
  );
  check(
    'applying a repair that is not there changes nothing',
    applyRepair('hello', { heard: 'nope', meant: 'yes' }) === 'hello',
  );
}

console.log('\nquoting somebody');
{
  const said =
    'I am doing coin change and I do not actually get what I am supposed to be memoising here';

  check(
    'a real clause comes back',
    quoted('what I am supposed to be memoising', said) === 'what I am supposed to be memoising',
  );

  // The whole guarantee. A model asked for a quotation paraphrases by reflex,
  // and a sentence somebody never said, on their own record, in quotation marks
  // with a date on it, is the worst thing this product could print.
  check('a paraphrase is refused', quoted('what I should be memoizing', said) === undefined);
  check('an invention is refused', quoted('I have never understood dynamic programming', said) === undefined);

  // Two words is a keyword, not evidence, and would read as us quoting nothing.
  check('too short to be evidence is refused', quoted('coin change', said) === undefined);
  check('nothing at all is refused', quoted('', said) === undefined);
  check('nothing to check against is refused', quoted('what I am supposed to be memoising', '') === undefined);

  // Punctuation is flattened for the comparison but never for the answer: what
  // goes on the record is the person's own characters, not a tidied copy.
  const punctuated = 'so, honestly, I do not get what dp of i even means, at all';
  check(
    'punctuation between the words does not defeat it',
    quoted('I do not get what dp of i even means', punctuated) ===
      'I do not get what dp of i even means',
  );
  check(
    'and the transcript keeps its own commas',
    quoted('honestly I do not get what dp of i even means', punctuated) ===
      'honestly, I do not get what dp of i even means',
  );

  check('case on its own does not matter', quoted('WHAT I AM SUPPOSED TO BE MEMOISING', said) !== undefined);
}

console.log('\nnaming what a session was about');
{
  check(
    'a problem it recognises comes back whole',
    JSON.stringify(named('I am doing coin change and it times out')) === JSON.stringify(['coin change']),
  );
  check(
    'in the order they were said',
    JSON.stringify(named('my dynamic programming is fine but the two pointer stuff confuses me')) ===
      JSON.stringify(['dynamic programming', 'two pointer']),
  );
  // Not a topic picker. If they named nothing, we assign nothing.
  check('nothing named is nothing returned', named('I just cannot explain my thinking out loud').length === 0);
  check('a single-word technique is not a subject', named('I get lost in a graph').length === 0);
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
