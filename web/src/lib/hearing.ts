/**
 * Turning one phrase of somebody's voice into text, on the server (21 Oct).
 *
 * Whisper on Groq first - free, about 0.3s for a sentence, and the best of
 * everything tried on Indian English and on DSA words - then Groq's larger
 * Whisper, then Deepgram, which takes as many at once as anybody sends and is
 * paid from the account's credit, so a busy minute on the free tier never
 * becomes a microphone that stops writing. Measured on 21 Oct, eight doubts in
 * Indian-accented voices, clean and with a fan: whisper-large-v3-turbo 1.5-1.9
 * words wrong in 100, whisper-large-v3 2.0-2.6, Deepgram nova-3 2.0-3.0.
 *
 * THE AUDIO PASSES THROUGH THIS SERVER on its way, and is never written
 * anywhere - it is forwarded in the same request and dropped. Said on
 * /privacy and on /speak, in those words.
 *
 * Server only: it holds the keys.
 */

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cleanHeard, englishOnly, foreign, tooFew } from '@/lib/heard';

/**
 * What the model is told to expect - spellings, not a sentence, so there is
 * nothing for it to say back. A prompt the model reads before the audio; it
 * is the only way to teach a speech model "TLE" and "Kadane".
 */
const TERMS =
  'DSA, LeetCode, Codeforces, TLE, DP, memoization, recursion, binary search, linked list, two pointers, sliding window, prefix sum, hash map, BFS, DFS, Dijkstra, Kadane, heap, priority queue, trie, segment tree, topological sort, greedy, backtracking, bitmask, XOR, C++, Java, Python.';

/** Deepgram's own way of being told the same: a few words to listen for. */
const KEYTERMS = ['TLE', 'memoization', 'Kadane', 'Dijkstra', 'BFS', 'DFS', 'DP', 'LeetCode', 'trie'];

type Hearer = {
  by: string;
  hear: (audio: Uint8Array, hint: string, signal: AbortSignal) => Promise<string>;
};

class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryMs: number | null,
  ) {
    super(message);
  }
}

async function refuse(r: Response): Promise<never> {
  const body = (await r.text()).slice(0, 300);
  const after = Number(r.headers.get('retry-after'));
  throw new Refused(`${r.status} ${body}`, r.status, Number.isFinite(after) && after > 0 ? after * 1000 : null);
}

function whisper(key: string, model: string): Hearer {
  return {
    by: `${model} on Groq`,
    hear: async (audio, hint, signal) => {
      const form = new FormData();
      form.append('file', new Blob([audio as BlobPart], { type: 'audio/wav' }), 'phrase.wav');
      form.append('model', model);
      // English, always. Left to guess, a phrase of Hinglish comes back in
      // Devanagari, which nothing after this can read.
      form.append('language', 'en');
      form.append('temperature', '0');
      form.append('response_format', 'json');
      form.append('prompt', hint);
      const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}` },
        body: form,
        signal,
        cache: 'no-store',
      });
      if (!r.ok) await refuse(r);
      return ((await r.json()) as { text?: string }).text ?? '';
    },
  };
}

function deepgram(key: string): Hearer {
  const query = [
    'model=nova-3',
    'language=en',
    'smart_format=true',
    'punctuate=true',
    // The account had Deepgram's "model improvement" sharing on (checked 21
    // Oct); this keeps a phrase out of it, request by request.
    'mip_opt_out=true',
    ...KEYTERMS.map((k) => `keyterm=${encodeURIComponent(k)}`),
  ].join('&');
  return {
    by: 'nova-3 on Deepgram',
    hear: async (audio, _hint, signal) => {
      const r = await fetch(`https://api.deepgram.com/v1/listen?${query}`, {
        method: 'POST',
        headers: { Authorization: `Token ${key}`, 'Content-Type': 'audio/wav' },
        body: audio as BodyInit,
        signal,
        cache: 'no-store',
      });
      if (!r.ok) await refuse(r);
      const j = (await r.json()) as {
        results?: { channels?: { alternatives?: { transcript?: string }[] }[] };
      };
      return j.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? '';
    },
  };
}

export function hearers(): Hearer[] {
  const out: Hearer[] = [];
  const groq = process.env.GROQ_API_KEY;
  if (groq) out.push(whisper(groq, 'whisper-large-v3-turbo'), whisper(groq, 'whisper-large-v3'));
  const dg = process.env.DEEPGRAM_API_KEY;
  if (dg) out.push(deepgram(dg));
  return out;
}

/** As in reader.ts: a refusal rests only as long as the service asked. */
const resting = new Map<string, number>();

function restFor(error: unknown): number {
  if (error instanceof Refused) {
    if (error.status === 429) return Math.min(error.retryMs ?? 20_000, 3_600_000) + 250;
    if (error.status === 401 || error.status === 403) return 30 * 60_000;
    if (error.status >= 500) return 20_000;
    return 0;
  }
  return 20_000;
}

/**
 * One phrase, heard by the first service that answers. `text` is null only
 * when every one of them failed - which the browser says, rather than
 * silently losing what somebody said.
 */
