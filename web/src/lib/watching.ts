'use client';

/**
 * Talking to the model during the ten minutes.
 *
 * Deliberately not a hook. Everything else that asks a model in this product
 * fires on a debounce while somebody types, and a debounced effect is exactly
 * the wrong shape here: a turn happens when a person stops talking, once, and
 * the answer has to arrive against the turn it was asked about rather than
 * against whatever the transcript has become by the time it lands.
 *
 * Times are never asked of a model. The clock is measured here and stamped
 * here, because a timestamp is a fact and a model asked for one will produce a
 * plausible number.
 */

import type { Marks, Seen } from '@/lib/assessment';
import type { Wrap } from '@/lib/checkin';
import { GIVE_UP_MS } from '@/lib/understand';
import { authHeaders, refusalOf, type Refusal } from '@/lib/api';

/**
 * A deadline on both calls, for the reason every other read has one.
 *
 * `fetch` has no timeout of its own. Without this a turn request that never
 * came back left `busy` pinned for the rest of the ten minutes - nothing else
 * was ever sent and the panel quietly stopped watching, with no way for anybody
 * to know - and a conclude that never came back left somebody who had just
 * spent ten minutes on a breathing dot with no end to it.
 */
function withDeadline(): { signal: AbortSignal; done: () => void } {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), GIVE_UP_MS);
  return { signal: stop.signal, done: () => clearTimeout(timer) };
}

export type Turn = {
  /** What to ask next, or nothing - which is the normal answer. */
  ask: string;
  /** Things that happened, ready to be stamped with the clock. */
  seen: string[];
  /** Whatever of the five is newly true. Merged with `settle`, never replaced. */
  marks: Partial<Marks>;
  /** One thing worth saying now, or nothing. Almost always nothing. */
  now: string;
  /** False when nothing read it, so the screen can say it is not watching. */
  watched: boolean;
};

const NOTHING: Turn = { ask: '', seen: [], marks: {}, now: '', watched: false };

/** A problem the engine wrote, sent along with every turn about it. */
export type PickedProblem = { statement: string; crux: string; ask: string[] };

export async function askAbout(input: {
  problem: string;
  /** Set when the problem is one the engine wrote rather than one of the six. */
  picked?: PickedProblem;
  /** Questions not yet asked, so the same one is never put twice. */
  ask: string[];
  turns: { mine: boolean; text: string }[];
  marks: Marks;
  /** Seconds since the problem went on the screen. Measured, never claimed. */
  at: number;
}): Promise<Turn> {
  const deadline = withDeadline();
  try {
    const response = await fetch('/api/assess', {
      signal: deadline.signal,
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({
        problem: input.problem,
        picked: input.picked,
        ask: input.ask,
        turns: input.turns,
        already: {
          reached: input.marks.reached,
          idea: input.marks.firstIdea !== null,
          named: input.marks.named !== null,
          caught: input.marks.caught !== null,
          asked: input.marks.askedForAnswer !== null,
        },
      }),
    });
    if (!response.ok) return NOTHING;

    const data = (await response.json()) as {
      ask?: string;
      seen?: string[];
      reached?: string;
      idea?: boolean;
      named?: boolean;
      caught?: boolean;
      askedForAnswer?: boolean;
      now?: string;
      source?: string;
    };

    // The clock is stamped here, against the turn that was actually asked
    // about. Everything the model reported happened in what they had just
    // said, so the time of that turn is the honest time to put on it.
    const marks: Partial<Marks> = {};
    if (data.idea) marks.firstIdea = input.at;
    if (data.reached) marks.reached = data.reached;
    if (data.named) marks.named = input.at;
    if (data.caught) marks.caught = input.at;
    if (data.askedForAnswer) marks.askedForAnswer = input.at;

    return {
      ask: data.ask ?? '',
      seen: Array.isArray(data.seen) ? data.seen : [],
      marks,
      now: data.now ?? '',
      watched: data.source === 'model',
    };
  } catch {
    // Offline, or the route fell over. The screen carries on with the questions
    // written for this problem and says plainly that nothing is being written
    // down, which is true.
    return NOTHING;
  } finally {
    deadline.done();
  }
}

