'use client';

/**
 * Asking `/api/answer` for a worked answer or for what to learn first, from
 * the browser. The rules are in `answer.ts`; the promise in `follow.ts`.
 *
 * Like every read in the product it has a deadline, owns its own failure, and
 * tells a refusal ("sign in", "today's reading is used up") apart from a
 * failure ("that one is on us"). A result is kept for the tab - it was paid
 * for, and somebody going back a screen and forward again should not pay for
 * the same answer twice.
 */

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { authHeaders, Denied, refusalOf, type Refusal } from './api';
import { cleanFirst, cleanLadder, type First, type Ladder } from './answer';

/** Code takes a model a while; two providers in turn take longer. */
const GIVE_UP_MS = 60_000;
const TRIES = 2;
const KEEP = 'honest-room.answers';

type Kind = 'ladder' | 'first';
/** `named`: what the read-back already said it builds on, so this does not name other things. */
export type Asking = { doubt: string; after?: string; named?: string[] };

/* ---- what has already been answered, this tab ---------------------------- */

const results = new Map<string, Ladder | First>();
const listeners = new Set<() => void>();

function subscribe(fire: () => void) {
  listeners.add(fire);
  return () => {
    listeners.delete(fire);
  };
}

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function keyOf(kind: Kind, a: Asking): string {
  return `${kind}:${hash(a.doubt.trim())}:${hash((a.after ?? '').trim())}:${hash((a.named ?? []).join('|'))}`;
}

function recall(key: string): Ladder | First | null {
  const hit = results.get(key);
  if (hit) return hit;
  try {
    const all = JSON.parse(window.sessionStorage.getItem(KEEP) ?? '{}') as Record<string, unknown>;
    const raw = all[key];
    const value = key.startsWith('ladder:') ? cleanLadder(raw) : cleanFirst(raw);
    if (value) results.set(key, value);
    return value;
  } catch {
    return null;
  }
}

function store(key: string, value: Ladder | First) {
  results.set(key, value);
  try {
    const all = JSON.parse(window.sessionStorage.getItem(KEEP) ?? '{}') as Record<string, unknown>;
    all[key] = value;
    window.sessionStorage.setItem(KEEP, JSON.stringify(all));
  } catch {
    // Kept for this page only. Nothing breaks.
  }
  listeners.forEach((fire) => fire());
}

/* ---- is there anything to ask ------------------------------------------- */

let available: boolean | null = null;
let checking: Promise<void> | null = null;

/** Asked once per tab, on the first subscriber - never during a render. */
function subscribeAvailable(fire: () => void) {
  const off = subscribe(fire);
  if (available === null && !checking) {
    checking = fetch('/api/answer', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((d: { available?: unknown }) => {
        available = d.available === true;
      })
      .catch(() => {
        available = false;
      })
      .finally(() => listeners.forEach((f) => f()));
  }
  return off;
}

/**
 * Whether any model is configured to answer. Null while asking. With none - the
 * live site until the keys go in - the screens do not offer an answer at all,
 * rather than offering one that can only fail.
 */
export function useAnswersAvailable(): boolean | null {
  return useSyncExternalStore(subscribeAvailable, () => available, () => null);
}

/**
 * Whether the reading is on at all: every model route shares one set of keys
 * (`providers()` in reader.ts), so this is the same answer for all of them.
 *
 * SHOWN, NEVER HIDDEN (19 September). His words: "make sure all features are
 * visible... they may not work because we haven't added any keys yet but... I
 * need to see those". With no key, a screen keeps its feature on screen and
 * says it is off - it neither vanishes nor blames a failure ("that one is on
 * us" was untrue when nothing was ever going to answer).
 */
export const useReadingOn = useAnswersAvailable;

/** What a screen says in place of a reading when no key is configured. */
export const READING_OFF = 'THE READING ISN’T SWITCHED ON YET';

/* ---- asking ----------------------------------------------------------------- */

export type Asked<T> = {
  value: T | null;
  /** A request is out, or about to be. */
  waiting: boolean;
  failed: boolean;
  denied: Refusal | null;
  again: () => void;
};

function useAsk<T extends Ladder | First>(kind: Kind, input: Asking | null): Asked<T> {
  const key = input && input.doubt.trim() ? keyOf(kind, input) : null;
  const cached = useSyncExternalStore(
    subscribe,
    () => (key ? recall(key) : null),
    () => null,
  ) as T | null;
  const [miss, setMiss] = useState<{ for: string; denied: Refusal | null } | null>(null);
  const [round, setRound] = useState(0);
  const doubt = input?.doubt ?? '';
  const after = input?.after ?? '';
  // A string, so the effect below sees a change of topics and not a new array.
  const named = (input?.named ?? []).join('|');

  useEffect(() => {
    if (!key || cached) return;
    let dropped = false;

    const run = async () => {
      let why: Refusal | null = null;
      for (let attempt = 1; attempt <= TRIES && !dropped; attempt += 1) {
        const stop = new AbortController();
        const deadline = setTimeout(() => stop.abort(), GIVE_UP_MS);
        try {
          const r = await fetch('/api/answer', {
            method: 'POST',
            headers: await authHeaders(),
            body: JSON.stringify({ kind, doubt, after, named: named ? named.split('|') : [] }),
            signal: stop.signal,
          });
          if (!r.ok) {
            const no = refusalOf(r.status);
            if (no) throw new Denied(no);
            throw new Error(String(r.status));
          }
          const data = (await r.json()) as { ladder?: unknown; first?: unknown; source?: unknown };
          const value = kind === 'ladder' ? cleanLadder(data.ladder) : cleanFirst(data.first);
          if (data.source !== 'model' || !value) throw new Error('nothing came back');
          store(key, value);
          return;
        } catch (error) {
          // A refusal will not change on a second asking; anything else is
          // transient far more often than not, so it gets one more go.
          if (error instanceof Denied) {
            why = error.why;
            break;
          }
        } finally {
          clearTimeout(deadline);
        }
      }
      if (!dropped) setMiss({ for: key, denied: why });
    };

    void run();
    return () => {
      dropped = true;
    };
  }, [key, cached, kind, doubt, after, named, round]);

  const failed = !cached && miss?.for === key;
  const again = useCallback(() => {
    setMiss(null);
    setRound((n) => n + 1);
  }, []);

  return {
    value: cached,
    waiting: key !== null && !cached && !failed,
    failed,
    denied: failed ? (miss?.denied ?? null) : null,
    again,
  };
}

/** The worked answer, all three rungs. Pass null to ask nothing. */
export function useLadder(input: Asking | null): Asked<Ladder> {
  return useAsk<Ladder>('ladder', input);
}

/** What to learn first. Pass null to ask nothing. */
export function useFirst(input: Asking | null): Asked<First> {
  return useAsk<First>('first', input);
}
