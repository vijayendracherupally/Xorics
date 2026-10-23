/**
 * One phrase of somebody's voice in, the words out (21 Oct). See
 * `lib/hearing.ts` for who hears it, and `lib/phrases.ts` for where a phrase
 * ends. Nothing here is kept: the audio is forwarded in this request and
 * dropped with it.
 *
 * POST, body: the phrase as a .wav. Headers: `x-hear`, the ticket from
 * `/api/listen`; `x-hear-before`, the last words already heard (optional);
 * `x-hear-voiced`, how many ms of it the browser heard as voice (optional);
 * `x-hear-live: 1` for the live words of a phrase still being said (23 Oct) -
 * free models only, counted apart, and a refusal costs only the live words.
 */

import { hearIt, ticketOk, ticketSpend } from '@/lib/hearing';

/** 28 seconds of 16 kHz, 16-bit mono is 896 KB; anything much bigger is not a phrase. */
const MOST_BYTES = 1_000_000;
/** A tenth of a second. Less is not worth a request. */
const LEAST_BYTES = 3_200;

export async function POST(request: Request) {
  const ticket = request.headers.get('x-hear');
  if (!ticket || !ticketOk(ticket)) {
    return Response.json({ error: 'ticket' }, { status: 401 });
  }
  const audio = new Uint8Array(await request.arrayBuffer());
  if (audio.byteLength > MOST_BYTES) return Response.json({ error: 'too-long' }, { status: 413 });
  if (audio.byteLength < LEAST_BYTES) return Response.json({ text: '' });
  const live = request.headers.get('x-hear-live') === '1';
  // Spent its share: the browser is told the ticket is done and asks for a
  // new one, which counts against the person's day. The live words' own
  // share running out only rests the live words.
  if (!ticketSpend(ticket, audio.byteLength, live)) {
    return live ? Response.json({ text: '', error: 'live' }, { status: 429 }) : Response.json({ error: 'ticket' }, { status: 401 });
  }

  let before = '';
  try {
    before = decodeURIComponent(request.headers.get('x-hear-before') ?? '').slice(-200);
  } catch {
    // A malformed hint is no hint.
  }

  const voiced = Number(request.headers.get('x-hear-voiced')) || 0;
  const { text } = await hearIt(audio, before, voiced, live);
  if (text === null) return Response.json({ text: '', error: 'busy' }, { status: 503 });
  return Response.json({ text });
}
