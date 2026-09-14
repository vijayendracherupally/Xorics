/**
 * How a doubt is filed, silently, for the engine.
 *
 * NOBODY EVER SEES THIS - not the person, not the person they sit with. It is
 * not a tag somebody picks (he rejected those outright, see `matching-is-not-
 * tags` in memory), and it is not a label on a room. The model reads it out of
 * what they said, alongside the notes it already writes, and it goes to a table
 * no browser can read (`doubt_facts` in `engine.sql`). Its only job is deciding
 * who somebody sits with.
 *
 * Three things, because they are what a good pairing actually turns on:
 *  - WHERE the doubt lives (an area), so the engine can tell who is strong there;
 *  - HOW HARD the problem is - the problem, never the person - so being stuck on
 *    a hard one costs almost nothing and being stuck on an easy one says more;
 *  - WHAT KIND of stuck it is, because two people stuck on the same problem for
 *    different reasons is a good room and for the same reason is a weaker one.
 *
 * Pure, no imports, so the engine, the route and the node suites all use the
 * same lists. `engine.sql` repeats them in its CHECK constraints; the SQL suite
 * reads that file and fails if the two drift.
 */

/**
 * The areas, broad on purpose. The standard interview syllabus, folded so that
 * two people either side of a fuzzy boundary (a sliding window and two pointers,
 * intervals and greedy) land in the same place rather than never meeting.
 */
export const AREAS = [
  'basics', // the language itself, loops, first problems
  'arrays', // arrays, hashing, prefix sums
  'two-pointers', // two pointers and sliding windows
  'strings',
  'binary-search',
  'stacks', // stacks, queues, monotonic stacks
  'linked-lists',
  'trees', // binary trees, search trees, tries
  'heaps',
  'graphs', // bfs, dfs, shortest paths, topological order, union-find
  'dp',
  'greedy', // greedy, intervals
  'backtracking', // recursion and backtracking
  'math', // maths and bits
  'complexity', // working out and bringing down time and space
  'design', // object and system design
] as const;

export type Area = (typeof AREAS)[number];

/** How hard the PROBLEM is, the way an interviewer would rate it. Never the person. */
export const LEVELS = ['easy', 'medium', 'hard'] as const;
export type Level = (typeof LEVELS)[number];

/**
 * What kind of stuck. This is the "match on how somebody thinks and where they
 * fail, not on the problem name" rule, in the one place a machine can use it.
 */
export const KINDS = [
  'idea', // cannot see an approach at all
  'why', // has a solution, cannot say why it works
  'code', // knows the approach, cannot get it written
  'edge', // mostly works, wrong on some cases
  'speed', // correct but too slow
  'freeze', // goes blank explaining it, or under pressure
] as const;
export type Kind = (typeof KINDS)[number];

export type Filing = { area: Area; level: Level; kind: Kind | null };

/** Where somebody starts, read from what they said at sign-up. Never a picker. */
export const STARTS = ['new', 'some', 'solid'] as const;
export type Start = { level: (typeof STARTS)[number] | null; strong: Area[]; weak: Area[] };

export const NO_START: Start = { level: null, strong: [], weak: [] };

const AREA_SET = new Set<string>(AREAS);
const LEVEL_SET = new Set<string>(LEVELS);
const KIND_SET = new Set<string>(KINDS);
const START_SET = new Set<string>(STARTS);

function word(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * What a model's filing is allowed to become.
 *
 * An area we do not recognise files nothing at all - a wrong area is worse
 * than none, because it would put somebody in front of the wrong strong person
 * with confidence. A missing level is taken as medium, the honest middle. A
 * missing kind stays missing: it only ever separates two good rooms.
 */
export function cleanFiling(raw: unknown): Filing | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const area = word(r.area);
  if (!AREA_SET.has(area)) return null;
  const level = word(r.level);
  const kind = word(r.kind);
  return {
    area: area as Area,
    level: (LEVEL_SET.has(level) ? level : 'medium') as Level,
    kind: KIND_SET.has(kind) ? (kind as Kind) : null,
  };
}

/** At most three each way, only real areas, and never the same area on both sides. */
export function cleanStart(raw: unknown): Start {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = (value: unknown): Area[] =>
    [...new Set((Array.isArray(value) ? value : []).map(word).filter((a) => AREA_SET.has(a)))].slice(
      0,
      3,
    ) as Area[];
  const level = word(r.level);
  const strong = list(r.strong);
  const weak = list(r.weak).filter((a) => !strong.includes(a));
  return { level: START_SET.has(level) ? (level as Start['level']) : null, strong, weak };
}
