/**
 * Cutting somebody's speech into phrases, in their own browser (21 October).
 *
 * WHY THIS EXISTS. His words: the microphone is "everything", and it "holds
 * for five or six seconds" and then gets the words wrong. Every microphone
 * had been on the browser's own engine since 24 Sep (the streaming service
 * kept dropping live), and that engine is Chrome's - poor on Indian English
 * and on exactly the words a doubt is made of, and absent altogether in Brave
 * and Firefox. MEASURED 21 Oct on eight doubts read in Indian-accented voices,
 * clean and with a fan running: a real speech model gets about 98 words in
 * 100 right ("In Kadane's" was the one word all of them stumbled on).
 *
 * So the model hears every phrase, one phrase at a time: this file decides
 * where a phrase ends, `/api/hear` turns it into text, and the words land
 * about half a second after somebody pauses. Phrase by phrase rather than a
 * live stream because the model that hears Indian English best (Whisper)
 * takes whole recordings, because a request cannot "drop" mid-sentence the
 * way the stream did, and because nothing is sent but a phrase somebody said.
 *
 * Pure, no imports: `server/check-phrases.ts` drives it with made-up audio.
 */

/** One chunk from the worklet: 100ms of 16 kHz, 16-bit, mono. */
export const CHUNK_MS = 100;
export const RATE = 16000;

/** Kept from just before the voice starts, so a first syllable is never clipped. */
export const PREROLL_MS = 500;
/** A pause this long ends a phrase. Shorter than a breath between sentences. */
export const CUT_AFTER_MS = 700;
/**
 * Where somebody is dictating rather than conversing (/speak, /hello, the
 * debrief), a phrase ends at a longer pause (23 Oct). A thinking pause in the
 * middle of a sentence used to split it, and the model heard each half on its
 * own - "So I was using binary search. On the answer." Longer phrases are
 * heard with their own context; the live words (`peek`) mean nobody waits
 * for the pause to see them.
 */
export const DICTATION_CUT_AFTER_MS = 1000;
/**
 * The live words (23 Oct, his "not giving proper live transcription"): while
 * a phrase is still being said, what has been said of it so far is heard
 * again every this much new audio, and shown grey until the phrase ends.
 */
export const LIVE_EVERY_MS = 1200;
/** Not before this much voice in the phrase - a syllable is not worth a request. */
export const LIVE_FROM_MS = 500;
/** Past this long, any short pause ends it - a model hears a whole sentence best. */
export const LONG_MS = 15_000;
export const LONG_CUT_AFTER_MS = 300;
/** Never longer than this, pause or not: one request stays small and quick. */
export const MOST_MS = 28_000;
/** Kept after the last of the voice, so the end of the last word is not cut. */
export const TAIL_MS = 300;
/** Less voice than this in a phrase is a cough, a knock or a chair - never sent. */
export const LEAST_VOICE_MS = 300;
/**
 * In a conversation (the voice partner, 22 Oct) the floor is lower: "Yes.",
 * "No." and "Give me a hint." are whole turns there, and a quick "Give me a
 * hint" MEASURED at about 300ms of voice - on the line, so it was dropped
 * every time. What Whisper invents from a short noise is dropped by heard.ts.
 */
export const LEAST_VOICE_TALKING_MS = 150;
/** Right after the press, a pause does not end anything: people press, then think. */
export const OPENING_MS = 2_500;

/*
 * WHAT IT COSTS, AND THE RULES THAT KEEP IT SMALL (his ask, 21 Oct: "some
 * optimal rules to keep the cost minimum"). Only phrases with a voice in them
 * are ever sent - silence, a fan and a pause cost nothing. On top of that:
 */
/** Nothing said for this long turns the microphone off. One tap brings it back. */
export const QUIET_STOP_MS = 30_000;
/** This tab out of sight for this long turns it off: nobody is talking to it. */
export const AWAY_STOP_MS = 60_000;
/**
 * After this much speech in one press the microphone pauses, and one tap goes
 * on. Never a limit on how much anybody may say - a doubt said out loud is
 * usually under two minutes, and the pause is what stops a television or a
 * room full of other people talking from being sent for an hour.
 */
export const SPOKEN_PER_PRESS_MS = 120_000;
/** This many phrases in a row heard as no words at all is noise, not a person. */
export const EMPTY_STOP = 4;

export type Phrase = {
  pcm: Int16Array;
  /** How long it is. */
  ms: number;
  /** How much of it was voice. */
  voiced: number;
};

