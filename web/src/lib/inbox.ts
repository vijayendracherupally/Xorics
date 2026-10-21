/**
 * Everybody's own inbox: where whatever is addressed to one person arrives.
 *
 * WHY THIS EXISTS (21 October). The lobby used to be one live channel that
 * everybody joined - every person waiting, everybody reading Rooms or Home, and
 * every stranger on the front page - and a knock meant for one person was sent
 * to all of them and dropped by everybody but one. Supabase counts every copy
 * delivered, and on the free plan it allows 100 a second for the WHOLE PROJECT
 * and then disconnects everybody. With two hundred people online that is one
 * knock, or one person arriving, every two seconds.
 *
 * So a message to somebody goes to their inbox, `inbox:<their id>`, which only
 * they listen on: one copy, delivered once. It is sent over plain HTTP rather
 * than by joining their channel, so the sender holds no extra connection and
 * nothing is joined for the length of one message - and several letters (the
 * matchmaker nudging everybody it just paired) go in one request.
 *
 * WHAT TRAVELS is what always travelled on the lobby: two ids and, for a knock,
 * the knocker's own card. The channels are public, as the lobby was; making
 * them private (Realtime Authorization) is still the open item it was.
 *
 * No React, `.ts` on relative imports, so node can run it as it ships -
 * check-door.ts drives it against the live project.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

export const INBOX = 'inbox';

export function inboxOf(id: string, prefix: string = INBOX): string {
  return `${prefix}:${id}`;
}

export type Letter = { to: string; event: string; payload: Record<string, unknown> };

/** Supabase takes a batch of messages per request; this many is plenty for one. */
const PER_REQUEST = 50;

/**
 * Deliver letters to their inboxes. True when Supabase took every one of them.
 * Never throws: a letter that does not arrive is ended by the clock on the
 * other side, exactly as a closed tab is.
 */
export async function deliver(client: SupabaseClient, letters: Letter[], prefix: string = INBOX): Promise<boolean> {
  if (letters.length === 0) return true;
  const realtime = client.realtime;
  const key = realtime.apiKey ?? '';
  // The realtime client already knows its broadcast address (.../realtime/v1/api/broadcast).
  const endpoint = realtime.httpEndpoint.endsWith('/api/broadcast')
    ? realtime.httpEndpoint
    : `${realtime.httpEndpoint}/api/broadcast`;
  let token = key;
  try {
    const { data } = await client.auth.getSession();
    token = data.session?.access_token ?? key;
  } catch {
    // Signed out, or no session store: the public key is enough for a public channel.
  }
  let all = true;
  for (let i = 0; i < letters.length; i += PER_REQUEST) {
    const batch = letters.slice(i, i + PER_REQUEST).map((l) => ({
      topic: inboxOf(l.to, prefix),
      event: l.event,
      payload: l.payload,
      private: false,
    }));
    let sent = false;
    // Once more on a failure: a knock is worth one retry, never a queue.
    for (let attempt = 0; attempt < 2 && !sent; attempt += 1) {
      try {
        const r = await fetch(endpoint, {
          method: 'POST',
          headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: batch }),
          signal: AbortSignal.timeout(8000),
        });
        sent = r.status === 202 || r.ok;
      } catch {
        sent = false;
      }
    }
    if (!sent) all = false;
  }
  return all;
}
