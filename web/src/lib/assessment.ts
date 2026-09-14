/**
 * The ten minutes.
 *
 * Everywhere else in this product we read what somebody chose to tell us about
 * themselves. This is the one place we watch. Somebody talks through a problem
 * they have not seen, we ask a few things back, and at the end we say one thing
 * we think it means - once, marked as a guess, with the evidence beside it and
 * a way to say no.
 *
 * WHY IT IS WORTH THE RISK. Everything on the record until now is second-hand:
 * their account of being stuck, and their account of what happened in a room.
 * Both are honest and both are the version somebody tells afterwards. Ten
 * minutes of watching is the only first-hand evidence the product can ever get,
 * and matching people on the real thing rather than the problem name is the
 * whole claim it makes.
 *
 * FOUR RULES, AND THEY ARE WHAT KEEP IT FROM BEING A TEST.
 *
 * 1. IT IS NEVER OFFERED WITHOUT EVIDENCE. The invite only exists when the
 *    record already holds the same noticing from three separate occasions, and
 *    it shows all three - dates, and their own sentences - before it asks for
 *    anything. "You have hit the same wall three times" with nothing under it
 *    is an assertion; with three of their own sentences under it, it is a
 *    question they can answer.
 *
 * 2. NOTHING IS SCORED AND NOTHING IS TIMED. There is no mark, no percentage,
 *    no pass, no leaderboard - there is not one in the product to put it on. The
 *    clock runs so the evidence can carry timestamps, not to hurry anybody.
 *
 * 3. THE FACTS AND THE MEANING ARE KEPT APART, VISIBLY. What was seen is one
 *    column, with times. What we think it means is one sentence, at the end,
 *    once. The whole failure mode of a thing like this is a machine narrating a
 *    person to themselves while they are still talking.
 *
 * 4. SAYING NO DELETES THE THEORY. Not "we will weigh that" - the belief comes
 *    off the record and we stop bringing it up. Same as everywhere else: wrong
 *    means gone.
 *
 * Pure on purpose, like `reading.ts` and `debrief.ts`. The problems, the
 * decision to offer it at all, and the shape of what comes back are all
 * testable without a model or a browser.
 */

import { ACT_ABOVE, weightOf, type Belief, type Ledger } from './ledger.ts';

/* ---- when it is worth asking -------------------------------------------- */

/**
 * How many separate occasions make a pattern worth ten minutes of somebody's
 * evening.
 *
 * Three. Two is a coincidence and one is a sentence. It is also the number of
 * quotes the record keeps against a belief, which is not an accident: the invite
 * shows its evidence, so it can only ask once it has some.
 */
export const PATTERN_TIMES = 3;

/**
 * The one thing worth putting to somebody directly, or nothing.
 *
 * Nothing is the normal answer and must stay comfortable. A product that finds
 * a reason to run an assessment every week has stopped needing a reason.
 */
export function worthAsking(ledger: Ledger, now: number): Belief | null {
  const candidates = ledger.beliefs.filter(
    (b) =>
      b.times >= PATTERN_TIMES &&
      // Still live. A pattern from two months ago is a pattern about somebody
      // who may not exist any more.
      weightOf(b, now) >= ACT_ABOVE &&
      // Only ever a guess. Something they said outright about themselves needs
      // no assessment - they have already told us, and asking would be asking
      // them to prove it.
      !b.confident,
  );

  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => weightOf(b, now) - weightOf(a, now) || b.times - a.times)[0];
}

/**
 * Whether we can put the evidence on the screen.
 *
 * A record written before quotes existed has the count but not the sentences,
 * and the invite is not honest without them. Better to say nothing than to
 * assert a pattern somebody cannot check.
 */
export function canShowEvidence(belief: Belief): boolean {
  return (belief.said?.length ?? 0) >= 2;
}

/* ---- what they are given ------------------------------------------------ */

