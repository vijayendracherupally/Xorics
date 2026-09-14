'use client';

/**
 * The one thing we are holding for you until tomorrow.
 *
 * "Remind me tomorrow" on the debrief has to mean something or it is a button
 * that does nothing, so this is what it means: the suggestion is kept, and it is
 * the first thing on the screen the next time you come back to say what you are
 * stuck on.
 *
 * THREE RULES, BORROWED FROM THE LEDGER BECAUSE THEY ARE THE SAME RULES.
 *
 * 1. THERE IS ONLY EVER ONE. Not a list, not a queue, not a streak. The moment
 *    this becomes a backlog it is a to-do app with a guilt counter attached, and
 *    the product's one rule - you either take something out of here or leave
 *    something in it, there is nothing to scroll - is broken by its own feature.
 *    A new one replaces the old one, silently and without ceremony.
 *
 * 2. IT EXPIRES. Four days and it is gone. A reminder about a problem from last
 *    week is not a reminder, it is a reproach, and this product does not do
 *    reproach. Nothing is counted, nothing is missed, and nobody is told they
 *    broke a streak.
 *
 * 3. IT IS NOT A BELIEF, so it is not in the ledger. The ledger holds things we
 *    think about a person, each with its source. "You said you would do house
 *    robber tonight" is a note we are holding on their behalf, and mixing the
 *    two would put a to-do item somewhere every line has to carry a receipt.
 */

import { useMemo, useSyncExternalStore } from 'react';

export type Nudge = {
  /** The step, exactly as it was suggested. */
  what: string;
  /** Why it was suggested, so it still makes sense a day later out of context. */
  because: string;
  /** When they asked to be reminded. */
  from: number;
  /** Not shown before this. */
  due: number;
};

/** After this it is a reproach rather than a reminder, and it goes. */
export const KEEP_FOR_MS = 4 * 24 * 60 * 60 * 1000;

/**
 * When "tomorrow" is.
 *
 * The next morning, not twenty-four hours later and not midnight. Somebody who
 * finishes a room at eleven at night meant "not tonight"; somebody who finishes
 * at four in the afternoon meant "not today". Seven in the morning is the
 * earliest either of them would want to see it, and it is never less than six
 * hours away, so a debrief at four in the morning does not fire at seven.
 */
export function morningAfter(from: number): number {
  const at = new Date(from);
  at.setHours(7, 0, 0, 0);
  while (at.getTime() < from + 6 * 60 * 60 * 1000) at.setDate(at.getDate() + 1);
  return at.getTime();
}

const KEY = 'honest-room.nudge';
const PENDING = ' ';

function keyFor(userId: string): string {
  return `${KEY}.${userId}`;
}

const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function announce() {
  for (const fn of listeners) fn();
}

export function parse(raw: string): Nudge | null {
  if (!raw || raw === PENDING) return null;
  try {
    const value = JSON.parse(raw) as Partial<Nudge>;
    if (typeof value.what !== 'string' || !value.what.trim()) return null;
    const from = typeof value.from === 'number' ? value.from : 0;
    return {
      what: value.what,
      because: typeof value.because === 'string' ? value.because : '',
      from,
      due: typeof value.due === 'number' ? value.due : morningAfter(from),
    };
  } catch {
    return null;
  }
}

/** Hold it until the morning. Replaces whatever was there. */
export function later(userId: string, entry: { what: string; because: string; from: number }) {
  const nudge: Nudge = { ...entry, due: morningAfter(entry.from) };
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(nudge));
  } catch {
    // Private windows and locked-down college machines throw. Losing a reminder
    // is survivable; a screen that will not render is not.
  }
  announce();
}

/** Done with it, or no longer wanted. The same call, because it is the same act. */
export function clear(userId: string) {
  try {
    window.localStorage.removeItem(keyFor(userId));
  } catch {
    /* see later() */
  }
  announce();
}

function snapshot(userId: string): string {
  try {
    return window.localStorage.getItem(keyFor(userId)) ?? '';
  } catch {
    return '';
  }
}

/**
 * The nudge, if there is one and it is time.
 *
 * `now` is passed in rather than read from the clock so that a screen renders
 * the same on the server and on the first client paint. Anything expired reads
 * as nothing at all - it is not swept up here, because a read should not write.
 */
export function useNudge(userId: string | null, now: number): Nudge | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => (userId ? snapshot(userId) : ''),
    () => PENDING,
  );

  return useMemo(() => {
    const nudge = parse(raw);
    if (!nudge) return null;
    if (now < nudge.due) return null;
    if (now > nudge.from + KEEP_FOR_MS) return null;
    return nudge;
  }, [raw, now]);
}
