/**
 * The ten minutes, tested without a model, a microphone or a second person.
 * Run it with:
 *   node server/check-assessment.ts
 *
 * What is protected here is not the arithmetic. It is the four rules that keep
 * this from being a test:
 *
 *   it is never offered without evidence somebody can check
 *   nothing is ever scored
 *   what was seen and what it might mean stay apart
 *   a mark, once made, is a thing that happened and is never taken back
 */

import { EMPTY, note, type Ledger } from '../src/lib/ledger.ts';
import {
  NOTHING_YET,
  PATTERN_TIMES,
  PROBLEMS,
  canShowEvidence,
  clock,
  holes,
  pickProblem,
  settle,
  worthAsking,
} from '../src/lib/assessment.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const NOW = 1_700_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

const GAP = 'reads like an explanation gap rather than a coding one';
const TABLES = 'reaches for recursion before a table';

/** A belief seen `times` separate times, the last of them `daysAgo`. */
function seen(text: string, times: number, daysAgo = 0, confident = false, quotes = true): Ledger {
  let l: Ledger = EMPTY;
  for (let i = 0; i < times; i += 1) {
    const at = NOW - (daysAgo + (times - 1 - i)) * DAY;
    l = note(
      l,
      {
        text,
        source: 'agreed',
        confident,
        quote: quotes ? { text: `the sentence I said on day ${i}`, at, about: 'coin change' } : undefined,
      },
      at,
    );
  }
  return l;
}

console.log('\nwhen it is worth asking at all');
{
  check('nothing held, nothing to ask about', worthAsking(EMPTY, NOW) === null);
  check('one occasion is a sentence', worthAsking(seen(GAP, 1), NOW) === null);
  check('two occasions is a coincidence', worthAsking(seen(GAP, 2), NOW) === null);

  const three = worthAsking(seen(GAP, PATTERN_TIMES), NOW);
  check('three separate occasions is worth asking about', three?.text === GAP);

  // A pattern about somebody two months ago is a pattern about somebody who may
  // not exist any more. The record fades and so does the reason to ask.
  check('a faded pattern is left alone', worthAsking(seen(GAP, 3, 90), NOW) === null);

  // If they told us outright, asking them to prove it is insulting rather than
  // curious. The assessment exists for what we GUESSED.
  check(
    'something they said outright is not put to the test',
    worthAsking(seen(GAP, 3, 0, true), NOW) === null,
  );

  // Between two live patterns, the one we would act on hardest.
  let both: Ledger = EMPTY;
  for (const b of seen(GAP, 3).beliefs) both = { ...both, beliefs: [...both.beliefs, b] };
  for (const b of seen(TABLES, 4).beliefs) both = { ...both, beliefs: [...both.beliefs, b] };
  check('the heaviest pattern is the one put forward', worthAsking(both, NOW)?.text === TABLES);
}

console.log('\nit does not ask without showing its evidence');
{
  const withWords = seen(GAP, 3).beliefs[0];
  check('three occasions with their sentences can be shown', canShowEvidence(withWords));

  const without = seen(GAP, 3, 0, false, false).beliefs[0];
  check('a count with no sentences is not evidence', !canShowEvidence(without));

  const one = seen(GAP, 1).beliefs[0];
  check('a single sentence is not evidence either', !canShowEvidence(one));
}

console.log('\nthe problem they are given');
{
  check('there are some', PROBLEMS.length >= 5);
  check('every one has a statement', PROBLEMS.every((p) => p.statement.trim().length > 20));
  check('every one has a crux', PROBLEMS.every((p) => p.crux.trim().length > 20));
  check('every one has questions ready', PROBLEMS.every((p) => p.ask.length >= 3));
  check('ids are unique', new Set(PROBLEMS.map((p) => p.id)).size === PROBLEMS.length);

  // Plain English only. A constraints block or a function signature is how
  // somebody starts matching against problems they have already seen, and this
  // exists to watch them think rather than to watch them recall.
  const jargon = /\b(?:0 <=|n <=|10\^|def |class Solution|return type|O\(n)/;
  check('none of them reads like a judge statement', !PROBLEMS.some((p) => jargon.test(p.statement)));

  // Nothing on this screen may ask somebody to be fast or to be right.
  const pressure = /\b(?:optimal|efficient|fastest|best time|complexity|as quickly)\b/i;
  check('and none of them asks for speed', !PROBLEMS.some((p) => pressure.test(p.statement)));

  check(
    'it does not hand back the thing they just did',
    pickProblem(['coins'], 3).id !== 'coins',
  );
  check('with nothing to avoid it still gives one', Boolean(pickProblem([], 0).id));
  check(
    'and it gives one even when everything is ruled out',
    Boolean(pickProblem(PROBLEMS.map((p) => p.id), 2).id),
  );
  check('the same seed gives the same problem', pickProblem([], 5).id === pickProblem([], 5).id);
}

console.log('\nwhat gets written down while it happens');
{
  let m = NOTHING_YET;
  check('it starts knowing nothing', m.firstIdea === null && m.reached === '');

  m = settle(m, { firstIdea: 22, reached: 'recursion' });
  check('a mark lands', m.firstIdea === 22 && m.reached === 'recursion');

  // A thing that happened, happened. A panel that quietly un-ticked itself
  // would be the product changing its mind about the past while somebody
  // watched it do so.
  m = settle(m, { firstIdea: 40, reached: 'a table' });
  check('the time of the first idea is never revised', m.firstIdea === 22);
  check('what they reached for FIRST is never revised', m.reached === 'recursion');

  m = settle(m, { named: 249 });
  check('a later mark still lands', m.named === 249);
  m = settle(m, {});
  check('an empty update changes nothing', m.named === 249 && m.firstIdea === 22);

  check('nothing is invented', settle(NOTHING_YET, {}).caught === null);
}

console.log('\nthe clock');
{
  check('the start', clock(0) === '0:00');
  check('seconds are padded', clock(9) === '0:09');
  check('minutes roll over', clock(249) === '4:09');
  check('past ten minutes it keeps counting', clock(671) === '11:11');
  check('nothing goes backwards', clock(-4) === '0:00');
}

console.log('\nwhat ten minutes cannot tell anybody');
{
  const first = holes(1);
  check('there are always some', first.length === 3);
  check('the first time says so', first[2].why.includes('first time'));
  check('later it counts', holes(4)[2].why.includes('4 occasions'));

  // The same rule as everywhere else. This is the screen with the most
  // evidence behind it and therefore the one most tempted to state a finding.
  const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;
  const lines = [...holes(1), ...holes(9)].flatMap((h) => [h.text, h.why]);
  check('none of it is phrased as a verdict', !lines.some((l) => VERDICT.test(l)), lines.join(' | '));

  // And nothing anywhere in here may read as a score.
  const scoring = /\b(?:score|grade|rating|rank|percentile|pass|fail|out of \d)\b/i;
  const everything = [
    ...lines,
    ...PROBLEMS.flatMap((p) => [p.name, p.statement, p.crux, ...p.ask]),
  ];
  check('and nothing in here is a score', !everything.some((l) => scoring.test(l)));
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
