/**
 * What happens to somebody when people report or block them. Decided by us.
 *
 * HIS RULE, 13 SEPTEMBER 2026, and it overrides how a block used to read: a
 * block or a report is somebody's OPINION, never a verdict. "It's not like the
 * user's decision is final... we are the ones who need to make the decision."
 * Like chess.com's fair-play team: when somebody is reported, dig their history,
 * work out whether they are legit, and then act.
 *
 * So there are two separate things, and they never mix:
 *  - A BLOCK is a person's decision about who THEY sit with. It is honoured for
 *    that one pair, always, and it does nothing else. Somebody blocked at random
 *    by one person goes on being matched with everybody else. (`engine.ts`)
 *  - WHAT HAPPENS TO THE REPORTED PERSON is decided here, from all of it:
 *    how many different people, how serious, how credible each reporter is, and
 *    how many rooms they have sat in that went fine. Nothing here is ever a
 *    single person's say.
 *
 * THREE OUTCOMES. Clear. Watched - they keep being matched, just never with
 * somebody brand new, whose first room we will not gamble. Suspended - for a
 * day, then a week, then a month, only on fresh evidence each time, and lifted
 * on its own.
 *
 * WHAT IS NOT SAFETY AT ALL. "They were wasting my time" is a report about
 * engagement, and his rule for engagement is the opposite of this file: low
 * engagement gets MORE care, never a penalty. Those reports count for nothing
 * here. The private "did they work at it" answer after every room is the
 * engagement signal, and it lives in `engine.ts`, where it earns people better
 * partners rather than costing them anything.
 *
 * We have no recordings - calls are peer to peer - so the evidence is
 * repetition: several independent people, who have never met and cannot
 * coordinate, saying the same kind of thing. `schema.sql` said so on day one.
 *
 * Pure. `engine.sql` (`engine_judge`) is the enforcement and mirrors this;
 * `check-trust.ts` pins the rules and `check-engine-sql.ts` runs both.
 */

export type Severity = 'severe' | 'spam' | 'time' | 'other';

/**
 * A report reason, as `safety.ts` offers them. Matched on the start because a
 * detail can follow (`reason - what they wrote`). Anything unrecognised is
 * 'other' - taken seriously, but not as seriously as the two that are about
 * somebody's safety.
 */
export function severityOf(reason: string): Severity {
  const r = reason.trim().toLowerCase();
  if (r.startsWith('they were abusive') || r.startsWith('they shared something sexual')) return 'severe';
  if (r.startsWith('they were trying to sell')) return 'spam';
  if (r.startsWith('they were wasting my time')) return 'time';
  return 'other';
}

/**
 * How much one reporter's word counts. Somebody who reports most of the people
 * they sit with is telling us more about themselves than about the people -
 * their reports still count, at half.
 */
export function credibility(filed: number, rooms: number): number {
  return filed >= 3 && filed > 0.5 * rooms ? 0.5 : 1;
}

export type Report = {
  reporter: string;
  /** Their most serious report about this person inside the window. */
  severity: Severity;
  at: number;
  credible: number;
};

export type Evidence = {
  /** One per reporter, inside `WINDOW_DAYS`. */
  reports: Report[];
  /** Distinct people who blocked them without reporting, inside `WINDOW_DAYS`. */
  blockers: number;
  /** Rooms they actually sat in, inside `ROOMS_DAYS`. The denominator. */
  rooms: number;
  /** Rooms the other person answered about, inside `HISTORY_DAYS`, and how many said they worked at it. */
  answered: number;
  good: number;
  /** Suspensions inside `STRIKE_DAYS`, and when the last began. */
  strikes: number;
  lastStrikeAt: number | null;
};

export const WINDOW_DAYS = 30;
export const ROOMS_DAYS = 60;
export const HISTORY_DAYS = 90;
export const STRIKE_DAYS = 90;
export const SUSPENSION_DAYS = [1, 7, 30] as const;

export type Judgement = { state: 'clear' } | { state: 'watch' } | { state: 'suspend'; days: number };

function weigh(reports: Report[], counts: (s: Severity) => boolean): number {
  return reports.filter((r) => counts(r.severity)).reduce((sum, r) => sum + r.credible, 0);
}

/**
 * A long, good history makes one cluster of reports less conclusive: twelve
 * rooms or more, and three in four of the people who answered saying they
 * worked at it. It raises every bar by one. It never cancels a bar.
 */
export function wellKnown(e: Evidence): boolean {
  return e.rooms >= 12 && e.answered > 0 && e.good >= 0.75 * e.answered;
}

export function judge(e: Evidence): Judgement {
  const bump = wellKnown(e) ? 1 : 0;

  // Only what arrived after the last suspension can earn another. A report
  // about a room from before somebody was suspended has already been paid for.
  const fresh = e.lastStrikeAt === null ? e.reports : e.reports.filter((r) => r.at > e.lastStrikeAt!);
  const severe = weigh(fresh, (s) => s === 'severe');
  const serious = weigh(fresh, (s) => s !== 'time');
  const rooms = Math.max(e.rooms, 1);

  if (
    severe >= 3 + bump ||
    (severe >= 2 + bump && e.rooms <= 6) ||
    (serious >= 4 + bump && serious >= 0.25 * rooms)
  ) {
    return { state: 'suspend', days: SUSPENSION_DAYS[Math.min(e.strikes, SUSPENSION_DAYS.length - 1)] };
  }

  if (
    weigh(e.reports, (s) => s === 'severe') >= 1 ||
    weigh(e.reports, (s) => s !== 'time') >= 2 ||
    e.blockers >= 3
  ) {
    return { state: 'watch' };
  }
  return { state: 'clear' };
}
