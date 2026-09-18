/**
 * NO DOUBT LEFT HANGING. His promise, 18 September 2026: "we will never let
 * the doubt go past it - we either re-ask it or give you an answer or give you
 * a reality check, but somehow we will make sure it is solved."
 *
 * Until then a doubt ended the moment a room opened: Waiting.tsx closes it as
 * 'sat', and unless somebody had pressed "Put my room back up" it was simply
 * gone - solved or not. Now, after every room, the debrief asks whether it is
 * solved, and one that is not stays HERE: on Home as STILL OPEN, one press
 * from the choices (put it back up, a worked answer, what to learn first),
 * until the person says it is solved or lets it go.
 *
 * His choices, asked as four questions the same day: the person chooses what
 * happens next; the answer is a ladder; the reality check shows only when a
 * model sees a gap; and an open doubt stays on Home with one reminder the next
 * morning, if they allow notifications.
 *
 * THE RULES, and `check-follow.ts` pins each one:
 *  - At most `MOST` open at once, newest first. A backlog of unsolved doubts is
 *    a guilt counter, which nudge.ts already refuses to be; the oldest drops
 *    off when a fourth arrives, rather than piling up.
 *  - ONE reminder per doubt, the next morning (`morningAfter`, the same rule
 *    as "Remind me tomorrow"), never a daily nag. After that Home still shows
 *    it - it is theirs until they close it - but nothing pings them again.
 *  - Keyed by the doubt's row when there is one, by its words when there is
 *    not (a room by code never posted anything), so saying the same thing
 *    again replaces rather than duplicates.
 *
 * Pure: no storage, no React. `following.ts` keeps it on the device and on the
 * account.
 */

import { sameTopic, topicName } from './answer.ts';

/** A doubt that a room did not solve, held until it is. */
export type Open = {
  /** The doubt's row in the doubts table, when it was ever posted. */
  id: string | null;
  /** Their words, cut to `SAID_MAX` - the row has the rest. */
  said: string;
  /** What they were asking, as the card's title lines. */
  asks: string[];
  /**
   * What they said after the room about where they got to - so a worked answer
   * starts from there rather than from zero. Cut to `AFTER_MAX`.
   */
  after: string;
  /** When the room that did not solve it ended. */
  at: number;
  /** The one reminder: when it is due, and whether it went. */
  remindAt: number;
  reminded: boolean;
  /**
   * What a model said it builds on, and whether it looked like a gap - the
   * reality check. Null until asked; `gap: false` is an answer too.
   */
  leans: { on: string[]; gap: boolean } | null;
};

/** At most this many open at once. */
export const MOST = 3;

/**
 * How much of their words travel with it. The list rides on the account, which
 * rides in every request's token, so it carries a card's worth and no more.
 */
export const SAID_MAX = 400;

/** The same reasoning, for what they said after the room. */
export const AFTER_MAX = 500;

/**
 * When "tomorrow" is. The next morning, not twenty-four hours later and not
 * midnight: somebody who finishes a room at eleven at night meant "not
 * tonight"; somebody who finishes at four in the afternoon meant "not today".
 * Seven in the morning is the earliest either would want to see it, and it is
 * never less than six hours away, so a room at four in the morning does not
 * ping at seven. (Moved here from nudge.ts, which uses the same rule.)
 */
export function morningAfter(from: number): number {
  const at = new Date(from);
  at.setHours(7, 0, 0, 0);
  while (at.getTime() < from + 6 * 60 * 60 * 1000) at.setDate(at.getDate() + 1);
  return at.getTime();
}

/** What identifies one open doubt: its row, or its words. */
export function keyOf(o: Pick<Open, 'id' | 'said'>): string {
  if (o.id) return `id:${o.id}`;
  return `said:${o.said.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 120)}`;
}

/** Hold a doubt a room did not solve. Replaces the same doubt; newest first; at most MOST. */
export function keep(
  list: Open[],
  doubt: { id: string | null; said: string; asks: string[]; after?: string },
  now: number,
): Open[] {
  const said = doubt.said.trim().slice(0, SAID_MAX);
  if (!said) return list;
  const entry: Open = {
    id: doubt.id,
    said,
    asks: cleanAsks(doubt.asks),
    after: (doubt.after ?? '').trim().slice(0, AFTER_MAX),
    at: now,
    remindAt: morningAfter(now),
    reminded: false,
    leans: null,
  };
  // The same doubt is the same row OR the same words: one put back up after a
  // room gets a new row, and a second room on it must replace, not duplicate.
  const same = (o: Open) => keyOf(o) === keyOf(entry) || sameWords(o.said, said);
  const had = list.find(same);
  // What a model already said it builds on is still true of the same words.
  if (had?.leans) entry.leans = had.leans;
  return [entry, ...list.filter((o) => !same(o))].slice(0, MOST);
}