export type Cutter = {
  /** The last moments before a phrase, kept in case one starts. */
  pre: Int16Array[];
  chunks: Int16Array[];
  /** Whether a phrase is open. */
  on: boolean;
  /** Voice in the open phrase. */
  voiced: number;
  /** Since the last chunk with voice in it. */
  since: number;
  /** Index (in `chunks`) of the last chunk with voice in it, or -1. */
  last: number;
  /** Time left in the opening grace (see OPENING_MS). */
  opening: number;
  /** Less voice than this is never sent (LEAST_VOICE_MS, or less in a conversation). */
  least: number;
  /** The pause that ends a phrase (CUT_AFTER_MS, or longer for dictation). */
  cutAfter: number;
};

/**
 * A new microphone. It starts with a phrase open, because pressing and talking
 * at once is the commonest case and the first word must not be the price of
 * deciding whether anybody is speaking.
 */
export function newCutter(least = LEAST_VOICE_MS, cutAfter = CUT_AFTER_MS): Cutter {
  return { pre: [], chunks: [], on: true, voiced: 0, since: 0, last: -1, opening: OPENING_MS, least, cutAfter };
}

/** Joins chunks into one recording. */
export function joined(chunks: Int16Array[]): Int16Array {
  const out = new Int16Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

const PRE_CHUNKS = Math.round(PREROLL_MS / CHUNK_MS);
const TAIL_CHUNKS = Math.round(TAIL_MS / CHUNK_MS);

/** Ends the open phrase. Returns it when it had enough voice to be worth hearing. */
function close(c: Cutter, stillSpeaking: boolean): Phrase | null {
  // Everything after the voice plus a short tail is silence; the last of it
  // becomes the lead-in to whatever comes next.
  const end = c.last < 0 ? 0 : Math.min(c.chunks.length, c.last + 1 + TAIL_CHUNKS);
  const kept = c.chunks.slice(0, end);
  const rest = c.chunks.slice(end);
  const phrase: Phrase | null =
    c.voiced >= c.least && kept.length > 0
      ? { pcm: joined(kept), ms: kept.length * CHUNK_MS, voiced: c.voiced }
      : null;
  c.chunks = [];
  c.voiced = 0;
  c.last = -1;
  c.opening = 0;
  c.on = stillSpeaking;
  c.since = stillSpeaking ? 0 : c.since;
  c.pre = stillSpeaking ? [] : rest.slice(-PRE_CHUNKS);
  return phrase;
}

/**
 * One chunk heard. `voicedMs` is how much of it the voice detector (voice.ts)
 * called a voice. Returns a finished phrase when this chunk ended one.
 */
export function feed(c: Cutter, pcm: Int16Array, voicedMs: number): Phrase | null {
  const voice = voicedMs > 0;
  if (!c.on) {
    if (!voice) {
      c.pre.push(pcm);
      if (c.pre.length > PRE_CHUNKS) c.pre.shift();
      return null;
    }
    c.on = true;
    c.chunks = c.pre;
    c.pre = [];
    c.voiced = 0;
    c.last = -1;
  }
  c.chunks.push(pcm);
  if (voice) {
    c.voiced += voicedMs;
    c.since = 0;
    c.last = c.chunks.length - 1;
  } else {
    c.since += CHUNK_MS;
  }
  c.opening = Math.max(0, c.opening - CHUNK_MS);

  const length = c.chunks.length * CHUNK_MS;
  if (length >= MOST_MS) return close(c, voice);
  // Before anybody has said anything, the opening grace holds the phrase open.
  if (c.opening > 0 && c.voiced === 0) return null;
  if (c.since >= c.cutAfter) return close(c, false);
  if (length >= LONG_MS && c.since >= LONG_CUT_AFTER_MS) return close(c, false);
  return null;
}

/**
 * What has been said of the open phrase so far, for the live words - without
 * ending it. Null before there is enough voice in it to be worth hearing.
 */
export function peek(c: Cutter): Phrase | null {
  if (!c.on || c.voiced < LIVE_FROM_MS || c.chunks.length === 0) return null;
  return { pcm: joined(c.chunks), ms: c.chunks.length * CHUNK_MS, voiced: c.voiced };
}

/** End whatever is open now - the microphone going off, or a tap on the words. */
export function cutNow(c: Cutter): Phrase | null {
  if (!c.on) return null;
  // Everything heard goes, tail included: they stopped, nothing more is coming.
  c.last = c.voiced > 0 ? c.chunks.length - 1 : c.last;
  const phrase = close(c, false);
  c.on = false;
  return phrase;
}

/** A recording as a .wav file: the one format every speech service reads. */
export function wav(pcm: Int16Array, rate = RATE): Uint8Array {
  const bytes = pcm.length * 2;
  const out = new Uint8Array(44 + bytes);
  const view = new DataView(out.buffer);
  const text = (at: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(at + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, bytes, true);
  for (let i = 0; i < pcm.length; i += 1) view.setInt16(44 + i * 2, pcm[i], true);
  return out;
}

/** The last few words already heard - what the model is told came just before. */
export function tailOf(said: string, words = 20): string {
  return said.trim().split(/\s+/).slice(-words).join(' ');
}
