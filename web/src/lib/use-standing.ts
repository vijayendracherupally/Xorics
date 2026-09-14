'use client';

/**
 * The storage half of turning up. `standing.ts` stays pure; this talks to
 * Supabase, the same split as `ledger.ts` / `use-ledger.ts` and for the same
 * reason - a route handler or a test must be able to reason about the rules
 * without dragging React or a network into the bundle.
 *
 * NOTHING HERE DECIDES ANYTHING. Recording an abort is one call to a security
 * definer function, because a browser must not be able to clear its own record
 * or invent one for somebody else. The ladder that decides what an abort costs
 * lives in `standing.sql`, mirrored in `standing.ts` for what the screens say.
 *
 * Until `supabase/standing.sql` is run, `record` is a no-op and `useStanding`
 * reports a clear record - which is exactly how the product behaved before any
 * of this existed, so no screen changes either way.
 */

import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase-client';
import { CLEAR, type Standing } from '@/lib/standing';

type Row = { aborts: unknown; suspended_until: number | null };

/**
 * Say that somebody never turned up.
 *
 * Deliberately fire-and-forget and deliberately silent. The person reporting it
 * is looking at a screen telling them their half hour did not happen; our
 * database's opinion about that is not their problem, and a failure here must
 * never turn into an error in front of them.
 */
export async function record(roomId: string, missing: string): Promise<void> {
  const client = getSupabase();
  if (!client || !roomId || !missing) return;
  const { error } = await client.rpc('record_abort', { room: roomId, missing });
  if (error) console.warn('[standing] could not record the abort:', error.message);
}

/** What is held against this person, if anything. */
export function useStanding(userId: string | null): { standing: Standing; ready: boolean } {
  const [fetched, setFetched] = useState<Standing | null>(null);

  useEffect(() => {
    if (!userId) return;
    const client = getSupabase();
    if (!client) return;

    let live = true;
    void (async () => {
      const { data, error } = await client
        .from('standing')
        .select('aborts, suspended_until')
        .eq('user_id', userId)
        .maybeSingle();
      if (!live) return;

      // A missing table, no row, and a clean record are the same answer to
      // every screen above this: nothing is held against you.
      const row = error || !data ? null : (data as Row);
      setFetched(
        row
          ? {
              aborts: Array.isArray(row.aborts) ? (row.aborts as number[]).map(Number) : [],
              suspendedUntil: row.suspended_until ?? null,
            }
          : CLEAR,
      );
    })();

    return () => {
      live = false;
    };
  }, [userId]);

  // Derived rather than written from the effect: setting state in an effect
  // body is a build error under the React 19 rules, and signed out there is
  // genuinely nothing to wait for - the answer is already final.
  if (!userId || !getSupabase()) return { standing: CLEAR, ready: true };
  return { standing: fetched ?? CLEAR, ready: fetched !== null };
}
