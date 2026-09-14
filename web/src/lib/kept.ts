/**
 * Two people who kept each other, and the thread between them.
 *
 * A keep exists only when both said yes after the same room (`answer_sitting`
 * in people.sql). Either can let the other go, and that takes the thread with
 * it. Neither ever sees the other's username, email or anything else about the
 * account - only what each of them came into that room with, which was on the
 * lobby for anybody to read in the first place.
 *
 * THE THREAD IS THE ONE PLACE TWO PEOPLE'S WORDS ARE KEPT. Everything said
 * inside a room is peer to peer and gone; this is the opposite on purpose - two
 * people agreeing a time need to find the message tomorrow. The screen says so
 * in one line. The rules for what may go in it live in `after.ts` and, for the
 * ones that matter, in the table's own check constraints.
 */

import { getSupabase } from '@/lib/supabase-client';
import { HELD_BACK, fitToShow } from '@/lib/moderation';

export type Kept = {
  id: string;
  /** Their account id. Never rendered - it is how a knock and a report find them. */
  other: string;
  /** What they came into the room with. */
  theirs: string;
  /** What you came into it with. */
  mine: string;
  room: string;
  madeAt: number;
};

export type Note = { id: string; mine: boolean; text: string; at: number };

type KeptRow = {
  id: string;
  a: string;
  b: string;
  room_id: string;
  a_about: string | null;
  b_about: string | null;
  made_at: string;
};

type NoteRow = { id: string; pair: string; author: string; text: string; at: string };

/** Everybody this person has kept, newest first. Null if the table is not there or the read failed. */
export async function keptBy(userId: string): Promise<Kept[] | null> {
  const client = getSupabase();
  if (!client) return null;
  const { data, error } = await client
    .from('kept')
    .select('id, a, b, room_id, a_about, b_about, made_at')
    .order('made_at', { ascending: false });
  if (error || !data) return null;
  return (data as KeptRow[]).map((r) => {
    const iAmA = r.a === userId;
    return {
      id: r.id,
      other: iAmA ? r.b : r.a,
      theirs: (iAmA ? r.b_about : r.a_about) ?? '',
      mine: (iAmA ? r.a_about : r.b_about) ?? '',
      room: r.room_id,
      madeAt: Date.parse(r.made_at) || 0,
    };
  });
}

/** Let them go. Takes the thread with it, for both of you. */
export async function letGo(pairId: string): Promise<boolean> {
  const client = getSupabase();
  if (!client) return false;
  const { error } = await client.from('kept').delete().eq('id', pairId);
  return !error;
}

/** The whole thread, oldest first. */
export async function thread(pairId: string, userId: string): Promise<Note[] | null> {
  const client = getSupabase();
  if (!client) return null;
  const { data, error } = await client
    .from('kept_notes')
    .select('id, pair, author, text, at')
    .eq('pair', pairId)
    .order('at', { ascending: true })
    .limit(300);
  if (error || !data) return null;
  return (data as NoteRow[]).map((n) => asNote(n, userId));
}

/** The newest message in each thread, so the list can say which have something new. */
export async function newest(pairIds: string[], userId: string): Promise<Record<string, Note>> {
  const client = getSupabase();
  if (!client || pairIds.length === 0) return {};
  const { data, error } = await client
    .from('kept_notes')
    .select('id, pair, author, text, at')
    .in('pair', pairIds)
    .order('at', { ascending: false })
    .limit(200);
  if (error || !data) return {};
  const out: Record<string, Note> = {};
  for (const n of data as NoteRow[]) if (!out[n.pair]) out[n.pair] = asNote(n, userId);
  return out;
}

/**
 * Write one. The screen has already checked it with `sendable`; the table
 * checks the parts that matter again, because a rule only a browser keeps is a
 * suggestion.
 */
export async function write(
  pairId: string,
  userId: string,
  text: string,
): Promise<{ ok: true; note: Note } | { ok: false }> {
  const client = getSupabase();
  if (!client) return { ok: false };
  const { data, error } = await client
    .from('kept_notes')
    .insert({ pair: pairId, author: userId, text: text.trim() })
    .select('id, pair, author, text, at')
    .single();
  if (error || !data) {
    if (error) console.warn('[kept] could not write:', error.message);
    return { ok: false };
  }
  return { ok: true, note: asNote(data as NoteRow, userId) };
}

function asNote(n: NoteRow, userId: string): Note {
  // Anything written before moderation.sql held the floor, shown as held back.
  const text = n.author === userId || fitToShow(n.text) ? n.text : HELD_BACK;
  return { id: n.id, mine: n.author === userId, text, at: Date.parse(n.at) || 0 };
}

/**
 * A fresh room for two people who chose each other. Random, not derived from
 * their ids: they may sit together more than once, and each time is its own
 * sitting with its own two taps afterwards.
 */
export function keptRoom(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `k${Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12)}`;
}

/* ---- what has been read ---------------------------------------------------- */

const SEEN = 'honest-room.seen';

function seenAll(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(SEEN);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** When this browser last had this thread open. Per device, and fine to be. */
export function seenAt(pairId: string): number {
  return Number(seenAll()[pairId] ?? 0);
}

export function markSeen(pairId: string, at = Date.now()) {
  try {
    window.localStorage.setItem(SEEN, JSON.stringify({ ...seenAll(), [pairId]: at }));
  } catch {
    /* a private window forgets; the worst case is a thread marked new twice */
  }
}
