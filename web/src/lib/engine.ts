/**
 * The engine: the numbers nobody sees, and who sits with whom.
 *
 * WHAT HE ASKED FOR (12 and 13 September 2026). Matching like chess.com's, where
 * a number you never see decides who you play - but person against PROBLEM, not
 * person against person, because the thing being measured is whether somebody
 * can crack a kind of problem, not whether they beat a stranger. Hidden from
 * everybody, the person included. Then, on the 13th, every remaining decision
 * handed over with one instruction: be smart, and never forget to care for the
 * user.
 *
 * THIS FILE IS THE SPECIFICATION, AND `supabase/engine.sql` IS THE ENFORCEMENT.
 * The numbers cannot live in a browser - the lobby's presence list is readable
 * by anybody with developer tools - so the pairing itself runs in the database,
 * in one function every waiting browser calls. This file says what that function
 * must do, purely, so every rule here can be tested in a second; and
 * `check-engine-sql.ts` runs BOTH on the same people and fails if they disagree.
 * Change one, change both.
 *
 * ---------------------------------------------------------------------------
 * THE THREE NUMBERS
 *
 *  SKILL, per area, with how sure we are of it (Glicko: a rating and a
 *  deviation). A new person is very unsure; every game makes it surer; time
 *  away makes it unsure again, because people forget and people improve.
 *
 *  RELIABILITY - do they turn up, and do the people they sit with privately say
 *  they worked at it. Used to give the people who most need a good room the
 *  partners most likely to give them one. NEVER to hold anybody back: his rule
 *  is that low engagement gets MORE care, never a penalty.
 *
 *  MOOD - how their last few rooms went. After a bad run, the safest partner;
 *  after a good run, somebody further ahead; when new, the most reliable.
 *
 * WHAT MOVES SKILL. Each doubt is a game against its problem.
 *  - Asking about it is being stuck on it: a partial loss, counted once, small
 *    against a hard problem and larger against an easy one. It is allowed to
 *    teach the number something, because a person placed correctly is a person
 *    who gets somebody who can actually help.
 *  - A ROOM NEVER COUNTS AGAINST YOU. A room that helped is evidence you got
 *    there, and it can only raise the number. A room that did not help counts
 *    for nothing at all: the stuck was already counted when you asked, and a bad
 *    room is as often the other person as it is you.
 *  - Taking a doubt down as sorted, on your own, is beating the problem.
 *  - Explaining something that the other person says helped them counts for you,
 *    against their problem, at half weight.
 *
 * ---------------------------------------------------------------------------
 * WHO SITS WITH WHOM, first choice to last:
 *   1  THE SWAP - each can probably crack the other's problem. His first priority.
 *   2  AHEAD - one of them can probably crack the other's.
 *   3  Same area, a different kind of stuck.
 *   4  Same area, the same kind of stuck.
 *   5  Anybody reliable.
 *   6  Anybody at all - two people alone in the building still get a room.
 * The longer somebody has been here, the further down that list they accept.
 *
 * NEVER: a blocked pair (a person's own decision about who THEY sit with), a
 * pair where one just said "not this one" at the door, a pair one of whom said
 * "not again" in the last week, and somebody we are watching after reports put
 * in front of somebody brand new. A block is never a verdict about the blocked
 * person - it only ever affects that one pair. What happens to a person because
 * of reports is decided by us, from their whole history, in `trust.ts`.
 *
 * Pure: no React, no network, `.ts` on relative imports, so node runs it as it
 * ships.
 */

import { AREAS, type Area, type Filing, type Level, type Start } from './filing.ts';
import { pairKey } from './matching.ts';

/* ---- the numbers ---------------------------------------------------------- */

export const START_RATING = 1500;
/** Nobody knows anything about a new person. */
export const START_RD = 350;
/** What they told us at sign-up is something - a little surer than nothing. */
export const SEEDED_RD = 300;
/** Never so sure of somebody that a surprise stops counting. */
export const MIN_RD = 60;
export const MAX_RD = 350;
/** Deviation regained per square-root day away: fully unsure again after ~100 days. */
export const RD_GROWTH = 35;

/** A problem is an opponent whose strength is its difficulty. */
export const PROBLEM: Record<Level, number> = { easy: 1200, medium: 1500, hard: 1800 };
/** Difficulty is itself a guess, so a problem is never a precisely known opponent. */
export const PROBLEM_RD = 150;

