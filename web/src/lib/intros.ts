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
 * Since 27 October nobody is sent to a screen of questions: Xorics asks them
 * out loud in the first conversation, and `introFromTalk` keeps the answers.
 */

import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase-client';
import { INTRO_AT_LEAST, talkSaid, type Line } from '@/lib/intro';
import { authHeaders } from '@/lib/api';
import { cleanStart } from '@/lib/filing';
import { note } from '@/lib/ledger';
import { seed } from '@/lib/matchmaker';
import { wordCount } from '@/lib/reading';
import { update } from '@/lib/use-ledger';

type Spoken = { who: 'you' | 'xo'; text: string };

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

/**
 * WHO THEY ARE, FROM THEIR FIRST CONVERSATION (27 October). Xorics asked its
 * three questions out loud (live-talk.ts `helloText`); when the conversation
 * ends, what THEY said is read once, whole, and kept the way /hello kept it:
 * in `introductions`, line by line on their record as `signup` (You shows
 * them, and any line can be taken off there), and where the engine starts
 * them. No review screen in between - that was a fifth step before the
 * product, and the lines stay theirs to remove. Nothing is kept from a
 * conversation that never got to them (no lines read), so Xorics asks again
 * next time. Never throws: a failed read is the same as nothing read.
 */
export async function introFromTalk(userId: string, talk: readonly Spoken[]): Promise<boolean> {
  const said = talkSaid(talk);
  if (wordCount(said) < INTRO_AT_LEAST) return false;
  try {
    const r = await fetch('/api/intro', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ talk: talk.map((l) => ({ who: l.who, text: l.text })) }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) return false;
    const data = (await r.json()) as { lines?: Line[]; start?: unknown; source?: string };
    const lines = data.source === 'model' && Array.isArray(data.lines) ? data.lines : [];
    if (lines.length === 0) return false;
    const kept: Line[] = lines.map((l) => ({
      text: l.text,
      ...(l.quote ? { quote: l.quote } : {}),
      ...(l.part ? { part: l.part } : {}),
    }));
    if (!(await saveIntro(userId, said, kept))) return false;
    // Where the engine starts them - once, never shown, and only from a real reading.
    const supabase = getSupabase();
    if (supabase) await seed(supabase, cleanStart(data.start));
    const now = Date.now();
    update(userId, (ledger) =>
      kept.reduce(
        (acc, l) =>
          note(
            acc,
            { text: l.text, source: 'signup', confident: true, quote: l.quote ? { text: l.quote, at: now } : undefined },
            now,
          ),
        ledger,
      ),
    );
    return true;
  } catch {
    return false;
  }
}

/* ---- before meeting a person ----------------------------------------------- */

/**
 * NOBODY MEETS A PERSON WITHOUT XORICS' QUESTIONS (27 Oct, his words: "how
 * can we let in a person to a room without... asking those basic
 * questions?... That's just an ugly bug"). Posting a doubt and going into
 * somebody's room both send an untold person to /hello first, which opens
 * the questions. Going through them in this tab counts, answered or skipped
 * - so the reading taking a moment, or "rather not say", is never a wall -
 * and Xorics asks again next time if nothing was kept.
 */
const ASKED = 'honest-room.asked';

export function markAsked(userId: string): void {
  try {
    sessionStorage.setItem(`${ASKED}.${userId}`, '1');
  } catch {
    // Storage off: the questions come back next time, which is the safe side.
  }
}

function askedNow(userId: string): boolean {
  try {
    return sessionStorage.getItem(`${ASKED}.${userId}`) === '1';
  } catch {
    return false;
  }
}

/** Whether they must go through the questions before meeting anybody: only on a definite "never told us". */
export function mustIntroduce(introduced: 'unknown' | 'yes' | 'no' | 'unavailable', userId: string | null): boolean {
  return introduced === 'no' && !(userId && askedNow(userId));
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