export type Problem = {
  id: string;
  /** What it is called, for the header. */
  name: string;
  /**
   * The problem, in plain English, with no jargon and no code.
   *
   * Deliberately not a LeetCode statement. Constraints, examples and function
   * signatures are how somebody starts pattern-matching against problems they
   * have seen, and pattern-matching is exactly what this is trying to see
   * around. Two or three sentences a person could read aloud.
   */
  statement: string;
  /**
   * The thing the whole problem turns on, in our words, never shown to them.
   * It is what the model is told to listen for.
   */
  crux: string;
  /**
   * Questions worth asking, in the order they usually become useful. The model
   * may ask its own instead; these are what STILL TO ASK shows, so somebody can
   * see there is a plan rather than a machine improvising at them.
   */
  ask: string[];
};

/**
 * Six problems, and they have one thing in common: the hard part is saying what
 * you are storing, not writing the loop.
 *
 * That is the point. This exists to watch somebody define a state out loud, so
 * a problem whose difficulty is an implementation trick would waste the ten
 * minutes. They are also all problems where a wrong first answer is the normal
 * first answer, so somebody getting it wrong at 0:40 is evidence about how they
 * work rather than a bad start.
 */
export const PROBLEMS: Problem[] = [
  {
    id: 'houses',
    name: 'a row of houses',
    statement:
      'A row of houses with some money in each. You cannot take from two houses next to each other. What is the most you can take?',
    crux: 'the value stored at i must be the best answer for the first i houses, not a running total of what has been taken so far',
    ask: [
      'before you write anything — what does the number you are storing actually mean?',
      'what happens at the last house?',
      'why do the two cases not overlap?',
      'could you write it as a loop instead?',
    ],
  },
  {
    id: 'stairs',
    name: 'the stairs',
    statement:
      'A staircase with some number of steps. You can go up one step or two at a time. How many different ways are there to get to the top?',
    crux: 'the count at step i is the number of ways to reach i, which is a value you can look up, not a path you are walking',
    ask: [
      'what is the thing you are counting, exactly?',
      'what is the answer for a staircase with no steps at all?',
      'why do you add those two numbers rather than multiply them?',
      'does the order you fill it in matter?',
    ],
  },
  {
    id: 'coins',
    name: 'making change',
    statement:
      'You have coins of a few different values, as many of each as you like. What is the smallest number of coins that adds up to a given amount?',
    crux: 'the entry for an amount is the best answer for that amount, and every coin gives one way of reaching it from a smaller amount',
    ask: [
      'what does the number you store against an amount mean?',
      'what is the answer for an amount of zero?',
      'what do you do about an amount you simply cannot make?',
      'why can you use the same coin twice?',
    ],
  },
  {
    id: 'subsequence',
    name: 'the longest run upwards',
    statement:
      'A list of numbers. Find the length of the longest run you can pick out, in order, where every number is bigger than the one before. You are allowed to skip.',
    crux: 'the natural state is the best run ENDING at i, not the best run seen so far, and the difference is the whole problem',
    ask: [
      'what is the number you would store against each position?',
      'is that the best run so far, or the best run ending there?',
      'how do you get from one position to the next?',
      'where is the answer at the end?',
    ],
  },
  {
    id: 'window',
    name: 'the longest stretch',
    statement:
      'A string of letters. Find the length of the longest stretch of it with no repeated letter in it.',
    crux: 'the state is a window with two ends and what is currently inside it, and the left end only ever moves forwards',
    ask: [
      'what are you keeping track of as you move along?',
      'when do you have to move the left end, and how far?',
      'how do you know you never go back over the same ground twice?',
    ],
  },
  {
    id: 'islands',
    name: 'counting islands',
    statement:
      'A grid of squares, each one either land or water. Land squares touching each other side by side make an island. How many islands are there?',
    crux: 'the state is which squares have already been accounted for, and every unvisited land square starts exactly one island',
    ask: [
      'what do you need to remember while you are walking around?',
      'what stops you counting the same island twice?',
      'what exactly does finding an unvisited land square tell you?',
    ],
  },
];

/**
 * One they have not just been talking about.
 *
 * Handing somebody the problem they came in stuck on would measure how much
 * they remember of the last half hour, which is not the question. `avoid` is
 * whatever they have named recently.
 */