/** Where sign-up puts somebody, and how far their own "comfortable" / "not touched" moves an area. */
export const SEED: Record<NonNullable<Start['level']>, number> = { new: 1300, some: 1500, solid: 1700 };
export const SEED_SHIFT = 150;

export type Skill = { r: number; rd: number };

const Q = Math.LN10 / 400;

/** How much an opponent's uncertainty dulls the result. */
export function g(rd: number): number {
  return 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI));
}

/** The expected score of rating `r` against `rOpp`, with `rd` the uncertainty that applies. */
export function expected(r: number, rOpp: number, rd: number): number {
  return 1 / (1 + Math.pow(10, (-g(rd) * (r - rOpp)) / 400));
}

/** Uncertainty comes back with time away. */
export function rdAfter(rd: number, days: number): number {
  return Math.min(MAX_RD, Math.sqrt(rd * rd + RD_GROWTH * RD_GROWTH * Math.max(0, days)));
}

/* ---- what moves them ------------------------------------------------------ */

export type Outcome = 'asked' | 'helped' | 'some' | 'solved' | 'gave' | 'gave-some';

/**
 * Score against the problem, and how much the game counts.
 *
 * `floor` is the rule that a room never counts against you: the score is raised
 * to whatever was expected, so the rating cannot fall - the deviation still
 * narrows, because it was still evidence.
 *
 * `ceil` is the same rule the other way round, for asking: being stuck can only
 * ever teach the number downwards. FOUND BY THE SUITE - a partial loss of 0.25
 * against a hard problem is still more than was expected of an average person,
 * so asking about a hard problem used to RAISE the number.
 */
export const OUTCOMES: Record<Outcome, { s: number; w: number; floor: boolean; ceil: boolean }> = {
  asked: { s: 0.25, w: 0.6, floor: false, ceil: true },
  helped: { s: 0.75, w: 0.5, floor: true, ceil: false },
  some: { s: 0.5, w: 0.35, floor: true, ceil: false },
  solved: { s: 1, w: 1, floor: false, ceil: false },
  gave: { s: 1, w: 0.5, floor: false, ceil: false },
  'gave-some': { s: 0.75, w: 0.35, floor: true, ceil: false },
};

/** One game against a problem of `level`. `skill` is already aged to today. */
export function play(skill: Skill, level: Level, outcome: Outcome): Skill {
  const { s, w, floor, ceil } = OUTCOMES[outcome];
  const opp = PROBLEM[level];
  const gg = g(PROBLEM_RD);
  const e = expected(skill.r, opp, PROBLEM_RD);
  const score = floor ? Math.max(s, e) : ceil ? Math.min(s, e) : s;
  const information = Q * Q * gg * gg * e * (1 - e) * w;
  const precision = 1 / (skill.rd * skill.rd) + information;
  return {
    r: skill.r + (Q / precision) * gg * (score - e) * w,
    rd: Math.max(MIN_RD, Math.sqrt(1 / precision)),
  };
}

/** Where somebody starts, from what they said at sign-up. */
export function seeded(start: Start): { base: Skill; areas: Partial<Record<Area, Skill>> } {
  const r = start.level ? SEED[start.level] : START_RATING;
  const rd = start.level ? SEEDED_RD : START_RD;
  const areas: Partial<Record<Area, Skill>> = {};
  for (const a of start.strong) areas[a] = { r: r + SEED_SHIFT, rd: SEEDED_RD };
  for (const a of start.weak) areas[a] = { r: r - SEED_SHIFT, rd: SEEDED_RD };
  return { base: { r, rd }, areas };
}

/* ---- the other two numbers ------------------------------------------------ */

export type Engaged = 'yes' | 'partly' | 'no';

/** Somebody we know nothing about is assumed to be the kind of person who turns up. */
export const PRIOR_ROOMS = 2;
export const PRIOR_MEAN = 0.75;
/** What one no-show in the last month takes off. Aborts are already policed in standing.ts. */
export const NO_SHOW_COST = 0.1;

