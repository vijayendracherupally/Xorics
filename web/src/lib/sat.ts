'use client';

/**
 * What just happened in a room, carried across one navigation.
 *
 * The room hands this to the debrief and nothing else ever reads it. It is the
 * same discipline as `session.ts` and for the same reason: sessionStorage, never
 * a query string, because a room id in browser history is a room id in every
 * log between here and the server.
 *
 * SINCE 12 SEPTEMBER THIS IS NOT THE ONLY COPY. A room that connected also
 * leaves a row in `sittings` (see `sittings.ts`) - which room, who with, how
 * long - so the answer about it is owed even after this tab is closed. This
 * copy is still what the debrief prefers, because it knows who left first.
 *
 * WHAT IS IN HERE IS FACTS ABOUT THE SESSION, NOT ITS CONTENTS. How long it
 * lasted, whether the other person went first, which room it was so the two
 * debriefs can find each other for one message. Nothing said inside the room is
 * here, because nothing said inside a room is ever heard by us at all - the
 * audio is peer to peer and the text channel is peer to peer. That is not a
 * policy we are keeping, it is a thing we could not do if we wanted to, and the
 * distinction is the reason the product exists in this shape.
 */

import { useMemo, useSyncExternalStore } from 'react';

export type Sat = {
  /** The room that just ended. The two debriefs meet on this topic, briefly. */
  room: string;
  /** Who we sat with, when the matcher knew. Null in a room joined by code. */
  partner: string | null;
  /** Seconds the two were actually connected. Not seconds the tab was open. */
  seconds: number;
  /** True when the other person left first, so the screen does not offer to go back. */
  theyLeft: boolean;
  /** When it ended. */
  at: number;
  /** What they came in with, short. The twenty seconds is read against it. */
  about?: string;
  /** They pressed "put my room back up" - which now happens after the answer, not instead of it. */
  putBack?: boolean;
};

const KEY = 'honest-room.sat';

/** See session.ts: the one value that means "the browser has not answered yet". */
const PENDING = ' ';

const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function snapshot(): string {
  try {
    return window.sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

function pending(): string {
  return PENDING;
}

function announce() {
  for (const fn of listeners) fn();
}

export function parse(raw: string): Sat | null {
  if (!raw || raw === PENDING) return null;
  try {
    const value = JSON.parse(raw) as Partial<Sat>;
    if (typeof value.room !== 'string' || !value.room) return null;
    // A session with no clock on it cannot be reasoned about - every receipt on
    // the debrief is relative to when the room ended - so it is not a session.
    if (typeof value.at !== 'number' || value.at <= 0) return null;
    return {
      room: value.room,
      partner: typeof value.partner === 'string' && value.partner ? value.partner : null,
      seconds: typeof value.seconds === 'number' && value.seconds > 0 ? Math.round(value.seconds) : 0,
      theyLeft: value.theyLeft === true,
      at: value.at,
      about: typeof value.about === 'string' ? value.about.slice(0, 400) : undefined,
      putBack: value.putBack === true,
    };
  } catch {
    return null;
  }
}

export function keep(sat: Sat) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(sat));
  } catch {
    // The debrief will say it has nothing to go on, which is at least true.
  }
  announce();
}

/**
 * Done with it.
 *
 * Called when the debrief is finished or deliberately skipped, so that a second
 * visit to the screen does not ask somebody the same question about a room they
 * have already closed.
 */
export function forget() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to undo */
  }
  announce();
}

export function useSat(): { sat: Sat | null; ready: boolean } {
  const raw = useSyncExternalStore(subscribe, snapshot, pending);
  return useMemo(() => ({ sat: parse(raw), ready: raw !== PENDING }), [raw]);
}
