/**
 * Screening is pure, so it is testable without a browser or a network. Run it
 * with:  node server/check-language.ts
 *
 * Two things are being protected, and they pull against each other:
 *
 *   - abuse aimed at a stranger does not reach that stranger
 *   - somebody swearing at a graph problem at one in the morning is not
 *     accused of anything, and neither is somebody the microphone misheard
 *
 * The second is the harder one and the one that costs a user if it fails, so
 * most of what is below is about not crying wolf.
 */

import { screen } from '../src/lib/language.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const DOUBT =
  'I am on coin change and I wrote a recursion that works but it times out on the big inputs, ' +
  'and I do not get why the memoised version is even correct';

console.log('\nleaving people alone');
{
  check('a real doubt is clear', screen(DOUBT).level === 'clear');
  check('empty text is clear', screen('').level === 'clear');

  // The Scunthorpe problem. Every one of these contains a flagged word as a
  // substring and none of them is anything at all.
  const innocent = [
    'I did the analysis of the class assignment',
    'the assassin problem on leetcode',
    'my class has a constructor',
    'I passed the test case',
    'basically the bitwise shift',
  ];
  for (const text of innocent) {
    check(`"${text.slice(0, 34)}..." is clear`, screen(text).level === 'clear', JSON.stringify(screen(text).flags));
  }

  // Frustration at a problem is the most common register in this corpus. If it
  // warned about this, the warning would mean nothing inside a day.
  check(
    'swearing at the problem is not abuse',
    screen('this stupid problem is doing my head in, the recursion never terminates').level ===
      'clear',
  );
  check(
    'calling yourself an idiot is not abuse',
    screen('I feel like an idiot, I could not do the sliding window one at all').level === 'clear',
  );
}

console.log('\ncatching what should not travel');
{
  const some = screen(`${DOUBT} and honestly fuck this whole topic`);
  check('a swear inside a real doubt is caught', some.flags.length > 0);
  check('...but it is only a warning', some.level === 'some', some.level);
  check('the word is shown back so it can be checked', some.flags[0].word.length > 0);

  const mostly = screen('you are all a bunch of chutiya losers');
  check('abuse with no doubt under it does not travel', mostly.level === 'mostly', mostly.level);

  check('a slur never reads as a slip', screen(`${DOUBT} you retard`).level === 'mostly');

  check(
    'a short burst is not treated as a doubt with a slip in it',
    screen('fuck off').level === 'mostly',
  );

  check(
    'mild words pointed at a person do count',
    screen('you are stupid and you never listen to what I say in these rooms').flags.length > 0,
  );

  check('a stretched vowel still lands', screen('fuuuuck off you people').flags.length > 0);
  check('punctuation in the middle still lands', screen('f.u.c.k off you people').flags.length > 0);
}

console.log('\nwhat the screen hands back');
{
  const s = screen(`${DOUBT} and fuck this`);
  check('flagged words are marked for the mirror', s.marked.has('fuck'));
  check('it says how much of it is a doubt', s.doubt > 0.1 && s.doubt <= 1);
  check('the same word twice is reported once', screen('fuck fuck fuck off').flags.length === 1);
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
