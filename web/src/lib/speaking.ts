/**
 * The voice partner's voice (22 October). SERVER ONLY - the key never leaves.
 *
 * smallest.ai's speech model, because it is the one with Indian voices that
 * sound like somebody from here: 144 of its 234 voices are Indian, and they
 * speak English, Hindi, Telugu and the rest. MEASURED 22 Oct from Hyderabad:
 * one short sentence comes back in about 0.8s, two sentences in one request
 * in 1.8s - so the partner is spoken a sentence at a time, the first one
 * while the second is still being made. lightning-v2 is retired (it answers
 * 410); this is v3.1. MP3 is half the size of WAV for the same sentence.
 *
 * Which company it is never reaches a screen, as with every model here.
 */

export const VOICES = { her: 'anuja', him: 'lakshya' } as const;
export type VoiceName = keyof typeof VOICES;

const SPEECH_URL = 'https://waves-api.smallest.ai/api/v1/lightning-v3.1/get_speech';

/** Longest single thing it will say in one request. A turn is three short sentences. */
export const MOST_SAY_CHARS = 500;

export function voiceAvailable(): boolean {
  return Boolean(process.env.SMALLEST_API_KEY);
}

export function voiceOf(v: unknown): VoiceName {
  return v === 'him' ? 'him' : 'her';
}

/** One sentence, spoken. Null when it could not be - the screen still shows the words. */
export async function speakIt(text: string, voice: VoiceName): Promise<Uint8Array | null> {
  const key = process.env.SMALLEST_API_KEY;
  const said = text.trim().slice(0, MOST_SAY_CHARS);
  if (!key || !said) return null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const r = await fetch(SPEECH_URL, {
        method: 'POST',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          text: said,
          voice_id: VOICES[voice],
          sample_rate: 24000,
          speed: 1.0,
          output_format: 'mp3',
        }),
      });
      if (r.ok) return new Uint8Array(await r.arrayBuffer());
      console.warn(`[say] refused: ${r.status} ${(await r.text()).slice(0, 200)}`);
      // About this request or this key, not a blip: asking again changes nothing.
      if (r.status === 400 || r.status === 401 || r.status === 403 || r.status === 410) return null;
    } catch (error) {
      console.warn(`[say] unreachable: ${error instanceof Error ? error.message.slice(0, 160) : ''}`);
    }
  }
  return null;
}

/* ---- what one ticket may spend ------------------------------------------ */

/**
 * The conversation rides on the microphone's ticket (`/api/listen`), which is
 * counted once against the person's day. What one ticket may spend on top of
 * hearing: plenty for a quarter of an hour of talking it through, and a
 * ceiling on a script that holds a ticket and loops. Kept in this server
 * copy's memory, like the phrase count in hearing.ts - it bounds a loop; the
 * daily count of tickets is the hard limit.
 */
const MOST_TURNS = 240;
const MOST_SAYS = 720;
/** "Have they finished?" is asked at most once a pause - see checkTurn in reader.ts. */
const MOST_CHECKS = 900;
type Spent = { turns: number; says: number; checks: number; until: number };
const spentOn = new Map<string, Spent>();

export function talkSpend(ticket: string, what: 'turn' | 'say' | 'check'): boolean {
  const now = Date.now();
  if (spentOn.size > 5000) for (const [k, v] of spentOn) if (v.until < now) spentOn.delete(k);
  const until = Number(ticket.split('.')[0]) * 1000;
  const was = spentOn.get(ticket) ?? { turns: 0, says: 0, checks: 0, until };
  const next: Spent =
    what === 'turn'
      ? { ...was, turns: was.turns + 1 }
      : what === 'say'
        ? { ...was, says: was.says + 1 }
        : { ...was, checks: was.checks + 1 };
  if (next.turns > MOST_TURNS || next.says > MOST_SAYS || next.checks > MOST_CHECKS) return false;
  spentOn.set(ticket, next);
  return true;
}
