/**
 * The two things Xorics offers a doubt a room did not solve, besides putting
 * it back up (18 September; see follow.ts for the promise).
 *
 * THE LADDER - a worked answer given one rung at a time: a NUDGE (where to
 * look, nothing given away), the APPROACH (the idea, step by step, in words),
 * then the SOLUTION (the explanation, the code, what it costs). Each rung is
 * one press, so somebody can stop the moment it clicks - his pick, over the
 * whole answer at once, because the point of this product is that people get
 * there themselves. One model call brings all three; the screen reveals them.
 *
 * WHAT TO LEARN FIRST - the reality check. What the doubt builds on, whether
 * it looks like one of those is the real wall, and for each: why this doubt
 * needs it, the idea in a few sentences, and one small problem to try first.
 * His pick: shown only when a model sees a gap, and phrased about the PROBLEM,
 * never the person - "this one builds on recursion", never "you don't know
 * recursion". With `gap: false` nothing is offered at all.
 *
 * THE HUMILITY RULE, ADJUSTED FOR TEACHING. The reading's filter drops any
 * line with "you have" in it, which is right for a note about a person and
 * wrong for an explanation, where "you have to move the left pointer" is just
 * how people explain. So the answer is held to a narrower rule: a sentence
 * that JUDGES the person - their ability, what they know, what they always or
 * never do - is dropped; a sentence that tells them what to do stays. The
 * prompt asks for no judgement at all; this makes it a guarantee.
 *
 * Pure. `check-answer.ts` pins it.
 */

export type Ladder = {
  /** Where to look, without giving it away. One or two sentences. */
  nudge: string;
  /** The idea, as steps in words. No code. */
  approach: string[];
  solution: {
    /** Why it works, in plain words. */
    explain: string;
    /** The code, in the language they used - Python when they named none. */
    code: string;
    language: string;
    /** Time and space, the way people say them: "O(n) time, O(1) space". */
    cost: string;
  };
};

export type FirstStep = {
  /** What it builds on, named the way a textbook would: "Recursion". */
  topic: string;
  /** Why THIS doubt needs it. About the problem, never the person. */
  why: string;
  /** The idea itself, in a few sentences. */
  idea: string;
  /** One small, well-known problem to try first. */
  tryThis: string;
};

export type First = {
  /** Whether one of these looks like the real wall. */
  gap: boolean;
  /** What it builds on, most basic first. */
  on: string[];
  steps: FirstStep[];
};

export const RUNGS = ['nudge', 'approach', 'solution'] as const;
export type Rung = (typeof RUNGS)[number];

/** The rung after this one, or null at the top. Null in, the first rung out. */
export function nextRung(at: Rung | null): Rung | null {
  if (at === null) return RUNGS[0];
  const i = RUNGS.indexOf(at);
  return i >= 0 && i < RUNGS.length - 1 ? RUNGS[i + 1] : null;
}

/** Whether this rung is showing, given how far somebody has climbed. */
export function showing(rung: Rung, reached: Rung | null): boolean {
  return reached !== null && RUNGS.indexOf(rung) <= RUNGS.indexOf(reached);
}

/**
 * A sentence that judges the person rather than explaining the problem.
 *
 * Deliberately narrow. "You have to sort it first" is teaching and stays;
 * "you clearly don't understand recursion" is a verdict and goes. The list is
 * what a tutor says ABOUT somebody: what they are, what they lack, what they
 * always or never do, and the praise that is the same verdict turned round.
 */
const JUDGES = new RegExp(
  [
    String.raw`\byou(?:'re| are| were| seem| sound)\s+(?:not|clearly|obviously|probably|just|still|a beginner|new to|bad|weak|slow|confused|lost|missing|lacking|struggling|overthinking|overcomplicating|good|great|smart|close)\b`,
    String.raw`\byou\s+(?:never|always)\b`,
    String.raw`\byou\s+(?:clearly|obviously|probably|evidently)\b`,
    String.raw`\byou\s+(?:don't|do not|didn't|did not|haven't|have not|can't|cannot)\s+(?:know|understand|get|grasp|remember|see)\b`,
    String.raw`\b(?:your|the)\s+(?:basics|fundamentals)\s+(?:are|is|need)\b`,
    String.raw`\b(?:easy|simple|trivial|basic)\s+(?:for|to)\s+(?:anyone|everyone|most people)\b`,
  ].join('|'),
  'i',
);

