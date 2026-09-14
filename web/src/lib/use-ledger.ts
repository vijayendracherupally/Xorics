'use client';

/**
 * Where the record is kept, and how a screen watches it.
 *
 * Split from `ledger.ts` so that everything deciding what we would claim about
 * a person stays pure and testable, and so that a route handler can import that
 * reasoning without pulling React into a server bundle.
 *
 * TWO STORES, AND LOCALSTORAGE IS STILL THE ONE THE SCREENS READ. Supabase is a
 * mirror, not a replacement, and that is a deliberate choice rather than a
 * half-finished migration:
 *
 *  - The record has to render instantly. `/record` sets a belief's type size
 *    from its weight and `/return` leads with how long somebody has been gone;
 *    both of those are the first thing on the screen, and a spinner in front of
 *    them would be a worse product than a record that does not follow you.
 *  - It has to work signed out and offline. Somebody typing at intake with no
 *    account still has a record by the end of it.
 *  - Every screen above this file keeps the same synchronous API it had when
 *    there was only localStorage - `useLedger`, `update`, `wipe`. That was the
 *    promise made in ledger.ts when the shape was chosen, and it is kept here.
 *
 * So: read local, write local, and reconcile with the table once per sign-in.
 * `merge` in ledger.ts decides what happens when the two disagree, purely.
 *
 * Detection is the same as `writeups.ts` - ask the table for one row, and a
 * missing table comes back as PGRST205 rather than an error anybody has to
 * interpret. Until `supabase/ledger.sql` is run, every browser falls to local
 * and behaves exactly as it did before. Unlike write-ups, that is NOT something
 * the screens have to announce: a record that does not follow you between
 * devices is still your record, whereas a write-up nobody can read is a diary.
 */

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { getSupabase } from '@/lib/supabase-client';
import { EMPTY, merge, wiped, type Belief, type Ledger } from './ledger.ts';

const KEY = 'honest-room.ledger';

/** Per person, because two people share a browser more often than you would think. */
function keyFor(userId: string): string {
  return `${KEY}.${userId}`;
}

const listeners = new Set<() => void>();
const PENDING = ' ';

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function announce() {
  for (const fn of listeners) fn();
}

/**
 * One stored value into a record, defensively.
 *
 * Everything is allowed to be missing, because records written before a field
 * existed do not have it - `said` was added after there were records, and
 * `forgotten` and `wipedAt` after that. A field that is not there is not an
 * error, it is a record from an earlier week.
 */
function shape(value: Partial<Ledger>): Ledger {
  return {
    beliefs: Array.isArray(value.beliefs) ? (value.beliefs as Belief[]) : [],
    sessions: typeof value.sessions === 'number' ? value.sessions : 0,
    since: typeof value.since === 'number' ? value.since : 0,
    forgotten: Array.isArray(value.forgotten) ? value.forgotten.map(String) : undefined,
    wipedAt: typeof value.wipedAt === 'number' ? value.wipedAt : undefined,
  };
}

export function load(userId: string): Ledger {
  try {
    const raw = window.localStorage.getItem(keyFor(userId));
    if (!raw) return EMPTY;
    return shape(JSON.parse(raw) as Partial<Ledger>);
  } catch {
    // Private windows and locked-down machines throw. An empty record is a
    // survivable answer; a screen that will not render is not.
    return EMPTY;
  }
}

function write(userId: string, ledger: Ledger) {
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(ledger));
  } catch {
    /* see load() */
  }
  announce();
}

export function save(userId: string, ledger: Ledger) {
  write(userId, ledger);
  // The mirror is deliberately not awaited. Nothing on any screen waits for the
  // network to agree that somebody's own record changed, and a failed push is
  // picked up by the next reconcile rather than shown to anybody.
  void push(userId, ledger);
}

/**
 * Delete all of it. The button on the record means exactly this.
 *
 * It writes an empty stamped record rather than removing the key, because a
 * wipe has to travel - see `wiped` in ledger.ts. What is left locally is not a
 * record; it is the fact that one was erased.
 */
export function wipe(userId: string) {
  save(userId, wiped(Date.now()));
}

export function update(userId: string, change: (ledger: Ledger) => Ledger) {
  save(userId, change(load(userId)));
}

