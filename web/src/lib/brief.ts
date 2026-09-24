/**
 * The problem, as their partner will read it.
 *
 * WHY THIS EXISTS. His words, 19 September: somebody speaks a doubt from "a
 * different platform... not a standard question at all", describes the problem,
 * how they went at it and where it fails - and the model has to be intelligent
 * enough to see that this IS a problem, summarise it, and before the room say
 * "achha, this is the problem", so that "the opposite person should really
 * understand what exactly this user is trying to say".
 *
 * What a partner had before this: a six-to-twelve-word title and a rough
 * transcription of somebody talking for a minute. Enough for a known problem
 * ("coin change, why the memo works") and nothing like enough for one from a
 * class assignment, a contest, or their own project - which is exactly the doubt
 * nobody can search for, and the one a live person is most for.
 *
 * So the intake read also rebuilds the problem: what is given, what is asked,
 * the constraints they mentioned, what they tried, where it breaks. It is shown
 * to them first, on the read-back, where they can fix any of it - and only what
 * they let stand goes on to the lobby card, the door and the room.
 *
 * THE RULES, and why each one:
 *  - It is about the PROBLEM, never the person. A stranger reads this before a
 *    word is said, which makes a verdict here worse than one on their own
 *    record. Second person ("you clearly don't understand") and third ("they
 *    can't see") are both dropped - `judges` from answer.ts plus `THEM` here.
 *    "You are given an array" is how problems are written and it stays.
 *  - Nothing is invented. A constraint or an example they did not give is not
 *    filled in; it goes in `missing`, which only THEY see ("a partner will
 *    want to know the range of n"), so they can add it before it goes.
 *  - `known` (the problem's usual name) only when the model is certain. A wrong
 *    name sends the partner down the wrong road, so the screens mark it a guess.
 *
 * Pure. `check-brief.ts` pins it.
 */

import { judges } from './answer.ts';
import { doubtHeld, fitToShow, mostlyMash } from './moderation.ts';

export type Brief = {
  /** The problem itself: given, asked, the constraints and example they said. */
  problem: string;
  /** What they already tried. Empty when they did not say. */
  tried: string;
  /** Exactly where it breaks. Empty when they did not say. */
  stuck: string;
  /** Its usual name, only when the model was certain. A guess, marked as one. */
  known: string;
  /**
   * What a partner would have to ask before starting, which they did not say.
   * FOR THEM ONLY: it never travels - `outgoing` drops it.
   */
  missing: string[];
};

/** Longest each part may be. A problem is a paragraph at most, never a page. */
export const LIMITS = { problem: 600, line: 240, known: 60, missing: 90 } as const;

/** At most this many things a partner would ask. More is a questionnaire. */
export const MAX_MISSING = 2;

/** Below this it is a title, not a problem, and the card already has one. */
export const PROBLEM_WORDS = 6;

/** The reading's own rule, `check-reading.ts`: no verdict about a person. */
const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;

/**
 * The same verdict, said about them to somebody else - which is exactly who
 * reads a brief. Narrow on purpose, like `judges`: "she has n coins" in a
 * problem statement is a problem, "they clearly don't understand" is a verdict.
 */
const THEM = new RegExp(
  [
    String.raw`\b(?:they|he|she|the (?:user|student|person|asker|candidate))(?:'re| are| is| was| were| seem| seems| sound| sounds)\s+(?:not|clearly|obviously|probably|just|still|a beginner|new to|bad|weak|slow|confused|lost|missing|lacking|struggling|overthinking|overcomplicating|unsure|unable)\b`,
    String.raw`\b(?:they|he|she|the (?:user|student|person|asker|candidate))\s+(?:never|always|clearly|obviously|probably|evidently|lacks?|struggles?)\b`,
    String.raw`\b(?:they|he|she|the (?:user|student|person|asker|candidate))\s+(?:don't|do not|doesn't|does not|didn't|did not|haven't|have not|hasn't|has not|can't|cannot)\s+(?:know|understand|get|grasp|remember|see)\b`,
  ].join('|'),
  'i',
);

