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
import { pickedOf, voiceOf, type Intent, type PickedTalk, type VoiceId } from './live-talk';

const KEY = 'honest-room.talk.doubt';
const START_KEY = 'honest-room.talk.start';

/** The Talk tab pressed while already on Talk (Shell.tsx): the screen starts another if one has ended. */
export const TALK_AGAIN = 'xorics:talk-again';

/** Where the partner opens when it starts from a doubt already said. */
export const TALK_ABOUT_IT = '/talk?with=doubt';

/**
 * How a conversation was started from another screen (23 October): a tap on
 * Home ("a problem I solved"), or "carry on" from an earlier conversation.
 * Left here for the same reason as the doubt below - the address is not read
 * yet when the new page first draws - and only for a minute.
 */
export type TalkStart = {
  about: Intent;
  again?: string;
  /** Home's PICKED FOR YOU (24 Oct): the problem, thought through with Xorics; `id` and `idea` close the offer. */
  picked?: PickedTalk & { id: string };
  /** You's "Tell Xorics again": its three questions, even though they have answered before. */
  hello?: boolean;
  /** Where they were going when the questions were asked first (/hello?next=): the end of the conversation goes back there. */
  then?: string;
};
const START_FRESH_MS = 60_000;

/** A path on this site, never another site. */
function onSite(p: unknown): string | undefined {
  return typeof p === 'string' && p.startsWith('/') && !p.startsWith('//') ? p : undefined;
}

export function startTalk(s: TalkStart): string {
  try {
    sessionStorage.setItem(START_KEY, JSON.stringify({ ...s, then: onSite(s.then), at: Date.now() }));
  } catch {
    // Storage off: it opens the plain way, and asks what is on their mind.
  }
  return s.about === 'open' ? '/talk' : `/talk?about=${s.about}`;
}

export function readStart(): TalkStart | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(START_KEY) ?? 'null') as (Partial<TalkStart> & { at?: unknown }) | null;
    if (!s || typeof s.about !== 'string' || typeof s.at !== 'number' || Date.now() - s.at > START_FRESH_MS) return null;
    const picked = pickedOf(s.picked);
    const id = (s.picked as { id?: unknown } | undefined)?.id;
    return {
      about: s.about as Intent,
      again: typeof s.again === 'string' ? s.again : undefined,
      picked: picked && typeof id === 'string' ? { ...picked, id } : undefined,
      hello: s.hello === true || undefined,
      then: onSite(s.then),
    };
  } catch {
    return null;
  }
}

export function dropStart(): void {
  try {
    sessionStorage.removeItem(START_KEY);
  } catch {
    // Nothing to drop.
  }
}

export type Carried = {
  said: string;
  asks: string[];
  /**
   * Where it came from, so the way back and "solved" do the right thing there.
   * 'home': typed into Home's box (23 Oct, evening) - the first thing they say,
   * not necessarily a doubt, so nothing asks afterwards whether it was solved.
   */
  from: 'lobby' | 'doubt' | 'speak' | 'home';
  /** The problem as it was said back to them, when there was one. */
  problem?: string;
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
      from: c.from === 'doubt' ? 'doubt' : c.from === 'speak' ? 'speak' : c.from === 'home' ? 'home' : 'lobby',
      key: typeof c.key === 'string' ? c.key : undefined,
      problem: typeof c.problem === 'string' ? c.problem : undefined,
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
    // The live voice (23 Oct) or the older partner behind it: either will do.
    const ask = (url: string) =>
      fetch(url, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { available: false }))
        .then((d: { available?: unknown }) => d.available === true)
        .catch(() => false);
    checking = Promise.all([ask('/api/live'), ask('/api/talk')])
      .then(([live, older]) => {
        available = live || older;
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

export const TALK_OFF = 'TALKING TO XORICS ISN’T SWITCHED ON YET';

/** Whether the live voice itself is there (the older partner is the fallback). */
let live: Promise<boolean> | null = null;
export function liveAvailable(): Promise<boolean> {
  live ??= fetch('/api/live', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { available: false }))
    .then((d: { available?: unknown }) => d.available === true)
    .catch(() => false);
  return live;
}

/* ---- the voice they chose ------------------------------------------------- */

const VOICE_KEY = 'honest-room.talk.voice';

/** Their voice, on this device. A taste, not a record - so local is the right home. */
export function readVoice(): VoiceId {
  try {
    return voiceOf(localStorage.getItem(VOICE_KEY));
  } catch {
    return voiceOf(null);
  }
}

export function keepVoice(v: VoiceId): void {
  try {
    localStorage.setItem(VOICE_KEY, v);
  } catch {
    // Blocked storage: it is used for this conversation and forgotten.
  }
}

/* ---- quiet, on this device ------------------------------------------------ */

/**
 * QUIET (27 October): its voice silent, the microphone never opened - they
 * type and read. Remembered on this device, because the next conversation
 * starts the moment the screen opens, and the bus they were on is usually
 * still the bus: Xorics must not start talking out loud before they can stop
 * it. One press turns it back on, and the screen always says which it is.
 */
const QUIET_KEY = 'honest-room.talk.quiet';

export function readQuiet(): boolean {
  try {
    return localStorage.getItem(QUIET_KEY) === '1';
  } catch {
    return false;
  }
}

export function keepQuiet(on: boolean): void {
  try {
    if (on) localStorage.setItem(QUIET_KEY, '1');
    else localStorage.removeItem(QUIET_KEY);
  } catch {
    // Blocked storage: this conversation only.
  }
}
