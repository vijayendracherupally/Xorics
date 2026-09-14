/**
 * Turning up, and what happens when you do not.
 *
 * His rule, 9 September 2026, and the part of chess.com that is actually about
 * us: you click play and you are either matched or told there is no match; if
 * you are matched and never turn up the game ABORTS; and if you abort over and
 * over you get a temporary suspension.
 *
 * A lobby only works if a room in it is a real offer. Doubts persist now, so
 * they sit there whether or not their owner is at the keyboard - and a lobby
 * full of rooms nobody answers is worse than an empty one, because the empty
 * one at least does not waste anybody's evening.
 *
 * ------------------------------------------------------------------------
 * WHAT THIS DELIBERATELY WILL NOT PUNISH, AND WHY IT MATTERS MOST HERE.
 *
 * Everywhere else in this product, leaving and a dropped connection are
 * deliberately indistinguishable - nobody is ever told which it was, because we
 * genuinely cannot tell and saying otherwise would be a lie. That rule does not
 * get suspended because it is now inconvenient.
 *
 * So an abort is only ever recorded when the other person NEVER ARRIVED AT ALL.
 * Not when they connected and dropped, not when the call failed halfway, not
 * when the audio died. The audience is students on Indian college networks and
 * hostel wifi; a system that suspended people for bad connections would punish
 * exactly the people this exists for, and it would be indistinguishable from
 * punishing them for being poor.
 *
 * Everything below is therefore forgiving on purpose: a long time alone before
 * it counts at all, several before anything happens, a short first suspension,
 * and the whole thing forgotten after a day.
 * ------------------------------------------------------------------------
 *
 * Pure - no React, no network - so `check-standing.ts` can run every rule in a
 * second and the wiring is proved separately from the arithmetic.
 */

/**
 * How long somebody sits in an open room alone before it is an abort.
 *
 * Ninety seconds, which is the same number `sat.ts` uses to decide a room was
 * not a session. Below that, sitting alone is a person changing their mind in
 * the ten seconds after clicking, and that is not an offence.
 */
export const ABORT_AFTER_MS = 90_000;

/** Aborts older than this are gone. A bad Tuesday is not a record. */
export const FORGET_AFTER_MS = 24 * 60 * 60 * 1000;

/** How many, inside that window, before anything at all happens. */
export const SUSPEND_AFTER = 3;

/**
 * Escalating, and short to begin with.
 *
 * The third abort in a day costs an hour, which is enough to make somebody read
 * the screen and not enough to lose them. It only gets long if they keep going.
 */
export const SUSPENSIONS_MS = [60 * 60 * 1000, 4 * 60 * 60 * 1000, 24 * 60 * 60 * 1000];

export type Standing = {
  /** Epoch ms of each abort we still remember, oldest first. */
  aborts: number[];
  /** Epoch ms. Set when a suspension is imposed; null when there has never been one. */
  suspendedUntil: number | null;
};

export const CLEAR: Standing = { aborts: [], suspendedUntil: null };

/** Drop anything we have agreed to forget. Called before every decision. */
export function recent(standing: Standing, now: number): number[] {
  return standing.aborts.filter((at) => now - at < FORGET_AFTER_MS);
}

/**
 * Record that somebody did not turn up.
 *
 * Returns a new standing. The suspension is computed here rather than stored as
 * a rule elsewhere, so there is exactly one place that decides what an abort
 * costs.
 */
export function aborted(standing: Standing, now: number): Standing {
  const aborts = [...recent(standing, now), now].sort((a, b) => a - b);

  if (aborts.length < SUSPEND_AFTER) {
    return { aborts, suspendedUntil: standing.suspendedUntil };
  }

  // The third one costs the first penalty, the fourth the second, and so on.
  const step = Math.min(aborts.length - SUSPEND_AFTER, SUSPENSIONS_MS.length - 1);
  const until = now + SUSPENSIONS_MS[step];

  // Never shorten a suspension somebody is already serving.
  const suspendedUntil = Math.max(until, standing.suspendedUntil ?? 0);
  return { aborts, suspendedUntil };
}

/** When the suspension lifts, or null if they are not serving one. */
export function suspendedUntil(standing: Standing, now: number): number | null {
  const until = standing.suspendedUntil;
  if (!until || until <= now) return null;
  return until;
}

/** Whether they may put a room up or be matched at all. */
export function canPost(standing: Standing, now: number): boolean {
  return suspendedUntil(standing, now) === null;
}

/**
 * How many more they can afford before it costs them anything.
 *
 * Shown on screen after the first one, because a rule nobody is told about
 * until it fires is a trap. Zero means the next one suspends them.
 */
export function leeway(standing: Standing, now: number): number {
  return Math.max(0, SUSPEND_AFTER - recent(standing, now).length);
}

/**
 * How long is left, in whole minutes, rounded up.
 *
 * Minutes and never seconds: a countdown on a penalty invites somebody to sit
 * and watch it, and there is nothing here worth watching.
 */
export function minutesLeft(standing: Standing, now: number): number {
  const until = suspendedUntil(standing, now);
  if (until === null) return 0;
  return Math.max(1, Math.ceil((until - now) / 60_000));
}

/**
 * What the screen says. One line, in the person's terms, never a scolding.
 *
 * It names the number, the reason and when it lifts, because a penalty somebody
 * cannot check is indistinguishable from a bug - and this product's whole
 * argument is that a claim about somebody comes with its receipt.
 */
export function why(standing: Standing, now: number): string | null {
  const left = minutesLeft(standing, now);
  if (!left) return null;
  const n = recent(standing, now).length;
  const hours = Math.ceil(left / 60);
  const days = Math.ceil(left / (60 * 24));
  const when =
    left < 60
      ? `${left} minute${left === 1 ? '' : 's'}`
      : left < 48 * 60
        ? `${hours} hour${hours === 1 ? '' : 's'}`
        : `${days} days`;
  // SINCE 13 SEPTEMBER A SUSPENSION CAN ALSO COME FROM REPORTS - decided by us,
  // from the whole history, never by one person (`trust.ts`, engine.sql). The
  // no-show sentence would be false for it ("0 rooms opened for you today"), so
  // it gets its own: the fact, and never who.
  if (n < SUSPEND_AFTER) {
    return `Rooms are paused for you after reports from people you sat with. You can post again in ${when}.`;
  }
  return `${n} rooms opened for you today and you were not there. You can post again in ${when}.`;
}
