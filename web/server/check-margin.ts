/**
 * What it costs to read somebody who is still talking.
 *
 *     node server/check-margin.ts
 *
 * The rule these pin is in `src/lib/margin.ts`, and the four things it has to
 * keep true are all about the experience rather than the money:
 *
 *   - the FIRST read is never made to wait for growth, because /debrief and
 *     /hello show nothing at all until a model answers;
 *   - the SETTLE read is never refused by the preview budget, because it is what
 *     makes the next screen instant;
 *   - the same words are never read twice;
 *   - but DIFFERENT words always can be, including shorter ones - somebody who
 *     deletes a paragraph and rewrites it must not be left looking at an answer
 *     to a sentence they no longer have.
 *
 * A change that saves money by breaking any of those is what this suite is for.
 * The last two were both found by driving the real screen, not by reading.
 */

import {
  CEILING,
  FRESH,
  GROWTH,
  MOST,
  SETTLE_MS,
  after,
  reads,
  worthGrowing,
  worthSettling,
  type Spent,
} from '../src/lib/margin.ts';

let failed = 0;
function ok(name: string, got: unknown, want: unknown) {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  console.log(
    `  ${pass ? 'ok  ' : 'FAIL'}  ${name}: ${JSON.stringify(got)}${pass ? '' : ` (wanted ${JSON.stringify(want)})`}`,
  );
  if (!pass) failed += 1;
}

/** Talk from nothing to `words`, pausing every `every` words. */
function talking(words: number, every: number): number[] {
  const pauses: number[] = [];
  for (let n = every; n <= words; n += every) pauses.push(n);
  if (pauses[pauses.length - 1] !== words) pauses.push(words);
  return pauses;
}

/** A stand-in sentence of `n` words, so identity and count agree. */
function say(n: number): string {
  return Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
}

console.log('\nthe numbers themselves');
ok('a second preview needs a real new chunk', GROWTH, 25);
ok('previews are capped', MOST, 3);
ok('a settle is a stop, not a breath', SETTLE_MS >= 5000, true);
ok('and a backstop above all of it', CEILING > MOST, true);

console.log('\nthe first read is never made to wait');
// /debrief and /hello have no free word list: nothing is on those screens until
// a model answers, so a first read gated on growth would leave them blank.
ok('four words, nothing read yet', worthGrowing(4, FRESH), true);
ok('one word past the caller threshold', worthGrowing(1, FRESH), true);
ok('but only the first one is free', worthGrowing(10, after('growth', 4, say(4), FRESH)), false);

console.log('\na later preview');
{
  const one = after('growth', 20, say(20), FRESH);
  ok('a clause more is not enough', worthGrowing(20 + GROWTH - 1, one), false);
  ok('a new chunk is', worthGrowing(20 + GROWTH, one), true);
  ok('counted from the last read, not from zero', worthGrowing(30, one), false);
}
{
  const spent: Spent = { words: 0, mark: '', times: MOST, all: MOST };
  ok('the preview budget runs out', worthGrowing(10_000, spent), false);
}

console.log('\nthe settle read is reserved');
{
  const broke: Spent = { words: 500, mark: say(500), times: MOST, all: MOST };
  ok('allowed with the preview budget spent', worthSettling(say(600), broke), true);
  const done = after('settle', 600, say(600), broke);
  ok('a settle does not spend the preview budget', done.times, MOST);
  ok('the same pause never reads twice', worthSettling(say(600), done), false);
  ok('but saying more and stopping again does read', worthSettling(say(640), done), true);
}
{
  // The bug this caught in the browser: both timers are armed from one state, so
  // the growth read at two seconds does not disarm the settle timer behind it.
  // The rule has to be asked again at firing time, and answer no.
  const previewed = after('growth', 45, say(45), FRESH);
  ok('a preview just covered these words', worthSettling(say(45), previewed), false);
}

console.log('\nwords that changed without growing');
{
  // The second browser finding. A count says "not more than last time" and
  // refuses for ever; identity says "different words" and reads them.
  const read = after('settle', 200, say(200), FRESH);
  ok('deleted half and rewrote it shorter', worthSettling(say(90), read), true);
  ok('same length, different sentence', worthSettling(`${say(199)} other`, read), true);
  ok('genuinely unchanged', worthSettling(say(200), read), false);
}

console.log('\nwhat a real doubt costs');
{
  // Two minutes, about 220 words, a breath every 20 words, stopping at the end.
  const pauses = talking(220, 20);
  ok('previews plus the one that matters', reads(pauses, [pauses.length - 1]), MOST + 1);
  ok('nobody stops, so no reserved read', reads(pauses), MOST);
}
{
  // The debrief's twenty seconds: about 45 words with three breaths, then a stop.
  // Two, not three: the second preview happened to land on the words they
  // finished with, so the reserved read had nothing left to buy.
  const pauses = talking(45, 15);
  ok('a debrief is two reads', reads(pauses, [pauses.length - 1]), 2);
  ok('it was one per breath before, unbounded', pauses.length, 3);
}
{
  // Here the preview does NOT cover the end, so the reserved read earns its keep.
  const pauses = talking(40, 20);
  ok('a short doubt: one preview, one reserved', reads(pauses, [pauses.length - 1]), 2);
}
{
  ok('almost nothing said, then a stop', reads([6], [0]), 1);
}

console.log('\nnothing can run the bill away');
{
  const pauses = talking(2000, 20);
  ok('a ten-minute monologue, no stops', reads(pauses), MOST);
  ok('and with a stop at the end', reads(pauses, [pauses.length - 1]), MOST + 1);
}
{
  const pauses = talking(4000, 40);
  const everyOne = pauses.map((_, i) => i);
  ok('a stop at every single pause', reads(pauses, everyOne), CEILING);
  ok('never past the backstop', reads(pauses, everyOne) <= CEILING, true);
}
{
  ok('three stops at the same words', reads([40, 40, 40], [0, 1, 2]), 1);
}

console.log('\nthe saving, stated');
{
  const pauses = talking(220, 20);
  const now = reads(pauses, [pauses.length - 1]);
  const before = Math.min(6, Math.floor(220 / 8)) + 1; // six previews + the read-back
  ok('a two-minute doubt, model calls', now, 4);
  ok('it used to be', before, 7);
  ok('and the words they send have been read', worthSettling(say(220), after('settle', 220, say(220), FRESH)), false);
}

console.log(failed === 0 ? '\nall good\n' : `\n${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
