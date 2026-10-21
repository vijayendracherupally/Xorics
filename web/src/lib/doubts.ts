'use client';

/**
 * Where a posted doubt lives, so it outlives the tab it was posted from.
 *
 * The lobby used to be presence and nothing else: a room existed while that
 * browser sat on the page and vanished the moment it did not. With two users
 * who are rarely online in the same minute that is a permanently empty lobby,
 * which is the product failing at the only thing it does.
 *
 * HIS RULE: a doubt sits there until the person marks it solved, or until they
 * sat with somebody. Not until they close a tab.
 *
 * PRESENCE IS STILL THE OTHER HALF, and the two answer different questions.
 * The table says WHAT IS OPEN. Presence says WHO IS HERE RIGHT NOW. You can
 * only walk into a room whose owner is actually present - a knock at an empty
 * house is a dead click - so the lobby shows both and says which is which.
 *
 * Detection is the same as `writeups.ts` and `use-ledger.ts`: ask for one row,
 * and a missing table comes back as PGRST205 rather than an error anybody has
 * to interpret. Until `supabase/doubts.sql` is run this falls back to the one
 * browser, which is exactly the behaviour that existed before it.
 *
 * SINCE 13 SEPTEMBER A POST IS ALSO FILED, silently, for the engine: the area,
 * how hard the problem is and what kind of stuck it is, as the model read them
 * (`filing.ts`). The filing goes to a table no browser can read, through
 * `file_doubt()` in engine.sql, and a post that cannot be filed - no reading,
 * no engine yet - still goes up exactly as before.
 */

import { getSupabase } from '@/lib/supabase-client';
import type { Notice } from '@/lib/reading';
import type { Filing } from '@/lib/filing';
import { fromStored, isBriefPart, toStored, type Brief } from '@/lib/brief';
import { fileDoubt } from '@/lib/matchmaker';

export type Kind = 'supabase' | 'local';

/** Why a doubt is no longer in the lobby. */
export type Closed = 'solved' | 'sat' | 'withdrew';

export type Doubt = {
  id: string;
  userId: string;
  said: string;
  notices: Notice[];
  /** What they are asking - the card's title lines. See `asks.ts`. */
  asks: string[];
  /** The problem as they let it stand, for whoever reads the card. See `brief.ts`. */
  brief: Brief | null;
  /** Epoch ms, so it can be sorted and shown with the same clock as presence. */
  openedAt: number;
};

const KEY = 'honest-room.doubts';

type Row = {
  id: string;
  user_id: string;
  said: string | null;
  notices: unknown;
  opened_at: string;
};

/**
 * THE ASKS RIDE IN THE `notices` COLUMN, marked, rather than in a column of
 * their own. They are what we read out of the sentence, which is what that
 * column holds, and a new column would have meant one more SQL file for him to
 * run before a single title could appear - with every post failing until he
 * did. They are split back out here and nowhere else, so nothing above this
 * file ever sees an ask dressed as a notice.
 */
type Stored = Notice & { ask?: true };

function store(notices: Notice[], asks: string[], brief: Brief | null): (Stored | ReturnType<typeof toStored>[number])[] {
  return [
    ...notices,
    ...asks.map((text) => ({ text, ask: true as const, confident: true })),
    // The problem rides here too, one marked entry per part - see brief.ts.
    ...toStored(brief),
  ];
}

function unstore(raw: unknown): { notices: Notice[]; asks: string[]; brief: Brief | null } {
  const all = Array.isArray(raw) ? (raw as unknown[]) : [];
  const list = all.filter((n) => !isBriefPart(n)) as Stored[];
  return {
    notices: list.filter((n) => !n.ask),
    asks: list.filter((n) => n.ask && typeof n.text === 'string').map((n) => n.text),
    brief: fromStored(all),
  };
}

function shape(row: Row): Doubt {
  return {
    id: row.id,
    userId: row.user_id,
    said: typeof row.said === 'string' ? row.said : '',
    ...unstore(row.notices),
    openedAt: Date.parse(row.opened_at) || Date.now(),
  };
}

/* ---- which store ---------------------------------------------------------- */

let known: Kind | null = null;
let asking: Promise<Kind> | null = null;

