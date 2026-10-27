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
 * somebody knows and throws away the part worth having. So it is a
 * conversation on the `/speak` surface - four questions, one at a time, each
 * answered out loud however it comes out (24 September; it was four prompts
 * over one answer before) - and a model pulls a few short lines out of all of
 * it at once, which the person reads back, edits or takes out before any of it
 * is kept.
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
 * The four things we ask, one at a time, easiest first.
 *
 * REWRITTEN 24 SEPTEMBER, his words: "there has to be some psychology in
 * asking" - the first question was which companies, and "for a first year
 * BTech student who doesn't even know what company is applying for, how can
 * you even ask him directly? And we don't even care about the company." He is
 * right twice over: Xorics was never interview prep (why-xorics-exists), and a
 * first question somebody cannot answer tells them on the first screen that
 * this place is not for them.
 *
 * So the order is the order a nervous person can answer in:
 *  1. Where you are - true of everybody, no wrong answer, nothing to prove.
 *  2. What you are learning - present tense and concrete, and "just started"
 *     is a whole answer.
 *  3. The last problem that made you stop - a STORY, never a self-rating (his
 *     rule of 14 September; it is the engine's first game, `withStory` in
 *     filing.ts). Third, once they are already talking.
 *  4. What you want to get better at - it ends on where they are going.
 * Every hint says the small answer counts, because the people who most need a
 * peer are the ones most likely to think their answer is not good enough.
 *
 * READ AS ONE, NEVER LINE BY LINE (his other note that day): people answer
 * the question before, or two at once, or come back to one. The questions
 * only pace the conversation; the reading takes all four answers together and
 * takes the meaning wherever it was said. Nothing on screen ticks a question
 * off by which box a sentence landed in.
 */
export const PROMPTS = [
  {
    key: 'now',
    ask: 'Where are you right now?',
    lit: 'right now?',
    hint: 'Your year and branch, a job, or teaching yourself. Whatever’s true is the right answer.',
    example: 'Like: “Second year, CSE. I only started coding properly this summer.”',
  },
  {
    key: 'learning',
    ask: 'What are you learning these days?',
    lit: 'learning',
    hint: 'A topic, a course, a sheet you’re working through. Just getting started? Say that.',
    example: 'Like: “Arrays and strings mostly. Just got to recursion and it’s melting my brain.”',
  },
  {
    key: 'stuck',
    ask: 'What’s the last problem that made you stop and think?',
    lit: 'stop and think?',
    hint: 'What it was, and what you did. Cracked it, took a hint, looked it up, still stuck: all of it helps.',
    example: 'Like: “A binary search one on a rotated array. Couldn’t find the pivot, so I watched a video.”',
  },
  {
    key: 'want',
    ask: 'What do you want to get better at?',
    lit: 'better at?',
    hint: 'Explaining your thinking, a topic that scares you, spotting edge cases. Anything.',
    example: 'Like: “Explaining my approach out loud without freezing up.”',
  },
] as const;

/**
 * What the reading is handed: every answer under the question it was said to,
 * so it knows what was asked - and is told plainly that the boxes do not
 * matter. Unanswered ones are left out rather than sent empty.
 */
export function asked(answers: readonly string[]): string {
  return PROMPTS.map((p, i) => ({ p, a: (answers[i] ?? '').trim() }))
    .filter(({ a }) => a)
    .map(({ p, a }) => `Asked: ${p.ask}\nThey said: ${a}`)
    .join('\n\n');
}

/** Their own words and nothing of ours: what quotes are checked against. */
export function joined(answers: readonly string[]): string {
  return answers
    .map((a) => a.trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * ASKED BY XORICS, IN ITS FIRST CONVERSATION, SINCE 27 OCTOBER. His words,
 * recalling the demo: the sign-up layers were "making user too hard" to get
 * in, and the platform he holds it to "just doesn't ask for anything" - right
 * after sign-up a ready voice gives a warm welcome and asks a few basic
 * questions. Getting to know people is still mandatory ("I can't really say we
 * can neglect it"), so it is not dropped: four screens and a review became
 * three crisp questions Xorics asks out loud, one at a time, at the start of
 * the first conversation (live-talk.ts, `helloText`). The fourth - what you
 * want to get better at - is not asked; it comes out of what they talk about.
 * The reading takes all four parts wherever they turn up.
 */
export const ASKED_ALOUD = ['now', 'learning', 'stuck'] as const satisfies readonly Part[];

/**
 * THE WORDS XORICS SAYS, 27 OCTOBER, his correction the same day: the first
 * version handed it the screen's question, "Where are you right now?", and it
 * said exactly that - "What kind of shit is that, man?... What does that even
 * mean? I told you to ask some meaningful questions." On a screen the hint
 * under it did the explaining; spoken bare, it means nothing. So each one is
 * concrete enough to answer at once, and says what it is about.
 */
export const SPOKEN: Record<(typeof ASKED_ALOUD)[number], string> = {
  now: 'Are you in college or working? If you’re in college, which year and branch?',
  learning: 'What are you learning these days? DSA, development, a college subject - anything counts.',
  stuck: 'What’s a problem you got stuck on recently, and what did you do about it?',
};

/** The questions Xorics asks, in its words. */
export function askedAloud(): string[] {
  return ASKED_ALOUD.map((k) => SPOKEN[k]);
}

/** A conversation's line, as far as an introduction cares. */
type Spoken = { who: 'you' | 'xo'; text: string };

/** What they said in a conversation, and nothing of Xorics': what quotes are checked against. */
export function talkSaid(lines: readonly Spoken[]): string {
  return joined(lines.filter((l) => l.who === 'you').map((l) => l.text));
}

/** The conversation as the reading sees it: who said what, so it knows what was asked. */
export function talkShown(lines: readonly Spoken[]): string {
  return lines
    .map((l) => `${l.who === 'you' ? 'They said' : 'Xorics said'}: ${l.text.trim()}`)
    .filter((l) => !l.endsWith(': '))
    .join('\n');
}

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
      .replace(/[.]+$/, '')
      // A line starts like one - "Second year CSE", not "second year CSE" -
      // but only on a real word: "dp is scary" must not become "Dp".
      .replace(/^([a-z])(?=[a-z]{2,}[\s,;:])/, (letter: string) => letter.toUpperCase());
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

/**
 * Whether a line's quote is worth showing under it. A quote that only says
 * the line again, word for word, is the same sentence twice on a screen he
 * called cluttered; one that shows how they actually put it is the receipt.
 */
export function quoteAdds(line: string, quote: string | undefined): boolean {
  if (!quote) return false;
  const bag = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !FILLER.has(w));
  const a = bag(line);
  const b = bag(quote);
  if (a.length === 0 || b.length === 0) return true;
  const inQuote = new Set(b);
  const shared = a.filter((w) => inQuote.has(w)).length;
  // Nearly every word of the line is in the quote, and the quote says little else.
  return !(shared / a.length >= 0.8 && b.length <= a.length * 1.4 + 1);
}

const FILLER = new Set(['the', 'and', 'but', 'just', 'like', 'uh', 'um', 'really', 'honestly', 'basically', 'wants', 'want', 'get']);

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
