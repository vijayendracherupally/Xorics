/**
 * What `/stats` shows: the shape `insights()` in `supabase/admin.sql` returns,
 * read leniently, plus the little arithmetic the charts need.
 *
 * Pure on purpose - no network, no React - so `check-insights.ts` can pin the
 * shape against the SQL that produces it. The two are written in two languages
 * in two files, and the only thing keeping them the same is that test.
 *
 * LENIENT FOR THE SAME REASON THE READINGS ARE: be strict about what we show,
 * generous about what we accept. A key the function stops returning is a zero
 * on one tile, not a blank page.
 */

export type Day = {
  day: string;
  /** Every account made up to and including this day. */
  accounts: number;
  joined: number;
  active: number;
  doubts: number;
  rooms: number;
  writeups: number;
};

export type Cohort = {
  /** Monday of the week they signed up, India time. */
  week: string;
  size: number;
  /** How many were active 1, 2, 3 and 4 weeks later. Null until that week has come. */
  later: (number | null)[];
};

export type Insights = {
  at: string;
  people: {
    accounts: number;
    new7: number;
    newPrev7: number;
    activeToday: number;
    active7: number;
    active30: number;
    cameBack: number;
  };
  funnel: {
    signedUp: number;
    introduced: number;
    asked: number;
    sat: number;
    answered: number;
    cameBack: number;
  };
  daily: Day[];
  /** Things done in the last 30 days, by hour of the day, 0-23. */
  hours: number[];
  /** The same, by day of the week, Monday first. */
  weekdays: number[];
  cohorts: Cohort[];
  doubts: {
    total: number;
    open: number;
    solved: number;
    sat: number;
    withdrew: number;
    medianWaitMin: number | null;
  };
  rooms: {
    total: number;
    medianMin: number | null;
    answered: number;
    happened: number;
    dropped: number;
    helpedYes: number;
    helpedSome: number;
    helpedNo: number;
    again: number;
    kept: number;
    notes: number;
  };
  writeups: {
    total: number;
    offered: number;
    rejected: number;
    ghosted: number;
    withdrew: number;
    waiting: number;
  };
  safety: { reports: number; blocks: number; noShows: number };
};

type Loose = Record<string, unknown>;

function obj(v: unknown): Loose {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {};
}

function num(v: unknown): number {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : 0;
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

function counts(v: unknown, length: number): number[] {
  const list = Array.isArray(v) ? v : [];
  return Array.from({ length }, (_, i) => num(list[i]));
}

function pick<K extends string>(v: unknown, keys: readonly K[]): Record<K, number> {
  const o = obj(v);
  return Object.fromEntries(keys.map((k) => [k, num(o[k])])) as Record<K, number>;
}

/** The function's reply, or null when it is not an answer at all. */
export function readInsights(raw: unknown): Insights | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Loose;
  const doubts = obj(r.doubts);
  const rooms = obj(r.rooms);

  return {
    at: typeof r.at === 'string' ? r.at : '',
    people: pick(r.people, [
      'accounts',
      'new7',
      'newPrev7',
      'activeToday',
      'active7',
      'active30',
      'cameBack',
    ] as const),
    funnel: pick(r.funnel, [
      'signedUp',
      'introduced',
      'asked',
      'sat',
      'answered',
      'cameBack',
    ] as const),
    daily: (Array.isArray(r.daily) ? r.daily : []).map((d) => {
      const o = obj(d);
      return {
        day: typeof o.day === 'string' ? o.day : '',
        accounts: num(o.accounts),
        joined: num(o.joined),
        active: num(o.active),
        doubts: num(o.doubts),
        rooms: num(o.rooms),
        writeups: num(o.writeups),
      };
    }),
    hours: counts(r.hours, 24),
    weekdays: counts(r.weekdays, 7),
    cohorts: (Array.isArray(r.cohorts) ? r.cohorts : []).map((c) => {
      const o = obj(c);
      return {
        week: typeof o.week === 'string' ? o.week : '',
        size: num(o.size),
        later: [o.w1, o.w2, o.w3, o.w4].map(numOrNull),
      };
    }),
    doubts: {
      ...pick(doubts, ['total', 'open', 'solved', 'sat', 'withdrew'] as const),
      medianWaitMin: numOrNull(doubts.medianWaitMin),
    },
    rooms: {
      ...pick(rooms, [
        'total',
        'answered',
        'happened',
        'dropped',
        'helpedYes',
        'helpedSome',
        'helpedNo',
        'again',
        'kept',
        'notes',
      ] as const),
      medianMin: numOrNull(rooms.medianMin),
    },
    writeups: pick(r.writeups, [
      'total',
      'offered',
      'rejected',
      'ghosted',
      'withdrew',
      'waiting',
    ] as const),
    safety: pick(r.safety, ['reports', 'blocks', 'noShows'] as const),
  };
}

/** A whole-number percentage, or null when there is nothing to divide by. */
export function share(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/** Where a series peaks, or null when it is all zeros - a peak of nothing is not a peak. */
export function peak(series: number[]): number | null {
  let best = -1;
  let at: number | null = null;
  series.forEach((n, i) => {
    if (n > best) {
      best = n;
      at = i;
    }
  });
  return best > 0 ? at : null;
}

/** "9 PM" from 21. The hour an Indian student would say out loud. */
export function hourLabel(h: number): string {
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${h < 12 ? 'AM' : 'PM'}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "13 Sep" from "2026-09-13", without a Date and so without a time zone. */
export function dayLabel(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return m && d ? `${d} ${MONTHS[m - 1]}` : iso;
}
