'use client';

/**
 * Where write-ups are kept.
 *
 * Behind an interface with two implementations, for exactly the reason
 * `signaling.ts` is: one of them is real and one of them lets the thing be
 * built and checked before the real one exists. `supabase/writeups.sql` has not
 * been run, so today every browser falls to the local one.
 *
 * THE LOCAL ONE IS NOT A PRETEND FEATURE AND THE SCREENS MUST NOT LET IT LOOK
 * LIKE ONE. A write-up nobody else can read is a diary, and the entire point of
 * write-ups is that anybody can read them. So `kind` is carried out of here on
 * purpose, every screen that shows one says which store it came from, and the
 * words it says are that nothing is published and why. The moment
 * `writeups.sql` is run, the same screens are the real thing with no change
 * above this file.
 *
 * Detection is done once, by asking the database for one row. A missing table
 * comes back as PGRST205 rather than an error anybody has to interpret.
 */

import { useCallback, useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase-client';
import { BLANK, type Writeup } from '@/lib/writeup';
import { publishable, refusal, type WriteupReport } from '@/lib/moderation';

export type Kind = 'supabase' | 'local';

const KEY = 'honest-room.writeups';

/* ---- reading them back ---------------------------------------------------- */

type Row = {
  id: string;
  company: string | null;
  role: string | null;
  package: string | null;
  outcome: string | null;
  how: string | null;
  happened: string | null;
  rounds: unknown;
  advice: string | null;
  created_at: string;
  author_days: number | null;
  author_writeups: number | null;
};

/**
 * One row into one write-up, defensively.
 *
 * Everything except the id and the company is allowed to be missing, because
 * everything except those is allowed to be missing - see `writeup.ts`. A field
 * that came back as null is a field somebody did not remember, not an error.
 */
function fromRow(row: Row): Writeup {
  const rounds = Array.isArray(row.rounds) ? row.rounds : [];
  return {
    ...BLANK,
    id: String(row.id),
    company: String(row.company ?? ''),
    role: String(row.role ?? ''),
    package: String(row.package ?? ''),
    outcome: outcomeOf(row.outcome),
    how: howOf(row.how),
    happened: String(row.happened ?? ''),
    rounds: rounds
      .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
      .map((r) => ({
        what: String(r.what ?? ''),
        howLong: String(r.howLong ?? ''),
        said: String(r.said ?? ''),
      }))
      .filter((r) => r.what || r.said),
    advice: String(row.advice ?? ''),
    postedAt: Date.parse(row.created_at) || 0,
    authorDays: typeof row.author_days === 'number' ? row.author_days : 0,
    authorWriteups: typeof row.author_writeups === 'number' ? row.author_writeups : 1,
  };
}

function outcomeOf(value: unknown): Writeup['outcome'] {
  const v = String(value ?? '');
  return v === 'offered' || v === 'rejected' || v === 'ghosted' || v === 'withdrew' || v === 'waiting'
    ? v
    : null;
}

function howOf(value: unknown): Writeup['how'] {
  const v = String(value ?? '');
  return v === 'on-campus' || v === 'off-campus' || v === 'referral' ? v : null;
}

/* ---- the local one -------------------------------------------------------- */

function localAll(): Writeup[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const value = JSON.parse(raw) as unknown;
    return Array.isArray(value) ? (value as Writeup[]) : [];
  } catch {
    return [];
  }
}

function localSave(all: Writeup[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Private windows and locked-down machines throw. Losing a local draft is
    // survivable; a screen that will not render is not.
  }
}

/* ---- which one is in use -------------------------------------------------- */

/**
 * Asked once per page load, and cached.
 *
 * A missing table is not an error state to recover from - it is the current
 * state of this project, and it will be until somebody pastes `writeups.sql`
 * into the SQL editor.
 */
let known: Kind | null = null;

async function which(): Promise<Kind> {
  if (known) return known;
  const client = getSupabase();
  if (!client) {
    known = 'local';
    return known;
  }
  const { error } = await client.from('writeups_public').select('id').limit(1);
  known = error ? 'local' : 'supabase';
  return known;
}

/* ---- what the screens use ------------------------------------------------- */

export type Shelf = {
  all: Writeup[];
  kind: Kind;
  /** False until the first read has come back. */
  ready: boolean;
  /**
   * The read did not come back. NOT an empty shelf.
   *
   * An error used to land here as `all: []`, and the screen says "There is
   * nothing in here yet. Somebody has to be first." on the strength of it -
   * which on the one public screen in the product is a statement about the
   * world made out of our own failed query, and it hides every write-up that
   * is actually in there.
   */
  failed: boolean;
  /** Read it again. Offered wherever the failure is admitted. */
  again: () => void;
};

