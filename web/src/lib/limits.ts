/**
 * How much reading one person can cost us in a day.
 *
 * WHY THIS EXISTS. Every `/api` route that asks a model, or mints a key to
 * listen with, answered anybody who called it - no account, no count. On a
 * free tier that is harmless; the day a paid key goes in, anyone with a loop
 * spends his money. So every one of those routes now wants a signed-in person
 * (`gate.ts`), and each person gets a day's worth, counted in the database by
 * `spend()` in `supabase/launch.sql`, which is where it is enforced.
 *
 * THE NUMBERS ARE GENEROUS ON PURPOSE. Nobody using the product for real should
 * ever meet them: 150 intake reads is well over a dozen doubts talked through
 * start to finish. They exist to bound the worst case, not to ration the normal
 * one. `EVERYONE` is the ceiling on the whole product's day, so a script that
 * signs up a hundred accounts still cannot run the bill past it.
 *
 * Pure, and mirrored in launch.sql. `check-launch-sql.ts` proves the two agree
 * by spending until the database says no.
 */

export type Spend = 'read' | 'debrief' | 'intro' | 'writeup' | 'assess' | 'listen';

export const SPENDS: Spend[] = ['read', 'debrief', 'intro', 'writeup', 'assess', 'listen'];

/** Per person, per kind, per day. */
export const PER_DAY: Record<Spend, number> = {
  read: 150,
  debrief: 60,
  intro: 40,
  writeup: 60,
  assess: 150,
  listen: 100,
};

/** Per person, every kind together, per day. */
export const PER_PERSON = 400;

/**
 * The whole product, per day. 6,000 in launch.sql, which two hundred people
 * talking a few doubts through spend by lunchtime - and then the reading stops
 * for everybody. scale.sql (21 Oct) set it here; check-scale-sql.ts holds the
 * two to the same number.
 */
export const EVERYONE = 30_000;

/**
 * The day it is in India, as YYYY-MM-DD. The audience is Indian, so "it comes
 * back tomorrow" means after midnight there - the same day the database counts
 * in (`now() at time zone 'Asia/Kolkata'`).
 */
export function indiaDay(ms: number): string {
  return new Date(ms + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
