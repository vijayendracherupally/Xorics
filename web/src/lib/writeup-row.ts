/**
 * One row of `writeups_public` into one write-up.
 *
 * Its own file, with no React and no 'use client', because two places read the
 * same row since 19 September: the browser's shelf (`writeups.ts`) and the
 * server, which now draws a write-up into the page's HTML so that search
 * engines and assistants can read it (`writeups-public.ts`). One reading of a
 * row, so the two can never disagree about what a write-up says.
 *
 * The view exposes no identifier for who wrote it - see advisor.sql - and
 * nothing here would read one if it did.
 */

import { BLANK, type Writeup } from './writeup.ts';

export type Row = {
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
 * Defensively: everything except the id and the company is allowed to be
 * missing, because everything except those is allowed to be missing - see
 * `writeup.ts`. A field that came back as null is a field somebody did not
 * remember, not an error.
 */
export function fromRow(row: Row): Writeup {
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
