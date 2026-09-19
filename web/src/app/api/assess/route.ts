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

import { concludeIt, pickIt, providers, watchIt, wrapIt } from '@/lib/reader';
import { PROBLEMS } from '@/lib/assessment';
import { admit } from '@/lib/gate';

/** What somebody's history may run to, sent to the engine. describe() caps it lower. */
const CONTEXT_MAX = 8_000;

/**
 * A problem the engine wrote, as the browser sends it back to be watched.
 * Bounded rather than trusted: whatever arrives here only ever goes into a
 * prompt about this same person's own ten minutes, and counts against their
 * own daily reads.
 */
function pickedFrom(value: unknown): { statement: string; crux: string; ask: string[] } | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Record<string, unknown>;
  const statement = typeof p.statement === 'string' ? p.statement.trim().slice(0, 700) : '';
  const crux = typeof p.crux === 'string' ? p.crux.trim().slice(0, 300) : '';
  const ask = Array.isArray(p.ask)
    ? p.ask.filter((a): a is string => typeof a === 'string').map((a) => a.slice(0, 180)).slice(0, 6)
    : [];
  if (!statement || !crux) return null;
  return { statement, crux, ask };
}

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

  // THE ENGINE, deciding whether now is the moment - and writing the problem
  // if it is. Nothing about who they are is sent: describe() builds the text
  // from their doubts and record, with no username and no id.
  if (body.mode === 'pick') {
    const context = typeof body.context === 'string' ? body.context.slice(0, CONTEXT_MAX) : '';
    if (!context.trim()) return Response.json({ error: 'nothing to go on' }, { status: 400 });
    const now = Date.now();
    const id = `pk-${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const result = await pickIt(context, id, now);
    return Response.json({
      picked: result.picked,
      decided: result.decided,
      source: result.reader.kind === 'model' ? 'model' : 'none',
    });
  }

  const known = PROBLEMS.find((p) => p.id === body.problem);
  const problem = known ?? pickedFrom(body.picked);
  if (!problem) return Response.json({ error: 'no such problem' }, { status: 400 });

  const turns = turnsFrom(body.turns);
  if (turns.length === 0) return Response.json({ error: 'nothing said' }, { status: 400 });

  const seenFrom = (value: unknown) =>
    Array.isArray(value)
      ? (value as { at?: unknown; text?: unknown }[])
          .filter((s) => typeof s?.text === 'string')
          .slice(0, 40)
          .map((s) => ({ at: String(s.at ?? ''), text: String(s.text) }))
      : [];

  // How a picked check ends: what they did well, and what to take away.
  if (body.mode === 'wrap') {
    const result = await wrapIt({ statement: problem.statement, crux: problem.crux, seen: seenFrom(body.seen), turns });
    return Response.json({ wrap: result.wrap, source: result.reader.kind === 'model' ? 'model' : 'none' });
  }

  if (body.mode === 'conclude') {
    const seen = seenFrom(body.seen);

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
