/**
 * The browser's half of the engine: asking the database who to sit with.
 *
 * The pairing itself runs in `match_me()` (`supabase/engine.sql`), because the
 * numbers it reads must never reach a browser - the lobby's presence list is
 * readable by anybody with developer tools. So this file knows nothing about
 * anybody's numbers. It carries three things to the database - that this person
 * is still here, who they said "not this one" to at a door, and the topic words
 * of their own sentence - and brings back one of a handful of answers.
 *
 * A PAIRING IS A PROPOSAL UNTIL BOTH BROWSERS HAVE ASKED. Asking is how a
 * browser says yes, which is what makes a closed tab harmless: it never asks,
 * the proposal lapses in twelve seconds, and nobody is blamed for a room that
 * never began.
 *
 * UNTIL engine.sql IS RUN the function does not exist, and every answer is
 * `absent` - the lobby keeps its old matcher, exactly as it behaved before this
 * file existed. Signed out, the database refuses outright, and that is `absent`
 * too: check-door.ts drives the lobby with signed-out clients, and they must go
 * on testing the matcher they can reach.
 *
 * No React, `.ts` on relative imports, so node can run it as it ships.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

export type Answer =
  /** Both said yes. Go to the room with them. */
  | { state: 'go'; partner: string }
  /** Paired, waiting on them. `nudge` is who to tell to look now. */
  | { state: 'proposed'; partner: string; nudge: string[] }
  /** Nobody yet. This call may still have paired other people - tell them. */
  | { state: 'waiting'; nudge: string[] }
  /** Suspended, or owing an answer about the last room. Not matched until that is sorted. */
  | { state: 'held' }
  /** No room up. */
  | { state: 'none' }
  /** No engine here (not run yet, or signed out). Use the old matcher. */
  | { state: 'absent' }
  /** Something went wrong this once. Ask again next time. */
  | { state: 'error' };

type RpcError = { code?: string; message?: string } | null;

/** A missing function, a refused one, or nobody signed in: all mean "not here". */
function absent(error: RpcError): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.code === '42501' ||
    /could not find the function|permission denied|must be signed in/i.test(error.message ?? '')
  );
}

function ids(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string').slice(0, 40) : [];
}

/** The far end is our own database, but its answer is still checked field by field. */
export function shape(data: unknown): Answer {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const partner = typeof d.partner === 'string' ? d.partner : null;
  switch (d.state) {
    case 'go':
      return partner ? { state: 'go', partner } : { state: 'error' };
    case 'proposed':
      return partner ? { state: 'proposed', partner, nudge: ids(d.nudge) } : { state: 'error' };
    case 'waiting':
      return { state: 'waiting', nudge: ids(d.nudge) };
    case 'held':
      return { state: 'held' };
    case 'none':
      return { state: 'none' };
    default:
      return { state: 'error' };
  }
}

/** I am here. Pair me if you can, and tell me who else you paired. */
export async function ask(client: SupabaseClient, refusals: string[], topics: string[]): Promise<Answer> {
  try {
    const { data, error } = await client.rpc('match_me', {
      refusals: refusals.slice(0, 200),
      topics: topics.slice(0, 40),
    });
    if (error) return absent(error) ? { state: 'absent' } : { state: 'error' };
    return shape(data);
  } catch {
    return { state: 'error' };
  }
}

/**
 * I am busy now - a door opened, or I am leaving. Anything waiting on me lapses
 * at once, so nobody else waits twelve seconds on somebody who cannot come.
 * Fire and forget: if it never lands, the proposal lapses on its own anyway.
 */
export async function stepOut(client: SupabaseClient): Promise<void> {
  try {
    await client.rpc('step_out');
  } catch {
    /* it lapses on its own */
  }
}

/** The Rooms list's order for this reader, as user ids. Null when there is no engine. */
export async function roomsOrder(client: SupabaseClient): Promise<string[] | null> {
  try {
    const { data, error } = await client.rpc('rooms_for_me');
    if (error) return null;
    return ids(data);
  } catch {
    return null;
  }
}

/** File a doubt for the engine. Silent either way: a doubt that is not filed still goes up. */
export async function fileDoubt(
  client: SupabaseClient,
  doubt: string,
  filing: { area: string; level: string; kind: string | null },
): Promise<void> {
  try {
    await client.rpc('file_doubt', { doubt, area: filing.area, level: filing.level, kind: filing.kind });
  } catch {
    /* unfiled is still posted */
  }
}

/** Where sign-up puts somebody, once. Silent either way. */
export async function seed(
  client: SupabaseClient,
  start: { level: string | null; strong: string[]; weak: string[] },
): Promise<void> {
  try {
    await client.rpc('seed_skills', { level: start.level ?? '', strong: start.strong, weak: start.weak });
  } catch {
    /* no seed is the middle, knowing nothing - which is where everybody else starts */
  }
}
