/**
 * Whether somebody is speaking, decided in their own browser - so we only pay
 * for the seconds they are.
 *
 * WHY (his words, 14 September): "we simply can't let the users turn on their
 * microphone and then don't speak for a few minutes... the noise just
 * records... the tokens are burning". The streaming speech model is paid by the
 * minute of audio it is sent, and until this file every quarter-second of an
 * open microphone was sent - a fan, traffic, a hostel corridor - and it only
 * stopped after twenty seconds below a fixed loudness line that a fan never
 * goes under.
 *
 * WHAT IT DOES. Two measurements every 20ms - how loud the microphone is
 * overall, and how loud it is in the band voices live in (300-3400 Hz) - and
 * three rules:
 *  - SPEECH IS LOUDER THAN THIS ROOM, not than a fixed line. The room's own
 *    level is a quiet moment of the last three seconds - the tenth-quietest
 *    in a hundred, not the quietest. People pause between syllables and
 *    phrases and a fan does not, so a steady noise becomes the floor within
 *    three seconds and a voice stays above it. FOUND IN THE BROWSER, 14 Sep:
 *    a microphone's first moments are near-silent while it wakes up, that
 *    lull set the floor for three whole seconds, and a fan was sent as
 *    speech for four of them. So the first 0.3s never set the room, and one
 *    odd quiet moment later cannot either.
 *  - SPEECH LIVES IN THE VOICE BAND. A fan, traffic, a hum or a hiss put most
 *    of their energy outside it.
 *  - IT HAS TO LAST. 40ms before it counts as starting (a knock or a tap on
 *    the microphone is shorter), and 1.2s after the last of it before it counts
 *    as stopped - so a breath mid-sentence never cuts a word off, and the end
 *    of every sentence reaches the model, which needs that bit of quiet to
 *    finish it.
 * `listen.ts` pauses the recorder whenever this says nobody is speaking, so
 * that audio is never sent at all, and 45 seconds with nothing said turns the
 * microphone off. Noise never counts as saying something.
 *
 * NOT A MODEL, ON PURPOSE, FOR NOW. It runs fifty times a second on somebody's
 * phone, needs no download and costs nothing. A small neural voice detector
 * would tell a person from a television better; if noise still gets through
 * in real rooms, that is the one piece to swap, and `hear()` is its shape.
 *
 * Pure: no imports, so `server/check-voice.ts` drives it with made-up rooms.
 */

/** One measurement, every this often (the AudioWorklet's window). */
export const FRAME_MS = 20;
/** The room's level is the quietest moment in this long. */
export const ROOM_WINDOW_MS = 3000;
/** Speech is at least this many times louder, in the voice band, than the room. */
export const ABOVE_ROOM = 2.5;
/** Which quiet moment is the room: this share of the way up from the quietest. */
export const ROOM_QUANTILE = 0.1;
/** A microphone waking up is not the room. */
export const WARMUP_MS = 300;
/** Below this it is silence, however quiet the room. */
export const MIN_LEVEL = 0.004;
/** At least this share of the level is in the voice band. Hum and hiss sit below it. */
export const VOICE_SHARE = 0.45;
/** Voice has to last this long to count as starting to speak. */
export const ONSET_MS = 40;
/** And counts as still speaking this long after the last of it. */
export const HANGOVER_MS = 1200;
/** With nothing said for this long, the microphone turns off. */
export const QUIET_OFF_MS = 45_000;

/** Full-band loudness, and loudness in the voice band, over one frame (RMS). */
export type Frame = { rms: number; band: number };

export type Voice = {
  /** The voice-band level over the room window, as a ring. */
  recent: number[];
  next: number;
  /** Whether audio should be going up right now. */
  speaking: boolean;
  /** How long the current run of voice has lasted. */
  onset: number;
  /** Since the last frame of voice. */
  since: number;
  /** Since anything was actually said. Noise does not reset it. */
  quiet: number;
  /** Since the microphone opened. */
  age: number;
};

/**
 * A new microphone. It starts as speaking, so the first 1.2s go up while it
 * learns the room - somebody who presses the microphone and talks at once is
 * the commonest case, and their first word must not be the price of that.
 */
export function newVoice(): Voice {
  return {
    recent: new Array<number>(Math.round(ROOM_WINDOW_MS / FRAME_MS)).fill(Infinity),
    next: 0,
    speaking: true,
    onset: 0,
    since: 0,
    quiet: 0,
    age: 0,
  };
}

/** One frame heard, `ms` long. Returns whether audio should be going up. */
export function hear(v: Voice, f: Frame, ms: number): boolean {
  v.age += ms;
  if (v.age > WARMUP_MS) {
    v.recent[v.next] = f.band;
    v.next = (v.next + 1) % v.recent.length;
  }
  const heard = v.recent.filter((level) => level !== Infinity).sort((a, b) => a - b);
  // Nothing learned yet means nothing is voice yet - and a new microphone
  // counts as speaking for its first 1.2s anyway (newVoice).
  const room = heard.length > 0 ? heard[Math.floor(heard.length * ROOM_QUANTILE)] : Infinity;

  const voice = f.band >= Math.max(MIN_LEVEL, room * ABOVE_ROOM) && f.band >= VOICE_SHARE * f.rms;

  if (voice) {
    v.onset += ms;
    v.since = 0;
    if (v.onset >= ONSET_MS) v.speaking = true;
  } else {
    v.onset = 0;
    v.since += ms;
    if (v.since > HANGOVER_MS) v.speaking = false;
  }
  v.quiet = v.speaking && voice ? 0 : v.quiet + ms;
  return v.speaking;
}

/**
 * The room's level as it stands - the quiet the voice is measured against.
 * Infinity until anything has been learned. (23 Oct: the live partner holds
 * the microphone to a stricter line while its own voice is playing.)
 */
export function roomOf(v: Voice): number {
  const heard = v.recent.filter((level) => level !== Infinity).sort((a, b) => a - b);
  return heard.length > 0 ? heard[Math.floor(heard.length * ROOM_QUANTILE)] : Infinity;
}
