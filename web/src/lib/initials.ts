/**
 * Two letters for who is signed in - the way ChatGPT shows a person. His ask,
 * 14 September. Usernames here are handles, not names ("vijay_c", "rahulK",
 * "bcgghvg"), so: the first letters of the first two words when there are two
 * (split on anything that is not a letter or digit, and on a lower-to-upper
 * change), otherwise the first two letters. A part with no letter in it
 * ("vijay_123") is not a word. Pure, for `check-initials.ts`.
 */
export function initials(username: string): string {
  const name = username.trim();
  if (!name) return '?';
  const letters = (s: string) => [...s].filter((ch) => /\p{L}/u.test(ch));
  const words = name
    .split(/[^\p{L}\p{N}]+|(?<=\p{Ll})(?=\p{Lu})/u)
    .filter((w) => letters(w).length > 0);
  if (words.length >= 2) return (letters(words[0])[0] + letters(words[1])[0]).toUpperCase();
  const own = letters(name);
  const pick = own.length > 0 ? own : [...name];
  return pick.slice(0, 2).join('').toUpperCase();
}
