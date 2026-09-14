/**
 * The ten minutes, from the server's side.
 *
 * Two things happen here and they are deliberately separate calls: watching a
 * turn, and concluding at the end. Keeping them apart is not tidiness - it is
 * the third rule of the assessment made structural. Nothing that runs while
 * somebody is still talking is allowed to produce an interpretation of them, so
 * the endpoint that runs during cannot return one, whatever a model writes.
 *
 * WHAT IS SENT. The problem, the conversation so far, and what has already been
 * written down. What is NOT sent: their record. The whole point is to see this
 * afresh - handing the model the theory it is meant to be testing, turn by turn,
 * is how you get a model that finds the theory. It is sent exactly once, at the
 * end, to the call whose job is to say whether the theory survived.
 *
 * Times are never asked of a model. They are measured in the browser and
 * stamped there, because a timestamp is a fact and a model asked for one will
 * produce a plausible number.
 */

import { concludeIt, providers, watchIt } from '@/lib/reader';
import { PROBLEMS } from '@/lib/assessment';
import { admit } from '@/lib/gate';

/** Anybody talking for ten minutes, with room to spare. */
const TOO_LONG = 20_000;

/** Somebody who talks past this is not being cut off - we stop reading, not them. */
const MAX_TURNS = 60;

type Said = { mine: boolean; text: string };

function turnsFrom(value: unknown): Said[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t): t is Said => Boolean(t) && typeof (t as Said).text === 'string')
    .slice(-MAX_TURNS)
    .map((t) => ({ mine: Boolean(t.mine), text: String(t.text).slice(0, TOO_LONG) }));
}

export async function GET(request: Request) {
  const all = providers();
  if (!new URL(request.url).searchParams.has('check')) {
    return Response.json({ available: all.length > 0, keys: all.length });
  }
  const no = await admit(request, 'assess');
  if (no) return no;

  const problem = PROBLEMS[0];
  const began = Date.now();
  const turn = await watchIt({
    statement: problem.statement,
    crux: problem.crux,
    ask: problem.ask,
    turns: [
      {
        mine: false,
        text: 'um so I would store like how much I have taken so far as I move along the row — no wait, that is not a thing I can look up later, is it',
      },
    ],
    already: { reached: '', idea: false, named: false, caught: false, asked: false },
  });

  return Response.json({ keys: all.length, ms: Date.now() - began, turn });
}

export async function POST(request: Request) {
  const no = await admit(request, 'assess');
  if (no) return no;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'unreadable' }, { status: 400 });
  }

  const problem = PROBLEMS.find((p) => p.id === body.problem);
  if (!problem) return Response.json({ error: 'no such problem' }, { status: 400 });

  const turns = turnsFrom(body.turns);
  if (turns.length === 0) return Response.json({ error: 'nothing said' }, { status: 400 });

  if (body.mode === 'conclude') {
    const seen = Array.isArray(body.seen)
      ? (body.seen as { at?: unknown; text?: unknown }[])
          .filter((s) => typeof s?.text === 'string')
          .slice(0, 40)
          .map((s) => ({ at: String(s.at ?? ''), text: String(s.text) }))
      : [];

    const result = await concludeIt({
      statement: problem.statement,
      crux: problem.crux,
      theory: typeof body.theory === 'string' ? body.theory.slice(0, 300) : '',
      seen,
      turns,
    });

    return Response.json({
      guess: result.guess,
      because: result.because,
      stress: result.stress,
      quote: result.quote,
      source: result.reader.kind === 'model' ? 'model' : 'none',
    });
  }

  const already = (body.already ?? {}) as Record<string, unknown>;
  const turn = await watchIt({
    statement: problem.statement,
    crux: problem.crux,
    ask: Array.isArray(body.ask)
      ? (body.ask as unknown[]).filter((a): a is string => typeof a === 'string').slice(0, 6)
      : problem.ask,
    turns,
    already: {
      reached: typeof already.reached === 'string' ? already.reached : '',
      idea: already.idea === true,
      named: already.named === true,
      caught: already.caught === true,
      asked: already.asked === true,
    },
  });

  // Which vendor answered stays here, as everywhere.
  return Response.json({
    ask: turn.ask,
    seen: turn.seen,
    reached: turn.reached,
    idea: turn.idea,
    named: turn.named,
    caught: turn.caught,
    askedForAnswer: turn.askedForAnswer,
    now: turn.now,
    source: turn.reader.kind === 'model' ? 'model' : 'none',
  });
}
