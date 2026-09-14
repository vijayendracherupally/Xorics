/**
 * What half an hour with somebody changed.
 *
 * The debrief is the only screen in the product that asks for something rather
 * than offering something, so it asks for one thing: twenty seconds on what
 * happened. Everything else on that screen is worked out from those twenty
 * seconds against the record somebody already has.
 *
 * THIS FILE IS PURE ON PURPOSE, like `reading.ts` and `ledger.ts`. It decides
 * what a session changes about a person, which is the most consequential thing
 * the product computes, and it must be provable without a browser, a model or a
 * second human being. The model's job is to read the twenty seconds; deciding
 * what that does to somebody's record is ours, and it happens here where it can
 * be tested.
 *
 * TWO RULES THAT ARE PRODUCT DECISIONS.
 *
 * 1. A ROOM IS NOT A JUDGEMENT. Nothing here scores anybody. What the other
 *    person says goes in as their read - `source: 'partner'` - and reads on the
 *    record as exactly that, never as a fact and never as a number. Both people
 *    are asked the same question about the session, not about each other.
 *
 * 2. UNCHANGED IS A REAL ANSWER AND IT IS SHOWN. A session that confirmed
 *    nothing about a held belief must say so, because the alternative - every
 *    session quietly strengthening everything - is how a record ends up
 *    confidently wrong about somebody. Half an hour of talking is evidence
 *    about the things that were talked about and about nothing else.
 */

import { ACT_ABOVE, idFor, weightOf, type Belief, type Ledger, type Source } from './ledger.ts';
import type { Notice } from './reading.ts';

/* ---- what comes back from a debrief read -------------------------------- */

/**
 * What to do next, while it is warm.
 *
 * A suggestion, and the screen has a way to refuse it at the same weight as the
 * way to take it. It is not a syllabus and it never says what somebody is
 * capable of - it says what just happened and what is the same shape as it.
 */
export type Step = {
  /** The thing to do. A named problem, or one sentence of a thing to try. */
  what: string;
  /** Why this one, out of what was just said. Never "because it is next". */
  because: string;
  /** The two or three words inside `because` that carry it. */
  stress?: string;
};

export type Read = {
  /** What we picked up about the session, in the same shape as everywhere else. */
  notices: Notice[];
  /** At most one, and none is a fine answer. */
  step: Step | null;
  /**
   * What this person said about the one they sat with, on its way to that
   * person and to nobody else. Usually empty, and empty is the right answer
   * unless they actually said something. It is shown to the person who said it
   * BEFORE it goes, with a way to drop any of it - the rule that the system
   * proposes and the person disposes applies just as hard when the thing being
   * proposed is something you are about to say about somebody else.
   */
  aboutThem: Notice[];
};

/* ---- what it changes ---------------------------------------------------- */

export type Kind =
  /** Nothing on the record said this before today. */
  | 'new'
  /** We thought so already, and today pointed at it again. */
  | 'stronger'
  /** We think so, and nothing today touched it either way. */
  | 'unchanged';

export type Change = {
  /** Matches `ledger.idFor`, so taking one out here takes the right one out there. */
  id: string;
  text: string;
  kind: Kind;
  /** Why we are saying that, in the person's own terms. Never a second claim. */
  because: string;
  /** A guess is still a guess after a room. Rooms do not promote guesses to facts. */
  confident: boolean;
  /**
   * Where it would go in under. `agreed` for what they let stand about
   * themselves; `partner` for what the person they sat with thought, which the
   * record shows as their read and never as a fact.
   */
  source: Source;
  /** Their own words this came out of, when the read found a real clause. */
  quote?: string;
};

/**
 * How many held beliefs a session is allowed to report as untouched.
 *
 * Not zero, because "we learned nothing about this today" is the honest half of
 * the screen and deleting it would leave a panel that only ever grows. Not all
 * of them, because a list of nine things a session did not prove is a wall, and
 * nobody reads a wall twenty seconds after leaving a call.
 */
export const UNTOUCHED_SHOWN = 2;

/**
 * What this session does to the record, before any of it is written.
 *
 * Deliberately computed against the ledger as it stands rather than after the
 * write, so the screen can show somebody what is about to happen and they can
 * take any line out of it first. Writing first and offering an undo afterwards
 * is not the same promise.
 */
