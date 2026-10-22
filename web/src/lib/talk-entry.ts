'use client';

/**
 * The ways into the voice partner from the rest of the product (22 October).
 *
 * His report, the evening it went live: he said a doubt, it went straight to
 * Rooms, and the partner was nowhere - `/talk` was linked from nothing. His
 * idea was always that it is there WHEN NOBODY ELSE IS, so it is offered where
 * somebody is waiting for a person (Rooms, with their room up) and where a
 * room did not solve it (`/doubt`).
 *
 * AND IT NEVER ASKS THEM TO SAY IT AGAIN. They already put the doubt into
 * words; the screen they came from leaves it here, and the partner starts by
 * saying it back. In this tab's sessionStorage, never in the address: a doubt
 * is their own words.
 *
 * Small on purpose: Rooms and /doubt import this, and neither should pull in
 * the microphone or the voice to draw one button.
 */

import { useSyncExternalStore } from 'react';

const KEY = 'honest-room.talk.doubt';

/** Where the partner opens when it starts from a doubt already said. */
export const TALK_ABOUT_IT = '/talk?with=doubt';

export type Carried = {
  said: string;
  asks: string[];
  /** Where it came from, so the way back and "solved" do the right thing there. */
  from: 'lobby' | 'doubt';
  /** The still-open entry it came from (`follow.ts`), when it came from /doubt. */
  key?: string;
};

/**
 * How long a doubt left here is waiting for the partner. NOT the address: on
 * an in-app move the new page draws before the address changes (found in the
 * browser - it read /lobby's), so `?with=doubt` is only for people to read.
 */
const FRESH_MS = 5 * 60_000;

/** Leave the doubt for the partner, just before going there. */
export function carryToTalk(c: Carried): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...c, at: Date.now() }));
  } catch {
    // Private mode or storage off: the partner asks them instead.
  }
}

/** The doubt left for the partner in the last few minutes, if there is one. */
export function readCarried(): Carried | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as (Partial<Carried> & { at?: unknown }) | null;
    if (!c || typeof c.said !== 'string' || !c.said.trim()) return null;
    if (typeof c.at !== 'number' || Date.now() - c.at > FRESH_MS) return null;
    return {
      said: c.said.trim(),
      asks: Array.isArray(c.asks) ? c.asks.filter((a): a is string => typeof a === 'string') : [],
      from: c.from === 'doubt' ? 'doubt' : 'lobby',
      key: typeof c.key === 'string' ? c.key : undefined,
    };
  } catch {
    return null;
  }
}

export function dropCarried(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to drop.
  }
}

/* ---- is anybody there to talk to ------------------------------------------ */

let available: boolean | null = null;
let checking: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Asked once per tab, on the first subscriber - never during a render. */
function subscribe(fire: () => void) {
  listeners.add(fire);
  if (available === null && !checking) {
    checking = fetch('/api/talk', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((d: { available?: unknown }) => {
        available = d.available === true;
      })
      .catch(() => {
        available = false;
      })
      .finally(() => listeners.forEach((f) => f()));
  }
  return () => {
    listeners.delete(fire);
  };
}

/**
 * Whether the partner can talk here (a model and a voice on the server). Null
 * while asking. Off, it stays on screen and says so (his 19 Sep rule).
 */
export function useTalkAvailable(): boolean | null {
  return useSyncExternalStore(subscribe, () => available, () => null);
}

export const TALK_OFF = 'THE PARTNER ISN’T SWITCHED ON YET';
