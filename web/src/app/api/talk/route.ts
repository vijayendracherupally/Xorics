/**
 * The voice partner's side of the conversation (22 Oct, rebuilt 23 Oct). The
 * rules are in `lib/talk.ts`, the three model calls in `lib/reader.ts`, the
 * voice in `lib/speaking.ts`; the design is VOICE-PARTNER.md.
 *
 * GET  - is there a partner to talk to at all (a model and a voice)? Public:
 *        it spends nothing.
 * POST - with the microphone's ticket in `x-hear` (counted once per session
 *        against the person's day by `/api/listen`):
 *   `{ mode: 'check', said, it }` - have they finished their turn? A small
 *        model's verdict, or null; no voice.
 *   `{ mode: 'plan', said, voice, speak? }` - there is a doubt in what they
 *        said: the private notes, and the problem said back (spoken unless
 *        `speak` is false - the notes made beside a conversation are silent).
 *   `{ mode: 'open', way, turns, voice }` - their turn is over and there are
 *        no notes yet: if what they have said holds a doubt, the notes are made
 *        and the doubt is SAID BACK - never answered on the spot (23 Oct, the
 *        browser test: a reply made before the notes answered the whole doubt
 *        in three long sentences); if not, an ordinary reply.
 *   `{ mode: 'turn', plan, way, turns, voice }` - their turn is over: our reply.
 * A spoken answer is `{ say: string[], audio }`: the reply in the sentences it
 * is spoken in, the first one already spoken (base64 MP3), so the browser can
 * start talking while it asks for the rest from `/api/say`.
 *
 * Nothing here is kept. What they said is sent to a model and dropped. The
 * server log gets one line of numbers per turn, never their words.
 */

import { ticketOk } from '@/lib/hearing';
import { checkTurn, planIt, providers, talkIt } from '@/lib/reader';
import { speakIt, talkSpend, voiceAvailable, voiceOf, type VoiceName } from '@/lib/speaking';
import {
  asksIfHuman,
  cleanPlan,
  distressed,
  DISTRESS_LINES,
  LOST_LINE,
  NOT_A_PERSON,
  sentencesOf,
  spokenParts,
  theirWords,
  wayOf,
  wordCount,
  type Plan,
  type Said,
  type Way,
} from '@/lib/talk';

/** Most turns sent back to us; the reader keeps the latest two dozen anyway. */
const MOST_TURNS = 60;
const MOST_TURN_CHARS = 2000;
const MOST_SAID_CHARS = 8000;

export async function GET() {
  return Response.json({ available: providers().length > 0 && voiceAvailable() });
}

type Reply = {
  say: string[];
  audio: string | null;
  plan?: Plan | null;
  way?: Way | null;
  wrap?: boolean;
  /** Where the time went, for measuring. Never a vendor's name. */
  ms: Record<string, number>;
};

async function spoken(lines: string[], voice: VoiceName): Promise<string | null> {
  const audio = lines[0] ? await speakIt(lines[0], voice) : null;
  return audio ? Buffer.from(audio).toString('base64') : null;
}

function turnsOf(raw: unknown): Said[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-MOST_TURNS)
    .map((t: unknown) => {
      const o = (t ?? {}) as { who?: unknown; text?: unknown };
      return {
        who: o.who === 'it' ? ('it' as const) : ('them' as const),
        text: typeof o.text === 'string' ? o.text.trim().slice(0, MOST_TURN_CHARS) : '',
      };
    })
    .filter((t) => t.text);
}

const textOf = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Said whatever a model thinks: distress, and "are you a real person?". */
async function fixed(lines: string[], voice: VoiceName, began: number): Promise<Reply> {
  return { say: lines, audio: await spoken(lines, voice), ms: { total: Date.now() - began } };
}

export async function POST(request: Request) {
  const began = Date.now();
  const ticket = request.headers.get('x-hear');
  if (!ticket || !ticketOk(ticket)) return Response.json({ error: 'ticket' }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: 'empty' }, { status: 400 });
  const voice = voiceOf(body.voice);

  if (body.mode === 'check') {
    if (!talkSpend(ticket, 'check')) return Response.json({ error: 'ticket' }, { status: 401 });
    const said = textOf(body.said, MOST_TURN_CHARS);
    if (!said) return Response.json({ error: 'empty' }, { status: 400 });
    const turn = await checkTurn(textOf(body.it, MOST_TURN_CHARS), said);
    return Response.json({ turn, ms: { total: Date.now() - began } });
  }

  if (!talkSpend(ticket, 'turn')) return Response.json({ error: 'ticket' }, { status: 401 });

  if (body.mode === 'plan') {
    const said = textOf(body.said, MOST_SAID_CHARS);
    if (!said) return Response.json({ error: 'empty' }, { status: 400 });
    const aloud = body.speak !== false;
    if (aloud && distressed(said)) return Response.json(await fixed(DISTRESS_LINES, voice, began));

    const { plan, back } = await planIt(said);
    const planned = Date.now();
    if (!aloud) return Response.json({ say: [], audio: null, plan, ms: { plan: planned - began } } satisfies Reply);
    const say = sentencesOf(back || LOST_LINE);
    const reply: Reply = {
      say,
      audio: await spoken(say, voice),
      plan,
      ms: { plan: planned - began, voice: Date.now() - planned, total: Date.now() - began },
    };
    return Response.json(reply);
  }

  // A turn, or the first one with a doubt in it.
  const way = wayOf(body.way);
  const turns = turnsOf(body.turns);
  const last = [...turns].reverse().find((t) => t.who === 'them')?.text ?? '';
  if (!last) return Response.json({ error: 'empty' }, { status: 400 });

  if (distressed(last)) return Response.json(await fixed(DISTRESS_LINES, voice, began));
  if (asksIfHuman(last)) return Response.json(await fixed(sentencesOf(NOT_A_PERSON), voice, began));

  let plan = cleanPlan(body.plan);
  if (body.mode === 'open' && !plan) {
    const made = await planIt(theirWords(turns));
    if (made.plan && made.back) {
      const planned = Date.now();
      const say = sentencesOf(made.back);
      console.log(`[talk] open ${JSON.stringify({ by: made.reader.by ?? 'none', plan: planned - began, turns: turns.length })}`);
      return Response.json({
        say,
        audio: await spoken(say, voice),
        plan: made.plan,
        ms: { plan: planned - began, voice: Date.now() - planned, total: Date.now() - began },
      } satisfies Reply);
    }
    plan = null;
  }

  const drawn = await talkIt({ plan, way, turns });
  const talked = Date.now();
  const say = spokenParts(drawn?.say || LOST_LINE);
  const audio = await spoken(say, voice);
  const ms = { talk: talked - began, voice: Date.now() - talked, total: Date.now() - began };
  // Numbers only - which model answered, how long each part took, how many
  // words each side said. Never the words.
  console.log(
    `[talk] turn ${JSON.stringify({ by: drawn?.by ?? 'none', ...ms, turns: turns.length, theirWords: wordCount(last), ourWords: wordCount(say.join(' ')), plan: Boolean(plan), way })}`,
  );
  return Response.json({
    say,
    audio,
    way: drawn?.way ?? null,
    wrap: drawn?.wrap ?? false,
    ms,
  } satisfies Reply);
}
