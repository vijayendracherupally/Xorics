/**
 * Who somebody is, here - asked once, at sign-up.
 *
 * His rule, 12 September 2026: "even at the sign up, we gotta ask him who
 * exactly is the user to this platform" - what he is preparing for, what he
 * has been doing, how he tackles a problem, what he wants. Until then the
 * product met people only through the one doubt they brought each time, and
 * the record had a source called `signup` that nothing had ever written.
 *
 * NOT A FORM. He rejected topic and level dropdowns outright (see
 * `matching-is-not-tags` in memory): a form collects the tidy half of what
 * somebody knows and throws away the part worth having. So it is the same
 * surface as `/speak` - four prompts on the screen, one answer said however it
 * comes out - and a model pulls a few short lines out of it, which the person
 * reads back, edits or takes out before any of it is kept.
 *
 * WHAT THE LINES MAY BE. Things they told us, in their words, tidied only
 * enough to read: "Amazon SDE interviews in about six weeks", "around 150
 * problems, mostly arrays". Never a judgement about them - the same regex that
 * guards every other reading guards this one, and a line that fails it is
 * dropped whole rather than softened.
 *
 * Pure, so `check-intro.ts` can hold it to that. The model call is in
 * `reader.ts` (`introIt`) and only hands its raw reply to `cleanIntro`.
 */

import { quoted } from './reading.ts';

/**
 * The four things we ask, in the order a person would say them.
 *
 * ABOUT CODING, SINCE 14 SEPTEMBER. They were "what you are preparing for",
 * "where you are with it", "what you do when you get stuck" - plain enough
 * that somebody could talk about anything, and his words were exactly that.
 * They are grounded in interview prep now, on this screen only.
 * And the third asks for a STORY rather than a habit: the last problem that
 * really stumped them and what they did. That one answer is the engine's first
 * game (`withStory` in filing.ts) - his rule is never to ask anybody how good
 * they are or what their strong areas are, and this never does.
 */
export const PROMPTS = [
  { key: 'goal', say: 'Which companies or roles, and when' },
  { key: 'where', say: 'How far your DSA prep has got' },
  { key: 'stuck', say: 'The last problem that really stumped you, and what you did' },
  { key: 'want', say: 'What you want to get better at' },
] as const;

export type Part = (typeof PROMPTS)[number]['key'];

const PARTS = new Set<string>(PROMPTS.map((p) => p.key));

export type Line = {
  text: string;
  /** Their own clause, checked against what they said. Never a paraphrase. */
  quote?: string;
  /** Which of the four prompts it answers, when the model could tell. */
  part?: Part;
};

export type Introduced = {
  lines: Line[];
  /** Which prompts they have answered, so the screen can show what is left. */
  covered: Part[];
};

/** Before this many words there is nothing to read and the way on stays shut. */
export const INTRO_AT_LEAST = 8;

/** A handful. More than this is us summarising them back at length. */
export const MAX_LINES = 5;

/** A line is a line. Anything longer is a paragraph we wrote about somebody. */
export const LINE_MAX = 140;

/** The same rule `server/check-reading.ts` enforces, and `reader.ts` applies. */
const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;

export const NOTHING_READ: Introduced = { lines: [], covered: [] };

/**
 * What a model's reply is allowed to become.
 *
 * Generous about the shape - every field may be missing or null, because a
 * strict schema once threw away a good read over an empty `detail` - and strict
 * about what is said: no verdicts, no duplicates, no quotation they did not say.
 */
export function cleanIntro(reply: unknown, transcript: string): Introduced {
  const r = (reply && typeof reply === 'object' ? reply : {}) as {
    lines?: unknown;
    covered?: unknown;
  };

  const lines: Line[] = [];
  for (const raw of Array.isArray(r.lines) ? r.lines : []) {
    if (!raw || typeof raw !== 'object') continue;
    const o = raw as { text?: unknown; quote?: unknown; part?: unknown };
    const text = String(o.text ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[.]+$/, '');
    if (!text || text.length > LINE_MAX) continue;
    if (VERDICT.test(text)) continue;
    if (lines.some((l) => sameThing(l.text, text))) continue;

    const part = typeof o.part === 'string' && PARTS.has(o.part) ? (o.part as Part) : undefined;
    const quote = quoted(String(o.quote ?? ''), transcript);
    lines.push({ text, ...(quote ? { quote } : {}), ...(part ? { part } : {}) });
    if (lines.length === MAX_LINES) break;
  }

  const covered = new Set<Part>();
  for (const c of Array.isArray(r.covered) ? r.covered : []) {
    if (typeof c === 'string' && PARTS.has(c)) covered.add(c as Part);
  }
  // A line that answers a prompt answers it, whatever the list said.
  for (const l of lines) if (l.part) covered.add(l.part);

  return { lines, covered: PROMPTS.map((p) => p.key).filter((k) => covered.has(k)) };
}

/** The prompts nobody has answered yet, in the order they are asked. */
export function notYet(covered: Part[]): (typeof PROMPTS)[number][] {
  return PROMPTS.filter((p) => !covered.includes(p.key));
}

/** Whether one line is just another again, however it was punctuated. */
function sameThing(a: string, b: string): boolean {
  const bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const [x, y] = [bare(a), bare(b)];
  return x === y || x.includes(y) || y.includes(x);
}