/** Split into sentences, keeping each one's own punctuation. */
function sentences(text: string): string[] {
  return text.match(/[^.!?]+(?:[.!?]+|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
}

/** The text with every judging sentence taken out. Teaching stays. */
export function unjudged(text: string): string {
  return sentences(text)
    .filter((s) => !JUDGES.test(s))
    .join(' ')
    .trim();
}

export function judges(text: string): boolean {
  return JUDGES.test(text);
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * A topic as a name somebody can read: no brackets, no trailing full stop, and
 * never cut in the middle of a word. Models write "Sliding window (two-pointer
 * technique)" however firmly they are asked for two to four words, and a hard
 * cut at the length limit once put "last seen index of chara" on a screen.
 */
export function topicName(raw: string): string {
  let t = raw
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.:;,]+$/, '');
  if (t.length > 48) {
    const cut = t.slice(0, 48);
    const space = cut.lastIndexOf(' ');
    t = (space > 12 ? cut.slice(0, space) : cut).replace(/[\s,;:\-–—]+$/, '');
  }
  // A name starts with a capital, as a textbook would set it. Models send
  // "function calls" as often as "Function calls".
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const LITTLE = new Set(['the', 'of', 'and', 'or', 'for', 'a', 'an', 'in', 'on', 'to', 'with', 'using', 'how', 'why']);

/** The words that carry a topic's name, roughly singular, so "maps" meets "map". */
function core(text: string): string[] {
  return topicName(text)
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length >= 3 && !LITTLE.has(w))
    .map((w) => w.replace(/ies$/, 'y').replace(/(?<!s)s$/, ''));
}

/**
 * Whether two topic names are the same thing, or one is a part of the other -
 * "Sliding window" and "Complexity of sliding-window solutions" are. Used to
 * keep the doubt itself out of what to learn first: FOUND 18 SEPTEMBER on a
 * real model, which told somebody asking how a sliding window's left end moves
 * that the thing to learn first was sliding window.
 */
export function sameTopic(a: string, b: string): boolean {
  const x = core(a);
  const y = core(b);
  if (x.length === 0 || y.length === 0) return false;
  const [small, big] = x.length <= y.length ? [x, new Set(y)] : [y, new Set(x)];
  return small.every((w) => big.has(w));
}

/**
 * A ladder that can be shown, or null. Every rung has to be there: a ladder
 * with a missing step is the one thing worse than no ladder, because somebody
 * climbs to it and finds nothing.
 */
export function cleanLadder(raw: unknown): Ladder | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { nudge?: unknown; approach?: unknown; solution?: unknown };
  const nudge = unjudged(str(r.nudge, 600));
  const approach = (Array.isArray(r.approach) ? r.approach : [])
    .map((s) => unjudged(str(s, 500)))
    .filter(Boolean)
    .slice(0, 8);
  const s = (r.solution && typeof r.solution === 'object' ? r.solution : {}) as Record<string, unknown>;
  const explain = unjudged(str(s.explain, 2400));
  // Code is code: never filtered by sentence, only bounded.
  const code = typeof s.code === 'string' ? s.code.replace(/\s+$/, '').slice(0, 8000) : '';
  const language = str(s.language, 24).toLowerCase() || 'python';
  const cost = unjudged(str(s.cost, 160));
  if (!nudge || approach.length === 0 || !explain || !code) return null;
  return { nudge, approach, solution: { explain, code, language, cost } };
}

/**
 * What to learn first, or null when the reply is unusable. `gap: false` with
 * nothing in it is a real answer - nothing to learn first - and is kept.
 */
export function cleanFirst(raw: unknown): First | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { about?: unknown; gap?: unknown; steps?: unknown };
  // What the doubt itself is about. Never something to learn first.
  const about = str(r.about, 120);
  const steps: FirstStep[] = (Array.isArray(r.steps) ? r.steps : [])
    .map((s) => {
      const o = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
      return {
        topic: topicName(str(o.topic, 200)),
        why: unjudged(str(o.why, 400)),
        idea: unjudged(str(o.idea, 900)),
        tryThis: unjudged(str(o.tryThis ?? o.try, 160)),
      };
    })
    .filter((s) => s.topic && s.idea && !(about && sameTopic(s.topic, about)))
    .slice(0, 3);
  const on = steps.map((s) => s.topic);
  // A gap nobody can name is not something anybody can act on.
  const gap = r.gap === true && steps.length > 0;
  return { gap, on: gap ? on : [], steps: gap ? steps : [] };
}
