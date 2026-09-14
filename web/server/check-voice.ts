/**
 * Whether somebody is speaking - so we only pay for the seconds they are.
 *
 *     node server/check-voice.ts
 *
 * The microphone cannot be driven from this machine, so the rooms are made up
 * here as the two levels `voice.ts` sees every 20ms: a quiet room, a fan, a
 * hiss, a steady whine in the voice band, a knock, and somebody talking in
 * syllables with the small dips between them that real speech has.
 */

import {
  FRAME_MS,
  HANGOVER_MS,
  ONSET_MS,
  QUIET_OFF_MS,
  ROOM_WINDOW_MS,
  hear,
  newVoice,
  type Frame,
  type Voice,
} from '../src/lib/voice.ts';

let failed = 0;
function ok(name: string, pass: boolean, detail?: unknown) {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || detail === undefined ? '' : `  (${JSON.stringify(detail)})`}`);
  if (!pass) failed += 1;
}
function section(name: string) {
  console.log(`\n${name}`);
}

const QUIET: Frame = { rms: 0.0015, band: 0.001 };
const FAN: Frame = { rms: 0.05, band: 0.01 }; // loud, mostly below the voice band
const HISS: Frame = { rms: 0.05, band: 0.018 }; // loud and broad
const WHINE: Frame = { rms: 0.02, band: 0.019 }; // steady, and right in the voice band

const frames = (ms: number) => Math.round(ms / FRAME_MS);
const hold = (ms: number, f: Frame): Frame[] => new Array<Frame>(frames(ms)).fill(f);
/** Talking over a background: 160ms syllables, 90ms dips back to it. */
function talk(ms: number, under: Frame): Frame[] {
  const out: Frame[] = [];
  for (let t = 0; t < ms; t += FRAME_MS) {
    out.push(t % 250 < 160 ? { rms: under.rms + 0.06, band: under.band + 0.05 } : under);
  }
  return out;
}
function run(list: Frame[], v: Voice = newVoice()): boolean[] {
  return list.map((f) => hear(v, f, FRAME_MS));
}
const seconds = (sent: boolean[]) => (sent.filter(Boolean).length * FRAME_MS) / 1000;

section('noise is never somebody speaking');
{
  const quiet = run(hold(10_000, QUIET));
  ok('a quiet room: nothing goes up after the first moment', quiet.slice(frames(HANGOVER_MS + 100)).every((s) => !s));
  for (const [name, noise] of [['a fan', FAN], ['a hiss', HISS]] as const) {
    const v = newVoice();
    const sent = run(hold(60_000, noise), v);
    ok(`${name}: nothing goes up after the first moment`, sent.slice(frames(HANGOVER_MS + 100)).every((s) => !s), seconds(sent));
    ok(`${name}: a minute of it turns the microphone off`, v.quiet >= QUIET_OFF_MS, v.quiet);
  }
  const v = newVoice();
  run(hold(3000, QUIET), v);
  const whine = run(hold(10_000, WHINE), v);
  ok(
    'a steady whine in the voice band becomes the room within a few seconds',
    whine.slice(frames(ROOM_WINDOW_MS + HANGOVER_MS + 200)).every((s) => !s),
    seconds(whine),
  );
  // FOUND IN THE BROWSER: a microphone's first moments are near-silent while
  // it wakes up. When the quietest moment was the room, that lull made a fan
  // look like speech for three seconds.
  // The noise the browser test actually made: its level and its share of the
  // voice band wobble from moment to moment, some of them over the line.
  const WOBBLE: Frame[] = [
    { rms: 0.03, band: 0.0095 },
    { rms: 0.025, band: 0.014 },
    { rms: 0.035, band: 0.018 },
    { rms: 0.028, band: 0.012 },
  ];
  const wobble = (ms: number) => Array.from({ length: frames(ms) }, (_, i) => WOBBLE[i % WOBBLE.length]);
  const waking = run([...hold(100, { rms: 0.0005, band: 0.0003 }), ...wobble(10_000)]);
  ok(
    'a microphone waking up does not make the noise after it look like speech',
    waking.slice(frames(100 + HANGOVER_MS + 100)).every((s) => !s),
    seconds(waking),
  );
  const knock = newVoice();
  run(hold(3000, QUIET), knock);
  const bang = run([{ rms: 0.2, band: 0.15 }, ...hold(2000, QUIET)], knock);
  ok('one knock is not starting to speak', bang.every((s) => !s));
}

section('somebody speaking is always heard');
{
  for (const [name, under] of [['in a quiet room', QUIET], ['over a fan', FAN], ['over a hiss', HISS]] as const) {
    const v = newVoice();
    run(hold(5000, under), v);
    const sent = run(talk(3000, under), v);
    const first = sent.indexOf(true);
    ok(`${name}: heard within ${ONSET_MS}ms of starting`, first >= 0 && first * FRAME_MS <= ONSET_MS, first * FRAME_MS);
    ok(`${name}: never dropped between syllables`, sent.slice(first).every(Boolean));
    const after = run(hold(3000, under), v);
    // The last syllable of talk(3000) ends 90ms before it does: 2750 + 160.
    const stopped = after.indexOf(false) * FRAME_MS + 90;
    ok(
      `${name}: stops going up about ${HANGOVER_MS / 1000}s after the last word`,
      stopped >= HANGOVER_MS && stopped <= HANGOVER_MS + 3 * FRAME_MS,
      stopped,
    );
    ok(`${name}: saying something resets the clock to off`, v.quiet < 4000, v.quiet);
  }
}

section('what it saves');
{
  // A minute with the microphone open: 30 seconds of it is somebody talking.
  const minute = [
    ...hold(5000, FAN),
    ...talk(20_000, FAN),
    ...hold(15_000, FAN),
    ...talk(10_000, FAN),
    ...hold(10_000, FAN),
  ];
  const sent = run(minute);
  const paid = seconds(sent);
  ok('a minute open, half of it talking: about half a minute goes up, not a minute', paid >= 30 && paid <= 35, paid);
  const talking = [...talk(20_000, FAN).keys()].map((i) => i + frames(5000));
  ok('and every word of it does', talking.slice(2).every((i) => sent[i]));
}

console.log(failed === 0 ? '\nall good\n' : `\n${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
