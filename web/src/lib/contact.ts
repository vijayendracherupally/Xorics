/**
 * A phone number and an email address, read the way people type them.
 *
 * Pure, with no imports, so node can run it as it ships: `checks.sql` holds
 * the same rules for the database, and `check-checks-sql.ts` proves the two
 * agree. The browser uses these to catch a typo before a code is spent on it;
 * the database uses its copy to decide what counts as the same inbox.
 *
 * WHY THE KEY. The checks exist so that one person is one account (see
 * checks.sql). Gmail delivers `r.i.y.a+prep@gmail.com` to `riya@gmail.com`,
 * and most providers deliver `name+anything@` to `name@` - so a new account
 * with a dot moved would otherwise be a new person. The key is the inbox, not
 * the spelling. The address itself is kept as typed, for sending to.
 */

/** Indian mobile numbers only, for now: ten digits, starting 6 to 9. */
export const COUNTRY = '91';

/**
 * The ten digits of an Indian mobile number, or null. Takes it with or
 * without +91, a leading 0, spaces and dashes - the ways people write it.
 */
export function phoneDigits(raw: string): string | null {
  let d = (raw ?? '').replace(/[^0-9]/g, '');
  if (d.length === 12 && d.startsWith(COUNTRY)) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9][0-9]{9}$/.test(d) ? d : null;
}

/** The form the text-message service wants. */
export function asE164(digits: string): string {
  return `+${COUNTRY}${digits}`;
}

/** Every account's own login lives at this domain; it is never an inbox. */
const INTERNAL = 'honest-room.vercel.app';

/** Lower case, no surrounding space. Both halves start here. */
function clean(raw: string): string {
  return (raw ?? '').trim().toLowerCase();
}

/**
 * Whether it is shaped like an address a code can be sent to. Deliberately
 * plain - the code is the real test. Same pattern as looks_like_email().
 */
export function looksLikeEmail(raw: string): boolean {
  const a = clean(raw);
  if (a.length > 254) return false;
  if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(a)) return false;
  const [local = '', domain = ''] = a.split('@');
  if (domain === INTERNAL) return false;
  return /[a-z0-9]/.test(local.split('+')[0] ?? '');
}

/** The inbox an address reaches. Same rule as email_key() in checks.sql. */
export function emailKey(raw: string): string {
  const a = clean(raw);
  const parts = a.split('@');
  const local = (parts[0] ?? '').split('+')[0] ?? '';
  const domain = parts[1] ?? '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return `${local.replace(/\./g, '')}@gmail.com`;
  }
  return `${local}@${domain}`;
}

/** A code from a text message or an email: six digits. */
export function looksLikeCode(raw: string): boolean {
  return /^[0-9]{6}$/.test((raw ?? '').replace(/\s/g, ''));
}

export function cleanCode(raw: string): string {
  return (raw ?? '').replace(/[^0-9]/g, '').slice(0, 6);
}
