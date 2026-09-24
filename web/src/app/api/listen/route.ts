/**
 * A short-lived key for the browser to listen with.
 *
 * The real credential never leaves this machine. The browser asks here, gets a
 * key that expires in a couple of minutes and can do nothing but transcribe,
 * and opens its own socket to the speech service. That is the only shape that
 * keeps the account safe without proxying every byte of somebody's audio
 * through our own server - which we specifically do not want to do, because
 * audio passing through us is exactly the thing the rest of the product
 * promises never happens.
 *
 * GET  - is a real speech model configured at all?
 * POST - mint a key to listen with.
 *
 * Two services, tried in this order (24 Sep, his call - "why aren't we using
 * it?"): Pulse when `SMALLEST_API_KEY` is set, Deepgram when
 * `DEEPGRAM_API_KEY` is. Both hand the browser a short-lived token and both
 * are direct, so the promise is the same either way. With neither set, both
 * verbs say so plainly and the browser falls back to its own built-in engine.
 * The product keeps working; it just hears you worse, and it says which one
 * it is using.
 */

import { admit, signedIn } from '@/lib/gate';

const DEEPGRAM = 'https://api.deepgram.com/v1';
const PULSE_TOKEN = 'https://api.smallest.ai/waves/v1/auth/token';

/** Long enough to start a session, short enough to be worthless if it leaks. */
const KEY_TTL_SECONDS = 120;

/**
 * A Pulse token, or why not. MEASURED 24 Sep: a token is only checked when
 * the socket opens - a session carried on past its token's expiry, and past
 * 34 seconds with no audio at all - so two minutes is plenty.
 */
async function pulseToken(
  secret: string,
): Promise<{ key: string; expiresIn: number } | { why: string }> {
  try {
    const r = await fetch(PULSE_TOKEN, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ ttl_seconds: KEY_TTL_SECONDS }),
    });
    if (!r.ok) return { why: `${r.status} ${(await r.text()).slice(0, 200)}` };
    const body = (await r.json()) as { access_token?: string; expires_in?: number };
    if (!body.access_token) return { why: 'ok but no access_token in the body' };
    return { key: body.access_token, expiresIn: body.expires_in ?? KEY_TTL_SECONDS };
  } catch {
    return { why: 'unreachable' };
  }
}

/**
 * The development relay, when one is running. Only used when the credential
 * cannot issue a session token - see server/listen-relay.js for why that is a
 * weaker promise and a development path rather than the intended one.
 */
function relay(): string | null {
  // Only on a developer's own machine unless one is named. A deployed site
  // pointing browsers at ws://localhost would be pointing at each visitor's
  // own computer: the microphone would fail instead of falling back to the
  // browser's engine (24 Sep, when a Deepgram key went into production).
  if (process.env.LISTEN_RELAY_URL) return process.env.LISTEN_RELAY_URL;
  return process.env.NODE_ENV === 'development' ? 'ws://localhost:3002' : null;
}

export async function GET(request: Request) {
  const secret = process.env.DEEPGRAM_API_KEY;
  const pulse = process.env.SMALLEST_API_KEY;

  // `?check=1` reports what the configured credential is actually allowed to
  // do. Getting a 403 back from two different endpoints tells you nothing
  // about which permission is missing, and guessing at somebody's console
  // settings from here wastes their time, not ours.
  if ((secret || pulse) && new URL(request.url).searchParams.has('check')) {
    const no = await admit(request, 'listen');
    if (no) return no;
    // Minting proves the key; the token itself is never printed.
    const tried = pulse ? await pulseToken(pulse) : null;
    const pulseCheck = tried ? ('key' in tried ? { token: true, expiresIn: tried.expiresIn } : tried) : null;
    if (!secret) return Response.json({ available: true, pulse: pulseCheck, deepgram: null });
    const auth = { Authorization: `Token ${secret}` };
    const probe = async (path: string) => {
      try {
        const r = await fetch(`${DEEPGRAM}${path}`, { headers: auth, cache: 'no-store' });
        return r.status;
      } catch {
        return 0;
      }
    };

    const projects = await fetch(`${DEEPGRAM}/projects`, { headers: auth, cache: 'no-store' });
    const list = projects.ok
      ? (((await projects.json()) as { projects?: { project_id: string }[] }).projects ?? [])
      : [];
    const id = list[0]?.project_id;

    return Response.json({
      available: true,
      pulse: pulseCheck,
      deepgram: {
        canListProjects: projects.status,
        projectCount: list.length,
        canReadKeys: id ? await probe(`/projects/${id}/keys`) : null,
        canReadMembers: id ? await probe(`/projects/${id}/members`) : null,
        canReadBalances: id ? await probe(`/projects/${id}/balances`) : null,
      },
    });
  }

  return Response.json({ available: Boolean(secret || pulse) });
}

/**
 * A key to listen with costs money for as long as somebody talks into it, so
 * it is minted only for a signed-in person with listening left today. Anybody
 * refused falls back to the browser's own engine - see `listen.ts` - so the
 * microphone still works; it just hears worse.
 */
