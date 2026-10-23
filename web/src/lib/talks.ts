'use client';

/**
 * Conversations with Xorics, kept (23 October). His words: "why is the
 * conversation not kept? The entire point... is to have it and check it out
 * what exactly is happening." Every conversation is kept on the account - the
 * words both ways as text, never audio - with a title and a short note, and
 * the notes are what Xorics remembers next time.
 *
 * WHERE: `talks` in the database (supabase/talks.sql - only its owner can
 * read it), and this device's storage as well, so a conversation is never
 * lost to a dropped connection and the list draws at once. Until talks.sql is
 * run, this device's storage is all there is, and the screens say "on this
 * device"; the first time the table answers, what this device holds goes up.
 */

import { useSyncExternalStore } from 'react';
import { authHeaders } from './api';
import { getSupabase } from './supabase-client';
import { REMEMBER, worthKeeping, type Intent, type Line, type Remembered, type Summary } from './live-talk';

export type Talk = {
  id: string;
  startedAt: string;
  updatedAt: string;
  title: string | null;
  summary: string | null;
  open: string | null;
  source: Intent;
  voice: string | null;
  /** Empty in a list read from the account: the words come with `getTalk`. */
  lines: Line[];
  seconds: number;
};

type Where = 'account' | 'device';
type State = { talks: Talk[]; ready: boolean; where: Where };

/** This device keeps the latest this many, words and all. */
const KEEP_HERE = 40;
const keyOf = (uid: string) => `honest-room.talks.${uid}`;

/* ---- this device ------------------------------------------------------------ */

function readHere(uid: string): Talk[] {
  try {
    const got = JSON.parse(localStorage.getItem(keyOf(uid)) ?? '[]') as Talk[];
    return Array.isArray(got) ? got.filter((t) => t && typeof t.id === 'string') : [];
  } catch {
    return [];
  }
}

function writeHere(uid: string, talks: Talk[]) {
  try {
    localStorage.setItem(keyOf(uid), JSON.stringify(talks.slice(0, KEEP_HERE)));
  } catch {
    // Full or blocked: the account copy, if there is one, still has it.
    try {
      localStorage.setItem(keyOf(uid), JSON.stringify(talks.slice(0, 10)));
    } catch {
      // Nothing more to do.
    }
  }
}

/* ---- the account ------------------------------------------------------------ */

let table: Promise<boolean> | null = null;

/** Whether talks.sql has been run. Asked once per tab. */
function tableThere(): Promise<boolean> {
  table ??= (async () => {
    const db = getSupabase();
    if (!db) return false;
    const { error } = await db.from('talks').select('id').limit(1);
    return !error;
  })();
  return table;
}

type Row = {
  id: string;
  started_at: string;
  updated_at: string;
  title: string | null;
  summary: string | null;
  open: string | null;
  source: string;
  voice: string | null;
  lines?: unknown;
  seconds: number;
};

const LIST = 'id, started_at, updated_at, title, summary, open, source, voice, seconds';

function fromRow(r: Row): Talk {
  return {
    id: r.id,
    startedAt: r.started_at,
    updatedAt: r.updated_at,
    title: r.title,
    summary: r.summary,
    open: r.open,
    source: (r.source as Intent) ?? 'open',
    voice: r.voice,
    lines: Array.isArray(r.lines) ? (r.lines as Line[]) : [],
    seconds: r.seconds ?? 0,
  };
}

function toRow(t: Talk) {
  return {
    id: t.id,
    started_at: t.startedAt,
    updated_at: t.updatedAt,
    title: t.title?.slice(0, 120) ?? null,
    summary: t.summary?.slice(0, 600) ?? null,
    open: t.open?.slice(0, 300) ?? null,
    source: t.source,
    voice: t.voice,
    lines: t.lines,
    seconds: Math.max(0, Math.min(86_400, Math.round(t.seconds))),
  };
}

/* ---- the store -------------------------------------------------------------- */

const states = new Map<string, State>();
const listeners = new Map<string, Set<() => void>>();
const loading = new Set<string>();
const EMPTY: State = { talks: [], ready: false, where: 'device' };

function emit(uid: string) {
  listeners.get(uid)?.forEach((f) => f());
}

function set(uid: string, next: State) {
  states.set(uid, next);
  emit(uid);
}

function byNewest(a: Talk, b: Talk) {
  return b.startedAt.localeCompare(a.startedAt);
}

/** Both copies, the newer of each kept; words kept from whichever has them. */
function merged(here: Talk[], there: Talk[]): Talk[] {
  const all = new Map<string, Talk>();
  for (const t of there) all.set(t.id, t);
  for (const t of here) {
    const o = all.get(t.id);
    if (!o) all.set(t.id, t);
    else {
      const newer = t.updatedAt > o.updatedAt ? t : o;
      all.set(t.id, { ...newer, lines: newer.lines.length ? newer.lines : t.lines.length ? t.lines : o.lines });
    }
  }
  return [...all.values()].sort(byNewest);
}

async function load(uid: string) {
  if (loading.has(uid)) return;
  loading.add(uid);
  const here = readHere(uid);
  set(uid, { talks: here.sort(byNewest), ready: false, where: 'device' });
  try {
    const db = getSupabase();
    if (!db || !(await tableThere())) {
      set(uid, { talks: here.sort(byNewest), ready: true, where: 'device' });
      return;
    }
    const { data, error } = await db.from('talks').select(LIST).order('started_at', { ascending: false }).limit(100);
    if (error) {
      set(uid, { talks: here.sort(byNewest), ready: true, where: 'device' });
      return;
    }
    const there = (data as Row[]).map(fromRow);
    const ids = new Set(there.map((t) => t.id));
    // Kept on this device before the account could hold them: up they go.
    const missing = here.filter((t) => !ids.has(t.id) && t.lines.length > 0);
    if (missing.length) await db.from('talks').upsert(missing.map(toRow));
    set(uid, { talks: merged(here, there), ready: true, where: 'account' });
  } finally {
    loading.delete(uid);
  }
}

