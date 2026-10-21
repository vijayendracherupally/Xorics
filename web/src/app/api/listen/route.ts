/**
 * Opening the microphone to a real speech model.
 *
 * GET  - is one configured at all? (public: it spends nothing)
 * POST - a ticket to send phrases to `/api/hear` with, for a quarter of an
 *        hour. Counted once per microphone session against the person's
 *        daily limit (`admit`, kind 'listen'), so a signed-out visitor or a
 *        script cannot spend the keys. Refused, the browser falls back to its
 *        own built-in engine - it hears worse, and the screen says which.
 *
 * WHAT CHANGED ON 21 OCT. This minted a streaming token for Pulse (and before
 * that Deepgram), and the browser held a live socket to the service. That
 * line kept dropping on xorics.com for reasons never found, so since 24 Sep
 * every microphone had been on Chrome's own engine - which he measured as
 * "0% accuracy". Now the browser cuts its speech into phrases and each one is
 * heard by Whisper (Deepgram behind it); see `lib/phrases.ts`, `lib/hearing.ts`.
 *
 * POST with `{ report }` is a session that failed in somebody's browser,
 * logged so it can be found (numbers and the service's words only - never
 * anything they said). Costs nothing, so it is not counted.
 */

import { admit, signedIn } from '@/lib/gate';
import { hearers, hearIt, mintTicket } from '@/lib/hearing';

export async function GET(request: Request) {
  const all = hearers();
  if (all.length > 0 && new URL(request.url).searchParams.has('check')) {
    const no = await admit(request, 'listen');
    if (no) return no;
    // One real phrase through the chain: half a second of a 220 Hz hum. The
    // words do not matter (a hum is no words); that each service answered does.
    const pcm = new Int16Array(8000);
    for (let i = 0; i < pcm.length; i += 1) pcm[i] = Math.round(3000 * Math.sin((2 * Math.PI * 220 * i) / 16000));
    const { wav } = await import('@/lib/phrases');
    const began = Date.now();
    const heard = await hearIt(wav(pcm), '');
    return Response.json({
      available: true,
      hearers: all.map((h) => h.by),
      answeredBy: heard.by,
      text: heard.text,
      ms: Date.now() - began,
      tried: heard.tried,
    });
  }
  return Response.json({ available: all.length > 0 });
}

export async function POST(request: Request) {
  const sent = (await request
    .clone()
    .json()
    .catch(() => null)) as { report?: Record<string, unknown> } | null;
  if (sent?.report) {
    const out = await signedIn(request);
    if (out) return out;
    console.warn(`[listen] a session failed in the browser: ${JSON.stringify(sent.report).slice(0, 800)}`);
    return new Response(null, { status: 204 });
  }

  if (hearers().length === 0) {
    return Response.json(
      { error: 'no-model', detail: 'No speech model is configured on this server.' },
      { status: 503 },
    );
  }

  const no = await admit(request, 'listen');
  if (no) return no;

  return Response.json({ mode: 'phrases', ...mintTicket() });
}
