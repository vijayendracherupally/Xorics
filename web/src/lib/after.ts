/**
 * After a room: what the product asks, what it will not let anybody skip, and
 * the rules for two people who keep each other.
 *
 * His rules, 12 September 2026:
 *  - Feedback after every room. "It won't even take 10 seconds or 20 seconds",
 *    and it is not optional - including the twenty seconds on what you
 *    understood. You can close the tab; you cannot put a doubt up or walk into
 *    another room until you have answered.
 *  - If both want to sit together again, keep them, and let them write to each
 *    other to agree a time - "it's not necessary that when they are both online
 *    only they want to meet". Nobody ever has to hand over a phone number.
 *
 * WHAT THE TAPS ARE AND ARE NOT. Three questions, one of them only when there
 * is somebody to ask about. The answer about the other person is private to us
 * - never shown to them, never shown to anybody, never a number on a screen.
 * It is how the product finds people who repeatedly do not engage, which he
 * ruled should come from feedback rather than from watching (see CLAUDE.md,
 * "silence is not evidence"). The "sit again" answer is only ever revealed as
 * a keep, when both said yes; a no looks exactly like not having answered.
 *
 * WHEN THE SPOKEN PART IS REQUIRED. Whenever the room actually happened and ran
 * long enough to have been a session. A room that fell over after forty seconds
 * has nothing in it to understand, and demanding twenty seconds on it would be
 * the product insisting something occurred. `SPEAK_AFTER` is the same ninety
 * seconds `debrief.ts` has always used for that line.
 *
 * Pure. `check-after.ts` pins every rule here; the two thread patterns are
 * mirrored in `supabase/people.sql`, which is where they are enforced.
 */

import { screen } from './language.ts';

/* ---- the taps ------------------------------------------------------------ */

/** How it went. The fourth answer is the room not really happening at all. */
export type How = 'helped' | 'some' | 'no' | 'dropped';

/** Whether the other person actually worked at it with you. Private to us. */
export type Engaged = 'yes' | 'partly' | 'no';

export type Answers = {
  how: How | null;
  engaged: Engaged | null;
  again: boolean | null;
  /**
   * Whether the doubt they came in with is solved (18 September, his promise:
   * no doubt left hanging). Only asked of somebody who came with one, of a room
   * that happened. A no keeps it open - see follow.ts - and is never a mark
   * against anybody: it is the product's task, not theirs.
   */
  solved: boolean | null;
};

export const NOT_YET: Answers = { how: null, engaged: null, again: null, solved: null };

/** Below this many seconds together, the taps are enough. Same line as `TOO_SHORT_TO_ASK`. */
export const SPEAK_AFTER = 90;

/** A sentence, not a word. The twenty seconds is not optional, but it is not an essay either. */
export const SAY_AT_LEAST = 6;

/** Which questions this room gets. Everything else about the screen follows from this. */
export type Asked = {
  /** Whether they worked at it. Only when there is a person, and it happened. */
  engaged: boolean;
  /** Sit with them again. Only when there is a person to keep. */
  again: boolean;
  /** The twenty seconds, required. */
  speak: boolean;
  /**
   * Is your doubt solved. Only when they came with one and the room happened;
   * a room that never started obviously did not solve it, and asking would be
   * the product pretending not to know.
   */
  solved: boolean;
};

export function asked(a: Answers, seconds: number, partner: boolean, hasDoubt = false): Asked {
  const happened = a.how !== 'dropped';
  return {
    engaged: partner && happened,
    again: partner,
    speak: happened && seconds >= SPEAK_AFTER,
    solved: hasDoubt && happened,
  };
}

/**
 * Whether the doubt they came with is still open after this room: they said
 * not yet, or the room never started. Somebody who came without a doubt - who
 * walked into somebody else's room to help - has nothing to hold.
 */
export function stillOpen(a: Answers, hasDoubt: boolean): boolean {
  return hasDoubt && (a.how === 'dropped' || a.solved === false);
}

/**
 * What is still missing, as the words for the one button on the screen - or
 * null when there is nothing left to answer.
 *
 * A gate is never a wall: the button says the one thing that would open it,
 * in the order the screen asks. It is the same instinct as `shortOf` in
 * `writeup.ts`, and for the same reason - a dead button that says nothing reads
 * as "you must do all of it", which is never what we mean.
 */
export function missing(
  a: Answers,
  words: number,
  seconds: number,
  partner: boolean,
  hasDoubt = false,
): string | null {
  const ask = asked(a, seconds, partner, hasDoubt);
  if (a.how === null) return 'Say how it went';
  if (ask.solved && a.solved === null) return 'Say whether your doubt is solved';
  if (ask.engaged && a.engaged === null) return 'Say whether they worked at it';
  if (ask.again && a.again === null) return 'Say whether you would sit again';
  if (ask.speak && words < SAY_AT_LEAST) return 'Talk it through';
  return null;
}

/**
 * What the debrief asks them to talk about.
 *
 * NEVER A ROLE. His rule, 19 September: a room "might not be only the way that
 * we think" - we never hear it, so we cannot know who explained and who
 * listened, and the person who came with the doubt may well have done the
 * explaining. The screen used to ask everybody "What did you understand?" in
 * heading type, which is the listener's question put to whoever was there. So
 * the question follows only what they have just TOLD us (how it went, whether
 * their doubt is done) and asks about the two of them, the way a person
 * would; the small print invites what one of them saw that the other did not,
 * which is the mutual view without naming who gave it. Whatever they did get
 * out of it - something clicking, or something getting clearer by putting it
 * into words - comes out of their own answer, read afterwards (DEBRIEF_SYSTEM).
 */