/** Stamp what was seen with the clock it was seen at. */
export function stamp(seen: string[], at: number): Seen[] {
  return seen.map((text) => ({ at, text }));
}

export type Verdict = {
  guess: string;
  because: string;
  stress: string;
  /**
   * The one thing they said that most supports it, checked against what they
   * actually said and empty if it was not literally in there. It is what goes
   * on the record beside the guess, so the record can be argued with rather
   * than believed.
   */
  quote: string;
  /** False when nothing concluded. A real state: we watched and still do not know. */
  reached: boolean;
  /**
   * The call did not come back. NOT the same thing as concluding nothing.
   *
   * "We watched, and we still do not know" is an honest answer to somebody who
   * has just given us ten minutes, and a false one when the truth is that our
   * own request fell over - it hands them a finding about how legible they were
   * for something that happened on our side of the wire. Kept apart so the
   * screen can own it and offer to go again.
   */
  failed: boolean;
  /** Refused rather than lost - today's reading used up. Not ours to own. */
  denied?: Refusal | null;
};

export async function concludeAbout(input: {
  problem: string;
  theory: string;
  seen: Seen[];
  turns: { mine: boolean; text: string }[];
  clockOf: (seconds: number) => string;
}): Promise<Verdict> {
  const nothing: Verdict = {
    guess: '',
    because: '',
    stress: '',
    quote: '',
    reached: false,
    failed: false,
  };

  const deadline = withDeadline();
  try {
    const response = await fetch('/api/assess', {
      signal: deadline.signal,
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({
        mode: 'conclude',
        problem: input.problem,
        theory: input.theory,
        seen: input.seen.map((s) => ({ at: input.clockOf(s.at), text: s.text })),
        turns: input.turns,
      }),
    });
    if (!response.ok) return { ...nothing, failed: true, denied: refusalOf(response.status) };

    const data = (await response.json()) as {
      guess?: string;
      because?: string;
      stress?: string;
      quote?: string;
      source?: string;
    };
    // An answer with nothing in it is a real answer: something read the ten
    // minutes and did not reach a conclusion. That is `nothing`, not a failure.
    if (!data.guess || !data.because) return nothing;

    return {
      guess: data.guess,
      because: data.because,
      stress: data.stress ?? '',
      quote: data.quote ?? '',
      reached: data.source === 'model',
      failed: false,
    };
  } catch {
    return { ...nothing, failed: true };
  } finally {
    deadline.done();
  }
}

/* ---- a check at the right moment (19 September) ------------------------ */

export type Ending = {
  wrap: Wrap | null;
  /** The call did not come back - ours to own, and to offer again. */
  failed: boolean;
  denied?: Refusal | null;
};

/** How a picked check ends. Same deadline as every other call here. */
export async function wrapAbout(input: {
  picked: PickedProblem;
  seen: Seen[];
  turns: { mine: boolean; text: string }[];
  clockOf: (seconds: number) => string;
}): Promise<Ending> {
  const deadline = withDeadline();
  try {
    const response = await fetch('/api/assess', {
      signal: deadline.signal,
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({
        mode: 'wrap',
        problem: 'picked',
        picked: input.picked,
        seen: input.seen.map((s) => ({ at: input.clockOf(s.at), text: s.text })),
        turns: input.turns,
      }),
    });
    if (!response.ok) return { wrap: null, failed: true, denied: refusalOf(response.status) };
    const data = (await response.json()) as { wrap?: Wrap | null };
    // Nothing usable from every key is ours too: the ending always has
    // something to teach, so an empty one is a failure, not an answer.
    return data.wrap ? { wrap: data.wrap, failed: false } : { wrap: null, failed: true };
  } catch {
    return { wrap: null, failed: true };
  } finally {
    deadline.done();
  }
}
