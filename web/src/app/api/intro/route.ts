/**
 * Reading somebody introducing themselves, once, after they sign up.
 *
 * A route of its own for the same reason the debrief has one: a different
 * question, a different shape, and a different list of things it may say.
 * Everything shared - the key order, the resting, the humility filter, the
 * silence about which vendor answered - lives once in `src/lib/reader.ts`.
 *
 * WHAT IS SENT: what they said about themselves, and nothing else. Not their
 * username, not their record, not anything they said anywhere else.
 *
 * Since 24 September the screen asks four questions one at a time and sends
 * `answers`, one per question; the model reads each under its question and
 * the quotes are checked against their words alone. A bare `said` still works.
 * Since 27 October the questions are asked by Xorics in their first
 * conversation, and `talk` sends that conversation: only their lines count.
 */

import { introIt, providers } from '@/lib/reader';
import { INTRO_AT_LEAST, PROMPTS, asked, joined, talkSaid, talkShown } from '@/lib/intro';
import { wordCount } from '@/lib/reading';
import { admit } from '@/lib/gate';

/** A couple of minutes of talking. Past this it is not an introduction. */
const TOO_LONG = 12_000;

/**
 * `?check=1` runs one real introduction through every configured key and
 * dumps what came back. This machine's shell cannot reach the model APIs; the
 * running app can, so this is where you find out what a provider is doing.
 */
export async function GET(request: Request) {
  const all = providers();
  if (!new URL(request.url).searchParams.has('check')) {
    return Response.json({ available: all.length > 0, keys: all.length });
  }
  const no = await admit(request, 'intro');
  if (no) return no;

  const began = Date.now();
  const result = await introIt(
    "so I'm in third year, placements start in December and I'm mostly aiming for Amazon and maybe Zoho, I've done around 150 problems on leetcode mostly arrays and strings, graphs I haven't really touched, last week rotting oranges beat me and I looked at the solution after like half an hour, I want to get to where I can explain my approach out loud",
  );
  return Response.json({ keys: all.length, ms: Date.now() - began, ...result });
}

export async function POST(request: Request) {
  const no = await admit(request, 'intro');
  if (no) return no;

  let said = '';
  let shown = '';
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (Array.isArray(body.talk)) {
      // Since 27 Oct: their first conversation with Xorics, which asked the questions out loud.
      const lines = (body.talk as unknown[])
        .map((l) => l as { who?: unknown; text?: unknown })
        .filter((l) => typeof l?.text === 'string')
        .map((l) => ({ who: l.who === 'you' ? ('you' as const) : ('xo' as const), text: String(l.text).slice(0, 2000) }));
      // The questions come at the start, or after a doubt is settled: a long one keeps both ends.
      const kept = lines.length > 60 ? [...lines.slice(0, 30), ...lines.slice(-30)] : lines;
      said = talkSaid(kept).slice(0, TOO_LONG);
      shown = talkShown(kept).slice(0, TOO_LONG * 2);
    } else if (Array.isArray(body.answers)) {
      const answers = PROMPTS.map((_, i) => {
        const a = (body.answers as unknown[])[i];
        return typeof a === 'string' ? a.slice(0, TOO_LONG / PROMPTS.length) : '';
      });
      said = joined(answers);
      shown = asked(answers);
    } else {
      said = typeof body.said === 'string' ? body.said.slice(0, TOO_LONG) : '';
      shown = said;
    }
  } catch {
    return Response.json({ lines: [], covered: [], source: 'none' }, { status: 400 });
  }

  if (wordCount(said) < INTRO_AT_LEAST) {
    return Response.json({ lines: [], covered: [], source: 'none' });
  }

  const result = await introIt(said, shown);
  return Response.json({
    lines: result.lines,
    covered: result.covered,
    // Where the engine starts them. Never shown; see filing.ts and seed_skills().
    start: result.start,
    source: result.reader.kind === 'model' ? 'model' : 'none',
  });
}
