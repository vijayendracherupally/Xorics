'use client';

/**
 * The storage half of the introduction. `intro.ts` stays pure.
 *
 * What somebody said about themselves goes in two places, for two reasons:
 *  - the `introductions` table, whole, so the product - and the person who
 *    runs it - can actually know who is here. That is the point of asking.
 *  - their record, line by line, as `signup`, so every later reading has it:
 *    the debrief already sends the record's lines as context, which means the
 *    twenty seconds after a room is read knowing what they are preparing for.
 *
 * "LATER" IS ALLOWED ONCE, AND ONLY ON THIS DEVICE. Home keeps asking until it
 * is answered. Kept in localStorage because it is a courtesy, not a record.
 */

import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase-client';
import type { Line } from '@/lib/intro';

type Row = { said: string; lines: unknown; updated_at: string };

export type Intro = { said: string; lines: Line[]; at: number };

/**
 * Theirs, if they have given it. 'missing' when the table is not there yet -
 * which is NOT the same answer as "they have not introduced themselves", and
 * must not route anybody anywhere until `people.sql` is run.
 */
export async function introOf(userId: string): Promise<Intro | null | 'missing'> {
  const client = getSupabase();
  if (!client) return 'missing';
  const { data, error } = await client
    .from('introductions')
    .select('said, lines, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) return 'missing';
  if (!data) return null;
  const row = data as Row;
  return {
    said: row.said,
    lines: Array.isArray(row.lines) ? (row.lines as Line[]) : [],
    at: Date.parse(row.updated_at) || 0,
  };
}

export async function saveIntro(userId: string, said: string, lines: Line[]): Promise<boolean> {
  const client = getSupabase();
  if (!client) return false;
  const { error } = await client.from('introductions').upsert(
    {
      user_id: userId,
      said: said.trim().slice(0, 12000),
      lines,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) console.warn('[intros] could not save:', error.message);
  return !error;
}

/* ---- "later", once -------------------------------------------------------- */

const LATER = 'honest-room.hello-later';

export function deferred(userId: string): boolean {
  try {
    return window.localStorage.getItem(`${LATER}.${userId}`) === '1';
  } catch {
    return false;
  }
}

export function defer(userId: string) {
  try {
    window.localStorage.setItem(`${LATER}.${userId}`, '1');
  } catch {
    /* forgetting a courtesy is harmless; they get asked again */
  }
}

/**
 * Whether this person has told us who they are.
 *
 * 'unknown' until the table answers - Home must not route on a guess. And
 * 'unavailable' when the table is not there, which routes nobody anywhere:
 * sending every existing account to a screen whose answer cannot be kept would
 * be asking people for something and then dropping it.
 */
export function useIntroduced(
  userId: string | null,
): 'unknown' | 'yes' | 'no' | 'unavailable' {
  const [known, setKnown] = useState<{ for: string; answer: 'yes' | 'no' | 'unavailable' } | null>(
    null,
  );

  useEffect(() => {
    if (!userId) return;
    let live = true;
    void introOf(userId).then((intro) => {
      if (!live) return;
      setKnown({ for: userId, answer: intro === 'missing' ? 'unavailable' : intro ? 'yes' : 'no' });
    });
    return () => {
      live = false;
    };
  }, [userId]);

  if (!userId) return 'unknown';
  return known && known.for === userId ? known.answer : 'unknown';
}
