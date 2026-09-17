/**
 * Which puzzles somebody has already seen, so nobody gets the same one twice.
 *
 * His rule, 17 September: many puzzles, and never the same one to the same
 * person again. The list lives in this browser (instant, works signed out) and
 * rides on the account's own metadata (`puzzles_seen`), so a phone and a laptop
 * agree - with no table and no SQL to run. It is a list of puzzle ids and
 * nothing else: never an answer, never right or wrong.
 *
 * Stored under `honest-room.puzzles.<user id>`, which is how "delete my
 * account" finds it (recovery.ts removes every key holding the id). The
 * account copy goes with the account.
 */

import { useEffect, useSyncExternalStore } from 'react';
import { getSupabase } from './supabase-client';
import { cleanSeen, mergeSeen, rememberSeen } from './puzzles';

const PREFIX = 'honest-room.puzzles.';
const METADATA = 'puzzles_seen';
/** Written to the account a little after the last puzzle, not on every tap. */
const PUSH_AFTER_MS = 3_000;

const keyOf = (userId: string | null) => `${PREFIX}${userId ?? 'signed-out'}`;

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: string[] }>();
const pulled = new Set<string>();
let pushTimer: ReturnType<typeof setTimeout> | null = null;

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The list, the same array object for as long as storage has not changed. */
export function seenNow(userId: string | null): string[] {
  const key = keyOf(userId);
  const raw = readRaw(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let parsed: unknown = [];
  try {
    parsed = raw ? JSON.parse(raw) : [];
  } catch {
    parsed = [];
  }
  const value = cleanSeen(parsed);
  cache.set(key, { raw, value });
  return value;
}

function write(userId: string | null, list: string[]) {
  try {
    window.localStorage.setItem(keyOf(userId), JSON.stringify(list));
  } catch {
    // Private windows and full storage: the puzzle still works, it may repeat.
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

/** The account's copy, folded into this device's once per person per tab. */
async function pull(userId: string | null) {
  if (!userId || pulled.has(userId)) return;
  pulled.add(userId);
  const supabase = getSupabase();
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getSession();
    const account = data.session?.user;
    if (!account || account.id !== userId) return;
    const here = seenNow(userId);
    const merged = mergeSeen(cleanSeen(account.user_metadata?.[METADATA]), here);
    if (JSON.stringify(merged) !== JSON.stringify(here)) write(userId, merged);
  } catch {
    // Nothing lost: this device's list still counts.
  }
}

function push(userId: string | null) {
  if (!userId) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    pushTimer = null;
    const supabase = getSupabase();
    if (!supabase) return;
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id !== userId) return;
      await supabase.auth.updateUser({ data: { [METADATA]: seenNow(userId) } });
    } catch {
      // The next puzzle tries again.
    }
  }, PUSH_AFTER_MS);
}

/** Null until this browser can say - the server has no idea. */
export function useSeenPuzzles(userId: string | null): string[] | null {
  const seen = useSyncExternalStore(
    subscribe,
    () => seenNow(userId),
    () => null,
  );
  useEffect(() => {
    void pull(userId);
  }, [userId]);
  return seen;
}

export function markSeen(userId: string | null, id: string) {
  const before = seenNow(userId);
  const after = rememberSeen(before, id);
  if (after.at(-1) === before.at(-1) && after.length === before.length) return;
  write(userId, after);
  push(userId);
}
