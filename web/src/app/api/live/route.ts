/**
 * Talking to Xorics, live (23 October).
 *
 * GET  - is there a voice to talk to at all? (public: it spends nothing)
 * POST - a key for ONE conversation. The browser then talks to the voice
 *        model straight, over its own socket, so audio never passes through
 *        us. The key is good for one session (plus its reconnections), runs
 *        out in half an hour, and carries everything the model is told -
 *        locked: a page that sends its own instructions is ignored
 *        (MEASURED 23 Oct: a client setup saying "only say banana" changed
 *        nothing). Counted once against the person's day, like a microphone.
 *        With it, a ticket for `/api/hear`: anything of theirs the voice
 *        model writes down in another script is heard again, in English.
 * POST with `{ sum }` - the note a finished conversation is remembered by,
 *        from the reading pool. Counted as a read.
 *
 * Nothing said is kept here. The server log gets numbers only.
 */

import { admit } from '@/lib/gate';
import { mintTicket } from '@/lib/hearing';
import {
  aboutOf,
  DEFAULT_VOICE,
  intentOf,
  pickedOf,
  REMEMBER,
  setupFor,
  systemText,
  transcriptOf,
  voiceOf,
  type Line,
  type Remembered,
} from '@/lib/live-talk';
import { sumTalk } from '@/lib/reader';

const KEY = process.env.GEMINI_API_KEY;

export async function GET() {
  return Response.json({ available: Boolean(KEY) });
}

const text = (v: unknown, most: number) => (typeof v === 'string' ? v.slice(0, most) : '');

function linesOf(v: unknown, most: number): Line[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(-most)
    .map((l: { who?: unknown; text?: unknown; at?: unknown }) => ({
      who: l?.who === 'you' ? ('you' as const) : ('xo' as const),
      text: text(l?.text, 2000),
      at: typeof l?.at === 'number' ? l.at : 0,
    }))
    .filter((l) => l.text.trim());
}

function memoryOf(v: unknown): Remembered[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, REMEMBER)
    .map((m: { at?: unknown; title?: unknown; summary?: unknown; open?: unknown }) => ({
      at: text(m?.at, 40),
      title: text(m?.title, 80),
      summary: text(m?.summary, 400),
      open: text(m?.open, 200) || null,
    }))
    .filter((m) => m.title && m.summary);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: 'bad-request' }, { status: 400 });

  if (body.sum !== undefined) {
    const lines = linesOf(body.sum, 400);
    if (!lines.some((l) => l.who === 'you')) return Response.json({ summary: null });
    const no = await admit(request, 'read');
    if (no) return no;
    const began = Date.now();
    const { summary, by } = await sumTalk(transcriptOf(lines));
    console.log(`[live] sum ${JSON.stringify({ by, ms: Date.now() - began, lines: lines.length, ok: Boolean(summary) })}`);
    return Response.json({ summary });
  }

  if (!KEY) return Response.json({ error: 'unavailable' }, { status: 503 });
  const no = await admit(request, 'listen');
  if (no) return no;

  const intent = intentOf(body.intent);
  const voice = voiceOf(body.voice ?? DEFAULT_VOICE);
  const carried = body.carried as { said?: unknown; problem?: unknown } | undefined;
  const continued = body.continued as { title?: unknown; summary?: unknown; lines?: unknown } | undefined;
  const memory = memoryOf(body.memory);
  const system = systemText({
    intent,
    first: body.first === true,
    memory,
    about: aboutOf(body.about),
    carried: carried && text(carried.said, 4000).trim() ? { said: text(carried.said, 4000), problem: text(carried.problem, 1000) || null } : null,
    continued:
      continued && text(continued.title, 120)
        ? { title: text(continued.title, 120), summary: text(continued.summary, 600), lines: linesOf(continued.lines, 12) }
        : null,
    picked: pickedOf(body.picked),
    hello: body.hello === true,
    now: new Date(),
  });
  const handle = text(body.handle, 400) || null;

  const began = Date.now();
  const now = Date.now();
  const body2 = JSON.stringify({
    uses: 1,
    expireTime: new Date(now + 30 * 60_000).toISOString(),
    newSessionExpireTime: new Date(now + 90_000).toISOString(),
    bidiGenerateContentSetup: setupFor({ system, voice, handle }),
  });
  // Usually about a second. MEASURED 23 Oct: once it took more than eight, and
  // the person got the older partner - so a slow answer gets a second ask.
  type Minted = { name?: string; error?: { message?: string } };
  let got = null as Minted | null;
  let status = 0;
  for (let attempt = 1; attempt <= 2 && !got?.name; attempt += 1) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
        method: 'POST',
        headers: { 'x-goog-api-key': KEY, 'Content-Type': 'application/json' },
        body: body2,
        signal: AbortSignal.timeout(attempt === 1 ? 5000 : 8000),
      });
      status = r.status;
      got = (await r.json().catch(() => null)) as Minted | null;
      // A refusal for the key itself will not change on a second ask.
      if (!r.ok && r.status < 500 && r.status !== 429) break;
    } catch (e) {
      console.warn(`[live] token attempt ${attempt} failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (!got?.name) {
    console.warn(`[live] token refused: ${status} ${got?.error?.message?.slice(0, 200) ?? ''}`);
    return Response.json({ error: 'busy' }, { status: 503 });
  }
  console.log(
    `[live] token ${JSON.stringify({ intent, voice, memory: memory.length, about: aboutOf(body.about).length, picked: Boolean(pickedOf(body.picked)), resumed: Boolean(handle), first: body.first === true, hello: body.hello === true, ms: Date.now() - began })}`,
  );
  // With it, a ticket for our own English-only hearing (`/api/hear`): a turn
  // the voice model wrote down in another script is heard again in English.
  // Part of the same conversation, so it is not counted a second time.
  return Response.json({ token: got.name, expiresAt: now + 30 * 60_000, hear: mintTicket().ticket });
}