/** Whether a line says something about the person rather than the problem. */
export function aboutThePerson(text: string, strict = false): boolean {
  if (judges(text) || THEM.test(text)) return true;
  // The short lines are ours, not the problem's wording, so the reading's
  // stricter rule holds there: no "you have" of any kind.
  return strict && VERDICT.test(text);
}

function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Cut at the last sentence that fits, else at a word - never inside one. A
 * hard cut once put "last seen index of chara" on a screen (answer.ts).
 */
export function cut(text: string, most: number): string {
  if (text.length <= most) return text;
  const head = text.slice(0, most);
  const stop = Math.max(head.lastIndexOf('. '), head.lastIndexOf('? '), head.lastIndexOf('! '));
  if (stop > most * 0.5) return head.slice(0, stop + 1);
  const space = head.lastIndexOf(' ');
  return `${(space > most * 0.5 ? head.slice(0, space) : head).replace(/[,;:\s]+$/, '')}…`;
}

function flat(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

/**
 * A capital at the start of each sentence - models drop them. Only on a real
 * word: "n is up to 10^5" starts with a variable, and N is a different one.
 */
function sentences(text: string): string {
  return text.replace(
    /(^|[.?!]\s+)([a-z])(?=[a-z]{2,}[\s,;:])/g,
    (_, before: string, letter: string) => before + letter.toUpperCase(),
  );
}

/** One of the short lines: no full stop, nothing about the person. */
function line(value: unknown, most: number): string {
  const text = flat(value).replace(/[.]+$/, '');
  if (!text || aboutThePerson(text, true)) return '';
  return cut(text, most);
}

/** Whether one of these is only the other again, however it was punctuated. */
function same(a: string, b: string): boolean {
  const bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const [x, y] = [bare(a), bare(b)];
  return Boolean(x) && (x === y || y.includes(x));
}

/**
 * What a model handed back, made safe to put in front of the person and then a
 * stranger. Generous about the shape, strict about the content - the same
 * bargain as `clean` in reader.ts. Null when there is no problem worth stating.
 */
export function cleanBrief(raw: unknown): Brief | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const whole = sentences(flat(r.problem));
  if (!whole || aboutThePerson(whole)) return null;
  const problem = cut(whole, LIMITS.problem);
  if (words(problem) < PROBLEM_WORDS) return null;

  // It sits under TRIED, so "tried every start" says it twice.
  const tried = line(r.tried, LIMITS.line).replace(/^(?:i |they )?tried (?!to )/i, '');
  const stuck = line(r.stuck, LIMITS.line);
  const name = line(r.known, LIMITS.known);
  // A name is a few words. Anything longer is a description of the problem.
  const known = name && words(name) <= 8 && !name.endsWith('…') ? name : '';

  const missing: string[] = [];
  if (Array.isArray(r.missing)) {
    for (const m of r.missing) {
      const ask = line(m, LIMITS.missing);
      if (!ask || missing.some((x) => same(x, ask))) continue;
      missing.push(ask);
      if (missing.length === MAX_MISSING) break;
    }
  }

  return {
    problem,
    // A line that only says the problem again adds nothing and costs a row.
    tried: same(tried, problem) ? '' : tried,
    stuck: same(stuck, problem) || same(stuck, tried) ? '' : stuck,
    known,
    missing,
  };
}

/** What goes to anybody else: never the list of what they left out. */
export function outgoing(brief: Brief | null): Brief | null {
  return brief ? { ...brief, missing: [] } : null;
}

/**
 * A brief that arrived from another browser - presence, a knock, the room's
 * data channel. The far end is a stranger's browser, so it goes through the
 * same cleaning a model's reply does, and nothing they left out comes with it.
 */
export function received(value: unknown): Brief | null {
  return outgoing(cleanBrief(value));
}

export type Part = 'problem' | 'tried' | 'stuck';

