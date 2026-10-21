/**
 * The storage half of "after a room". `after.ts` stays pure; this talks to
 * Supabase, the same split as `standing.ts` / `use-standing.ts`.
 *
 * A SITTING IS WRITTEN THE MOMENT THE CALL COMES UP, not when somebody leaves.
 * That is what makes the feedback impossible to skip by closing the tab: a dead
 * battery, a crash and a deliberate close all leave the same row behind, a room
 * still owed two taps. The clock on it is kept current once a minute so a room
 * that ended abruptly still knows roughly how long it ran.
 *
 * WHAT IS IN IT: who with, how long, what YOU came in with, and your answers
 * afterwards. Never anything said inside the room - there is nothing here that
 * could hold it, because the call and its notes never reach us.
 *
 * Until `supabase/people.sql` is run every call here is a quiet no-op and
 * nothing is ever owed, which is exactly how the product behaved before any of
 * this existed. The debrief still asks its questions; they just go nowhere.
 */

import { getSupabase } from '@/lib/supabase-client';
import { stored, type Answers } from '@/lib/after';

/** A room this person sat in and has not answered about yet. */
export type Owed = {
  room: string;
  partner: string | null;
  seconds: number;
  /** What they came in with. The debrief reads the twenty seconds against it. */
  about: string;
  began: number;
};

type Row = {
  room_id: string;
  partner: string | null;
  seconds: number | null;
  about: string | null;
  began_at: string;
};

let present: Promise<boolean> | null = null;

/** Whether the table exists. Asked once, the in-flight promise included. */
function here(): Promise<boolean> {
  present ??= (async () => {
    const client = getSupabase();
    if (!client) return false;
    const { error } = await client.from('sittings').select('id').limit(1);
    return !error;
  })();
  return present;
}

/**
 * The call is up. Written once per room, and a second write is nothing - a
 * connection that drops and comes back is still the same sitting.
 */
export async function open(userId: string, room: string, partner: string | null, about: string) {
  if (!(await here())) return;
  const { error } = await getSupabase()!
    .from('sittings')
    .upsert(
      { user_id: userId, room_id: room, partner, about: about.trim().slice(0, 400) || null },
      { onConflict: 'user_id,room_id', ignoreDuplicates: true },
    );
  if (error) console.warn('[sittings] could not open:', error.message);
}

/** Keep the clock current. The only column a browser may change directly. */
export async function tick(userId: string, room: string, seconds: number) {
  if (!(await here())) return;
  const { error } = await getSupabase()!
    .from('sittings')
    .update({ seconds: Math.max(0, Math.round(seconds)) })
    .eq('user_id', userId)
    .eq('room_id', room)
    .is('answered_at', null);
  if (error) console.warn('[sittings] could not keep the clock:', error.message);
}

/** The oldest room still owed an answer, if any. */
export async function owed(userId: string): Promise<Owed | null> {
  if (!(await here())) return null;
  const { data, error } = await getSupabase()!
    .from('sittings')
    .select('room_id, partner, seconds, about, began_at')
    .eq('user_id', userId)
    .is('answered_at', null)
    .order('began_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as Row;
  return {
    room: row.room_id,
    partner: row.partner,
    seconds: row.seconds ?? 0,
    about: row.about ?? '',
    began: Date.parse(row.began_at) || Date.now(),
  };
}

/**
 * Answer about one room, once.
 *
 * Returns the pair id when this answer is the second "yes" - the moment two
 * people keep each other. Anything else is null, and null says nothing about
 * what the other person answered; see `answer_sitting` in people.sql.
 *
 * `saved` is false when the answer did not reach the table, after one more
 * try. The screen must then stay put: an answer that never landed leaves the
 * room owed, and owing keeps somebody out of Rooms until it is given.
 */
export async function answer(
  room: string,
  answers: Answers,
  partner: boolean,
  reported = false,
): Promise<{ pair: string | null; saved: boolean }> {
  if (!(await here())) return { pair: null, saved: true };
  const s = stored(answers, partner);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data, error } = await getSupabase()!.rpc('answer_sitting', {
      room,
      happened: s.happened,
      helped: s.helped,
      engaged: s.engaged,
      again: s.again,
      reported,
    });
    if (!error) return { pair: typeof data === 'string' && data ? data : null, saved: true };
    console.warn('[sittings] could not answer:', error.message);
    await new Promise((r) => setTimeout(r, 1200));
  }
  return { pair: null, saved: false };
}