export async function hearIt(
  audio: Uint8Array,
  before: string,
  /** How much of the phrase the browser heard as voice, when it says. */
  voicedMs = 0,
  /**
   * The live words of a phrase still being said (23 Oct): a nicety, so the
   * free models only - the larger Whisper first, sparing the one the final
   * words lean on - one try each, no second opinion, and never the paid one.
   */
  live = false,
): Promise<{ text: string | null; by: string | null; tried: string[] }> {
  const every = hearers();
  const all = live ? every.filter((h) => h.by.includes('Groq')).reverse() : every;
  const tried: string[] = [];
  // The spellings, then the words just before this phrase - last, because
  // the model reads the end of its hint as what was said right before, so a
  // sentence that carries on across a pause is heard as one sentence. With
  // the list last it once started a phrase with "DSA," (measured 21 Oct).
  const hint = `${TERMS}${before ? ` ${before.slice(-160)}` : ''}`;
  const now = Date.now();
  const awake = all.filter((h) => (resting.get(h.by) ?? 0) <= now);
  let got: { text: string; by: string } | null = null;
  // English is the only way out (heard.ts): an answer in another script is no
  // answer - the next model is asked - and if every one gives one, what is in
  // English stays and the rest is "…".
  let strange: { text: string; by: string } | null = null;
  for (const h of awake.length ? awake : all) {
    try {
      const raw = await h.hear(audio, hint, AbortSignal.timeout(live ? 3000 : 8000));
      resting.delete(h.by);
      const text = cleanHeard(raw, TERMS, before);
      if (foreign(text)) {
        strange ??= { text: englishOnly(text), by: h.by };
        tried.push(`${h.by}: another script`);
        continue;
      }
      if (live) return { text, by: h.by, tried };
      if (!got) {
        got = { text, by: h.by };
        // Enough words for the time spoken: done. Too few: one second opinion.
        if (!tooFew(text, voicedMs)) return { ...got, tried };
        continue;
      }
      const words = (s: string) => (s ? s.split(/\s+/).length : 0);
      if (words(text) > words(got.text)) got = { text, by: h.by };
      return { ...got, tried };
    } catch (error) {
      const rest = restFor(error);
      if (rest > 0) resting.set(h.by, Date.now() + rest);
      const message = error instanceof Error ? error.message.slice(0, 160) : 'unreachable';
      tried.push(`${h.by}: ${message}`);
      console.warn(`[hear] ${h.by} refused: ${message}`);
    }
  }
  if (got) return { ...got, tried };
  return strange ? { ...strange, tried } : { text: null, by: null, tried };
}

/* ---- the ticket ---------------------------------------------------------- */

/**
 * Hearing is paid for phrase by phrase, so it is opened to a signed-in person
 * once per microphone session (the daily count in `/api/listen`) with a ticket
 * that lasts a quarter of an hour. Checking a ticket is one hash - no round
 * trip to the database for every phrase somebody says.
 */
export const TICKET_SECONDS = 15 * 60;

function secret(): Buffer {
  const set = process.env.HEAR_SECRET;
  if (set) return Buffer.from(set);
  // Derived from keys only this server holds, so a ticket cannot be made
  // anywhere else. Changing a key simply ends every open ticket.
  return createHash('sha256')
    .update(`xorics-hear|${process.env.GROQ_API_KEY ?? ''}|${process.env.DEEPGRAM_API_KEY ?? ''}`)
    .digest();
}

function sign(body: string): string {
  return createHmac('sha256', secret()).update(body).digest('base64url');
}

export function mintTicket(): { ticket: string; expiresIn: number } {
  const body = `${Math.floor(Date.now() / 1000) + TICKET_SECONDS}.${randomBytes(9).toString('base64url')}`;
  return { ticket: `${body}.${sign(body)}`, expiresIn: TICKET_SECONDS };
}

/**
 * What one ticket may spend: plenty for a quarter of an hour of somebody
 * actually talking (phrases end at pauses, so even nonstop talking is a few a
 * minute), and a ceiling on a script that holds a ticket and sends noise. The
 * count lives in this server copy's memory, so it bounds a loop rather than
 * proving anything across copies; the daily count of tickets is the hard limit.
 */
const TICKET_MOST_PHRASES = 300;
const TICKET_MOST_AUDIO_MS = 20 * 60_000;
/**
 * The live words re-send a phrase as it grows (about three times for a
 * six-second phrase), so they get their own, larger share - and spending it
 * only stops the live words, never the final ones.
 */
const TICKET_MOST_LIVE = 900;
const TICKET_MOST_LIVE_AUDIO_MS = 45 * 60_000;
const spentOn = new Map<string, { phrases: number; ms: number; live: number; liveMs: number; until: number }>();

/** Counts one phrase (or one live request) against its ticket. False once the ticket has spent its share. */
export function ticketSpend(ticket: string, audioBytes: number, live = false): boolean {
  const now = Date.now();
  if (spentOn.size > 5000) for (const [k, v] of spentOn) if (v.until < now) spentOn.delete(k);
  const until = Number(ticket.split('.')[0]) * 1000;
  const was = spentOn.get(ticket) ?? { phrases: 0, ms: 0, live: 0, liveMs: 0, until };
  const ms = (audioBytes / 32_000) * 1000;
  const next = live
    ? { ...was, live: was.live + 1, liveMs: was.liveMs + ms }
    : { ...was, phrases: was.phrases + 1, ms: was.ms + ms };
  if (next.phrases > TICKET_MOST_PHRASES || next.ms > TICKET_MOST_AUDIO_MS) return false;
  if (next.live > TICKET_MOST_LIVE || next.liveMs > TICKET_MOST_LIVE_AUDIO_MS) return false;
  spentOn.set(ticket, next);
  return true;
}

export function ticketOk(ticket: string | null): boolean {
  if (!ticket) return false;
  const at = ticket.lastIndexOf('.');
  if (at < 0) return false;
  const body = ticket.slice(0, at);
  const given = Buffer.from(ticket.slice(at + 1));
  const want = Buffer.from(sign(body));
  if (given.length !== want.length || !timingSafeEqual(given, want)) return false;
  const expires = Number(body.split('.')[0]);
  return Number.isFinite(expires) && expires * 1000 > Date.now();
}
