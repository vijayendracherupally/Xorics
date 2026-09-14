/**
 * The door on every route that costs money. SERVER ONLY.
 *
 * Until 14 September none of `/api/read`, `/debrief`, `/assess`, `/writeup`,
 * `/intro` or `/listen` asked who was calling. Now each one calls `admit()`
 * first, and it answers one of three ways:
 *
 *  - null: a signed-in person with reading left today. Carry on.
 *  - 401 `signed-out`: no token, a bad one, or the public key dressed up as one.
 *  - 429 `limit`: they, or the whole product, have used today's reading.
 *
 * WHO THEY ARE comes from their own access token, checked by `getClaims()` -
 * locally against the project's published keys where it can, by asking the
 * auth server where it cannot. Nothing the browser says about itself is taken.
 *
 * THE COUNT lives in the database (`spend()` in launch.sql), because Vercel runs
 * many copies of this file at once and a count kept in one of them is a count of
 * whatever that copy happened to see. If the function is not there yet - the
 * file not run - this falls back to counting in memory, which is weak but not
 * nothing, and says so in the server log.
 *
 * With no Supabase project at all (a laptop running `npm run dev` with no
 * .env.local) there are no accounts to be signed in with, so nothing is gated.
 *
 * `signedIn()` is the same door without the count, for `/api/relay`: a relay
 * credential costs nothing to make, so there is nothing to count.
 */

import { createClient } from '@supabase/supabase-js';
import { EVERYONE, PER_DAY, PER_PERSON, indiaDay, type Spend } from './limits';

export type Refusal = 'signed-out' | 'limit';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function refuse(status: 401 | 429, why: Refusal): Response {
  return Response.json({ error: why }, { status });
}

function tokenOf(request: Request): string | null {
  return /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? null;
}

/** A client that acts as them, so the database's auth.uid() is them too. */
function actingAs(url: string, key: string, token: string) {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

async function idOf(db: ReturnType<typeof actingAs>, token: string): Promise<string | null> {
  try {
    const { data, error } = await db.auth.getClaims(token);
    const claims = data?.claims as { sub?: string; role?: string } | undefined;
    // The public key is a valid token too - with the role `anon`.
    if (!error && claims?.role === 'authenticated' && claims.sub) return claims.sub;
  } catch {
    // A token we cannot check is a token we do not take.
  }
  return null;
}

export async function signedIn(request: Request): Promise<Response | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  const token = tokenOf(request);
  if (!token) return refuse(401, 'signed-out');
  const id = await idOf(actingAs(SUPABASE_URL, SUPABASE_ANON_KEY, token), token);
  return id ? null : refuse(401, 'signed-out');
}

export async function admit(request: Request, what: Spend): Promise<Response | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;

  const token = tokenOf(request);
  if (!token) return refuse(401, 'signed-out');

  const db = actingAs(SUPABASE_URL, SUPABASE_ANON_KEY, token);
  const id = await idOf(db, token);
  if (!id) return refuse(401, 'signed-out');

  const spent = await db.rpc('spend', { kind: what });
  if (!spent.error) return spent.data === true ? null : refuse(429, 'limit');

  // Not run yet, or the database stumbled. Neither is the person's fault, so
  // they are not refused for it - but they are still counted.
  console.warn(`[gate] spend() unavailable, counting in memory: ${spent.error.code ?? ''} ${spent.error.message}`);
  return countedHere(id, what) ? null : refuse(429, 'limit');
}

/* ---- the fallback: this copy of the server only ------------------------- */

const counted = new Map<string, number>();
let countingDay = '';

function countedHere(id: string, what: Spend): boolean {
  const day = indiaDay(Date.now());
  if (day !== countingDay) {
    counted.clear();
    countingDay = day;
  }
  const keys = [`${id}|${what}`, `${id}|*`, '*'];
  const caps = [PER_DAY[what], PER_PERSON, EVERYONE];
  if (keys.some((k, i) => (counted.get(k) ?? 0) >= caps[i])) return false;
  for (const k of keys) counted.set(k, (counted.get(k) ?? 0) + 1);
  return true;
}