/** What the people they sat with privately said, shrunk toward a kind prior. */
export function reliability(said: Engaged[], noShows: number): number {
  const sum = said.reduce((acc, e) => acc + (e === 'yes' ? 1 : e === 'partly' ? 0.5 : 0), 0);
  const mean = (sum + PRIOR_ROOMS * PRIOR_MEAN) / (said.length + PRIOR_ROOMS);
  return Math.max(0, Math.min(1, mean - NO_SHOW_COST * noShows));
}

export type Mood = 'new' | 'bad' | 'good' | 'steady';

export type OwnRoom = { happened: 'yes' | 'dropped' | null; helped: 'yes' | 'some' | 'no' | null };

/** `rooms` newest first: their own answers about their own rooms. */
export function moodOf(rooms: OwnRoom[]): Mood {
  const real = rooms.filter((r) => r.happened === 'yes');
  if (real.length < 2) return 'new';
  const last = rooms.slice(0, 3);
  const bad = last.filter((r) => r.helped === 'no' || r.happened === 'dropped').length;
  if (bad >= 2) return 'bad';
  if (last.length === 3 && last.every((r) => r.happened === 'yes' && r.helped === 'yes')) return 'good';
  return 'steady';
}

/** `rooms` newest first. How many rooms in a row they gave and did not get. */
export function givingRun(rooms: { gave: boolean; got: boolean }[]): number {
  let n = 0;
  for (const r of rooms) {
    if (!r.gave || r.got) break;
    n += 1;
  }
  return n;
}

/* ---- a person, as the matcher sees them ----------------------------------- */

export type Person = {
  id: string;
  /** When their doubt went up. The queue is served longest-waiting first. */
  openedAt: number;
  /** When they came online this time. Patience is measured from here, not from the post. */
  hereSince: number;
  /** Pair keys they will not be put with right now: blocks, and a "not this one" at the door. */
  avoid: string[];
  /** Topic words from their sentence - the fallback when nothing has been filed. */
  words: string[];
  file: Filing | null;
  /** Aged skills for the areas they have a record in. */
  skills: Partial<Record<Area, Skill>>;
  /** Everywhere else. */
  base: Skill;
  reliability: number;
  mood: Mood;
  giving: number;
  /** Reports put them under watch. See trust.ts. */
  watch: boolean;
};

export type History = {
  blocked?: boolean;
  /** When either last said they would not sit with the other again. */
  notAgainAt?: number;
  /** Both said yes, once. They chose each other. */
  kept?: boolean;
  /** A pairing of these two lapsed - one of them never confirmed. */
  lapsedAt?: number;
};

export const CAN = 0.62;
export const RELIABLE = 0.6;
export const NEEDS_CARE_BELOW = 0.5;
export const GIVING_LIMIT = 2;
export const LAPSE_MS = 60_000;
export const NOT_AGAIN_MS = 7 * 24 * 60 * 60 * 1000;
export const NOT_AGAIN_SOFT_MS = 30 * 24 * 60 * 60 * 1000;

export const CARE = 0.5;
export const BOTH_NEED_CARE = 0.3;
export const KEPT = 0.5;
export const OVERLAP = 0.05;

export function skillIn(p: Person, area: Area): Skill {
  return p.skills[area] ?? p.base;
}

/**
 * How likely `p` is to crack `q`'s problem on their own - both uncertainties
 * counted, so a stranger never looks strong just because nobody knows them.
 * Null when `q` has nothing filed.
 */
export function crack(p: Person, q: Person): number | null {
  if (!q.file) return null;
  const s = skillIn(p, q.file.area);
  return expected(s.r, PROBLEM[q.file.level], Math.sqrt(s.rd * s.rd + PROBLEM_RD * PROBLEM_RD));
}

export function needsCare(p: Person): boolean {
  return p.mood === 'new' || p.mood === 'bad' || p.reliability < NEEDS_CARE_BELOW;
}

/**
 * Only somebody we actually know something about in that area counts as able
 * to help there. FOUND BY THE SUITE: a stranger sits at the average rating, and
 * the average is expected to crack an easy problem three times in four - so two
 * people nobody knew anything about were being paired as each other's expert.
 * What they said at sign-up is enough to count (`SEEDED_RD`); nothing at all is
 * not.
 */
export const KNOWN_RD = SEEDED_RD;

