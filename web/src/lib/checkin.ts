/**
 * A spoken check, offered when the engine thinks the moment is right
 * (19 September).
 *
 * HIS WORDS. "Skill assessment is just a technical word." Inside Xorics it
 * means knowing the person: how they think, how far they have come, how well
 * they can explain a problem or their own reasoning. That is for us - who they
 * meet, what we suggest next - and it is for them, because being understood is
 * what keeps somebody coming back. WHEN it happens is not a number in the code
 * ("after two doubts, or three, or ten"): the AI engine decides, from the whole
 * of what the person has done. And they must come away having LEARNED
 * something - the problem is written for them, the questions are thoughtful,
 * and it ends on what they did well, one thing to try next, the idea
 * underneath and how this kind of problem is usually cracked.
 *
 * WHAT CODE STILL DECIDES: the limits. The engine is asked at most once a day,
 * never while an offer is waiting, never for days after a check or a "not
 * now", and never about somebody we know nothing about. A prompt is a request;
 * a limit in code is a guarantee - the same line the humility filter holds.
 *
 * THE OLDER CHECK STAYS. `/assessment` without an offer is still the ten
 * minutes built on a pattern seen three times (assessment.ts). It is what runs
 * where there is no model key, because this one cannot run at all without one.
 *
 * Pure: no React, no storage, no network. `use-checkin.ts` keeps the state;
 * `check-checkin.ts` pins every rule here.
 */

import { judges, topicName, unjudged } from './answer.ts';
import { quoted } from './reading.ts';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** The engine is asked at most this often from Home. */
export const ASK_EVERY_MS = 20 * HOUR;
/** A doubt just marked solved is a moment - but not twice in a couple of hours. */
export const ASK_AFTER_SOLVED_MS = 2 * HOUR;
/** Quiet after a check, whatever the engine thinks. */
export const AFTER_DONE_MS = 3 * DAY;
/** "Not now" means not now: no new offer for a while. */
export const AFTER_NOT_NOW_MS = 2 * DAY;
/** An offer nobody took is stale after this. */
export const OFFER_LIFE_MS = 7 * DAY;
/** Ideas already covered, kept so the engine does not repeat itself. */
export const DONE_CAP = 30;
/** Below this much known about somebody there is nothing to personalise. */
export const KNOWN_ENOUGH = 1;

export type Level = 'easy' | 'medium' | 'hard';

/** A problem the engine wrote for one person. The shape `/assessment` watches. */
export type Picked = {
  id: string;
  /** What it teaches, the way a textbook names it. Shown only at the end. */
  idea: string;
  /** A short title, in plain words: "the longest calm stretch". */
  name: string;
  /** Why this one, for them, in one line about what they have been doing. */
  hook: string;
  /** Two or three sentences somebody could read aloud. No code, no jargon. */
  statement: string;
  /** What it turns on. Never shown to them; the watcher listens for it. */
  crux: string;
  /** Questions worth asking, in the order they become useful. */
  ask: string[];
  level: Level;
  madeAt: number;
};

/** How it ends: what they did, what to try, and what to take away. */
export type Wrap = {
  /** What they did well, specific, each with their own words when we have them. */
  well: { text: string; quote: string }[];
  /** One thing to try next time. */
  next: string;
  /** The idea underneath, named and explained. */
  idea: { name: string; explain: string };
  /** How this kind of problem is usually cracked, as steps in words. */
  steps: string[];
  /** One hedged line they may keep on their record, or nothing. */
  note: string;
};

export type Checkin = {
  offer: Picked | null;
  /** Last time the engine was asked, whatever it said. */
  askedAt: number;
  notNowAt: number;
  doneAt: number;
  /** Ideas already covered, oldest first. */
  done: string[];
  /** For merging two devices: the later change wins whole. */
  changed: number;
};

export const NONE: Checkin = { offer: null, askedAt: 0, notNowAt: 0, doneAt: 0, done: [], changed: 0 };

/* ---- when -------------------------------------------------------------- */

/** The offer waiting for them, or nothing. */
export function live(c: Checkin, now: number): Picked | null {
  const o = c.offer;
  if (!o) return null;
  if (now - o.madeAt > OFFER_LIFE_MS) return null;
  if (c.notNowAt >= o.madeAt || c.doneAt >= o.madeAt) return null;
  return o;
}

export type Reason = 'home' | 'solved';

/**
 * Whether the engine may be asked now. Everything here is a limit, never the
 * decision itself - the engine can still say "not yet".
 */
