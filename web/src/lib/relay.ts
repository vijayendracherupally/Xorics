/**
 * The relay: what carries a call when two networks will not let two browsers
 * reach each other directly. PURE - the route cleans what the relay service
 * hands back through here, the browser cleans it again, and `check-relay.ts`
 * pins it.
 *
 * WHY THERE IS ONE. Until 14 September calls had STUN only - two free servers
 * that help each browser find its own public address and nothing more. That is
 * enough on one home connection and not on hostel wifi, college networks or a
 * lot of Indian mobile data, which sit behind address translation that refuses
 * a direct line. Those two people got the could-not-connect screen.
 *
 * WHAT IT CHANGES ABOUT THE PROMISE, said plainly. A relayed call passes
 * through the relay service's machine on its way. It is still encrypted between
 * the two browsers - WebRTC always is (DTLS-SRTP for voice and screen, DTLS for
 * the notes) - and the relay forwards packets it cannot open. So "nothing is
 * recorded" and "we never hear it" stay true; "it never passes through a
 * server" does not, on those calls, and no screen says it any more.
 *
 * A LAST RESORT, NOT A ROUTE. The browser tries every direct pair first and
 * ranks relay candidates last, so a call that can go direct still does and the
 * relay costs nothing on it. `path` in the room's diagnostics says which.
 */

/** RTCIceServer, written out so this file needs no browser types. */
export type IceServer = { urls: string[]; username?: string; credential?: string };

/**
 * How long a relay credential lasts. A room is half an hour and can grow
 * fifteen minutes at a time while both agree; four hours covers any real
 * sitting, and a credential that leaks is worthless after it.
 */
export const RELAY_TTL_SECONDS = 4 * 60 * 60;

/**
 * How long a room waits for its relay list before starting without one. It is
 * asked for alongside the microphone, so on a normal day it costs no time.
 */
export const RELAY_DEADLINE_MS = 5000;

/**
 * At most this many servers from the relay service. Every server is tried, and
 * browsers warn that five or more (ours included) slows finding a path.
 */
const MOST = 3;

const SCHEME = /^(stun|turn|turns):\S+$/i;
const RELAYING = /^turns?:/i;

/**
 * Port 53 is DNS, and browsers will not open it for anything else - an address
 * on :53 only times out while the call is looking for a path. The relay
 * service's own documentation says to leave them out.
 */
const PORT_53 = /:53(\?|$)/;

/**
 * Whatever came back, as a list the browser will accept - or nothing.
 *
 * Three shapes arrive: `{ iceServers: [...] }`, `{ iceServers: {...} }` (the
 * older endpoint) and a bare list. What must never get through is a relay
 * address without its username and credential: the browser refuses the WHOLE
 * configuration over one (InvalidAccessError), which would take the call's
 * STUN down with it.
 */
export function cleanServers(raw: unknown): IceServer[] {
  const box =
    raw && typeof raw === 'object' && !Array.isArray(raw) && 'iceServers' in raw
      ? (raw as { iceServers: unknown }).iceServers
      : raw;
  const list = Array.isArray(box) ? box : box && typeof box === 'object' ? [box] : [];

  const out: IceServer[] = [];
  for (const entry of list) {
    const server = cleanServer(entry);
    if (server) out.push(server);
    if (out.length >= MOST) break;
  }
  return out;
}

function cleanServer(entry: unknown): IceServer | null {
  if (!entry || typeof entry !== 'object') return null;
  const e = entry as { urls?: unknown; url?: unknown; username?: unknown; credential?: unknown };

  const given = e.urls ?? e.url;
  const urls = [
    ...new Set(
      (Array.isArray(given) ? given : [given])
        .filter((u): u is string => typeof u === 'string')
        .map((u) => u.trim())
        .filter((u) => SCHEME.test(u) && !PORT_53.test(u)),
    ),
  ];
  if (urls.length === 0) return null;
  if (!urls.some((u) => RELAYING.test(u))) return { urls };

  const username = typeof e.username === 'string' ? e.username : '';
  const credential = typeof e.credential === 'string' ? e.credential : '';
  if (username && credential) return { urls, username, credential };

  // A relay with no way to sign in to it: keep the STUN half, if it had one.
  const stun = urls.filter((u) => !RELAYING.test(u));
  return stun.length ? { urls: stun } : null;
}

/** Whether a list can relay at all. STUN alone cannot. */
export function relays(servers: IceServer[]): boolean {
  return servers.some(
    (s) => Boolean(s.username && s.credential) && s.urls.some((u) => RELAYING.test(u)),
  );
}