/** Whether two tellings of a doubt are the same words, however spaced. */
export function sameWords(a: string, b: string): boolean {
  const bare = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, SAID_MAX);
  return bare(a) === bare(b);
}

/** Solved, let go, or back in the lobby: no longer held here. */
export function drop(list: Open[], key: string): Open[] {
  return list.filter((o) => keyOf(o) !== key);
}

/**
 * Past this, a reminder is a reproach rather than a reminder - the same four
 * days as nudge.ts. The doubt stays on Home; nothing pings about it any more.
 */
export const REMIND_WITHIN_MS = 4 * 24 * 60 * 60 * 1000;

/** The one reminder that is due now, if any. */
export function due(list: Open[], now: number): Open | null {
  return list.find((o) => !o.reminded && now >= o.remindAt && now < o.at + REMIND_WITHIN_MS) ?? null;
}

export function markReminded(list: Open[], key: string): Open[] {
  return list.map((o) => (keyOf(o) === key ? { ...o, reminded: true } : o));
}

/** Record what the reality check found for this doubt. */
export function withLeans(list: Open[], key: string, leans: { on: string[]; gap: boolean }): Open[] {
  return list.map((o) => (keyOf(o) === key ? { ...o, leans: cleanLeans(leans) } : o));
}

function cleanAsks(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw
        .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
        .map((a) => a.trim().slice(0, 140))
        .slice(0, 3)
    : [];
}

/**
 * What it builds on: up to three short names, and whether it looked like a gap.
 * Anything that IS what the doubt is about (`about`, when the model named it)
 * is not something to learn first - see `sameTopic` in answer.ts.
 */
export function cleanLeans(raw: unknown): { on: string[]; gap: boolean } | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { about?: unknown; on?: unknown; gap?: unknown };
  const about = typeof r.about === 'string' ? r.about.trim() : '';
  const on = Array.isArray(r.on)
    ? [
        ...new Set(
          r.on
            .filter((t): t is string => typeof t === 'string')
            .map((t) => topicName(t))
            .filter((t) => t.length > 0 && !(about && sameTopic(t, about))),
        ),
      ].slice(0, 3)
    : [];
  // A gap with nothing named is not something anybody can act on.
  return { on, gap: r.gap === true && on.length > 0 };
}

/**
 * Whatever came out of storage or off the account, as a list that can be
 * trusted. Anything malformed is dropped rather than repaired: a reminder
 * about half a doubt is worse than none.
 */
export function cleanList(raw: unknown): Open[] {
  if (!Array.isArray(raw)) return [];
  const out: Open[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Partial<Record<keyof Open, unknown>>;
    const said = typeof o.said === 'string' ? o.said.trim().slice(0, SAID_MAX) : '';
    const at = typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0;
    if (!said || !at) continue;
    const entry: Open = {
      id: typeof o.id === 'string' && o.id ? o.id : null,
      said,
      asks: cleanAsks(o.asks),
      after: typeof o.after === 'string' ? o.after.trim().slice(0, AFTER_MAX) : '',
      at,
      remindAt: typeof o.remindAt === 'number' && Number.isFinite(o.remindAt) ? o.remindAt : morningAfter(at),
      reminded: o.reminded === true,
      leans: o.leans == null ? null : cleanLeans(o.leans),
    };
    if (out.some((x) => keyOf(x) === keyOf(entry))) continue;
    out.push(entry);
  }
  return out.sort((a, b) => b.at - a.at).slice(0, MOST);
}

/**
 * Two copies of the list - this device's and the account's - as one.
 *
 * The later change wins whole. Merging item by item would bring back a doubt
 * that was let go on the phone the moment the laptop pushed its older copy,
 * which is the product refusing to let somebody close something.
 */
export function newer(
  a: { list: Open[]; changed: number } | null,
  b: { list: Open[]; changed: number } | null,
): { list: Open[]; changed: number } {
  if (!a) return b ?? { list: [], changed: 0 };
  if (!b) return a;
  return b.changed > a.changed ? b : a;
}