export function mayAsk(c: Checkin, now: number, known: number, reason: Reason): boolean {
  if (known < KNOWN_ENOUGH) return false;
  if (live(c, now)) return false;
  if (now - c.doneAt < AFTER_DONE_MS) return false;
  if (now - c.notNowAt < AFTER_NOT_NOW_MS) return false;
  const gap = reason === 'solved' ? ASK_AFTER_SOLVED_MS : ASK_EVERY_MS;
  return now - c.askedAt >= gap;
}

export function asked(c: Checkin, now: number): Checkin {
  return { ...c, askedAt: now, changed: now };
}

export function offered(c: Checkin, picked: Picked, now: number): Checkin {
  return { ...c, offer: picked, askedAt: now, changed: now };
}

export function notNow(c: Checkin, now: number): Checkin {
  return { ...c, offer: null, notNowAt: now, changed: now };
}

/** They did it. Counted from the moment they finish, whatever the ending says. */
export function finished(c: Checkin, idea: string, now: number): Checkin {
  const name = topicName(idea.trim());
  const done = name ? [...c.done.filter((d) => d.toLowerCase() !== name.toLowerCase()), name].slice(-DONE_CAP) : c.done;
  return { ...c, offer: null, doneAt: now, done, changed: now };
}

/** Two devices' copies: the later change wins whole, like the open doubts. */
export function newer(here: Checkin, there: Checkin | null): Checkin {
  if (!there) return here;
  return there.changed > here.changed ? there : here;
}

/* ---- what the engine is told ------------------------------------------- */

export type Person = {
  /** Their record: what they said, what we noticed and they let stand. */
  lines: { text: string; source: string; times: number; said: string[] }[];
  /** Their recent doubts, newest first. */
  doubts: { said: string; asks: string[]; at: number; closed: string | null }[];
  /** Doubts a room did not solve, still open. */
  open: { said: string; asks: string[] }[];
  /** Ideas earlier checks already covered. */
  done: string[];
  reason: Reason;
};

/** How much there is to go on. */
export function known(p: Person): number {
  return p.lines.length + p.doubts.length + p.open.length;
}

const CONTEXT_MAX = 6000;

