/**
 * Relay credentials for one browser, for one sitting. See `lib/relay.ts` for
 * what a relay is and what it changes.
 *
 * GET           - is a relay configured at all? Public; spends nothing.
 * GET ?check=1  - signed in: ask the relay service for real and report what
 *                 came back - the addresses, never the credentials.
 * POST          - signed in: short-lived credentials, or an empty list.
 *
 * The relay service is Cloudflare's, and the two values it needs live only
 * here: `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`, the names its dashboard gives
 * them. With neither set every answer is an empty list and calls work exactly
 * as before - STUN only.
 *
 * SIGNED IN, BUT NOT COUNTED. Minting a credential costs nothing; using one
 * does, and what bounds that is the credential's lifetime, not how many were
 * asked for. So this route checks who is calling (`signedIn`) and does not
 * spend from the daily reading limits.
 */

import { signedIn } from '@/lib/gate';
import { RELAY_TTL_SECONDS, cleanServers, relays, type IceServer } from '@/lib/relay';

const CLOUDFLARE = 'https://rtc.live.cloudflare.com/v1/turn/keys';

/** The relay service gets this long; the browser gives the whole route five seconds. */
const UPSTREAM_MS = 4000;

function configured(): boolean {
  return Boolean(process.env.TURN_KEY_ID && process.env.TURN_KEY_API_TOKEN);
}

async function ask(): Promise<{ servers: IceServer[]; status: number; why?: string }> {
  const id = process.env.TURN_KEY_ID;
  const token = process.env.TURN_KEY_API_TOKEN;
  if (!id || !token) return { servers: [], status: 0, why: 'not configured' };

  const call = (endpoint: string) =>
    fetch(`${CLOUDFLARE}/${encodeURIComponent(id)}/credentials/${endpoint}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: RELAY_TTL_SECONDS }),
      cache: 'no-store',
      signal: AbortSignal.timeout(UPSTREAM_MS),
    });

  try {
    let reply = await call('generate-ice-servers');
    // The older endpoint, answering one server rather than a list.
    if (reply.status === 404) reply = await call('generate');
    if (!reply.ok) {
      return { servers: [], status: reply.status, why: (await reply.text()).slice(0, 200) };
    }
    return { servers: cleanServers(await reply.json()), status: reply.status };
  } catch (error) {
    return { servers: [], status: 0, why: error instanceof Error ? error.name : 'unreachable' };
  }
}

export async function GET(request: Request) {
  if (configured() && new URL(request.url).searchParams.has('check')) {
    const no = await signedIn(request);
    if (no) return no;
    const { servers, status, why } = await ask();
    return Response.json({
      available: true,
      status,
      relays: relays(servers),
      urls: servers.flatMap((s) => s.urls),
      why,
    });
  }
  return Response.json({ available: configured() });
}

export async function POST(request: Request) {
  if (!configured()) return Response.json({ servers: [], ttl: 0 });

  const no = await signedIn(request);
  if (no) return no;

  const { servers, status, why } = await ask();
  if (!relays(servers)) {
    // To the terminal, never to a screen: the call goes ahead without a relay.
    console.warn(`[relay] none this time: ${status} ${why ?? 'no relay address in the reply'}`);
    return Response.json({ servers: [], ttl: 0 });
  }
  return Response.json(
    { servers, ttl: RELAY_TTL_SECONDS },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