function snapshot(userId: string): string {
  try {
    return window.localStorage.getItem(keyFor(userId)) ?? '';
  } catch {
    return '';
  }
}

/* ---- the mirror ---------------------------------------------------------- */

type Row = {
  beliefs: unknown;
  sessions: number | null;
  since: number | null;
  forgotten: unknown;
  wiped_at: number | null;
};

type Kind = 'supabase' | 'local';

/**
 * Asked once per page load, and cached.
 *
 * A missing table is not an error state to recover from - it is the current
 * state of this project, and it will be until somebody pastes `ledger.sql` into
 * the SQL editor.
 *
 * THE IN-FLIGHT PROMISE IS CACHED, NOT JUST THE ANSWER. Every write asks, and
 * a screen that writes several times in one tick - the debrief settling three
 * changes, the assessment marking a turn - had them all ask before the first
 * reply came back, so one page load fired a dozen identical probes. Caching the
 * result alone cannot help: there is no result yet at the moment they all ask.
 */
let known: Kind | null = null;
let asking: Promise<Kind> | null = null;

function which(): Promise<Kind> {
  if (known) return Promise.resolve(known);

  asking ??= (async () => {
    const client = getSupabase();
    if (!client) {
      known = 'local';
      return known;
    }
    const { error } = await client.from('ledger').select('user_id').limit(1);
    known = error ? 'local' : 'supabase';
    return known;
  })();

  return asking;
}

async function pull(userId: string): Promise<Ledger | null> {
  if ((await which()) === 'local') return null;
  const client = getSupabase();
  const { data, error } = await client!
    .from('ledger')
    .select('beliefs, sessions, since, forgotten, wiped_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as Row;
  return shape({
    beliefs: Array.isArray(row.beliefs) ? (row.beliefs as Belief[]) : [],
    sessions: row.sessions ?? 0,
    since: row.since ?? 0,
    forgotten: Array.isArray(row.forgotten) ? (row.forgotten as string[]) : undefined,
    wipedAt: row.wiped_at ?? undefined,
  });
}

async function push(userId: string, ledger: Ledger): Promise<void> {
  if ((await which()) === 'local') return;
  const client = getSupabase();
  const { error } = await client!.from('ledger').upsert(
    {
      user_id: userId,
      beliefs: ledger.beliefs,
      sessions: ledger.sessions,
      since: ledger.since,
      forgotten: ledger.forgotten ?? [],
      wiped_at: ledger.wipedAt ?? 0,
    },
    { onConflict: 'user_id' },
  );
  // Never a screen. Somebody looking at their own record does not need our
  // storage layer's opinion, and the next reconcile will carry it up anyway.
  if (error) console.warn('[ledger] could not mirror the record:', error.message);
}

/**
 * Bring the two copies together, once, when somebody arrives signed in.
 *
 * Runs inside `useLedger` so that every screen already reading a record gets
 * this for free and none of them had to change. It writes through the same
 * local store the screens are watching, so the reconciled record simply appears
 * the way any other write does.
 */
function reconcile(userId: string, live: () => boolean): void {
  void (async () => {
    const theirs = await pull(userId);
    if (!live()) return;

    const mine = load(userId);
    if (!theirs) {
      // Nothing up there yet - this is the first device. Send what we have,
      // unless there is nothing to send.
      if (mine.beliefs.length || mine.sessions || mine.wipedAt) void push(userId, mine);
      return;
    }

    const together = merge(mine, theirs);
    write(userId, together);
    void push(userId, together);
  })();
}

/**
 * Read through useSyncExternalStore, like the session hand-off, because it is an
 * environment fact rather than React state and the server has no localStorage.
 */
export function useLedger(userId: string | null): { ledger: Ledger; ready: boolean } {
  const raw = useSyncExternalStore(
    subscribe,
    () => (userId ? snapshot(userId) : ''),
    () => PENDING,
  );

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    reconcile(userId, () => alive);
    return () => {
      alive = false;
    };
  }, [userId]);

  return useMemo(() => {
    if (raw === PENDING) return { ledger: EMPTY, ready: false };
    if (!userId || !raw) return { ledger: EMPTY, ready: true };
    try {
      return { ledger: shape(JSON.parse(raw) as Partial<Ledger>), ready: true };
    } catch {
      return { ledger: EMPTY, ready: true };
    }
  }, [raw, userId]);
}