function day(at: number, now: number): string {
  const days = Math.max(0, Math.floor((now - at) / DAY));
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

/**
 * Everything the engine reads about somebody, as plain text. Their words stay
 * their words; nothing here says who they are - no username, no id.
 */
export function describe(p: Person, now: number): string {
  const parts: string[] = [];
  parts.push(
    p.reason === 'solved'
      ? 'WHY YOU ARE BEING ASKED NOW: they have just said a doubt is solved.'
      : 'WHY YOU ARE BEING ASKED NOW: they have opened the app.',
  );
  if (p.doubts.length) {
    parts.push(
      `THEIR RECENT DOUBTS, newest first, in their own words:\n${p.doubts
        .slice(0, 6)
        .map((d) => {
          const titles = d.asks.length ? ` [${d.asks.join(' / ')}]` : '';
          const state = d.closed === 'solved' ? 'solved' : d.closed === 'sat' ? 'talked through with somebody' : d.closed ? d.closed : 'still up';
          return `- ${day(d.at, now)}, ${state}${titles}: ${d.said.slice(0, 400)}`;
        })
        .join('\n')}`,
    );
  }
  if (p.open.length) {
    parts.push(
      `DOUBTS A ROOM DID NOT SOLVE, still open:\n${p.open
        .slice(0, 3)
        .map((o) => `- ${o.asks.length ? `[${o.asks.join(' / ')}] ` : ''}${o.said.slice(0, 300)}`)
        .join('\n')}`,
    );
  }
  if (p.lines.length) {
    parts.push(
      `THEIR RECORD (what they told us, and what we noticed and they let stand):\n${p.lines
        .slice(0, 12)
        .map((l) => {
          const who = l.source === 'said' || l.source === 'signup' ? 'they said' : l.source === 'partner' ? 'a partner thought' : 'we noticed';
          const words = l.said.length ? ` - in their words: "${l.said[l.said.length - 1].slice(0, 200)}"` : '';
          return `- ${l.text} (${who}, ${l.times} time${l.times === 1 ? '' : 's'})${words}`;
        })
        .join('\n')}`,
    );
  }
  parts.push(
    p.done.length
      ? `IDEAS EARLIER CHECKS ALREADY COVERED, do not repeat: ${p.done.join(', ')}`
      : 'THEY HAVE NOT HAD A CHECK BEFORE.',
  );
  return parts.join('\n\n').slice(0, CONTEXT_MAX);
}

/* ---- what comes back, checked rather than trusted ----------------------- */

/** The reading's own rule: nothing that says what somebody is. */
const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;
/** Praise that says nothing. What they did well has to be something they did. */
const EMPTY_PRAISE = /\b(?:great job|good job|well done|excellent|brilliant|amazing|awesome|perfect|fantastic|impressive|outstanding|superb)\b/i;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** A title somebody could say: no brackets, no full stop, not shouted. */
function titleOf(raw: string): string {
  const t = raw
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/["“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.:;,!]+$/, '');
  return t.length > 60 ? t.slice(0, 60).replace(/\s+\S*$/, '') : t;
}

/**
 * The engine's problem, or null. `offer: false` is a real answer - not now -
 * and so is anything we cannot put in front of somebody: a statement too thin
 * to think about, no questions, or no idea of what it turns on.
 */
export function cleanPicked(raw: unknown, id: string, now: number): Picked | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.offer !== true) return null;

  const statement = str(r.statement, 700);
  const crux = str(r.crux, 300);
  const idea = topicName(str(r.idea, 120));
  const name = titleOf(str(r.name, 120));
  // Code in a problem meant to be talked through out loud is a problem to read,
  // not to think about. And a statement that judges is not a problem at all.
  if (statement.length < 40 || /```|\bdef \w+\(|function\s*\w*\(/.test(statement) || judges(statement)) return null;
  if (!crux || !idea || !name) return null;

  const ask = (Array.isArray(r.ask) ? r.ask : [])
    .map((q) => str(q, 180))
    .filter((q) => q && !VERDICT.test(q) && !EMPTY_PRAISE.test(q))
    .slice(0, 5);
  if (ask.length < 2) return null;

  const hookRaw = str(r.hook, 180);
  const hook = hookRaw && !VERDICT.test(hookRaw) && !judges(hookRaw) && !EMPTY_PRAISE.test(hookRaw) ? hookRaw : '';
  const level: Level = r.level === 'easy' || r.level === 'hard' ? r.level : 'medium';

  return { id, idea, name, hook, statement, crux, ask, level, madeAt: now };
}

/**
 * The ending, or null. The teaching has to be there - the idea and at least
 * two steps - because learning something is the point; what they did well may
 * be empty when they said very little, and the screen says so.
 */
export function cleanWrap(raw: unknown, theySaid: string): Wrap | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const well = (Array.isArray(r.well) ? r.well : [])
    .map((w) => {
      const o = (w && typeof w === 'object' ? w : {}) as Record<string, unknown>;
      const text = str(o.text, 220);
      return { text, quote: quoted(str(o.quote, 300), theySaid) ?? '' };
    })
    .filter((w) => w.text && !VERDICT.test(w.text) && !judges(w.text) && !EMPTY_PRAISE.test(w.text))
    .slice(0, 3);

  const nextRaw = str(r.next, 260);
  const next = nextRaw && !VERDICT.test(nextRaw) && !judges(nextRaw) ? nextRaw : '';

  const ideaRaw = (r.idea && typeof r.idea === 'object' ? r.idea : {}) as Record<string, unknown>;
  const idea = { name: topicName(str(ideaRaw.name, 120)), explain: unjudged(str(ideaRaw.explain, 1000)) };

  const steps = (Array.isArray(r.steps) ? r.steps : [])
    .map((s) => unjudged(str(s, 320)))
    .filter(Boolean)
    .slice(0, 7);

  const noteRaw = str(r.note, 160);
  const note = noteRaw && !VERDICT.test(noteRaw) && !judges(noteRaw) && !EMPTY_PRAISE.test(noteRaw) ? noteRaw : '';

  if (!idea.name || !idea.explain || steps.length < 2) return null;
  return { well, next, idea, steps, note };
}

/** A stored copy, cleaned: storage and the account are both untrusted. */
export function cleanCheckin(raw: unknown): Checkin | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  let offer: Picked | null = null;
  if (r.offer && typeof r.offer === 'object') {
    const o = r.offer as Record<string, unknown>;
    offer = cleanPicked({ ...o, offer: true }, str(o.id, 40) || 'pk', num(o.madeAt));
  }
  const done = (Array.isArray(r.done) ? r.done : [])
    .map((d) => str(d, 60))
    .filter(Boolean)
    .slice(-DONE_CAP);
  return {
    offer,
    askedAt: num(r.askedAt),
    notNowAt: num(r.notNowAt),
    doneAt: num(r.doneAt),
    done,
    changed: num(r.changed),
  };
}
