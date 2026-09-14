/**
 * The caret rule, tested without a browser. Run it with:
 *   node server/check-caret.ts
 *
 * This exists because the thing it protects cannot be tested any other way here:
 * the in-app browser blocks the microphone outright, so the live path of a
 * phrase landing while somebody types can never be driven from a session. The
 * decision itself is pure, so it can be.
 *
 * What is being protected is one promise the whole screen rests on - that you
 * can reach into the middle of a sentence and fix a mangled word WITHOUT
 * stopping the microphone. If the caret does not survive a phrase landing, that
 * promise is broken and the screen is a lie.
 */

import { caretAfter, countWords, dropWords } from '../src/lib/caret.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const SAID = 'I am on coin change and the memo version';
const LANDED = `${SAID} is what I do not get`;

console.log('\na phrase landing while somebody is editing');
{
  // The bug. Caret sits inside "coin change"; a phrase lands on the end.
  const at = SAID.indexOf('coin') + 2;
  check('somebody mid-sentence is left exactly where they are', caretAfter(SAID, LANDED, at) === at);

  check(
    'somebody at the end follows the new words',
    caretAfter(SAID, LANDED, SAID.length) === LANDED.length,
  );

  check(
    'a caret past the old end still follows',
    caretAfter(SAID, LANDED, SAID.length + 5) === LANDED.length,
  );

  check('the very start is left alone', caretAfter(SAID, LANDED, 0) === 0);
}

console.log('\nwhen not to touch it at all');
{
  check('nothing changed', caretAfter(SAID, SAID, 4) === null);
  check('there was nothing there before', caretAfter('', 'first phrase', 0) === null);

  // Their own typing in the middle is not a prefix of the result, so the
  // browser's own handling is correct and must not be overridden.
  const typed = 'I am on coin change and the memoised version';
  check('their own edit in the middle is left to the browser', caretAfter(SAID, typed, 20) === null);

  // A mis-hear being repaired rewrites a word in place.
  const repaired = 'I am on coin change and the memoized version';
  check('a repair in the middle is left alone', caretAfter(SAID, repaired, 10) === null);

  check('deleting is left alone', caretAfter(LANDED, SAID, 5) === null);
}

console.log('\nthe ordinary case, typing at the end');
{
  // Typing one character at the end IS an append, and the answer happens to be
  // where the caret already is - so forcing it is harmless.
  const before = 'coin chang';
  const after = 'coin change';
  check('typing at the end lands at the end', caretAfter(before, after, before.length) === after.length);
}

console.log('\ntouching words that are still being heard');
{
  // His report, 10 September: tap a word, the cursor goes somewhere else. The
  // unfinished words were drawn but not in the field. Touching the surface now
  // makes them text, and the engine takes them off whatever it sends next.
  check('counts words however they are spaced', countWords('  going   chains is ') === 3);
  check('an empty stretch is no words', countWords('   ') === 0);
  check('claimed words come off the front', dropWords('going chains is where I get stuck', 3) === 'where I get stuck');
  check('claiming all of it leaves nothing', dropWords('going chains', 2) === '');
  check('claiming more than there is leaves nothing', dropWords('going chains', 5) === '');
  check('nothing claimed changes nothing', dropWords(' coin change ', 0) === 'coin change');

  // The whole sequence: "going chains is" is unfinished when they tap, becomes
  // text, and the finished segment then arrives carrying those words and more.
  const settled = 'I am doing coin change and';
  const unfinished = 'going chains is';
  const claimed = `${settled} ${unfinished}`;
  const fresh = dropWords('going chains is where I get stuck', countWords(unfinished));
  check(
    'the finished phrase adds only what came after the tap',
    `${claimed} ${fresh}` === `${settled} going chains is where I get stuck`,
  );
  const at = claimed.indexOf('chains') + 2;
  check('and a caret placed inside a claimed word stays there', caretAfter(claimed, `${claimed} ${fresh}`, at) === at);
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