export function talkAbout(how: How | null, solved: boolean | null): { lead: string; hint: string } {
  const hint =
    'What you two got into, anything one of you saw that the other didn\u2019t, anything you\u2019d do differently. Say as much as you like.';
  if (solved === false) return { lead: 'Where did you two get to with it?', hint };
  if (how === 'helped') return { lead: 'Good. Talk me through it \u2014 what did you two get into?', hint };
  if (how === 'some') return { lead: 'What got through, and what\u2019s still fuzzy?', hint };
  if (how === 'no') return { lead: 'What got in the way?', hint };
  return { lead: 'Talk me through it \u2014 how did it go?', hint };
}

/** The answers as the database holds them. See `answer_sitting` in people.sql. */
export function stored(a: Answers, partner: boolean): {
  happened: 'yes' | 'dropped' | null;
  helped: 'yes' | 'some' | 'no' | null;
  engaged: Engaged | null;
  again: boolean;
} {
  const how = a.how;
  return {
    happened: how === null ? null : how === 'dropped' ? 'dropped' : 'yes',
    helped: how === 'helped' ? 'yes' : how === 'some' ? 'some' : how === 'no' ? 'no' : null,
    // Never an answer about a person to a question that was not asked of them.
    engaged: partner && how !== 'dropped' ? a.engaged : null,
    again: partner && a.again === true,
  };
}

/* ---- the thread ---------------------------------------------------------- */

/** One message. Long enough to agree a time and say what you are stuck on. */
export const NOTE_MAX = 500;

/**
 * How long somebody knocking on a person they kept waits for an answer.
 *
 * Longer than the lobby's twenty seconds on purpose: these two chose each
 * other, the other one may be across the room from their laptop, and a knock
 * that dies in twenty seconds between people who want to talk is the product
 * getting in the way.
 */
export const KNOCK_MS = 60_000;

/** An Indian mobile, spaced or dashed or not. MIRRORED in people.sql. */
const PHONE = /(\+?91|0)?[6-9][0-9]{9}/;
const PHONE_STRIP = /[\s().-]/g;

/** An email address. MIRRORED in people.sql. */
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/i;

/** A link to a profile somewhere else. */
const SOCIAL_LINK =
  /\b(?:instagram\.com|instagr\.am|wa\.me|chat\.whatsapp\.com|t\.me|telegram\.me|snapchat\.com|discord\.gg|discord\.com\/users|linkedin\.com\/in|twitter\.com|x\.com)\b/i;

/**
 * A handle, but only next to the name of somewhere to find it.
 *
 * On its own "@something" is a Java annotation as often as it is a username -
 * `@Override` turns up in exactly the kind of code two people here paste to
 * each other - so it only counts when the message also names a place.
 */
const HANDLE = /(?:^|\s)@[a-z0-9_.]{3,}/i;
const PLATFORM = /\b(?:insta|instagram|ig|snap|snapchat|telegram|discord|twitter|whatsapp|dm me)\b/i;

/** The two patterns the table enforces, as source text, so the suite can prove they match. */
export const ENFORCED = {
  phone: PHONE.source,
  strip: PHONE_STRIP.source,
  email: EMAIL.source,
} as const;

export type Held = 'phone' | 'email' | 'handle';

/**
 * Whether a message carries a way to find somebody off this product.
 *
 * Held back, not flagged. The promise he made is that nobody here ever HAS to
 * hand over personal details to meet again, and the easiest way to keep that
 * true is for the thread to be somewhere nobody is ever asked for them - the
 * person asking included.
 */
export function heldBack(text: string): Held | null {
  if (PHONE.test(text.replace(PHONE_STRIP, ''))) return 'phone';
  if (EMAIL.test(text)) return 'email';
  if (SOCIAL_LINK.test(text)) return 'handle';
  if (HANDLE.test(text) && PLATFORM.test(text)) return 'handle';
  return null;
}

export type Sendable =
  | { ok: true; warn: boolean }
  | { ok: false; why: 'empty' | 'long' | Held | 'abuse' };

/**
 * Whether a message may go, and if not, why - one answer for the screen.
 *
 * Abuse is screened with the same `screen()` the lobby uses on a doubt, and
 * with the same two levels: some of it is a warning somebody can send past,
 * because frustration is not abuse; mostly-abuse or a slur does not go at all,
 * because there is a person on the other end who chose to keep you.
 */
export function sendable(text: string): Sendable {
  const clean = text.trim();
  if (!clean) return { ok: false, why: 'empty' };
  if (clean.length > NOTE_MAX) return { ok: false, why: 'long' };
  const held = heldBack(clean);
  if (held) return { ok: false, why: held };
  const s = screen(clean);
  if (s.level === 'mostly') return { ok: false, why: 'abuse' };
  return { ok: true, warn: s.level === 'some' };
}

/** What the screen says when a message cannot go. Short, caps, one line. */
export function whyNot(why: Exclude<Sendable, { ok: true }>['why']): string {
  switch (why) {
    case 'empty':
      return '';
    case 'long':
      return `${NOTE_MAX} CHARACTERS AT MOST.`;
    case 'phone':
    case 'email':
    case 'handle':
      return 'NO NUMBERS, EMAILS OR HANDLES — MEET HERE INSTEAD.';
    case 'abuse':
      return 'THAT WILL NOT GO TO THEM.';
  }
}
