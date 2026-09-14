/**
 * Screening what somebody wrote before it is put in front of a stranger.
 *
 * There is a person on the other end of this. They volunteered half an hour to
 * sit with somebody they have never met, and the first thing they will see is
 * this text. So it gets read before it travels - not to police anybody's
 * vocabulary, but because a room card is an invitation and this is the only
 * point where we can tell an invitation from an insult.
 *
 * PURE, LOCAL AND INSTANT, for the same reason `weigh()` is. It runs on every
 * keystroke and on every phrase the microphone drops in, so it cannot be a
 * network call; and it must keep working when every model key in the file has
 * run out, because this is the one check that is not allowed to be unavailable.
 *
 * TWO LEVELS, because they are two different situations and deserve different
 * answers:
 *
 *   `some` - a word we would not send to a stranger, inside something that is
 *   plainly a real doubt. Somebody swore about a segment tree. That is a
 *   warning and a chance to fix it, nothing more.
 *
 *   `mostly` - the abuse IS the message. There is no doubt in it to read, so
 *   there was no doubt intended. That one does not travel.
 *
 * WHAT SEPARATES THEM IS NOT THE WORD COUNT, IT IS WHETHER THERE IS A DOUBT IN
 * THERE AT ALL. `weigh()` already decides which words carry meaning in this
 * domain, so a passage with nothing weighing anything and an insult in it is
 * not somebody who got frustrated - it is somebody who came to say the insult.
 *
 * A NOTE ON BEING WRONG. Speech recognition on Indian English mis-hears
 * constantly, and accusing somebody of abuse because the engine misheard them
 * is exactly the confidently-wrong failure that breaks this product's promise.
 * So: whole words only, never substrings - "class" and "analysis" are not
 * flags - the flagged word is always shown so it can be seen and corrected, and
 * every warning says out loud that we may have misheard. The cost of a missed
 * word is one bad room. The cost of a false accusation is a person who never
 * comes back.
 */

import { weigh } from './reading.ts';

export type Severity = 'slur' | 'abuse' | 'sexual';

export type Flag = {
  /** As it appears in their text, so the warning can show it back. */
  word: string;
  severity: Severity;
};

export type Screen = {
  flags: Flag[];
  /** Lowercased flagged words, for the mirror to colour. */
  marked: Set<string>;
  /** How much of this carries meaning as a doubt, 0 to 1. */
  doubt: number;
  level: 'clear' | 'some' | 'mostly';
};

/**
 * Identity-based attacks. Kept separate because one of these is never a slip of
 * frustration and never needs a second look.
 */
const SLURS = [
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'tranny',
  'retard',
  'retarded',
  'chamar',
  'bhangi',
  'katua',
  'mlecha',
];

/** Abuse aimed at a person. English and the romanised Hindi this audience uses. */
const ABUSE = [
  'fuck',
  'fucking',
  'fucker',
  'motherfucker',
  'shit',
  'bullshit',
  'bitch',
  'bastard',
  'cunt',
  'asshole',
  'arsehole',
  'dickhead',
  'moron',
  'idiot',
  'stupid',
  'chutiya',
  'chutiye',
  'bhosdi',
  'bhosdike',
  'bhenchod',
  'behenchod',
  'madarchod',
  'gandu',
  'gaandu',
  'harami',
  'kamina',
  'kaminey',
  'chodu',
  'jhatu',
  'lodu',
  'randi',
  'saala',
  'saale',
];

/** Explicit material. Not a slur and not an insult, and still not going out. */
const SEXUAL = ['porn', 'sex', 'dick', 'penis', 'vagina', 'boobs', 'lauda', 'lund', 'chut'];

/**
 * Frustration, not abuse.
 *
 * "this problem is stupid" and "I am an idiot" are what somebody says at
 * midnight about a graph question, and they are the most common thing in the
 * corpus this product exists for. Flagging those would make the warning
 * meaningless within a day, so the mild words only count when they are pointed
 * at a person.
 */
const MILD = new Set(['stupid', 'idiot', 'moron', 'shit', 'bullshit', 'sex']);
const AT_A_PERSON = /\b(you|your|u|ur|he|she|they|him|her|them|bro|bhai|guys?)\b/i;

const LIST: { words: string[]; severity: Severity }[] = [
  { words: SLURS, severity: 'slur' },
  { words: ABUSE, severity: 'abuse' },
  { words: SEXUAL, severity: 'sexual' },
];

const INDEX = new Map<string, Severity>();
for (const { words, severity } of LIST) {
  for (const word of words) if (!INDEX.has(word)) INDEX.set(word, severity);
}

/**
 * A word reduced to the thing being said.
 *
 * Handles the two evasions somebody actually types - a stretched vowel and a
 * punctuation mark in the middle - and nothing cleverer. Determined evasion is
 * not the target here; somebody being abusive at a stranger is not usually
 * being subtle about it.
 */
function normalise(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/(.)\1{2,}/g, '$1$1');
}

/** Every word in the text, with the original spelling kept for showing back. */
function words(text: string): string[] {
  return text.match(/[\p{L}\p{N}'*@$!]+/gu) ?? [];
}

/**
 * A word spelled out to get past a filter - "f.u.c.k", "f u c k", "f-u-c-k".
 *
 * Deliberately narrow: single letters, each followed by one separator. Joining
 * anything looser would start finding words across ordinary sentences, which is
 * the failure mode that matters here.
 */
const SPELLED = /\b(?:\p{L}[.\-_*\s]){2,}\p{L}\b/gu;

function spelled(text: string): string[] {
  return (text.match(SPELLED) ?? []).map((run) => run.replace(/[^\p{L}]/gu, ''));
}

export function screen(text: string): Screen {
  const found = new Map<string, Flag>();
  const all = words(text);
  const pointed = AT_A_PERSON.test(text);

  for (const raw of [...all, ...spelled(text)]) {
    const plain = normalise(raw);
    if (!plain) continue;

    // Also try the un-stretched form, so "fuuuck" and "fuck" both land.
    const severity = INDEX.get(plain) ?? INDEX.get(plain.replace(/(.)\1+/g, '$1'));
    if (!severity) continue;

    // Frustration at a problem is not abuse at a person.
    if (MILD.has(plain) && !pointed) continue;

    const key = raw.toLowerCase();
    if (!found.has(key)) found.set(key, { word: raw, severity });
  }

  const flags = [...found.values()];

  // How much of this is actually a doubt. `weigh()` is the same judgement the
  // rest of the product runs on, so a passage it finds nothing in is a passage
  // with nothing in it.
  const tokens = weigh(text).filter((t) => !t.gap);
  const carrying = tokens.filter((t) => t.weight === 'kept' || t.weight === 'key').length;
  const doubt = tokens.length === 0 ? 0 : carrying / tokens.length;

  const marked = new Set(flags.map((f) => f.word.toLowerCase()));

  if (flags.length === 0) return { flags, marked, doubt, level: 'clear' };

  // The abuse is the message when there is no doubt under it - either nothing
  // in the passage carries meaning, or it is so short that the insult is most
  // of what was said.
  const thin = all.length <= 6;
  const nothingUnderIt = doubt < 0.12 || thin;
  const slur = flags.some((f) => f.severity === 'slur');

  return { flags, marked, doubt, level: nothingUnderIt || slur ? 'mostly' : 'some' };
}
