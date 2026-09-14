/**
 * The relay list for this tab, from `/api/relay`. BROWSER ONLY; the rules are
 * in `relay.ts`.
 *
 * It never rejects and never makes anybody wait long: no relay configured,
 * signed out, the route slow or down - every one of those answers an empty
 * list inside `RELAY_DEADLINE_MS`, and the call goes ahead exactly as it did
 * before there was a relay. Losing the relay makes a hard network fail; it
 * must never make an easy one slower.
 *
 * Kept for half the credential's life, so a second room in the same tab asks
 * nothing and still has hours left on what it holds.
 */

import { authHeaders } from '@/lib/api';
import { RELAY_DEADLINE_MS, cleanServers, relays, type IceServer } from '@/lib/relay';

let held: { servers: IceServer[]; until: number } | null = null;

export async function relayServers(): Promise<IceServer[]> {
  if (held && held.until > Date.now()) return held.servers;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RELAY_DEADLINE_MS);
  try {
    const reply = await fetch('/api/relay', {
      method: 'POST',
      headers: await authHeaders(),
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!reply.ok) return [];
    const body = (await reply.json()) as { servers?: unknown; ttl?: unknown };
    const servers = cleanServers(body.servers);
    if (!relays(servers)) return [];
    const ttl = typeof body.ttl === 'number' ? body.ttl : 0;
    if (ttl > 0) held = { servers, until: Date.now() + (ttl / 2) * 1000 };
    return servers;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
