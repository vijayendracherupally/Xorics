/**
 * Reading what somebody said.
 *
 * Pure functions over a transcript, so every browser and every test gets the
 * same answer and none of it needs a network. Two outputs:
 *
 *   weigh()  - the transcript with each word marked for how much it mattered.
 *              This is the whole visualisation of the voice. There is no
 *              waveform in this product; the words ARE the meter, and watching
 *              your own sentence get distilled is the thing that tells you the
 *              system is listening rather than recording.
 *
 *   notice() - the handful of things we think we picked up that the person did
 *              not actually say. This is the margin, and it is the only place
 *              the system is allowed to add anything.
 *
 * A rule that governs every string in this file: we NOTICE, we do not FIND.
 * "reads like an explanation gap" is honest at this level of evidence.
 * "You have an explanation gap" is a verdict dressed as a fact, from one
 * sentence, and being confidently wrong about a person is the only thing here
 * that would actually break the promise.
 *
 * This is a heuristic and it will be wrong. That is survivable only because
 * everything it produces is shown back for correction before it is used. When
 * a model replaces the matching below, the shape of what comes out should not
 * change - and neither should the humility of the wording.
 */

export type Weight = 'drop' | 'soft' | 'kept' | 'key';

export type Token = {
  text: string;
  weight: Weight;
  /** True for whitespace and punctuation, which never carry weight of their own. */
  gap: boolean;
};

export type Notice = {
  text: string;
  /** Where it came from, in the person's own terms. Empty when it is obvious. */
  detail?: string;
  /**
   * The two or three words inside `text` that carry it, so a screen setting
   * this large knows where the accent goes. Only a model fills this in - the
   * word list below writes fixed strings, and the screen keeps a map for those.
   */
  stress?: string;
  /** The one thing we think is actually blocking them. At most one per reading. */
  wall?: boolean;
  /**
   * The clause this came out of, copied character for character from what they
   * said. Never a paraphrase - it is checked against the transcript and dropped
   * if it is not literally in there.
   *
   * This is the strongest form of the record's first rule. "We noticed it three
   * times and you let it stand" is a receipt somebody has to take on trust;
   * their own sentence back, with the date, is a receipt they can argue with.
   * It is also the only thing that makes the assessment invite honest - three
   * dates and three of their own sentences is evidence, and "you have hit the
   * same wall three times" without them is an assertion.
   */
  quote?: string;
  /**
   * False when we are guessing from a single phrase. The interface must offer a
   * way to say no to anything marked false, in the same weight as the way to
   * say yes.
   */
  confident: boolean;
};

export type Reading = {
  tokens: Token[];
  notices: Notice[];
};

/* ---- what we listen for ------------------------------------------------ */

type Phrase = {
  /** Lowercase, matched on word boundaries. */
  match: string[];
  weight: Weight;
};

/** Named problems. Recognising one lets us say the shape without being told. */
const PROBLEMS: { match: string[]; shape: string }[] = [
  { match: ['coin change'], shape: 'unbounded knapsack' },
  { match: ['house robber'], shape: 'linear dp, two cases per step' },
  { match: ['longest increasing subsequence', 'lis'], shape: 'dp over prefixes' },
  { match: ['two sum'], shape: 'hashing, one pass' },
  { match: ['sliding window'], shape: 'window with a moving left edge' },
  { match: ['knapsack'], shape: 'dp over items and capacity' },
  { match: ['n queens', 'sudoku solver'], shape: 'backtracking' },
  { match: ['dijkstra', 'shortest path'], shape: 'weighted graph search' },
  { match: ['topological sort', 'course schedule'], shape: 'ordering a dag' },
  { match: ['binary search'], shape: 'halving an ordered space' },
];

