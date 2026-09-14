'use client';

/**
 * Calling our own routes from the browser, as the person who is signed in.
 *
 * Every route that costs money wants a signed-in person now (`gate.ts`), so
 * every call carries their access token. And a refusal is its own answer, not a
 * failure: "sign in" and "that is today's reading" are true things to tell
 * somebody, while "that one is on us" - which is what a failed read says - would
 * be a lie in both cases.
 */

import { getSupabase } from './supabase-client';

export type Refusal = 'signed-out' | 'limit';

/** JSON headers, plus who they are when anybody is signed in. */
export async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const supabase = getSupabase();
  if (!supabase) return headers;
  try {
    // From storage - refreshed first if it is about to run out.
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Sent without it; the route will say signed-out, which is then true.
  }
  return headers;
}

/** A status the gate answers with, as the thing it means - or null for anything else. */
export function refusalOf(status: number): Refusal | null {
  if (status === 401) return 'signed-out';
  if (status === 429) return 'limit';
  return null;
}

/** What each refusal says, in the caps voice the rest of the state lines use. */
export const DENIED: Record<Refusal, string> = {
  'signed-out': 'SIGN IN AND WE’LL READ IT.',
  limit: 'THAT’S TODAY’S READING USED UP — IT COMES BACK TOMORROW.',
};

/** Thrown inside a read that was refused, so its retry loop stops at once. */
export class Denied extends Error {
  constructor(readonly why: Refusal) {
    super(why);
  }
}