function subscribe(uid: string, fire: () => void) {
  let mine = listeners.get(uid);
  if (!mine) {
    mine = new Set();
    listeners.set(uid, mine);
  }
  mine.add(fire);
  if (!states.has(uid)) void load(uid);
  const these = mine;
  return () => {
    these.delete(fire);
  };
}

/** Their conversations, newest first. */
export function useTalks(uid: string | null | undefined): State {
  return useSyncExternalStore(
    (fire) => (uid ? subscribe(uid, fire) : () => {}),
    () => (uid ? (states.get(uid) ?? EMPTY) : EMPTY),
    () => EMPTY,
  );
}

/** Read again from the account - after a conversation ends on another screen. */
export function refreshTalks(uid: string) {
  void load(uid);
}

/** One conversation, words and all. */
export async function getTalk(uid: string, id: string): Promise<Talk | null> {
  const known = (states.get(uid)?.talks ?? readHere(uid)).find((t) => t.id === id);
  if (known && known.lines.length) return known;
  const db = getSupabase();
  if (db && (await tableThere())) {
    const { data } = await db.from('talks').select(`${LIST}, lines`).eq('id', id).maybeSingle();
    if (data) return fromRow(data as Row);
  }
  return known ?? null;
}

/**
 * Keep it: on this device at once, and on the account. Called as the
 * conversation goes, so a closed tab or a dropped line loses nothing.
 */
export async function keepTalk(uid: string, t: Talk): Promise<void> {
  const here = readHere(uid).filter((x) => x.id !== t.id);
  writeHere(uid, [t, ...here].sort(byNewest));
  const was = states.get(uid);
  if (was) set(uid, { ...was, talks: [t, ...was.talks.filter((x) => x.id !== t.id)].sort(byNewest) });
  const db = getSupabase();
  if (db && (await tableThere())) await db.from('talks').upsert(toRow(t));
}

/**
 * Change the title, or close what was left open, without touching anything
 * else - a conversation read from the account's list carries no words, and
 * keeping that copy whole would write its words away.
 */
export async function patchTalk(uid: string, id: string, patch: { title?: string; open?: null }): Promise<void> {
  const updatedAt = new Date().toISOString();
  const apply = <T extends Talk>(t: T): T => (t.id === id ? { ...t, ...patch, updatedAt } : t);
  writeHere(uid, readHere(uid).map(apply));
  const was = states.get(uid);
  if (was) set(uid, { ...was, talks: was.talks.map(apply) });
  const db = getSupabase();
  if (db && (await tableThere())) {
    const row: Record<string, unknown> = { updated_at: updatedAt };
    if (patch.title !== undefined) row.title = patch.title.slice(0, 120);
    if (patch.open !== undefined) row.open = null;
    await db.from('talks').update(row).eq('id', id);
  }
}

export async function forgetTalk(uid: string, id: string): Promise<void> {
  writeHere(uid, readHere(uid).filter((t) => t.id !== id));
  const was = states.get(uid);
  if (was) set(uid, { ...was, talks: was.talks.filter((t) => t.id !== id) });
  const db = getSupabase();
  if (db && (await tableThere())) await db.from('talks').delete().eq('id', id);
}

/** What Xorics remembers going into the next one: the notes, never the words. */
export function memoryOf(talks: Talk[], skip?: string): Remembered[] {
  return talks
    .filter((t) => t.id !== skip && t.title && t.summary)
    .slice(0, REMEMBER)
    .map((t) => ({ at: t.startedAt, title: t.title!, summary: t.summary!, open: t.open }));
}

/** A new conversation's id, made here so it can be kept before the account answers. */
export function newTalkId(): string {
  return crypto.randomUUID();
}

/**
 * The note a conversation is remembered by - a title, a sentence or two, and
 * what is still open - asked of the reading pool once it has ended, and kept.
 * Returns the conversation with it, or as it was if no note came.
 */
export async function noteTalk(uid: string, talk: Talk): Promise<Talk> {
  if (!worthKeeping(talk.lines)) return talk;
  try {
    const r = await fetch('/api/live', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ sum: talk.lines }),
      signal: AbortSignal.timeout(30_000),
    });
    const d = r.ok ? ((await r.json()) as { summary?: Summary | null }) : null;
    if (!d?.summary) return talk;
    const done = { ...talk, ...d.summary, updatedAt: new Date().toISOString() };
    await keepTalk(uid, done).catch(() => {});
    return done;
  } catch {
    return talk;
  }
}

/** What a conversation is called before it has a note: its first words. */
export function nameOf(t: Talk): string {
  if (t.title) return t.title;
  const first = t.lines.find((l) => l.who === 'you')?.text ?? '';
  if (!first) return 'A conversation';
  const words = first.split(/\s+/).slice(0, 8).join(' ');
  return words.length < first.length ? `${words}…` : words;
}

/** When it was and how long, the way the list and the page head say it. */
export function whenOf(t: Talk): string {
  const d = new Date(t.startedAt);
  const day = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const mins = Math.max(1, Math.round(t.seconds / 60));
  return `${day} · ${time} · ${mins} min`.toUpperCase();
}