/** Words that name a technique. Kept, because they say how the person thinks. */
const TECHNIQUES = [
  'recursion',
  'recursive',
  'memoise',
  'memoize',
  'memoised',
  'memoized',
  'memoisation',
  'memoization',
  'dp',
  'dynamic programming',
  'table',
  'tabulation',
  'bottom up',
  'top down',
  'hashmap',
  'hash map',
  'dictionary',
  'two pointer',
  'two pointers',
  'bfs',
  'dfs',
  'greedy',
  'backtracking',
  'sorting',
  'heap',
  'stack',
  'queue',
  'trie',
  'graph',
  'graphs',
  'tree',
  'array',
  'arrays',
  'string',
  'strings',
];

/** How far they got. Softer than a technique - it is context, not thinking. */
const PROGRESS = [
  'works',
  'working',
  'passes',
  'passed',
  'times out',
  'timing out',
  'tle',
  'too slow',
  'wrong answer',
  'failing',
  'fails',
  'brute force',
  'edge case',
  'edge cases',
];

/**
 * Where somebody is stuck. These are the highest-value words in the whole
 * transcript and the reason the product exists, so they carry the accent.
 */
const WALLS = [
  "don't get",
  'dont get',
  "don't understand",
  'dont understand',
  "don't know",
  'dont know',
  "can't",
  'cant',
  'cannot',
  'no idea',
  'not sure',
  'unsure',
  'confused',
  'stuck',
  'go blank',
  'goes blank',
  'went blank',
  'freeze',
  'freezes',
  'froze',
  'struggle',
  'struggling',
  'never know',
  'not able to',
  'why',
];

const ALL_PHRASES: Phrase[] = [
  ...WALLS.map((m) => ({ match: [m], weight: 'key' as const })),
  ...TECHNIQUES.map((m) => ({ match: [m], weight: 'kept' as const })),
  ...PROBLEMS.flatMap((p) => p.match.map((m) => ({ match: [m], weight: 'kept' as const }))),
  ...PROGRESS.map((m) => ({ match: [m], weight: 'soft' as const })),
];

const RANK: Record<Weight, number> = { drop: 0, soft: 1, kept: 2, key: 3 };

/* ---- finding phrases --------------------------------------------------- */

type Span = { start: number; end: number; weight: Weight };

/**
 * Every occurrence of `needle` in `haystack` that sits on word boundaries, so
 * "cant" does not light up inside "cantilever" and "why" does not light up
 * inside "anywhere".
 */
function spansOf(haystack: string, needle: string): { start: number; end: number }[] {
  const found: { start: number; end: number }[] = [];
  if (!needle) return found;

  let from = 0;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) return found;

    const before = at === 0 ? ' ' : haystack[at - 1];
    const afterIndex = at + needle.length;
    const after = afterIndex >= haystack.length ? ' ' : haystack[afterIndex];

    if (!isWordChar(before) && !isWordChar(after)) {
      found.push({ start: at, end: afterIndex });
    }
    from = at + 1;
  }
}

function isWordChar(ch: string): boolean {
  return /[a-z0-9]/i.test(ch);
}

/** The heaviest weight claimed over a character position. */
function weightAt(spans: Span[], start: number, end: number): Weight {
  let best: Weight = 'drop';
  for (const span of spans) {
    if (start < span.end && end > span.start && RANK[span.weight] > RANK[best]) {
      best = span.weight;
    }
  }
  return best;
}

/* ---- the two outputs --------------------------------------------------- */

/**
 * Split a transcript into tokens, each marked with how much it mattered.
 *
 * The default is `drop`, not `soft`. Most of what anybody says is scaffolding,
 * and a screen where everything is lit is a screen where nothing is. Only
 * vocabulary we actually recognise earns its colour back.
 */