/** Whether `p` can probably crack `q`'s problem, on evidence rather than on the average. */
export function helps(p: Person, q: Person): boolean {
  if (!q.file) return false;
  const chance = crack(p, q);
  return chance !== null && chance >= CAN && skillIn(p, q.file.area).rd <= KNOWN_RD;
}

function overlap(a: string[], b: string[]): number {
  const mine = new Set(a);
  return new Set(b.filter((w) => mine.has(w))).size;
}

export type Fit = { level: 1 | 2 | 3 | 4 | 5 | 6; score: number };

/** Why a pair was not even considered. Kept so the Rooms list can put them last rather than lose them. */
export type Never = 'self' | 'blocked' | 'refused' | 'lapsed' | 'not-again' | 'watch-new';

/** Where a pair of people ranks, or why it never can. Symmetric in `a` and `b`. */
export function evaluate(a: Person, b: Person, h: History, now: number): Fit | Never {
  if (a.id === b.id) return 'self';
  if (h.blocked) return 'blocked';
  const key = pairKey(a.id, b.id);
  if (a.avoid.includes(key) || b.avoid.includes(key)) return 'refused';
  if (h.lapsedAt !== undefined && now - h.lapsedAt < LAPSE_MS) return 'lapsed';
  if (h.notAgainAt !== undefined && now - h.notAgainAt < NOT_AGAIN_MS) return 'not-again';
  if ((a.watch && b.mood === 'new') || (b.watch && a.mood === 'new')) return 'watch-new';

  const pa = crack(a, b); // a can help b
  const pb = crack(b, a); // b can help a
  const aHelps = helps(a, b);
  const bHelps = helps(b, a);
  const filed = a.file !== null && b.file !== null;
  const sameArea = filed && a.file!.area === b.file!.area;
  const sameKind = sameArea && a.file!.kind !== null && a.file!.kind === b.file!.kind;
  const words = overlap(a.words, b.words);

  let level: Fit['level'];
  if (aHelps && bHelps && !sameKind) level = 1;
  else if (aHelps || bHelps) level = 2;
  else if (filed ? sameArea && !sameKind : words >= 2) level = 3;
  else if (filed ? sameKind : words === 1) level = 4;
  else if (Math.min(a.reliability, b.reliability) >= RELIABLE) level = 5;
  else level = 6;

  // The one who keeps giving is owed a room where they get. Only on the pairings
  // where they would give again and get nothing - a swap gives both.
  if (level === 2 && ((aHelps && !bHelps && a.giving >= GIVING_LIMIT) || (bHelps && !aHelps && b.giving >= GIVING_LIMIT))) {
    level = 3;
  }
  // "Not again" a while ago: allowed, but only when nothing else is.
  if (h.notAgainAt !== undefined && now - h.notAgainAt < NOT_AGAIN_SOFT_MS) level = 6;

  let score = 0;
  if (level === 1) score += ((pa ?? 0) + (pb ?? 0)) / 2;
  if (level === 2 || (level === 3 && (aHelps || bHelps))) {
    // Near beats far: somebody a little ahead can remember being stuck there.
    // A good run earns a stretch (0.85); everybody else, somebody close (0.72).
    const near = (p: number | null, helped: Person) =>
      1 - Math.abs((p ?? 0) - (helped.mood === 'good' ? 0.85 : 0.72));
    score += Math.max(bHelps ? near(pb, a) : 0, aHelps ? near(pa, b) : 0);
  }
  // Somebody who needs care is steered to somebody who can give it - never to
  // another person who needs it too, which is two people having a hard night.
  // FOUND BY THE SUITE: this used to add both bonuses, so two newcomers
  // outscored a newcomer sitting with somebody steady.
  const careA = needsCare(a);
  const careB = needsCare(b);
  if (careA && !careB) score += CARE * b.reliability;
  if (careB && !careA) score += CARE * a.reliability;
  if (careA && careB) score -= BOTH_NEED_CARE;
  if (h.kept) score += KEPT;
  score += OVERLAP * Math.min(words, 4);

  return { level, score };
}

export function isFit(x: Fit | Never): x is Fit {
  return typeof x === 'object';
}

/* ---- patience ------------------------------------------------------------- */

/**
 * Seconds before each choice opens, by how many people are here. The first two
 * are always open: a swap or somebody ahead is never worth waiting past. Two
 * people alone reach "anybody" in six seconds, as they always have - nobody
 * better is coming.
 */
