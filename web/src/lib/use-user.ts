'use client';

/**
 * Who is signed in, kept in sync with Supabase.
 *
 * `loading` matters more than it looks: on first paint we genuinely do not know
 * yet whether there is a stored session, and rendering a signed-out screen
 * during that gap makes the app flash a login form at people who are already
 * logged in.
 *
 * ONE ANSWER FOR THE WHOLE TAB, NOT ONE PER SCREEN. This used to be a hook with
 * its own state that called `getUser()` on every mount - a network round trip
 * to the auth server, every time somebody moved between two screens - and
 * several screens render nothing at all until it comes back. Measured on 10
 * September: 1.0 to 1.7 seconds between screens that were already compiled,
 * which is most of what "going to another route breaks" was describing.
 *
 * So it is a store now. The session is read once from storage (no network),
 * kept current by the auth listener, and every screen reads the same answer the
 * instant it mounts. Server-side trust is unaffected: row-level security checks
 * the token on every query, so a client that believes the wrong thing about who
 * it is gets refused by the database rather than shown anybody else's rows.
 */

import { useSyncExternalStore } from 'react';
import { getSupabase } from './supabase-client';
import type { CurrentUser } from './auth';

export type UserState = { user: CurrentUser | null; loading: boolean };

type RawUser = { id: string; email?: string; user_metadata?: Record<string, unknown> } | null;

function toUser(raw: RawUser): CurrentUser | null {
  if (!raw) return null;
  const username =
    (raw.user_metadata?.username as string | undefined) ?? raw.email?.split('@')[0] ?? 'unknown';
  return { id: raw.id, username };
}

/** What the server renders and what hydration must match: we do not know yet. */
const UNKNOWN: UserState = { user: null, loading: true };

let state: UserState = UNKNOWN;
let started = false;
const listeners = new Set<() => void>();

function set(next: UserState) {
  // Same person, same object - so a token refresh does not re-render every
  // screen that only cares who is signed in.
  if (next.loading === state.loading && next.user?.id === state.user?.id) return;
  state = next;
  listeners.forEach((fire) => fire());
}

function start() {
  if (started) return;
  started = true;

  const supabase = getSupabase();
  // With no Supabase project there is nothing to wait for.
  if (!supabase) {
    set({ user: null, loading: false });
    return;
  }

  // Read from storage, not asked of the server - see the note above.
  void supabase.auth.getSession().then(({ data }) => {
    set({ user: toUser(data.session?.user ?? null), loading: false });
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    set({ user: toUser(session?.user ?? null), loading: false });
  });
}

function subscribe(fire: () => void) {
  start();
  listeners.add(fire);
  return () => {
    listeners.delete(fire);
  };
}

export function useUser(): UserState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => UNKNOWN,
  );
}