export function weigh(transcript: string): Token[] {
  if (!transcript) return [];

  const lower = transcript.toLowerCase();
  const spans: Span[] = [];
  for (const phrase of ALL_PHRASES) {
    for (const needle of phrase.match) {
      for (const at of spansOf(lower, needle)) {
        spans.push({ ...at, weight: phrase.weight });
      }
    }
  }

  const tokens: Token[] = [];
  // Split on word boundaries while keeping the separators, so punctuation and
  // spacing survive into the render and the sentence still reads as a sentence.
  const parts = transcript.split(/([A-Za-z0-9']+)/);
  let cursor = 0;

  for (const part of parts) {
    if (!part) continue;
    const start = cursor;
    cursor += part.length;
    const word = /[A-Za-z0-9]/.test(part);
    tokens.push({
      text: part,
      gap: !word,
      weight: word ? weightAt(spans, start, cursor) : 'drop',
    });
  }

  return tokens;
}

/**
 * A quotation, only if it is one.
 *
 * A model asked for the clause a noticing came out of will paraphrase by
 * reflex, and a sentence somebody never said, sitting on their own record in
 * quotation marks with a date on it, is the worst thing this product could
 * print. So nothing is taken on trust: a candidate is returned only if it is
 * literally in the transcript.
 *
 * Compared with whitespace and punctuation flattened, because a transcript
 * arrives with commas a model will not reproduce exactly, and then returned in
 * the transcript's own characters rather than the model's - so what appears on
 * the record is what the person actually said, down to the punctuation, not a
 * cleaned-up version of it.
 */
export function quoted(candidate: string, transcript: string): string | undefined {
  const wanted = candidate.trim();
  if (!wanted || !transcript) return undefined;
  // Four words is the floor. Two words is not evidence, it is a keyword.
  if (wanted.split(/\s+/).filter(Boolean).length < 4) return undefined;

  const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const hay = flat(transcript);
  const needle = flat(wanted);
  if (!needle || !hay.includes(needle)) return undefined;

  // Walk the transcript accumulating the same flattened text, so the slice
  // handed back is the person's own characters.
  const words = needle.split(' ').length;
  const tokens = [...transcript.matchAll(/[A-Za-z0-9]+/g)];
  for (let i = 0; i + words <= tokens.length; i += 1) {
    const from = tokens[i].index ?? 0;
    const last = tokens[i + words - 1];
    const to = (last.index ?? 0) + last[0].length;
    if (flat(transcript.slice(from, to)) === needle) return transcript.slice(from, to);
  }
  return undefined;
}

/**
 * The problems and techniques this text actually names, in the order they were
 * said and in the words they were said in.
 *
 * `weigh()` marks these but it marks them a WORD at a time, because its job is
 * to colour a sentence - so "coin change" comes out of it as two separate kept
 * tokens and cannot be read back as a name. A screen that wants to say what a
 * session was about needs the phrase whole.
 *
 * This is NOT a topic label and must never become one. It is a quotation: only
 * ever a phrase the person said themselves, never a category assigned to them,
 * and it does not appear anywhere somebody else can see it. The lobby has no
 * labels on it and that is not negotiable - they let people judge how basic a
 * problem is before reading it.
 */
export function named(transcript: string): string[] {
  const text = transcript.toLowerCase();
  const found: { at: number; phrase: string }[] = [];

  // Problems before techniques: "coin change" says more about a session than
  // "recursion" does, and only two of these ever reach a screen.
  for (const list of [PROBLEMS.flatMap((p) => p.match), MULTI_WORD_TECHNIQUES]) {
    for (const phrase of list) {
      const at = spansOf(text, phrase)[0];
      if (at) found.push({ at: at.start, phrase });
    }
    if (found.length) break;
  }

  return found.sort((a, b) => a.at - b.at).map((f) => f.phrase);
}

/**
 * Only the techniques that are more than one word, because a single word on its
 * own ("graph", "stack") says almost nothing about what half an hour was spent
 * on and reads as a tag rather than as something somebody said.
 */
const MULTI_WORD_TECHNIQUES = TECHNIQUES.filter((t) => t.includes(' '));

/**
 * What we think we picked up that the person did not say.
 *
 * Deliberately few. Four notes in a margin reads as understanding; twelve reads
 * as a machine showing off, and every one of them is another thing that can be
 * wrong.
 *
 * `dropped` is whatever this person has already told us is wrong. It only
 * changes which wall we lead with: more than one can match a sentence, and
 * somebody who has just refused our first guess has to be able to get the next
 * one rather than nothing at all.
 */
export function notice(transcript: string, dropped: string[] = []): Notice[] {
  const text = transcript.toLowerCase();
  if (text.trim().length < 12) return [];

  const has = (needle: string) => spansOf(text, needle).length > 0;
  const hasAny = (needles: string[]) => needles.some(has);

  const notices: Notice[] = [];

  // The shape of the problem, when we recognise the name. Saying this without
  // being told is the clearest signal that somebody is listening rather than
  // filling in a form.
  for (const problem of PROBLEMS) {
    if (hasAny(problem.match)) {
      notices.push({
        text: problem.shape,
        detail: 'you did not say that',
        confident: true,
      });
      break;
    }
  }

  // How far they got.
  const solved = hasAny(['works', 'working', 'passes', 'passed']);
  const slow = hasAny(['times out', 'timing out', 'tle', 'too slow']);
  if (solved && slow) {
    notices.push({ text: 'solved, but too slow', confident: true });
  } else if (hasAny(['brute force']) && !solved) {
    notices.push({ text: 'a brute force and nothing past it yet', confident: true });
  } else if (hasAny(['no idea', "don't know where", 'dont know where', 'where to begin'])) {
    notices.push({ text: 'has not started this one yet', confident: true });
  }

  // Which way they reach first. One sentence is thin evidence for a habit, so
  // this stays marked as a guess until it has been seen a few times.
  const topDown = hasAny(['recursion', 'recursive', 'memoise', 'memoize', 'top down']);
  const bottomUp = hasAny(['table', 'tabulation', 'bottom up', 'dp array']);
  if (topDown && !bottomUp) {
    notices.push({
      text: 'reaches for recursion before a table',
      detail: 'from this one, not from a pattern yet',
      confident: false,
    });
  } else if (bottomUp && !topDown) {
    notices.push({
      text: 'reaches for a table before recursion',
      detail: 'from this one, not from a pattern yet',
      confident: false,
    });
  }

  // The wall. At most one, and never stated as a fact about the person.
  const cannotExplain =
    hasAny(['why']) && hasAny(["don't get", 'dont get', "don't understand", 'dont understand']);
  const cannotStart = hasAny(['where to begin', 'no idea', 'never know', 'go blank', 'goes blank']);
  const freezesAloud = hasAny(['freeze', 'freezes', 'froze', 'out loud', 'someone watching']);

  // Ordered rather than a first-match-wins chain, so that refusing one leaves
  // the next one reachable. Still at most one on the screen: two walls is two
  // guesses about somebody, and the second one is always the weaker.
  const walls: Notice[] = [];
  if (cannotExplain) {
    walls.push({
      text: 'reads like an explanation gap rather than a coding one',
      detail: 'you can write it, you cannot yet say why it works',
      wall: true,
      confident: false,
    });
  }
  if (freezesAloud) {
    walls.push({
      text: 'reads like it goes wrong when somebody is listening',
      detail: 'not the problem, the audience',
      wall: true,
      confident: false,
    });
  }
  if (cannotStart) {
    walls.push({
      text: 'reads like it goes wrong before any code is written',
      detail: 'naming what kind of problem it is, rather than solving it',
      wall: true,
      confident: false,
    });
  }

  const wall = walls.find((w) => !dropped.includes(w.text));
  if (wall) notices.push(wall);

  return notices.slice(0, 4);
}

export function read(transcript: string, dropped: string[] = []): Reading {
  return { tokens: weigh(transcript), notices: notice(transcript, dropped) };
}

/** Roughly how much somebody has said. Used only to decide when to stop nudging. */
export function wordCount(transcript: string): number {
  const words = transcript.trim().match(/[A-Za-z0-9']+/g);
  return words ? words.length : 0;
}

/* ---- repairing what the microphone got wrong --------------------------- */

/**
 * Known mis-hears.
 *
 * The browser's speech engine leans on surrounding words for context, so it
 * does well on a flowing sentence and badly on a short or isolated technical
 * term - which is exactly the vocabulary this product runs on. It will not
 * stop doing that, so we keep a list of the specific wrong answers we have
 * actually seen and offer the right one.
 *
 * Two rules about this table:
 *
 *   - Nothing goes in it on a hunch. Every entry is something a real
 *     microphone actually produced, because a wrong suggestion costs more
 *     trust than a missing one.
 *   - Nothing is ever applied on its own. Every repair is offered as a
 *     question and the person accepts it or ignores it. We are guessing at
 *     what somebody said, and guessing silently would be the same lie as
 *     guessing silently about who they are.
 *
 * This is a patch over a real limitation, not a fix for it. The fix is a
 * proper speech model.
 */
const MISHEARD: { heard: string[]; meant: string }[] = [
  { heard: ['going chains', 'coin chains', 'corn change', 'coin chain'], meant: 'coin change' },
  { heard: ['riding window', 'writing window', 'sliding windows'], meant: 'sliding window' },
  { heard: ['memorize it', 'memories it', 'memo rise'], meant: 'memoise it' },
  { heard: ['sub sequence', 'subsequent s'], meant: 'subsequence' },
  { heard: ['back tracking'], meant: 'backtracking' },
  { heard: ['nap sack', 'knap sack', 'not sack'], meant: 'knapsack' },
  { heard: ['die extra', 'dexter', 'digestive'], meant: 'dijkstra' },
  { heard: ['lead code', 'lee code', 'leak code'], meant: 'leetcode' },
  { heard: ['time complex city', 'time complexity of city'], meant: 'time complexity' },
  { heard: ['big oh'], meant: 'big O' },
  { heard: ['to pointer', 'to pointers'], meant: 'two pointers' },
  { heard: ['hash mark', 'hash mapping'], meant: 'hashmap' },
  { heard: ['binary surge', 'binary certch'], meant: 'binary search' },
  { heard: ['recreation', 'reduction relation'], meant: 'recursion' },
  { heard: ['house rubber', 'house rabbit'], meant: 'house robber' },
  { heard: ['topological store'], meant: 'topological sort' },
];

export type Repair = {
  /** What is in the text now. */
  heard: string;
  /** What we think was said. Offered, never applied. */
  meant: string;
};

/**
 * Mis-hears found in the transcript, in the order they appear. Capped, because
 * a column of six corrections reads as the machine arguing with the person.
 */
export function repairs(transcript: string): Repair[] {
  const lower = transcript.toLowerCase();
  const found: { at: number; repair: Repair }[] = [];

  for (const entry of MISHEARD) {
    for (const heard of entry.heard) {
      const spans = spansOf(lower, heard);
      if (spans.length === 0) continue;
      // If the right phrase is already in the text too, they have fixed it
      // themselves somewhere and we should not nag about the other instance.
      if (spansOf(lower, entry.meant.toLowerCase()).length > 0) continue;
      found.push({ at: spans[0].start, repair: { heard, meant: entry.meant } });
    }
  }

  return found
    .sort((a, b) => a.at - b.at)
    .slice(0, 2)
    .map((f) => f.repair);
}

/** Replace every occurrence of a misheard phrase, preserving the rest exactly. */
export function applyRepair(transcript: string, repair: Repair): string {
  const lower = transcript.toLowerCase();
  const spans = spansOf(lower, repair.heard);
  if (spans.length === 0) return transcript;

  let out = '';
  let cursor = 0;
  for (const span of spans) {
    out += transcript.slice(cursor, span.start) + repair.meant;
    cursor = span.end;
  }
  return out + transcript.slice(cursor);
}