/**
 * Asked once and cached, THE IN-FLIGHT PROMISE INCLUDED. The lobby asks on
 * every presence sync, which is several times a second while people arrive, so
 * caching only the answer would still fire a probe per sync until the first one
 * came back.
 */
export function which(): Promise<Kind> {
  if (known) return Promise.resolve(known);

  asking ??= (async () => {
    const client = getSupabase();
    if (!client) {
      known = 'local';
      return known;
    }
    const { error } = await client.from('doubts').select('id').limit(1);
    known = error ? 'local' : 'supabase';
    return known;
  })();

  return asking;
}

/* ---- the local stand-in --------------------------------------------------- */

function readLocal(): Doubt[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as Doubt[];
    return Array.isArray(list) ? list.map((d) => ({ ...d, asks: d.asks ?? [], brief: d.brief ?? null })) : [];
  } catch {
    return [];
  }
}

function writeLocal(list: Doubt[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* private windows throw; an empty lobby is survivable, a crash is not */
  }
}

/* ---- what the lobby needs ------------------------------------------------- */

/**
 * The open doubts of these people - the ones here right now, whose cards the
 * Rooms screen needs. At most a hundred at a time.
 *
 * UNTIL 21 OCTOBER ROOMS READ EVERY OPEN DOUBT THERE HAD EVER BEEN, every
 * twenty seconds, for every reader. A doubt stays up until it is solved (his
 * rule), so that list only ever grows - and Supabase's free plan allows 5 GB a
 * month out of the database, which two hundred readers pulling a growing list
 * would spend in an afternoon. Now the people here are read by id, once each,
 * and kept; the away ones are `openRecent`.
 */
export async function openOf(userIds: string[]): Promise<Doubt[]> {
  const ids = [...new Set(userIds)].slice(0, 100);
  if (ids.length === 0) return [];
  if ((await which()) === 'local') {
    return readLocal().filter((d) => ids.includes(d.userId));
  }
  const client = getSupabase();
  const { data, error } = await client!
    .from('doubts')
    .select('id, user_id, said, notices, opened_at')
    .in('user_id', ids)
    .is('closed_at', null);
  if (error || !data) return [];
  return (data as Row[]).map(shape);
}

/**
 * The most recent open doubts, whoever's they are and whether or not their
 * owner is here - newest first, at most `limit`. Rooms shows the away ones
 * from this, so a quiet hour still has something to read.
 */
