/**
 * What the room knows about itself, tested without two people, a microphone or
 * a network. Run it with:
 *   node server/check-room.ts
 *
 * None of this can be verified by using the app - it needs two humans on two
 * machines - so the decisions are proved here and only the wiring is left to be
 * seen in a browser.
 *
 * What is protected:
 *
 *   the one number the product shows about somebody is never a score
 *   it is not shown at all until there is enough to say it honestly
 *   nothing the room says to two strangers reads like a facilitator
 *   nothing in here needs a network, because nothing in a room may leave it
 */

import {
  ENOUGH_TO_SHARE_S,
  NOTHING_CARRIED,
  OPENERS,
  QUIET_AFTER_MS,
  ROOM_MS,
  aboutShare,
  carriedFrom,
  elapsed,
  inWords,
  opener,
  share,
} from '../src/lib/room.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

console.log('\nwho has been talking');
{
  check('nothing said, nothing claimed', share({ mine: 0, theirs: 0 }) === null);

  // Before there is enough, any number is invented. A percentage on screen from
  // four seconds of audio is the product making something up with a percent
  // sign after it.
  check('too little to be honest about', share({ mine: 3, theirs: 4 }) === null);
  check(
    'just under the line is still nothing',
    share({ mine: ENOUGH_TO_SHARE_S / 2 - 0.5, theirs: ENOUGH_TO_SHARE_S / 2 - 0.5 }) === null,
  );

  const even = share({ mine: 60, theirs: 60 });
  check('an even split reads even', even?.mine === 50 && even?.theirs === 50);

  const lopsided = share({ mine: 29, theirs: 71 });
  check('the artboard case comes out right', lopsided?.mine === 29 && lopsided?.theirs === 71);

  // Two halves of one whole. A pair that did not add to a hundred would be the
  // one number in the product that visibly does not make sense.
  for (const [a, b] of [
    [1, 99],
    [33, 67],
    [50.4, 49.6],
    [100, 20],
  ]) {
    const s = share({ mine: a, theirs: b });
    check(`${a}/${b} adds to a hundred`, (s?.mine ?? 0) + (s?.theirs ?? 0) === 100);
  }

  const silent = share({ mine: 0, theirs: 120 });
  check('saying nothing at all is a real answer', silent?.mine === 0 && silent?.theirs === 100);
}

console.log('\nwhat the room is allowed to say about the split');
{
  // The one thing worth saying, and it is the product's own stated purpose
  // checked against a measurement rather than an opinion about how much anybody
  // ought to talk.
  check('it speaks up when somebody came to explain and has not', aboutShare(29, true).length > 0);
  check('and not when they came to understand', aboutShare(29, false) === '');
  check('and not when they have been talking', aboutShare(60, true) === '');
  check('and never about talking too much', aboutShare(95, true) === '' && aboutShare(95, false) === '');

  const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;
  const scoring = /\b(?:score|grade|rating|rank|percentile|should|ought|too much|too little)\b/i;
  const lines = [aboutShare(29, true), aboutShare(10, true), aboutShare(34, true)].filter(Boolean);
  check('nothing it says is a verdict', !lines.some((l) => VERDICT.test(l)), lines.join(' | '));
  check('and nothing it says is a score', !lines.some((l) => scoring.test(l)), lines.join(' | '));
}

console.log('\nsomething to say when nobody can think of anything');
{
  check('there are some', OPENERS.length >= 10);
  check('every one is a sentence somebody could say out loud', OPENERS.every((o) => /[?.]$/.test(o.text)));
  check('none of them is long', OPENERS.every((o) => o.text.split(/\s+/).length <= 14));

  // Nothing that sounds like a facilitator, a workshop or a prompt card. Two
  // strangers at one in the morning will not say any of these words.
  const meeting = /\b(?:let us|let's explore|circle back|align|framework|deep dive|unpack|synerg|takeaway|action item|reflect on)\b/i;
  check('nothing reads like a meeting', !OPENERS.some((o) => meeting.test(o.text)));

  // And nothing that tells either of them what they are like.
  const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;
  check('nothing reads as a verdict', !OPENERS.some((o) => VERDICT.test(o.text)));

  check('somebody here to understand gets one', opener('understand', [], 0).length > 0);
  check('somebody here to explain gets one', opener('explain', [], 0).length > 0);
  check('somebody who did not say gets one', opener('either', [], 0).length > 0);

  // The ones written for the other half of the room are not offered.
  const forExplain = OPENERS.filter((o) => o.for === 'explain').map((o) => o.text);
  const picks = Array.from({ length: 40 }, (_, i) => opener('understand', [], i));
  check('and never one written for the other side', !picks.some((p) => forExplain.includes(p)));

  // Pressing "give me another" has to actually give another.
  const first = opener('either', [], 3);
  const second = opener('either', [first], 3);
  check('asking again gives a different one', first !== second);

  // Once they have all been offered it starts again rather than going blank.
  const all = OPENERS.map((o) => o.text);
  check('and it never runs out', opener('either', all, 5).length > 0);

  check('the same seed gives the same line', opener('either', [], 7) === opener('either', [], 7));

  // The one nobody ever says has to be in there. It is the whole reason the
  // panel exists: somebody has to be allowed to admit this, and it is far
  // easier when the screen has already said it for them.
  check('the one nobody ever says is in the bank', all.some((t) => /gone blank/i.test(t)));
}

console.log('\nthe clock');
{
  check('the start', elapsed(0) === '00:00');
  check('it pads', elapsed(9_000) === '00:09');
  check('the artboard case', elapsed(8 * 60_000 + 12_000) === '08:12');
  check('a full room', elapsed(ROOM_MS) === '30:00');
  // Nothing is cut off when the half hour passes, so the clock has to keep going.
  check('and it keeps going past it', elapsed(ROOM_MS + 90_000) === '31:30');
  check('nothing goes backwards', elapsed(-5_000) === '00:00');
  check('half an hour is half an hour', ROOM_MS === 1_800_000);
  check('a minute of nothing is a minute', QUIET_AFTER_MS === 60_000);
}

console.log('\nseconds, said the way a person would');
{
  check('small numbers', inWords(4) === 'four');
  check('the teens', inWords(17) === 'seventeen');
  check('round tens', inWords(40) === 'forty');
  check('and the rest', inWords(43) === 'forty-three');
  check('the artboard case', inWords(64) === 'sixty-four');
  check('exactly a minute', inWords(60) === 'sixty');
  check('past two minutes it gives up and counts', inWords(180) === '3 minutes');
  check('nothing goes negative', inWords(-3) === 'zero');
}

console.log('\nwhat each of them carries in');
{
  check('nothing read, nothing carried', carriedFrom(undefined).wall === '');
  check('an empty reading carries nothing', carriedFrom([]).want === NOTHING_CARRIED.want);

  const withWall = carriedFrom([
    { text: 'reaches for recursion before a table' },
    { text: 'reads like an explanation gap rather than a coding one', wall: true },
  ]);
  check('the wall is the line it carries', withWall.wall.includes('explanation gap'));

  check(
    'somebody who wants it to click is here to understand',
    carriedFrom([{ text: 'wants it to finally click' }]).want === 'understand',
  );
  check(
    'somebody who wants to say it out loud is here to explain',
    carriedFrom([{ text: 'wants to be able to explain it out loud' }]).want === 'explain',
  );
  check(
    'both at once is neither, and that is fine',
    carriedFrom([{ text: 'wants to understand it and explain it' }]).want === 'either',
  );
  check(
    'and saying neither is the normal case',
    carriedFrom([{ text: 'reaches for recursion before a table' }]).want === 'either',
  );
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
