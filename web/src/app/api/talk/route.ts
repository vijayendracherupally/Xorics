/**
 * The voice partner's side of the conversation (22 Oct). The rules are in
 * `lib/talk.ts`, the three model calls in `lib/reader.ts`, the voice in
 * `lib/speaking.ts`; the whole design is VOICE-PARTNER.md.
 *
 * GET  - is there a partner to talk to at all (a model and a voice)? Public:
 *        it spends nothing.
 * POST - with the microphone's ticket in `x-hear` (counted once per session
 *        against the person's day by `/api/listen`):
 *   `{ mode: 'plan', said, voice }` - the doubt has been said: make the plan
 *        and say the problem back.
 *   `{ mode: 'turn', plan, talk, turns, voice }` - their turn is over: our
 *        reply, CHECKED for giving the idea away before it is spoken.
 * Both answer `{ say: string[], audio }`: the reply in the sentences it is
 * spoken in, and the first one already spoken (base64 MP3), so the browser
 * can start talking while it asks for the rest from `/api/say`.
 *
 * Nothing here is kept. What they said is sent to a model and dropped.
 */

import { ticketOk } from '@/lib/hearing';
import { judgeIt, planIt, providers, talkIt } from '@/lib/reader';
import { speakIt, talkSpend, voiceAvailable, voiceOf, type VoiceName } from '@/lib/speaking';
import {
  asksIfHuman,
  cleanPlan,
  distressed,
  DISTRESS_LINES,
  LOST_LINE,
  mustGuard,
  NO_FLAGS,
  NOT_A_PERSON,
  fallbackFor,
  sentencesOf,
  soundsStuck,
  spokenParts,
  type Flags,
  type Plan,
  type Said,
  type Stage,
  type Talk,
} from '@/lib/talk';

/** Most turns sent back to us; the reader keeps the latest fourteen anyway. */
const MOST_TURNS = 60;
const MOST_TURN_CHARS = 2000;
const MOST_SAID_CHARS = 8000;

export async function GET() {
  return Response.json({ available: providers().length > 0 && voiceAvailable() });
}

type Guarded = 'unchecked' | 'ok' | 'replaced' | 'unjudged';

type Reply = {
  say: string[];
  audio: string | null;
  plan?: Plan | null;
  flags: Flags;
  guarded: Guarded;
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

const STAGES: Stage[] = ['opening', 'working', 'back', 'closing'];

function talkOf(raw: unknown): Talk {
  const o = (raw ?? {}) as { stage?: unknown; rung?: unknown; stuck?: unknown };
  const stage = STAGES.includes(o.stage as Stage) ? (o.stage as Stage) : 'working';
  const rung = [0, 1, 2, 3].includes(o.rung as number) ? (o.rung as Talk['rung']) : 0;
  const stuck = typeof o.stuck === 'number' && o.stuck >= 0 ? Math.min(9, Math.floor(o.stuck)) : 0;
  return { stage, rung, stuck };
}

/** Said whatever a model thinks: distress, and "are you a real person?". */
async function fixed(lines: string[], voice: VoiceName, began: number): Promise<Reply> {
  return {
    say: lines,
    audio: await spoken(lines, voice),
    flags: NO_FLAGS,
    guarded: 'unchecked',
    ms: { total: Date.now() - began },
  };
}

export async function POST(request: Request) {
  const began = Date.now();
  const ticket = request.headers.get('x-hear');
  if (!ticket || !ticketOk(ticket)) return Response.json({ error: 'ticket' }, { status: 401 });
  if (!talkSpend(ticket, 'turn')) return Response.json({ error: 'ticket' }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: 'empty' }, { status: 400 });
  const voice = voiceOf(body.voice);

  if (body.mode === 'plan') {
    const said = typeof body.said === 'string' ? body.said.trim().slice(0, MOST_SAID_CHARS) : '';
    if (!said) return Response.json({ error: 'empty' }, { status: 400 });
    if (distressed(said)) return Response.json(await fixed(DISTRESS_LINES, voice, began));

    const { plan, back } = await planIt(said);
    const planned = Date.now();
    const say = sentencesOf(back || LOST_LINE);
    const reply: Reply = {
      say,
      audio: await spoken(say, voice),
      plan,
      flags: NO_FLAGS,
      guarded: 'unchecked',
      ms: { plan: planned - began, voice: Date.now() - planned, total: Date.now() - began },
    };
    return Response.json(reply);
  }

  // A turn.
  const plan = cleanPlan(body.plan);
  const talk = talkOf(body.talk);
  const turns = turnsOf(body.turns);
  const last = [...turns].reverse().find((t) => t.who === 'them')?.text ?? '';
  if (!plan || !last) return Response.json({ error: 'empty' }, { status: 400 });

  if (distressed(last)) return Response.json(await fixed(DISTRESS_LINES, voice, began));
  if (asksIfHuman(last)) return Response.json(await fixed(sentencesOf(NOT_A_PERSON), voice, began));

  // Their own "I don't know" counts as stuck whatever a model thought - on
  // the first draft and on a redrawn one.
  const theirStuck = soundsStuck(last);
  const withStuck = (f: Flags): Flags => ({ ...f, stuck: f.stuck || theirStuck });
  const drawn = await talkIt({ plan, talk, turns });
  const talked = Date.now();
  const first = drawn && { ...drawn, flags: withStuck(drawn.flags) };
  if (!first) {
    const say = sentencesOf(LOST_LINE);
    return Response.json({
      say,
      audio: await spoken(say, voice),
      flags: NO_FLAGS,
      guarded: 'unchecked',
      ms: { talk: talked - began, total: Date.now() - began },
    } satisfies Reply);
  }

  // They said the idea themselves: confirming it is theirs, not ours to give away.
  if (!mustGuard(talk) || first.flags.clicked) {
    const say = spokenParts(first.say);
    return Response.json({
      say,
      audio: await spoken(say, voice),
      flags: first.flags,
      guarded: 'unchecked',
      ms: { talk: talked - began, voice: Date.now() - talked, total: Date.now() - began },
    } satisfies Reply);
  }

  // The check and the voice at once: speaking the first sentence takes about
  // as long as judging the reply, so the check costs almost nothing in time.
  const firstSay = spokenParts(first.say);
  const [gives, audio] = await Promise.all([judgeIt(plan, talk.rung, last, first.say), spoken(firstSay, voice)]);
  const judged = Date.now();
  if (gives !== true) {
    return Response.json({
      say: firstSay,
      audio,
      flags: first.flags,
      guarded: gives === false ? 'ok' : 'unjudged',
      ms: { talk: talked - began, check: judged - talked, total: judged - began },
    } satisfies Reply);
  }

  // It gave the idea away. Not drawn again - that took eight seconds (22 Oct) -
  // but replaced at once by a line the plan made for this moment.
  console.warn(`[talk] a reply gave the idea away at rung ${talk.rung}; replaced from the plan`);
  const lastIt = [...turns].reverse().find((t) => t.who === 'it')?.text ?? '';
  const say = spokenParts(fallbackFor(plan, talk.rung, lastIt));
  return Response.json({
    say,
    audio: await spoken(say, voice),
    flags: first.flags,
    guarded: 'replaced',
    ms: { talk: talked - began, check: judged - talked, total: Date.now() - began },
  } satisfies Reply);
}
