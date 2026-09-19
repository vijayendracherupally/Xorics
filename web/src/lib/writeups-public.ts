/**
 * The public shelf, read by the SERVER (19 September).
 *
 * The write-up pages were client components that asked Supabase from the
 * browser, so their HTML was empty: an assistant asked to read one (ChatGPT,
 * Claude), a link preview, or a search engine's first pass saw nothing, and
 * every write-up had the same title. Write-ups are the one public, linkable
 * part of the product - the distribution answer - so the server now reads the
 * same public view the browser does and puts the words into the page.
 *
 * Same key, same view, same floor as the browser: the anon key (public by
 * design), `writeups_public` (which leaves out hidden write-ups and has no
 * column for who wrote one - advisor.sql), and `publishable` on the way out,
 * so a row from before moderation.sql existed is not put in front of a
 * stranger here either. Plain `fetch` rather than the Supabase client so
 * Next can cache each answer for the page's revalidation window.
 *
 * Never throws. Three answers, kept apart for the reason `Shelf.failed`
 * exists: "not there" is a fact we can tell a search engine (noindex), "we
 * could not ask" is our own failure and must not be (the page falls back to
 * the browser's own read, exactly as it worked before).
 */

import { publishable } from './moderation.ts';
import type { Writeup } from './writeup.ts';
import { fromRow, type Row } from './writeup-row.ts';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Ids are made with crypto.randomUUID(). Anything else is not one, and is never sent. */
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A crawler waits on this, so it gets a ceiling well under anybody's patience. */
const GIVE_UP_MS = 8_000;

export type Found =
  | { state: 'found'; writeup: Writeup }
  /** Not in the public view (never existed, deleted, or hidden), or not fit to show. */
  | { state: 'gone' }
  /** No project configured, or the read failed. Says nothing about the write-up. */
  | { state: 'unreached' };

async function ask(query: string, revalidate: number): Promise<Row[] | null> {
  if (!SUPABASE_URL || !ANON_KEY) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/writeups_public?${query}`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
      next: { revalidate },
      signal: AbortSignal.timeout(GIVE_UP_MS),
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    return Array.isArray(data) ? (data as Row[]) : null;
  } catch {
    return null;
  }
}

/** One write-up, as a stranger may see it. */
export async function publicWriteup(id: string, revalidate: number): Promise<Found> {
  if (!ID.test(id)) return { state: 'gone' };
  const rows = await ask(`select=*&id=eq.${id}&limit=1`, revalidate);
  if (!rows) return { state: 'unreached' };
  const writeup = rows[0] ? fromRow(rows[0]) : null;
  return writeup && publishable(writeup) ? { state: 'found', writeup } : { state: 'gone' };
}

/**
 * The shelf, newest first - the browser's own query and limit. Null when it
 * could not be read, which is not an empty shelf.
 */
export async function publicWriteups(revalidate: number): Promise<Writeup[] | null> {
  const rows = await ask('select=*&order=created_at.desc&limit=500', revalidate);
  return rows ? rows.map(fromRow).filter(publishable) : null;
}
