/**
 * How old somebody is, from the birthday they give.
 *
 * His call, 17 September: the "I'm 18 or older" tick at sign-up looked like a
 * beginner's product and asked at the wrong moment. The age is asked with the
 * number and the email, the first time somebody presses Speak - as a date of
 * birth, the way Instagram and Discord ask. Somebody can still type a false
 * date; it reads as a real question, not a box to tick past.
 *
 * THE DATE NEVER LEAVES THE BROWSER. It is worked out here, and only "18 or
 * over" is sent (`confirm_adult`, which takes no argument). /privacy says so.
 *
 * Pure, no imports, so `check-age.ts` runs it as it ships. Dates are compared
 * as calendar days, never as milliseconds, so a time zone or a leap second can
 * never make somebody a day older or younger. Somebody born on 29 February
 * turns a year older on 1 March in a year without one.
 */

export const ADULT = 18;

/** The oldest age taken as a real birthday rather than a slip of the thumb. */
export const OLDEST = 120;

export type Day = { y: number; m: number; d: number };

/** "2004-07-19", as a date input gives it - or null for anything that is not a real day. */
export function parseDay(raw: string): Day | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((raw ?? '').trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1) return null;
  const inMonth = [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  return d <= inMonth ? { y, m, d } : null;
}

function leap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** Whole years between a birthday and a day, or null if the birthday has not happened yet. */
export function ageOn(birth: Day, today: Day): number | null {
  const before = today.y < birth.y || (today.y === birth.y && (today.m < birth.m || (today.m === birth.m && today.d < birth.d)));
  if (before) return null;
  const hadBirthday = today.m > birth.m || (today.m === birth.m && today.d >= birth.d);
  return today.y - birth.y - (hadBirthday ? 0 : 1);
}

export type AgeAnswer = 'adult' | 'under' | 'not-a-date' | 'future' | 'too-old';

/** What a birthday says, on a given day. */
export function judgeBirthday(raw: string, today: Day): AgeAnswer {
  const birth = parseDay(raw);
  if (!birth) return 'not-a-date';
  const age = ageOn(birth, today);
  if (age === null) return 'future';
  if (age > OLDEST) return 'too-old';
  return age >= ADULT ? 'adult' : 'under';
}

/** Today in this browser, as a calendar day. */
export function localDay(now: Date): Day {
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}
