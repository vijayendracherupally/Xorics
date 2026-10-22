/**
 * One sentence of the voice partner, spoken (22 Oct). See `lib/speaking.ts`.
 *
 * POST `{ text, voice }` with the microphone's ticket in `x-hear` - the same
 * ticket the phrases go up with, counted once per session against the
 * person's day in `/api/listen`. Answers the sentence as MP3. Nothing is kept.
 */

import { ticketOk } from '@/lib/hearing';
import { MOST_SAY_CHARS, speakIt, talkSpend, voiceOf } from '@/lib/speaking';

export async function POST(request: Request) {
  const ticket = request.headers.get('x-hear');
  if (!ticket || !ticketOk(ticket)) return Response.json({ error: 'ticket' }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { text?: unknown; voice?: unknown } | null;
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) return Response.json({ error: 'empty' }, { status: 400 });
  if (text.length > MOST_SAY_CHARS) return Response.json({ error: 'too-long' }, { status: 413 });
  if (!talkSpend(ticket, 'say')) return Response.json({ error: 'ticket' }, { status: 401 });

  const audio = await speakIt(text, voiceOf(body?.voice));
  if (!audio) return Response.json({ error: 'busy' }, { status: 503 });
  return new Response(audio as BodyInit, {
    headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' },
  });
}