export async function POST(request: Request) {
  // A session that died in somebody's browser, reported so it reaches the
  // logs: nothing on this machine can hold a real microphone, and a failure
  // nobody can see is one nobody fixes. Numbers and the service's own words
  // only - never anything the person said. Costs nothing, so it is not counted.
  const sent = (await request
    .clone()
    .json()
    .catch(() => null)) as { report?: Record<string, unknown> } | null;
  if (sent?.report) {
    const out = await signedIn(request);
    if (out) return out;
    console.warn(`[listen] a session failed in the browser: ${JSON.stringify(sent.report).slice(0, 800)}`);
    return new Response(null, { status: 204 });
  }

  const no = await admit(request, 'listen');
  if (no) return no;

  // Pulse first. The browser sends it raw 16 kHz samples rather than the
  // recorder's compressed stream (listen.ts), which is why it says which
  // service this is. A refusal falls through to Deepgram when that is set.
  const pulse = process.env.SMALLEST_API_KEY;
  let pulseWhy = '';
  if (pulse) {
    const got = await pulseToken(pulse);
    if ('key' in got) {
      return Response.json({ mode: 'direct', service: 'pulse', key: got.key, expiresIn: got.expiresIn });
    }
    pulseWhy = got.why;
    console.warn(`[listen] pulse refused a token: ${pulseWhy}`);
  }

  const secret = process.env.DEEPGRAM_API_KEY;
  if (!secret) {
    if (pulse) {
      return Response.json(
        { error: 'no-session-key', detail: 'Could not get a key to listen with.', upstream: { pulse: pulseWhy } },
        { status: 502 },
      );
    }
    return Response.json(
      { error: 'no-model', detail: 'No speech model is configured on this server.' },
      { status: 503 },
    );
  }

  try {
    // The modern way: ask for a short-lived bearer token. This needs nothing
    // more than the credential itself, so it works with an ordinary API key -
    // unlike minting a scoped key, which requires `keys:write` and most keys
    // created in the console do not have it. Try this first.
    const granted = await fetch(`${DEEPGRAM}/auth/grant`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${secret}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      body: JSON.stringify({ ttl_seconds: KEY_TTL_SECONDS }),
    });

    let grantWhy = '';
    if (granted.ok) {
      const grant = (await granted.json()) as { access_token?: string; expires_in?: number };
      if (grant.access_token) {
        return Response.json({
          mode: 'direct',
          key: grant.access_token,
          // The socket authenticates differently for a token than for a key.
          kind: 'bearer',
          expiresIn: grant.expires_in ?? KEY_TTL_SECONDS,
        });
      }
      grantWhy = 'ok but no access_token in the body';
    } else {
      grantWhy = `${granted.status} ${(await granted.text()).slice(0, 200)}`;
    }

    // Older accounts and some credentials do not have the grant endpoint, so
    // fall back to minting a scoped key. Needs `keys:write`.
    // Scoped keys are minted against a project, so find which one this
    // credential belongs to. There is normally exactly one.
    const projects = await fetch(`${DEEPGRAM}/projects`, {
      headers: { Authorization: `Token ${secret}` },
      cache: 'no-store',
    });
    if (!projects.ok) {
      return Response.json(
        { error: 'rejected', detail: 'The speech service refused our credentials.' },
        { status: 502 },
      );
    }

    const { projects: list } = (await projects.json()) as {
      projects?: { project_id: string }[];
    };
    const projectId = list?.[0]?.project_id;
    if (!projectId) {
      return Response.json(
        { error: 'no-project', detail: 'That credential has no project on it.' },
        { status: 502 },
      );
    }

    const minted = await fetch(`${DEEPGRAM}/projects/${projectId}/keys`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${secret}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      body: JSON.stringify({
        comment: 'xorics intake, browser session',
        // Listening only. This key cannot read anything, spend anything, or
        // mint another key.
        scopes: ['usage:write'],
        time_to_live_in_seconds: KEY_TTL_SECONDS,
      }),
    });

    if (!minted.ok && relay()) {
      // The credential can transcribe but cannot issue a session token. Rather
      // than leave somebody unable to use their own product, send them through
      // the relay - and say so, because the promise is weaker on that path.
      return Response.json({
        mode: 'relay',
        url: relay(),
        why: 'This key can transcribe but cannot issue a browser session token, so audio is being relayed through this server instead of going straight to the speech service.',
      });
    }

    if (!minted.ok) {
      // Pass the upstream complaint through. Swallowing it turns every failure
      // into the same shrug, and the likeliest cause - a credential that can
      // transcribe but not issue a session token - is indistinguishable from a
      // typo without it.
      const why = (await minted.text()).slice(0, 300);
      const bothRefused = minted.status === 403 && grantWhy.startsWith('403');

      return Response.json(
        {
          error: 'no-session-key',
          detail: bothRefused
            ? 'That Deepgram key can transcribe but is not allowed to issue a session token, so the browser has nothing safe to connect with.'
            : 'Could not get a key to listen with.',
          fix: bothRefused
            ? 'Create a key with the Owner or Admin role (or one carrying keys:write) and put that in DEEPGRAM_API_KEY. A Member key is not enough.'
            : undefined,
          upstream: {
            grant: grantWhy,
            mint: { status: minted.status, body: why },
          },
        },
        { status: 502 },
      );
    }

    const { key } = (await minted.json()) as { key?: string };
    if (!key) {
      return Response.json({ error: 'mint-failed' }, { status: 502 });
    }

    return Response.json({ mode: 'direct', key, kind: 'token', expiresIn: KEY_TTL_SECONDS });
  } catch {
    // A network failure here is not worth a stack trace in somebody's face.
    // The browser has its own engine and will use it.
    return Response.json(
      { error: 'unreachable', detail: 'The speech service could not be reached.' },
      { status: 502 },
    );
  }
}
