'use client';

/**
 * How many people have a room open, right now.
 *
 * The one live number the front door shows, and the reason it exists is a
 * promise the product makes on its own landing page: some hours it is nobody,
 * and we say so. A spinner turning over an empty lobby to make it feel busier
 * is the oldest lie in software and this is the screen that refuses to tell it.
 *
 * WHAT IT ACTUALLY COUNTS is people standing in the lobby with a room open,
 * because that is the only thing presence can tell us. People already inside a
 * room have untracked and are invisible here, which is correct - they are not
 * available to talk to. So the copy says "have a room open", not "are online".
 * Counting something and describing it as something adjacent is how a number
 * stops meaning anything.
 *
 * IT WATCHES WITHOUT JOINING. Being in the lobby means having posted a doubt;
 * the front door has not, and must not appear in anybody's waiting list just
 * for being looked at. So this subscribes to presence and never tracks.
 */

import { useEffect, useState } from 'react';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase-client';

const LOBBY_CHANNEL = 'lobby';

/**
 * Presence takes two to three seconds to converge - measured, not guessed - so
 * for the first few seconds an empty state is indistinguishable from a state
 * that has not arrived. Four seconds before we are willing to say nobody, which
 * is the same grace period the lobby itself uses.
 */
const GRACE_MS = 4_000;

export type Crowd = {
  /**
   * How many. Null means we genuinely do not know yet - and the screen must
   * show that as nothing at all rather than as zero, because "nobody is here"
   * is a claim the product makes deliberately and would be wrong to make early.
   */
  count: number | null;
  /** False when there is no Supabase project, so there is nothing to count. */
  live: boolean;
};

/**
 * `enabled` false opens nothing: the landing is drawn before we know whether
 * anybody is signed in (so it is in the server's HTML), and if they are, the
 * frame's own lobby is about to own this topic.
 */
export function useCrowd(enabled = true): Crowd {
  // Whether there is anything to count at all is an environment fact, known
  // before the first paint. Writing it from an effect would be a render
  // triggered by something that never changes.
  const [crowd, setCrowd] = useState<Crowd>(() => ({
    count: null,
    live: isSupabaseConfigured,
  }));

  useEffect(() => {
    if (!enabled) return;
    const client = getSupabase();
    if (!client) return;

    // Supabase caches channels by topic and returns the SAME already-subscribed
    // object the second time, and `.on()` after subscribe() throws. React
    // double-mounts every effect in development, so this is every single load.
    for (const existing of client.getChannels()) {
      if (existing.topic === LOBBY_CHANNEL || existing.topic === `realtime:${LOBBY_CHANNEL}`) {
        void client.removeChannel(existing);
      }
    }

    const channel = client.channel(LOBBY_CHANNEL, {
      config: {
        // Not optional. Without it presenceState() stays empty forever while
        // broadcast carries on working perfectly, which looks exactly like an
        // empty lobby and is the failure that wasted days once already.
        presence: { enabled: true },
      },
    });

    let settled = false;
    const read = () => {
      if (!settled) return;
      setCrowd({ count: Object.keys(channel.presenceState()).length, live: true });
    };

    channel.on('presence', { event: 'sync' }, read);

    const grace = setTimeout(() => {
      settled = true;
      read();
    }, GRACE_MS);

    void channel.subscribe();

    return () => {
      clearTimeout(grace);
      void client.removeChannel(channel);
    };
  }, [enabled]);

  return crowd;
}
