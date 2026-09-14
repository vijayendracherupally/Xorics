/**
 * What somebody is asking, as the title of their room. Run it with:
 *   node server/check-asks.ts
 *
 * Two of his reports, 10 September, and one fix. A long spoken doubt filled the
 * lobby, because the card was the whole paragraph; and two doubts said in one
 * breath came back as one, because the reading was only ever allowed a single
 * wall. `asks` is one short line per doubt, and it is the card's title.
 *
 * An ask is their question, not our reading of them - but it still reaches a
 * stranger's screen, so it is held to the rule everything else is.
 */

import { MAX_ASKS, cleanAsks, firstLine, titlesFor } from '../src/lib/asks.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

console.log('\nwhat a model hands back');
{
  check('not a list is nothing', cleanAsks('why dp works').length === 0);
  const two = cleanAsks(['why the memo is correct', 'when BFS beats DFS on a grid']);
  check('several doubts stay several, in order', JSON.stringify(two) === JSON.stringify(['Why the memo is correct', 'When BFS beats DFS on a grid']), JSON.stringify(two));
  check('three at most', cleanAsks(['a b', 'c d', 'e f', 'g h']).length === MAX_ASKS);
  check('no full stop on a title', cleanAsks(['why the memo is correct.'])[0] === 'Why the memo is correct');
  check('the same one twice is one', cleanAsks(['why dp works', 'Why DP works']).length === 1);
  check('a paragraph is not a title', cleanAsks(['x '.repeat(100)]).length === 0);
  check('anything that is not text is dropped', cleanAsks([3, null, 'why it times out']).length === 1);
  check(
    'a verdict about a person never reaches a card',
    cleanAsks(['you are bad at recursion', 'why the recursion times out']).join('|') === 'Why the recursion times out',
  );
}

console.log('\nthe card when nothing read it');
{
  const long =
    'So I was doing coin change yesterday and I wrote a recursion that works on small inputs but it times out on the big ones and I do not get why';
  const cut = firstLine(long);
  check('a short first sentence is the title, whole', firstLine('Why does the memo work? I do not get it.') === 'Why does the memo work?');
  check('a long one is cut at a word, not inside one', cut.endsWith('…') && !/\s…$/.test(cut) && long.startsWith(cut.slice(0, -1)), cut);
  check('and is about one line long', cut.length <= 91, String(cut.length));
  check('nothing said is no title', titlesFor([], '   ').length === 0);
  check('what they asked wins over the start of what they said', titlesFor(['Why the memo works'], long)[0] === 'Why the memo works');
  check('with nothing asked, the title is the start of what they said', titlesFor(undefined, long)[0] === cut);
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exitCode = failures === 0 ? 0 : 1;
