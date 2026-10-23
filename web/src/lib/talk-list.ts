/**
 * Conversations with Xorics, as a list somebody uses every day (23 October,
 * evening). Pure: no storage, no React - `server/check-talk-list.ts` drives it.
 *
 * His words, after seeing the first list: "it's really good that you add a
 * feature like your conversations... but we need to really think deep into it
 * ... this has been a day-to-day task. Those type of smallest features are
 * really important." So the list is built for the person who talks to it most
 * evenings, a month in, with forty of them:
 *  - WHEN: grouped the way a person thinks of them - today, yesterday, this
 *    week, this month, earlier - by India's calendar, not the browser's.
 *  - WHAT KIND: what they came in for (a problem solved, stuck, what to learn,
 *    the day, a doubt), so a glance finds "that one where I was stuck".
 *  - FIND: every word they typed into the box is searched - the title, the
 *    note, what's still open, and every line said when the words are here.
 *  - STILL OPEN: what was left hanging across all of them, as one list, so it
 *    can be picked up or let go - nothing quietly forgotten.
 *  - THEIR RHYTHM: the days they talked and for how long. A fact about their
 *    own week, never a score and never a streak to lose.
 */

import type { Intent, Line } from './live-talk.ts';

/** What the list needs of a conversation (a `Talk` is one). */
export type Kept = {
  id: string;
  startedAt: string;
  title: string | null;
  summary: string | null;
  open: string | null;
  source: Intent;
  seconds: number;
  lines: Line[];
};

/** What they came in for, as the list says it. */
export const KINDS: Record<Intent, { label: string; short: string }> = {
  solved: { label: 'A problem you solved', short: 'Solved' },
  stuck: { label: 'Stuck on something', short: 'Stuck' },
  learn: { label: 'What to learn next', short: 'Learning' },
  day: { label: 'How the day went', short: 'Your day' },
  doubt: { label: 'A doubt', short: 'Doubt' },
  again: { label: 'Carried on', short: 'Carried on' },
  open: { label: 'Talked it through', short: 'Talk' },
};

const IST = 5.5 * 3600_000;
const DAY = 86_400_000;

/** The day number in India: two times on the same Indian date share one. */
export function dayOf(t: string | number): number {
  const ms = typeof t === 'number' ? t : Date.parse(t);
  return Math.floor((ms + IST) / DAY);
}

export type GroupKey = 'today' | 'yesterday' | 'week' | 'month' | 'earlier';
const GROUP_LABEL: Record<GroupKey, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  week: 'Earlier this week',
  month: 'This month',
  earlier: 'Earlier',
};

export function groupOf(startedAt: string, now: number): GroupKey {
  const d = dayOf(now) - dayOf(startedAt);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 7) return 'week';
  if (d < 30) return 'month';
  return 'earlier';
}

/** Newest first, in groups; empty groups left out. */
export function grouped<T extends Kept>(talks: T[], now: number): { key: GroupKey; label: string; talks: T[] }[] {
  const order: GroupKey[] = ['today', 'yesterday', 'week', 'month', 'earlier'];
  const sorted = [...talks].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return order
    .map((key) => ({ key, label: GROUP_LABEL[key], talks: sorted.filter((t) => groupOf(t.startedAt, now) === key) }))
    .filter((g) => g.talks.length > 0);
}

/** Lower case, accents and punctuation gone, so "Floyd’s" finds "floyds". */
function flat(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Every word they typed is somewhere in it - title, note, still open, or the words said. */
export function matches(t: Kept, query: string): boolean {
  const words = flat(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const hay = flat([t.title ?? '', t.summary ?? '', t.open ?? '', KINDS[t.source]?.short ?? '', ...t.lines.map((l) => l.text)].join(' '));
  return words.every((w) => hay.includes(w));
}

export type Filter = 'all' | 'open' | Intent;

export function filtered<T extends Kept>(talks: T[], filter: Filter, query: string): T[] {
  return talks.filter((t) => {
    if (filter === 'open' && !t.open) return false;
    if (filter !== 'all' && filter !== 'open' && t.source !== filter) return false;
    return matches(t, query);
  });
}

/** The kinds that actually appear, most used first - the only filters worth offering. */
export function kindsIn(talks: Kept[]): Intent[] {
  const n = new Map<Intent, number>();
  for (const t of talks) n.set(t.source, (n.get(t.source) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

/** What was left hanging, newest first. */
export function stillOpen<T extends Kept>(talks: T[]): T[] {
  return [...talks].filter((t) => t.open).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export type Rhythm = {
  days: { day: number; label: string; minutes: number; count: number; today: boolean }[];
  minutes: number;
  count: number;
  daysTalked: number;
};

/** The last `span` days, oldest first: minutes talked and how many conversations, each day. */
export function rhythm(talks: Kept[], now: number, span = 7): Rhythm {
  const today = dayOf(now);
  const days = Array.from({ length: span }, (_, i) => {
    const day = today - (span - 1 - i);
    return { day, label: WEEKDAY[((day % 7) + 7 + 4) % 7], minutes: 0, count: 0, today: day === today };
  });
  for (const t of talks) {
    const slot = days.find((d) => d.day === dayOf(t.startedAt));
    if (!slot) continue;
    slot.count += 1;
    slot.minutes += Math.max(0, t.seconds) / 60;
  }
  for (const d of days) d.minutes = Math.round(d.minutes);
  return {
    days,
    minutes: days.reduce((a, d) => a + d.minutes, 0),
    count: days.reduce((a, d) => a + d.count, 0),
    daysTalked: days.filter((d) => d.count > 0).length,
  };
}

/** How long ago, the way a person says it. */
export function agoOf(startedAt: string, now: number): string {
  const ms = now - Date.parse(startedAt);
  if (!Number.isFinite(ms)) return '';
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const days = dayOf(now) - dayOf(startedAt);
  if (days === 0) return `${Math.floor(min / 60)} h ago`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(startedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}

/** How long it ran. */
export function lengthOf(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return 'Under a minute';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim();
}

/** A line's place in the conversation, m:ss from the start. */
export function stamp(atMs: number): string {
  const s = Math.max(0, Math.floor(atMs / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A conversation as plain text, for copying out: the note, then every line. */
export function asText(t: Kept, name: string): string {
  const head = [name, t.summary ?? '', t.open ? `Still open: ${t.open}` : ''].filter(Boolean).join('\n');
  const body = t.lines.map((l) => `${l.who === 'you' ? 'You' : 'Xorics'} (${stamp(l.at)}): ${l.text}`).join('\n');
  return body ? `${head}\n\n${body}` : head;
}

/** A title they typed, made fit to keep: one line, not empty, not endless. */
export function cleanTitle(s: string): string | null {
  const t = s.replace(/\s+/g, ' ').trim().slice(0, 120);
  return t.length >= 2 ? t : null;
}