/**
 * What they are typing, exactly as typed - only held to the length.
 *
 * THE SPACE BAR DID NOTHING HERE, his report of 24 September: every keystroke
 * went through `edited`, which trims, so the space that starts the next word
 * was taken off the moment it was typed and nobody could get past the end of
 * a word (or put a full stop at the end of TRIED). Tidying is for when they
 * have finished - `tidied`, on Done and on the way to the lobby.
 */
export function typing(brief: Brief, part: Part, text: string): Brief {
  const most = part === 'problem' ? LIMITS.problem : LIMITS.line;
  return { ...brief, [part]: text.slice(0, most) };
}

/** Their correction to one part, tidied. Theirs, so it is not held to the model's filter. */
export function edited(brief: Brief, part: Part, text: string): Brief {
  const most = part === 'problem' ? LIMITS.problem : LIMITS.line;
  const value = text.replace(/\s+/g, ' ').trim().slice(0, most);
  return { ...brief, [part]: part === 'problem' ? value : value.replace(/[.]+$/, '') };
}

/** Every part tidied once they are done typing. */
export function tidied(brief: Brief): Brief {
  return (['problem', 'tried', 'stuck'] as const).reduce((b, part) => edited(b, part, b[part]), brief);
}

/** Whether the person has left enough of a problem to send. */
export function stands(brief: Brief | null): brief is Brief {
  return Boolean(brief) && words(brief!.problem) >= PROBLEM_WORDS;
}

/**
 * Why their own edit cannot go to a stranger yet, if it cannot. The same three
 * screens a doubt passes on /speak: abuse, a number or handle, and a hand on
 * the keyboard. Null means it can go.
 */
export function briefHeld(brief: Brief): 'abuse' | 'contact' | 'mash' | null {
  const parts = [brief.problem, brief.tried, brief.stuck].filter(Boolean);
  if (parts.some((p) => !fitToShow(p))) return 'abuse';
  if (parts.some((p) => doubtHeld(p) !== null)) return 'contact';
  if (mostlyMash(brief.problem)) return 'mash';
  return null;
}

/** Whether a brief from somebody else may be shown at all. */
export function showable(brief: Brief | null): boolean {
  if (!brief) return false;
  return [brief.problem, brief.tried, brief.stuck, brief.known].every((p) => !p || fitToShow(p));
}

/* ---- in the doubts table ------------------------------------------------- */

/**
 * THE BRIEF RIDES IN THE `notices` COLUMN, one marked entry per part, for the
 * reason the asks do (doubts.ts): a new column would be one more SQL file to
 * run before anybody could see one. One entry per part rather than one object,
 * because moderation.sql screens each entry's `text` - so every part a stranger
 * reads passes the database's own floor with no change to the database.
 */
export type StoredPart = { text: string; brief: 'problem' | 'tried' | 'stuck' | 'known'; confident: true };

export function toStored(brief: Brief | null): StoredPart[] {
  const b = outgoing(brief);
  if (!b) return [];
  return (['problem', 'tried', 'stuck', 'known'] as const)
    .filter((k) => b[k])
    .map((k) => ({ text: b[k], brief: k, confident: true as const }));
}

export function fromStored(list: unknown[]): Brief | null {
  const part = (k: StoredPart['brief']) => {
    const hit = list.find(
      (n): n is StoredPart =>
        typeof n === 'object' && n !== null && (n as StoredPart).brief === k && typeof (n as StoredPart).text === 'string',
    );
    return hit ? hit.text : '';
  };
  return received({ problem: part('problem'), tried: part('tried'), stuck: part('stuck'), known: part('known') });
}

/** Whether a stored entry is part of a brief rather than a notice. */
export function isBriefPart(n: unknown): boolean {
  return typeof n === 'object' && n !== null && typeof (n as StoredPart).brief === 'string';
}

/** One string that changes whenever what a partner reads changes. */
export function briefKey(brief: Brief | null): string {
  const b = outgoing(brief);
  return b ? [b.problem, b.tried, b.stuck, b.known].join('') : '';
}
