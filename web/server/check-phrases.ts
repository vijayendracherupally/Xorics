/**
 * Where a phrase ends, what goes to the speech model, and what comes back.
 *
 *     node server/check-phrases.ts
 *
 * The microphone cannot be driven from this machine, so speech is made up
 * here as 100ms chunks with how much of each the voice detector called a
 * voice - the shape `listen.ts` feeds `phrases.ts`. The words a model returns
 * are the ones actually measured on 21 Oct: "Thank you." from a fan, our own
 * hint read back, a phrase stuck repeating itself.
 */

import {
  CHUNK_MS,
  CUT_AFTER_MS,
  LEAST_VOICE_MS,
  LONG_MS,
  MOST_MS,
  OPENING_MS,
  PREROLL_MS,
  RATE,
  TAIL_MS,
  cutNow,
  feed,
  newCutter,
  tailOf,
  wav,
  type Cutter,
  type Phrase,
} from '../src/lib/phrases.ts';
import { cleanHeard, tooFew } from '../src/lib/heard.ts';

let failed = 0;
function ok(name: string, pass: boolean, detail?: unknown) {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || detail === undefined ? '' : `  (${JSON.stringify(detail)})`}`);
  if (!pass) failed += 1;
}
function section(name: string) {
  console.log(`\n${name}`);
}

const SAMPLES = (RATE * CHUNK_MS) / 1000;
let stamp = 0;
/** A chunk whose first sample says which chunk it was, so a phrase can be traced back. */
function chunk(): Int16Array {
  const c = new Int16Array(SAMPLES);
  c[0] = stamp;
  stamp += 1;
  return c;
}
type Step = { ms: number; voice: boolean };
const talk = (ms: number): Step => ({ ms, voice: true });
const pause = (ms: number): Step => ({ ms, voice: false });

/** Runs a script of talking and pauses; every phrase cut, with the chunks it holds. */
function run(script: Step[], c: Cutter = newCutter()): { phrases: Phrase[]; ids: number[][]; c: Cutter } {
  const phrases: Phrase[] = [];
  for (const s of script) {
    for (let t = 0; t < s.ms; t += CHUNK_MS) {
      const p = feed(c, chunk(), s.voice ? CHUNK_MS : 0);
      if (p) phrases.push(p);
    }
  }
  const ids = phrases.map((p) => Array.from({ length: p.pcm.length / SAMPLES }, (_, i) => p.pcm[i * SAMPLES]));
  return { phrases, ids, c };
}
const fresh = () => {
  stamp = 0;
};

section('cutting at the pauses');
{
  fresh();
  const { phrases } = run([pause(400), talk(2000), pause(1000), talk(1500), pause(1000)]);
  ok('two sentences with a pause between are two phrases', phrases.length === 2, phrases.length);
  ok('a breath inside a sentence does not cut it', run([talk(1500), pause(400), talk(1500), pause(1000)]).phrases.length === 1);
  fresh();
  const { phrases: one } = run([talk(1000), pause(CUT_AFTER_MS - CHUNK_MS)]);
  ok('a pause just short of the cut leaves the phrase open', one.length === 0);
  fresh();
  const { phrases: two } = run([talk(1000), pause(CUT_AFTER_MS)]);
  ok('and reaching it ends the phrase', two.length === 1);
}

section('nothing said is never sent');
{
  fresh();
  ok('a microphone left open in a quiet room sends nothing', run([pause(60_000)]).phrases.length === 0);
  fresh();
  ok('a knock (100ms) is not a phrase', run([pause(3000), talk(100), pause(2000)]).phrases.length === 0);
  fresh();
  ok(`under ${LEAST_VOICE_MS}ms of voice is not a phrase`, run([pause(3000), talk(LEAST_VOICE_MS - CHUNK_MS), pause(2000)]).phrases.length === 0);
  fresh();
  ok(`${LEAST_VOICE_MS}ms is`, run([pause(3000), talk(LEAST_VOICE_MS), pause(2000)]).phrases.length === 1);
}

section('the first word and the last');
{
  fresh();
  // Pressed, thought for two seconds, then spoke: the grace keeps the phrase
  // open, so nothing between the press and the first word is cut away.
  const { phrases, ids } = run([pause(2000), talk(1500), pause(1000)]);
  ok('pressing and then thinking for 2s keeps one phrase', phrases.length === 1, phrases.length);
  ok('which starts at the press', ids[0]?.[0] === 0, ids[0]?.slice(0, 3));
  fresh();
  const later = run([pause(OPENING_MS + 2000), talk(1500), pause(1000)]);
  const first = later.ids[0] ?? [];
  const voiceAt = (OPENING_MS + 2000) / CHUNK_MS;
  ok(`a phrase starting later keeps ${PREROLL_MS}ms from before the voice`, first[0] === voiceAt - PREROLL_MS / CHUNK_MS, first[0]);
  const lastVoice = voiceAt + 1500 / CHUNK_MS - 1;
  ok(`and ${TAIL_MS}ms after it, no more`, first[first.length - 1] === lastVoice + TAIL_MS / CHUNK_MS, [first[first.length - 1], lastVoice]);
}

section('long talking');
{
  fresh();
  const { phrases } = run([talk(LONG_MS), pause(300), talk(2000), pause(1000)]);
  ok(`past ${LONG_MS / 1000}s a short pause ends the phrase`, phrases.length === 2 && phrases[0].ms <= LONG_MS + 600, phrases.map((p) => p.ms));
  fresh();
  const { phrases: run40 } = run([talk(40_000), pause(1000)]);
  ok(`never longer than ${MOST_MS / 1000}s, even with no pause at all`, run40.every((p) => p.ms <= MOST_MS), run40.map((p) => p.ms));
  const heard = run40.reduce((n, p) => n + p.ms, 0);
  ok('and nothing is lost where it was cut', heard >= 40_000, heard);
}

section('cutting now');
{
  fresh();
  const c = newCutter();
  run([talk(1200)], c);
  const p = cutNow(c);
  ok('the microphone going off mid-sentence sends the sentence', p !== null && p.ms >= 1200, p?.ms);
  ok('and leaves nothing open', cutNow(c) === null);
  fresh();
  const quiet = newCutter();
  run([pause(1000)], quiet);
  ok('off before anything was said sends nothing', cutNow(quiet) === null);
}

section('the file');
{
  const pcm = new Int16Array([0, 1000, -1000, 32767, -32768]);
  const f = wav(pcm);
  const v = new DataView(f.buffer);
  const tag = (at: number) => String.fromCharCode(...f.slice(at, at + 4));
  ok('a RIFF/WAVE file', tag(0) === 'RIFF' && tag(8) === 'WAVE' && tag(36) === 'data');
  ok('mono, 16 kHz, 16-bit', v.getUint16(22, true) === 1 && v.getUint32(24, true) === RATE && v.getUint16(34, true) === 16);
  ok('the samples, as they were', [0, 1, 2, 3, 4].every((i) => v.getInt16(44 + i * 2, true) === pcm[i]));
  ok('the right length', f.length === 44 + pcm.length * 2 && v.getUint32(40, true) === pcm.length * 2);
}

section('what comes back');
{
  const hint = 'DSA, LeetCode, Codeforces, TLE, DP, memoization, recursion, binary search, linked list.';
  ok('"Thank you." from a fan is dropped', cleanHeard(' Thank you.', hint) === '');
  ok('so is "Thanks for watching!"', cleanHeard('Thanks for watching!', hint) === '');
  ok('so is our own list read back', cleanHeard(' LeetCode, Codeforces, TLE.', hint) === '');
  ok('but "binary search" said on its own stays', cleanHeard('Binary search.', hint) === 'Binary search.');
  ok('"recursion" on its own stays', cleanHeard('recursion', hint) === 'recursion');
  const before = 'so my recursion works but it gives TLE on test nine';
  ok('the words just before, repeated word for word, are dropped', cleanHeard('it gives TLE on test nine', hint, before) === '');
  ok('a short repeat of them is speech ("on test nine")', cleanHeard('on test nine', hint, before) === 'on test nine');
  ok('stage directions go', cleanHeard('[Music]', hint) === '' && cleanHeard('so (coughs) the array', hint) === 'so the array');
  ok('a real sentence stays exactly as heard', cleanHeard(' Okay, so my recursion gives TLE on test 9.', hint) === 'Okay, so my recursion gives TLE on test 9.');
  ok('"thank you" inside a real sentence stays', cleanHeard('thank you, that makes sense about the heap', hint) === 'thank you, that makes sense about the heap');
  ok('a real sentence that happens to use a hint word stays', cleanHeard('I used binary search here', hint) === 'I used binary search here');
  ok('a loop is cut to once', cleanHeard('the left pointer the left pointer the left pointer the left pointer moves', hint) === 'the left pointer moves', cleanHeard('the left pointer the left pointer the left pointer the left pointer moves', hint));
  ok('two of the same word is speech, not a loop', cleanHeard('very very hard', hint) === 'very very hard');
}

section('a phrase heard as too few words gets a second opinion');
{
  // The one measured: an 8-second sentence came back as its last clause.
  ok('8s of voice heard as 8 words is too few', tooFew('What happens if all the elements are negative?', 8000));
  ok('5s heard as 11 words is fine', !tooFew('Why do we reset the current sum to zero when it goes negative?', 5000) === true);
  ok('a short phrase is never questioned', !tooFew('um so', 1500));
  ok('slow, careful speech (1.5 words a second) is fine', !tooFew('one two three four five six seven eight nine', 6000));
  ok('nothing at all from 4s of voice is too few', tooFew('', 4000));
}

section('what the model is told came before');
{
  ok('the last twenty words', tailOf('a '.repeat(30) + 'end').split(' ').length === 20);
  ok('nothing before the first phrase', tailOf('') === '');
}

console.log(failed === 0 ? '\nall good\n' : `\n${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
