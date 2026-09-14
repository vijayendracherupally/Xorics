/**
 * A recovery code: the way back into an account when the password is gone.
 *
 * WHY NOT EMAIL. Every account is `username@honest-room.vercel.app`, an address
 * nobody can read, so a reset email has nowhere to go - and asking for a real
 * email to fix that would ask an anonymous product's users for the one thing
 * that identifies them. A code is what password managers and two-step login
 * already use for exactly this: shown once, kept by the person, stored by us
 * only as a one-way hash (`keep_recovery_code` in launch.sql), and used up the
 * moment it works.
 *
 * Sixteen characters from the same no-0/O, no-1/I alphabet room codes use -
 * 80 bits, which nobody guesses, and the database allows five tries per
 * username per fifteen minutes on top. Shown in groups of four so it can be
 * copied by hand. Pure; `check-launch-sql.ts` proves `normCode` and the
 * database's `recovery_norm` agree.
 */

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 16;

/** A fresh code, grouped for reading: `ABCD-EFGH-JKLM-NPQR`. */
export function makeCode(
  random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n)),
): string {
  // 256 is a multiple of 32, so `% 32` is exactly uniform.
  const raw = Array.from(random(CODE_LENGTH), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return raw.match(/.{4}/g)!.join('-');
}

/** What is compared: letters and digits only, upper case. Dashes and spaces never matter. */
export function normCode(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

/** Whether something typed could be a code at all - so a typo is caught before a try is spent. */
export function looksLikeCode(raw: string): boolean {
  return normCode(raw).length === CODE_LENGTH;
}
