'use client';

/**
 * How many people have a room open, right now - for the front page.
 *
 * The one live number the front door shows, and the reason it exists is a
 * promise the product makes on its own landing page: some hours it is nobody,
 * and we say so. A spinner turning over an empty lobby to make it feel busier
 * is the oldest lie in software and this is the screen that refuses to tell it.
 *
 * WHAT IT COUNTS is rooms with somebody here right now - a doubt up, its owner
 * heard from in the last ninety seconds (`lobby_count()`, scale.sql). People
 * already inside a room are not counted; they are not available to talk to.
 * So the copy says "have a room open", not "are online".
 *
 * IT ASKS, IT DOES NOT JOIN - since 21 October. It used to join the lobby's live
 * channel, so every stranger on the front page was sent every arrival and
 * departure in the lobby, and Supabase's free plan disconnects the whole
 * project past a hundred such messages a second. Now it is one small question
 * every half minute, and none at all while the tab is hidden.
 */

import { useEffect, useState, useSyncExternalStore } from 'react';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase-client';
import { lobbyCount } from '@/lib/matchmaker';

const EVERY_MS = 30_000;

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

function subscribeVisibility(fire: () => void) {
  document.addEventListener('visibilitychange', fire);
  return () => document.removeEventListener('visibilitychange', fire);
}
const isVisible = () => document.visibilityState === 'visible';
const alwaysVisible = () => true;

/**
 * `enabled` false asks nothing: the landing is drawn before we know whether
 * anybody is signed in (so it is in the server's HTML), and signed in, the
 * frame asks for the same number itself.
 */
export function useCrowd(enabled = true): Crowd {
  const [count, setCount] = useState<number | null>(null);
  const visible = useSyncExternalStore(subscribeVisibility, isVisible, alwaysVisible);

  useEffect(() => {
    if (!enabled || !visible) return;
    const client = getSupabase();
    if (!client) return;
    let alive = true;
    const read = async () => {
      const n = await lobbyCount(client);
      if (alive && n !== null) setCount(n);
    };
    void read();
    const id = setInterval(() => void read(), EVERY_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [enabled, visible]);

  return { count, live: isSupabaseConfigured };
}