/** A hung read is a blank screen for ever, so it gets the same ceiling. */
const GIVE_UP_MS = 30_000;

export function useWriteups(): Shelf {
  const [shelf, setShelf] = useState<Omit<Shelf, 'again'>>({
    all: [],
    kind: 'local',
    ready: false,
    failed: false,
  });
  const [asked, setAsked] = useState(0);

  const again = useCallback(() => {
    setShelf((was) => ({ ...was, ready: false, failed: false }));
    setAsked((n) => n + 1);
  }, []);

  useEffect(() => {
    let dropped = false;

    void (async () => {
      const kind = await which();
      if (kind === 'local') {
        if (!dropped) setShelf({ all: localAll().filter(publishable), kind, ready: true, failed: false });
        return;
      }
      const client = getSupabase();
      const stop = new AbortController();
      const deadline = setTimeout(() => stop.abort(), GIVE_UP_MS);
      const { data, error } = await client!
        .from('writeups_public')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500)
        .abortSignal(stop.signal);
      clearTimeout(deadline);
      if (dropped) return;
      if (error) {
        setShelf({ all: [], kind, ready: true, failed: true });
        return;
      }
      setShelf({
        // The same floor the table holds on the way in, held again on the way
        // out: a row from before moderation.sql existed, or one the table was
        // never asked about, is not put in front of a stranger either.
        all: (data ?? []).map((r) => fromRow(r as Row)).filter(publishable),
        kind,
        ready: true,
        failed: false,
      });
    })();

    return () => {
      dropped = true;
    };
  }, [asked]);

  return { ...shelf, again };
}

export type Posted = { ok: true; id: string } | { ok: false; error: string };

/**
 * Publish one.
 *
 * The author is written and never read back by anybody else - see the view in
 * `writeups.sql`, which exposes facts about an account and no identifier for
 * it. Nothing here has any idea what somebody's username is and nothing should.
 */
export function usePost(): (w: Writeup, userId: string | null) => Promise<Posted> {
  return useCallback(async (w: Writeup, userId: string | null) => {
    const kind = await which();

    if (kind === 'local') {
      const id = crypto.randomUUID();
      const all = localAll();
      localSave([
        ...all,
        { ...w, id, postedAt: Date.now(), authorDays: 0, authorWriteups: all.length + 1 },
      ]);
      return { ok: true, id };
    }

    if (!userId) return { ok: false, error: 'Sign in first — a write-up is posted by an account.' };

    // The id is made here and nothing is asked back. Nobody - the writer
    // included - may read a write-up's `author` any more (writeups.sql), and a
    // post that asks for its row back depends on how the API writes that
    // request; one that asks for nothing cannot trip over it.
    const id = crypto.randomUUID();
    const client = getSupabase();
    const { error } = await client!
      .from('writeups')
      .insert({
        id,
        author: userId,
        company: w.company.trim(),
        role: w.role.trim() || null,
        package: w.package.trim() || null,
        outcome: w.outcome,
        how: w.how,
        happened: w.happened.trim() || null,
        rounds: w.rounds,
        advice: w.advice.trim() || null,
      });

    // The table's own refusals (moderation.sql) come back as short codes, and
    // are said in the screen's words rather than the database's.
    if (error) return { ok: false, error: refusal(error.message) ?? error.message };
    return { ok: true, id };
  }, []);
}

export type Reported = 'noted' | 'hidden' | 'yours' | 'gone' | 'absent' | 'failed';

/**
 * Tell us a write-up should come down. One account is one say; three
 * different accounts since we last looked take it down until we decide
 * (`report_writeup` in moderation.sql). The reader is never told how many
 * others have - that would turn a report into a vote.
 */
export async function reportWriteup(id: string, why: WriteupReport): Promise<Reported> {
  const client = getSupabase();
  if (!client) return 'absent';
  const { data, error } = await client.rpc('report_writeup', { target: id, why });
  if (error) return error.code === 'PGRST202' ? 'absent' : 'failed';
  const v = String(data ?? '');
  return v === 'noted' || v === 'hidden' || v === 'yours' || v === 'gone' ? v : 'failed';
}

/**
 * The one line every screen carries while the table does not exist.
 *
 * Loud on purpose. A write-up nobody else can read is a diary, and letting that
 * look like the real feature would be the product lying about the only public
 * thing in it.
 */
export const NOT_PUBLISHED =
  'NOTHING HERE IS PUBLISHED. The database table has not been created yet, so write-ups stay on this machine and nobody else can see them. Running web/supabase/writeups.sql in the Supabase SQL editor is the whole of what is missing.';