export function thresholds(crowd: number): readonly [number, number, number, number, number, number] {
  if (crowd <= 2) return [0, 0, 0, 2, 4, 6];
  if (crowd <= 5) return [0, 0, 8, 15, 22, 30];
  if (crowd <= 12) return [0, 0, 20, 40, 60, 90];
  return [0, 0, 30, 60, 100, 150];
}

/** The furthest choice somebody who has waited this long will accept. */
export function allowed(waitedSec: number, crowd: number): Fit['level'] {
  const t = thresholds(crowd);
  let level: Fit['level'] = 1;
  for (let i = 0; i < t.length; i += 1) if (waitedSec >= t[i]) level = (i + 1) as Fit['level'];
  return level;
}

/* ---- pairing everybody ---------------------------------------------------- */

export type Pairing = { a: string; b: string; level: Fit['level'] };

/**
 * Pair everybody who can be paired right now.
 *
 * Longest-waiting first, each taking the best partner still open to them: the
 * closest choice, then the highest score, then whoever has waited longest. The
 * governing patience is the more patient of the two, so somebody who has waited
 * pulls a newcomer into range rather than both being made to wait.
 */
export function pairUp(
  people: Person[],
  history: (a: string, b: string) => History,
  now: number,
): Pairing[] {
  const order = [...people].sort((x, y) => x.openedAt - y.openedAt || (x.id < y.id ? -1 : 1));
  const crowd = order.length;
  const taken = new Set<string>();
  const out: Pairing[] = [];

  for (const a of order) {
    if (taken.has(a.id)) continue;
    let best: { b: Person; fit: Fit } | null = null;
    for (const b of order) {
      if (b.id === a.id || taken.has(b.id)) continue;
      const fit = evaluate(a, b, history(a.id, b.id), now);
      if (!isFit(fit)) continue;
      const waited = Math.max(now - a.hereSince, now - b.hereSince) / 1000;
      if (fit.level > allowed(waited, crowd)) continue;
      if (
        !best ||
        fit.level < best.fit.level ||
        (fit.level === best.fit.level && fit.score > best.fit.score)
      ) {
        best = { b, fit };
      }
    }
    if (best) {
      taken.add(a.id);
      taken.add(best.b.id);
      const [x, y] = a.id < best.b.id ? [a.id, best.b.id] : [best.b.id, a.id];
      out.push({ a: x, b: y, level: best.fit.level });
    }
  }
  return out;
}

/**
 * The Rooms list, in the order that is best for the person reading it.
 *
 * Somebody reading the list and knocking is how most rooms will start while
 * there are few people, so the list is ordered the way the matcher would choose
 * - but THE LONGEST-WAITING ROOM IS NEVER BELOW SECOND, so nobody's room sinks
 * out of sight because the arithmetic preferred somebody else. Pairs the
 * matcher would never make go last rather than vanish; the door is still the
 * reader's own choice. Blocked pairs are dropped, as the screen always has.
 */
export function roomsFor(
  viewer: Person,
  owners: Person[],
  history: (a: string, b: string) => History,
  now: number,
): string[] {
  const ranked = owners
    .filter((o) => o.id !== viewer.id)
    .map((o) => ({ o, fit: evaluate(viewer, o, history(viewer.id, o.id), now) }))
    .filter((x) => x.fit !== 'blocked')
    .map((x) => ({
      o: x.o,
      level: isFit(x.fit) ? x.fit.level : 7,
      score: isFit(x.fit) ? x.fit.score : 0,
    }))
    .sort(
      (x, y) =>
        x.level - y.level ||
        y.score - x.score ||
        x.o.openedAt - y.o.openedAt ||
        (x.o.id < y.o.id ? -1 : 1),
    )
    .map((x) => x.o);

  if (ranked.length > 2) {
    const oldest = ranked.reduce((m, o) => (o.openedAt < m.openedAt || (o.openedAt === m.openedAt && o.id < m.id) ? o : m));
    const at = ranked.indexOf(oldest);
    if (at > 1) {
      ranked.splice(at, 1);
      ranked.splice(1, 0, oldest);
    }
  }
  return ranked.map((o) => o.id);
}

/** Every area, for building a person with nothing on record. */
export const ALL_AREAS: readonly Area[] = AREAS;