export function pickProblem(avoid: string[], seed: number): Problem {
  const lower = avoid.map((a) => a.toLowerCase());
  const clear = PROBLEMS.filter(
    (p) => !lower.some((a) => a.includes(p.id) || p.name.toLowerCase().includes(a) || p.statement.toLowerCase().includes(a)),
  );
  const pool = clear.length ? clear : PROBLEMS;
  return pool[Math.abs(Math.trunc(seed)) % pool.length];
}

/* ---- what is written down while it happens ------------------------------ */

/**
 * A thing that happened, with the time it happened.
 *
 * FACTS ONLY. Nothing in here is a judgement, and the screen says so out loud
 * beside it. The interpretation happens once, at the end, and can be refused.
 * The times are measured on this machine rather than claimed by a model.
 */
export type Seen = {
  /** Seconds since the problem was put on the screen. */
  at: number;
  /** What happened, in plain words. Never "good", never "correct". */
  text: string;
};

/**
 * The five things worth tracking, and they are the same five every time.
 *
 * A fixed panel rather than whatever the model felt like reporting, because a
 * list that changes shape as it goes is a machine improvising, and because
 * these five are the ones that actually separate somebody who is stuck on
 * saying what they store from somebody who is stuck on writing a loop.
 */
export type Marks = {
  /** Seconds before they said anything that was an idea. Null until they do. */
  firstIdea: number | null;
  /** What they reached for first, in their own vocabulary. */
  reached: string;
  /** When they said what the value they store means, if they did. */
  named: number | null;
  /** When they corrected themselves with nobody prompting them. */
  caught: number | null;
  /** When they asked to be told the answer, if they did. */
  askedForAnswer: number | null;
};

export const NOTHING_YET: Marks = {
  firstIdea: null,
  reached: '',
  named: null,
  caught: null,
  askedForAnswer: null,
};

/**
 * Marks only ever fill in.
 *
 * Nothing here is ever taken back, because these are things that happened.
 * Somebody who named the state at 4:09 named it at 4:09 whatever they say at
 * 7:00, and a panel that quietly un-ticked itself would be the product changing
 * its mind about the past while somebody watched.
 */
export function settle(marks: Marks, update: Partial<Marks>): Marks {
  return {
    firstIdea: marks.firstIdea ?? update.firstIdea ?? null,
    reached: marks.reached || (update.reached ?? ''),
    named: marks.named ?? update.named ?? null,
    caught: marks.caught ?? update.caught ?? null,
    askedForAnswer: marks.askedForAnswer ?? update.askedForAnswer ?? null,
  };
}

/** m:ss, the way somebody would write a timestamp down. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ---- what comes out of it ----------------------------------------------- */

/**
 * The one thing we think it means.
 *
 * One. Not a report, not a profile, not three findings with confidence bars.
 * Ten minutes of watching somebody is enough to have one idea worth putting to
 * them, and putting two would mean neither had been thought about properly.
 */
export type Verdict = {
  /** Hedged, like everything else the system believes about a person. */
  guess: string;
  /** The reasoning, pointing at the evidence rather than at the person. */
  because: string;
  /** The two or three words inside `guess` that carry it. */
  stress?: string;
};

/**
 * What ten minutes cannot tell anybody.
 *
 * Not modesty. A screen that lists what it now believes and stops reads as
 * complete, and this one is emphatically not - so the holes are named on the
 * same screen, at a size somebody will actually read. The first two are
 * permanent facts about what this product can see and stay true however long
 * anybody uses it.
 */
export function holes(sessions: number): { text: string; why: string }[] {
  return [
    {
      text: 'Whether you can write the code you can now explain.',
      why: 'nobody watched you type a line',
    },
    {
      text: 'Whether this holds anywhere outside this kind of problem.',
      why: 'one problem, one shape',
    },
    {
      // Not "whether you are getting better" - the humility rule holds even
      // when the sentence is admitting we do not know something, and the check
      // suite is right to be blunt about it. A hole phrased as a verdict is
      // still a verdict wearing a question mark.
      text: 'Whether any of this is getting easier.',
      why:
        sessions <= 1
          ? 'this is the first time we have watched'
          : `${sessions} occasions is not a trend`,
    },
  ];
}

/** How somebody answered the one guess. `partly` is a real answer, not a fudge. */
export type Answer = 'yes' | 'partly' | 'no';
