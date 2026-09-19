'use client';

/**
 * The spoken check the engine offers, kept on this device and on the account
 * - the rules are in `checkin.ts`, this only stores them and asks.
 *
 * WHY NOT A TABLE. All this needs to remember is the offer waiting, when the
 * engine was last asked, and which ideas earlier checks covered. That rides on
 * the account's metadata (`checkin`), the way open doubts and the puzzles'
 * seen-list do - no table, no SQL for him to run. The later change wins whole.
 *
 * WHERE THERE IS NO MODEL KEY - production today - nothing here asks anything:
 * the route says it is unavailable and `consider` stops before spending, so
 * the older ten minutes on the record page stays the only check.
 *
 * Stored under `honest-room.checkin.<user id>`, which is how "delete my
 * account" finds it (recovery.ts removes every key holding the id).
 */

import { useEffect, useSyncExternalStore } from 'react';
import { getSupabase } from './supabase-client';
import { authHeaders } from './api';
import { load } from './use-ledger';
import { recent } from './doubts';
import { stillOpenNow } from './following';
import {
  asked,
  cleanCheckin,
  cleanPicked,
  describe,
  finished,
  known,
  live,
  mayAsk,
  newer,
  NONE,
  notNow,
  offered,
  type Checkin,
  type Person,
  type Picked,
  type Reason,
} from './checkin';

const PREFIX = 'honest-room.checkin.';
const METADATA = 'checkin';
const PUSH_AFTER_MS = 1_500;
/** The engine reads a whole person; give it the room every other read gets. */
const PICK_DEADLINE_MS = 45_000;

const keyFor = (userId: string) => `${PREFIX}${userId}`;

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: Checkin }>();
const pulled = new Set<string>();
let pushTimer: ReturnType<typeof setTimeout> | null = null;

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function current(userId: string): Checkin {
  const key = keyFor(userId);
  const raw = readRaw(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let value = NONE;
  try {
    value = (raw ? cleanCheckin(JSON.parse(raw)) : null) ?? NONE;
  } catch {
    value = NONE;
  }
  cache.set(key, { raw, value });
  return value;
}

function write(userId: string, value: Checkin) {
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(value));
  } catch {
    // A private window: it lives for this page. Losing an offer is survivable.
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

async function pull(userId: string) {
  if (pulled.has(userId)) return;
  pulled.add(userId);
  const supabase = getSupabase();
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getSession();
    const account = data.session?.user;
    if (!account || account.id !== userId) return;
    const theirs = cleanCheckin(account.user_metadata?.[METADATA]);
    const here = current(userId);
    const won = newer(here, theirs);
    if (won !== here) write(userId, won);
  } catch {
    // This device's copy still stands.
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
      await supabase.auth.updateUser({ data: { [METADATA]: current(userId) } });
    } catch {
      // The next change tries again.
    }
  }, PUSH_AFTER_MS);
}

function change(userId: string, next: (c: Checkin) => Checkin) {
  write(userId, next(current(userId)));
  push(userId);
}

/** The whole state, or null until this browser can say. */
export function useCheckin(userId: string | null): Checkin | null {
  const value = useSyncExternalStore(
    subscribe,
    () => (userId ? current(userId) : NONE),
    () => null,
  );
  useEffect(() => {
    if (userId) void pull(userId);
  }, [userId]);
  return value;
}

/** The offer waiting for them, if any. */
export function offerNow(userId: string, now: number): Picked | null {
  return live(current(userId), now);
}

export function dismiss(userId: string) {
  change(userId, (c) => notNow(c, Date.now()));
}

/** They talked it through. The quiet days start now, whatever the ending says. */
export function complete(userId: string, idea: string) {
  change(userId, (c) => finished(c, idea, Date.now()));
}

/* ---- asking the engine ------------------------------------------------- */

let available: Promise<boolean> | null = null;

/** Whether any model key is set. Asked once per tab; costs nothing. */
function canPick(): Promise<boolean> {
  if (!available) {
    available = fetch('/api/assess')
      .then((r) => (r.ok ? (r.json() as Promise<{ available?: boolean }>) : { available: false }))
      .then((d) => d.available === true)
      .catch(() => false);
  }
  return available;
}

let inFlight = false;

/**
 * Ask the engine whether now is the moment - within the limits. Called when
 * Home opens and when a doubt is marked solved. Never throws, never blocks a
 * screen: an offer, if one comes, simply appears on Home.
 */
export async function consider(userId: string, reason: Reason): Promise<void> {
  if (inFlight) return;
  const started = Date.now();
  // The cheap limits first, before a single request: most calls stop here.
  if (!mayAsk(current(userId), started, Number.POSITIVE_INFINITY, reason)) return;
  inFlight = true;
  try {
    if (!(await canPick())) return;

    const ledger = load(userId);
    const state = current(userId);
    const person: Person = {
      lines: ledger.beliefs.map((b) => ({
        text: b.text,
        source: b.source,
        times: b.times,
        said: (b.said ?? []).map((q) => q.text),
      })),
      doubts: await recent(userId, 6).catch(() => []),
      open: stillOpenNow(userId).map((o) => ({ said: o.said, asks: o.asks })),
      done: state.done,
      reason,
    };
    const now = Date.now();
    if (!mayAsk(state, now, known(person), reason)) return;

    // Marked before the call, so a second tab or a second press never asks
    // twice - and a call that fails still waits out the gap, which is the
    // point of a limit.
    change(userId, (c) => asked(c, now));

    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), PICK_DEADLINE_MS);
    try {
      const response = await fetch('/api/assess', {
        method: 'POST',
        signal: stop.signal,
        headers: await authHeaders(),
        body: JSON.stringify({ mode: 'pick', context: describe(person, now) }),
      });
      if (!response.ok) return;
      const data = (await response.json()) as { picked?: Record<string, unknown> | null };
      if (!data.picked) return;
      const id = typeof data.picked.id === 'string' ? data.picked.id : `pk-${now.toString(36)}`;
      const picked = cleanPicked({ ...data.picked, offer: true }, id, Date.now());
      if (picked) change(userId, (c) => offered(c, picked, Date.now()));
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Nothing on any screen depends on this. Home carries on without an offer.
  } finally {
    inFlight = false;
  }
}