export function changes(
  ledger: Ledger,
  notices: Notice[],
  now: number,
  /**
   * What the person they sat with made of it, if it arrived. Their read, and it
   * stays marked as theirs for as long as it is on the record.
   */
  theirs: Notice[] = [],
): Change[] {
  const touched = new Set<string>();
  const out: Change[] = [];

  for (const n of notices) {
    const id = idFor(n.text);
    if (!id || touched.has(id)) continue;
    touched.add(id);

    const held = ledger.beliefs.find((b) => b.id === id);
    out.push({
      id,
      text: n.text,
      kind: held ? 'stronger' : 'new',
      because: because(n, held),
      // A room can confirm a guess; it cannot turn it into something somebody
      // said outright. Only they can do that, by saying it.
      confident: held ? held.confident || n.confident : n.confident,
      source: 'agreed',
      quote: n.quote,
    });
  }

  // Theirs comes after, and never displaces something the person themselves has
  // just said. Their own words about themselves are the better evidence; a
  // second voice saying it is a reason to strengthen, not to re-attribute.
  for (const n of theirs) {
    const id = idFor(n.text);
    if (!id || touched.has(id)) continue;
    touched.add(id);

    const held = ledger.beliefs.find((b) => b.id === id);
    out.push({
      id,
      text: n.text,
      kind: held ? 'stronger' : 'new',
      because: 'the person you sat with thought so — their read, not ours',
      // Never firm. One stranger, half an hour, and they were not asked to
      // assess anybody. The record shows it as a guess for as long as it is on
      // there, and it fades faster for being one.
      confident: false,
      source: 'partner',
    });
  }

  // Everything we would currently act on that this session did not touch. The
  // heaviest first, because those are the claims worth being honest about.
  const untouched = ledger.beliefs
    .filter((b) => !touched.has(b.id) && weightOf(b, now) >= ACT_ABOVE)
    .sort((a, b) => weightOf(b, now) - weightOf(a, now) || b.last - a.last)
    .slice(0, UNTOUCHED_SHOWN)
    .map(
      (b): Change => ({
        id: b.id,
        text: b.text,
        kind: 'unchanged',
        because: untouchedBecause(b, now),
        confident: b.confident,
        source: b.source,
      }),
    );

  return [...out, ...untouched];
}

/**
 * The receipt on a line that today produced.
 *
 * Everything in here is a statement about the evidence, never about the person.
 * "that is the third time" is a count of occasions; "you always do this" is a
 * verdict, and `check-debrief.ts` fails if one appears.
 */
function because(notice: Notice, held: Belief | undefined): string {
  if (!held) {
    return notice.detail?.trim() || 'from the twenty seconds you just gave us';
  }

  const times = held.times + 1;
  const ordinal =
    times === 2 ? 'second' : times === 3 ? 'third' : times === 4 ? 'fourth' : `${times}th`;
  return `it came up again just now — that is the ${ordinal} time`;
}

/**
 * The receipt on a line today said nothing about.
 *
 * It has to be specific about WHY it is unchanged, or it reads as the product
 * shrugging. What it can say honestly is how long it has been and that this
 * session pointed at something else.
 */
function untouchedBecause(belief: Belief, now: number): string {
  const days = Math.floor((now - belief.last) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'nothing in the last half hour pointed at it either way';
  if (days === 1) return 'nothing today pointed at it — it stands from yesterday';
  return `nothing today pointed at it — it stands from ${days} days ago and is fading`;
}

/* ---- what the header says about the session ----------------------------- */

/**
 * How long it went, said the way somebody would say it.
 *
 * Rounded to the minute above two, because "31 minutes" is a fact about the
 * session and "31 minutes 12 seconds" is a stopwatch. Under a minute is left
 * exact: a room that lasted forty seconds is a thing that went wrong, and
 * rounding it to "a minute" would hide that.
 */
export function howLong(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} SECOND${s === 1 ? '' : 'S'}`;
  const minutes = Math.round(s / 60);
  return `${minutes} MINUTE${minutes === 1 ? '' : 'S'}`;
}

/**
 * Under this, there was no session to debrief.
 *
 * Somebody who joined a room, waited and left has nothing to tell us about what
 * happened, and asking them anyway is the product pretending something occurred.
 * Ninety seconds is short enough to catch a real conversation that ended badly
 * and long enough to exclude a connection that never took.
 */
export const TOO_SHORT_TO_ASK = 90;

/**
 * Whether the twenty seconds is worth spending a read on.
 *
 * The same floor the intake uses. Below it there is nothing to read and saying
 * so is better than reaching.
 */
export const ENOUGH_WORDS = 4;
