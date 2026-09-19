'use client';

/**
 * The doubts a room did not solve, kept until they are - on this device and on
 * the account, so a phone and a laptop agree. The rules are in `follow.ts`.
 *
 * WHY NOT A TABLE. The doubts table already holds the words (the row is closed
 * as 'sat' when a room opens, and its owner can still read it), so all this
 * needs to remember is WHICH doubts are still open and when to remind. That
 * rides on the account's own metadata (`open_doubts`), the way the puzzles'
 * seen-list does - no table, no SQL for him to run. The later change wins whole
 * (`newer`), so a doubt let go on one device stays gone on the other.
 *
 * Stored under `honest-room.open.<user id>`, which is how "delete my account"
 * finds it (recovery.ts removes every key holding the id).
 */

import { useEffect, useSyncExternalStore } from 'react';
import { getSupabase } from './supabase-client';
import {
  cleanList,
  drop,
  keep,
  keyOf,
  markReminded,
  newer,
  SAID_MAX,
  withLeans,
  type Open,
} from './follow';

const PREFIX = 'honest-room.open.';
const METADATA = 'open_doubts';
/** Written to the account a moment after the last change, not on every one. */
const PUSH_AFTER_MS = 1_500;

type Held = { list: Open[]; changed: number };

const keyFor = (userId: string) => `${PREFIX}${userId}`;

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: Held }>();
const pulled = new Set<string>();
let pushTimer: ReturnType<typeof setTimeout> | null = null;

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parseHeld(raw: unknown): Held | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { list?: unknown; changed?: unknown };
  const changed = typeof r.changed === 'number' && Number.isFinite(r.changed) ? r.changed : 0;
  return { list: cleanList(r.list), changed };
}

const EMPTY: Held = { list: [], changed: 0 };

/** This device's copy, the same object for as long as storage has not changed. */
function heldNow(userId: string): Held {
  const key = keyFor(userId);
  const raw = readRaw(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let value = EMPTY;
  try {
    value = (raw ? parseHeld(JSON.parse(raw)) : null) ?? EMPTY;
  } catch {
    value = EMPTY;
  }
  cache.set(key, { raw, value });
  return value;
}

function write(userId: string, held: Held) {
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(held));
  } catch {
    // Private windows and full storage: it lives for this page, and Home says so
    // by simply not showing it next time. Losing a reminder is survivable.
  }
  listeners.forEach((fire) => fire());
}

function subscribe(fire: () => void) {
  listeners.add(fire);
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(PREFIX)) fire();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fire);
    window.removeEventListener('storage', onStorage);
  };
}

/** The account's copy, taken if it is newer - once per person per tab. */
async function pull(userId: string) {
  if (pulled.has(userId)) return;
  pulled.add(userId);
  const supabase = getSupabase();
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getSession();
    const account = data.session?.user;
    if (!account || account.id !== userId) return;
    const theirs = parseHeld(account.user_metadata?.[METADATA]);
    const here = heldNow(userId);
    const won = newer(here, theirs);
    if (won !== here) write(userId, won);
  } catch {
    // Nothing lost: this device's copy still stands.
  }
}

function push(userId: string) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    pushTimer = null;
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id !== userId) return;
      await supabase.auth.updateUser({ data: { [METADATA]: heldNow(userId) } });
    } catch {
      // The next change tries again.
    }
  }, PUSH_AFTER_MS);
}

function change(userId: string, next: (list: Open[]) => Open[]) {
  const was = heldNow(userId);
  write(userId, { list: next(was.list), changed: Date.now() });
  push(userId);
}

/** Every doubt still open, newest first. Null until this browser can say. */
export function useStillOpen(userId: string | null): Open[] | null {
  const held = useSyncExternalStore(
    subscribe,
    () => (userId ? heldNow(userId) : EMPTY),
    () => null,
  );
  useEffect(() => {
    if (userId) void pull(userId);
  }, [userId]);
  return held ? held.list : null;
}

/** A room did not solve it: hold it. */
export function holdOpen(
  userId: string,
  doubt: { id: string | null; said: string; asks: string[]; after?: string },
): string {
  const now = Date.now();
  change(userId, (list) => keep(list, doubt, now));
  return keyOf({ id: doubt.id, said: doubt.said.trim().slice(0, SAID_MAX) });
}

/** Solved, let go, or back up in the lobby. The same act here: no longer held. */
export function letGo(userId: string, key: string) {
  change(userId, (list) => drop(list, key));
}

/** The one reminder went. */
export function reminded(userId: string, key: string) {
  change(userId, (list) => markReminded(list, key));
}

/** What the reality check found, so a second device need not ask again. */
export function rememberLeans(userId: string, key: string, leans: { on: string[]; gap: boolean }) {
  change(userId, (list) => withLeans(list, key, leans));
}

/** Every doubt still open, read once rather than subscribed to. */
export function stillOpenNow(userId: string): Open[] {
  return heldNow(userId).list;
}

/** One of them by key, from this device's copy. */
export function openByKey(userId: string, key: string): Open | null {
  return heldNow(userId).list.find((o) => keyOf(o) === key) ?? null;
}
