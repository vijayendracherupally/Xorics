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

/**
 * At most three each way, only real areas, and never the same area on both
 * sides - with the story of the last problem that stumped them folded in.
 */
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
  return withStory(
    { level: START_SET.has(level) ? (level as Start['level']) : null, strong, weak },
    cleanStory(r.story),
  );
}

/**
 * THE LAST PROBLEM THAT REALLY STUMPED THEM, AND WHAT THEY DID ABOUT IT.
 *
 * His call, 14 September: never ask anybody how good they are, what their
 * strong areas are or how many problems they have done - every other platform
 * does that. Ask for a story instead ("a graph one beat me last week, I looked
 * at the answer after half an hour"), and let the story place them. A problem
 * named or described is an area and a difficulty; what they did is an outcome.
 * That is one game against a problem, before they have sat a single room.
 */
export const DIDS = [
  'cracked', // got it on their own in the end
  'hinted', // got it after a hint, or somebody explaining part of it
  'looked', // looked at the solution, an editorial or a video
  'stuck', // gave up, or still stuck
] as const;
export type Did = (typeof DIDS)[number];
export type Story = { area: Area; level: Level; did: Did };

const DID_SET = new Set<string>(DIDS);

/** A story with no real area or no outcome teaches nothing, so it is none. */
export function cleanStory(raw: unknown): Story | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const area = word(r.area);
  const did = word(r.did);
  if (!AREA_SET.has(area) || !DID_SET.has(did)) return null;
  const level = word(r.level);
  return { area: area as Area, level: (LEVEL_SET.has(level) ? level : 'medium') as Level, did: did as Did };
}

/**
 * The story, folded into where they start, by the same rules the engine plays
 * every later doubt by (engine.ts), so the first game and the hundredth agree:
 *  - cracked on their own: a medium or hard problem makes that area a strong
 *    one. An easy one says nothing - nearly everybody cracks those.
 *  - looked at the answer, or still stuck: an easy or medium problem makes it
 *    a weak one. A hard one says nothing - being stuck on a hard problem is
 *    ordinary, which is why asking about one barely moves the number either.
 *  - got there with a hint: nothing either way.
 * It goes to the front of its list, the most concrete thing they told us, and
 * comes off the other one. It never sets the level: one problem is one game,
 * and how far along somebody is overall is theirs to say.
 */
export function withStory(start: Start, story: Story | null): Start {
  if (!story) return start;
  const { area, level, did } = story;
  const strongHere = did === 'cracked' && level !== 'easy';
  const weakHere = (did === 'looked' || did === 'stuck') && level !== 'hard';
  if (!strongHere && !weakHere) return start;
  const others = (list: Area[]) => list.filter((a) => a !== area);
  return {
    level: start.level,
    strong: strongHere ? [area, ...others(start.strong)].slice(0, 3) : others(start.strong),
    weak: weakHere ? [area, ...others(start.weak)].slice(0, 3) : others(start.weak),
  };
}