export async function openRecent(limit = 24): Promise<Doubt[]> {
  if ((await which()) === 'local') {
    return readLocal().sort((a, b) => b.openedAt - a.openedAt).slice(0, limit);
  }
  const client = getSupabase();
  const { data, error } = await client!
    .from('doubts')
    .select('id, user_id, said, notices, opened_at')
    .is('closed_at', null)
    .order('opened_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return (data as Row[]).map(shape);
}

/**
 * Put one up, or update the one already up.
 *
 * Upsert on the person rather than insert, because the table allows one open
 * doubt each and somebody who says it again has revised it rather than opened
 * a second room. Revising deliberately does NOT reset `opened_at` - the lobby
 * is ordered by who has waited longest, and letting an edit jump the queue
 * would make editing a way to get to the front.
 *
 * `filing` is what the model read about where the doubt lives, for the engine.
 * Filed after the row is saved, silently either way. A doubt put back up after
 * a room carries none, and the database copies the last filing across for the
 * same words (`engine_carry`), so it is not counted as being stuck twice.
 */
export async function post(
  userId: string,
  said: string,
  notices: Notice[],
  asks: string[] = [],
  filing: Filing | null = null,
  brief: Brief | null = null,
): Promise<Doubt | null> {
  const trimmed = said.trim();
  if (!trimmed) return null;

  if ((await which()) === 'local') {
    const list = readLocal();
    const had = list.find((d) => d.userId === userId);
    const mine: Doubt = {
      id: had?.id ?? `local-${userId}`,
      userId,
      said: trimmed,
      notices,
      asks,
      brief,
      openedAt: had?.openedAt ?? Date.now(),
    };
    writeLocal([...list.filter((d) => d.userId !== userId), mine]);
    return mine;
  }

  const client = getSupabase()!;
  const existing = await mine(userId);

  if (existing) {
    const { error } = await client
      .from('doubts')
      .update({ said: trimmed, notices: store(notices, asks, brief) })
      .eq('id', existing.id);
    if (error) return null;
    if (filing) await fileDoubt(client, existing.id, filing);
    return { ...existing, said: trimmed, notices, asks, brief };
  }

  const { data, error } = await client
    .from('doubts')
    .insert({ user_id: userId, said: trimmed, notices: store(notices, asks, brief) })
    .select('id, user_id, said, notices, opened_at')
    .single();

  if (error || !data) return null;
  const saved = shape(data as Row);
  if (filing) await fileDoubt(client, saved.id, filing);
  return saved;
}

/** The one this person has open, if any. */
export async function mine(userId: string): Promise<Doubt | null> {
  if ((await which()) === 'local') {
    return readLocal().find((d) => d.userId === userId) ?? null;
  }

  const client = getSupabase();
  const { data, error } = await client!
    .from('doubts')
    .select('id, user_id, said, notices, opened_at')
    .eq('user_id', userId)
    .is('closed_at', null)
    .maybeSingle();

  if (error || !data) return null;
  return shape(data as Row);
}

/**
 * The last doubt this person put up, open or closed - the one a room they have
 * just left was about. Their own closed rows stay readable to them (the READ
 * policy in doubts.sql), which is what lets an unsolved one be picked up again
 * without the table having to know anything new (see follow.ts).
 */
export async function latest(userId: string): Promise<Doubt | null> {
  if ((await which()) === 'local') {
    return readLocal().find((d) => d.userId === userId) ?? null;
  }
  const client = getSupabase();
  const { data, error } = await client!
    .from('doubts')
    .select('id, user_id, said, notices, opened_at')
    .eq('user_id', userId)
    .order('opened_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return shape(data as Row);
}

/**
 * This person's last few doubts, open or closed, newest first, with how each
 * one ended - what the engine reads to decide whether a check would help now
 * (checkin.ts). Owners can read their own closed rows, so nothing new is asked
 * of the table.
 */
export async function recent(
  userId: string,
  limit = 6,
): Promise<{ said: string; asks: string[]; at: number; closed: Closed | null }[]> {
  if ((await which()) === 'local') {
    return readLocal()
      .filter((d) => d.userId === userId)
      .map((d) => ({ said: d.said, asks: d.asks, at: d.openedAt, closed: null }));
  }
  const client = getSupabase();
  const { data, error } = await client!
    .from('doubts')
    .select('said, notices, opened_at, closed_why')
    .eq('user_id', userId)
    .order('opened_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as { said: string | null; notices: unknown; opened_at: string; closed_why: string | null }[]).map(
    (row) => ({
      said: typeof row.said === 'string' ? row.said : '',
      asks: unstore(row.notices).asks,
      at: Date.parse(row.opened_at) || 0,
      closed: row.closed_why === 'solved' || row.closed_why === 'sat' || row.closed_why === 'withdrew' ? row.closed_why : null,
    }),
  );
}

/** One doubt by its row, when it is readable to whoever asks - its owner, always. */
export async function byId(id: string): Promise<Doubt | null> {
  if ((await which()) === 'local') {
    return readLocal().find((d) => d.id === id) ?? null;
  }
  const client = getSupabase();
  const { data, error } = await client!
    .from('doubts')
    .select('id, user_id, said, notices, opened_at')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return shape(data as Row);
}

/**
 * Take it out of the lobby, and say which of the three things happened.
 *
 * 'solved' and 'withdrew' are kept apart on purpose. Rolling "I gave up on
 * this" into "I solved this" would be the product flattering itself with its
 * own data, and the one number we might ever want out of this table is how
 * often sitting with somebody actually helped. The engine reads the difference
 * too: taking a doubt down as sorted, alone, is beating the problem.
 */
export async function close(userId: string, why: Closed): Promise<void> {
  if ((await which()) === 'local') {
    writeLocal(readLocal().filter((d) => d.userId !== userId));
    return;
  }

  const client = getSupabase();
  await client!
    .from('doubts')
    .update({ closed_at: new Date().toISOString(), closed_why: why })
    .eq('user_id', userId)
    .is('closed_at', null);
}
