'use client';

/**
 * People: the room you still owe an answer about, and the people you kept.
 *
 * In the root layout for the same reason the lobby is (see Waiting.tsx): both
 * have to follow somebody across every tab. A person you kept can knock while
 * you are reading a write-up, and "you owe an answer about your last room" has
 * to hold on Rooms, on Home and at a knock alike - so there is one place that
 * knows it, and every screen asks here.
 *
 * WHAT IS OWED (his rule, 12 September): feedback after every room, and it is
 * not optional. A sitting is written the moment a call comes up (`sittings.ts`),
 * so closing the tab leaves it owed. Until it is answered this person is not
 * in the lobby (see `owed` in waiting.ts), cannot knock or be let in, and the
 * database will not take a new doubt from them (`nothing_owed()`).
 *
 * WHO YOU KEPT. Two people who both said yes after the same room. Each pair
 * has its own Realtime channel, named by the pair's id, which only those two
 * can read: presence on it says whether the other is here, and three addressed
 * broadcasts carry a knock - `knock`, `let`, `no` - plus `note`, so a message
 * lands the moment it is written instead of on the next reload.
 *
 * A KNOCK HERE IS NOT A DOOR IN THE LOBBY. These two chose each other already,
 * so there is no twelve-second default yes and no stranger's sentence to weigh.
 * It asks, it waits a minute (`KNOCK_MS`), and "not now" is said as "not right
 * now" - which is all it ever means between people who kept each other.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { KNOCK_MS } from '@/lib/after';
import { fitToShow } from '@/lib/moderation';
import { callThemBack, unflash } from '@/lib/alarm';
import { useChrome } from '@/lib/chrome';
import { keptBy, keptRoom, newest, seenAt, markSeen, type Kept, type Note } from '@/lib/kept';
import { owed as fetchOwed, type Owed } from '@/lib/sittings';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase-client';
import { useUser } from '@/lib/use-user';

type Knock = {
  side: 'out' | 'in';
  pair: string;
  room: string;
  at: number;
  /** They said not now. Kept on screen so the knocker is told, once. */
  refused?: boolean;
};

export type People = {
  /** The oldest room this person has not answered about, if any. */
  owed: Owed | null;
  /** Whether `owed` is an answer yet. Until it is, nothing may say "nothing owed". */
  owedKnown: boolean;
  kept: Kept[];
  /** Whether `kept` has been read. An empty list before that is not "nobody". */
  keptKnown: boolean;
  /** The read came back refused or not at all. Also not "nobody". */
  keptFailed: boolean;
  /** Pair ids whose other person has this product open right now. */
  here: Set<string>;
  /** Pair ids with a message this device has not opened yet. */
  unread: Set<string>;
  /** Messages that arrived live, per pair, since this page loaded. */
  live: Record<string, Note[]>;
  /** Ask somebody you kept to sit now. */
  knock: (pair: string) => void;
  /** Read who is kept again - after a keep is made or let go. */
  refresh: () => void;
  /** Read what is owed again - after an answer. */
  settle: () => void;
  /** Tell the other person a message just went, so it lands for them now. */
  announce: (pair: string, note: Note) => void;
  /** This thread has been read on this device. */
  seen: (pair: string) => void;
};

const NOBODY: People = {
  owed: null,
  owedKnown: true,
  kept: [],
  keptKnown: true,
  keptFailed: false,
  here: new Set(),
  unread: new Set(),
  live: {},
  knock: () => {},
  refresh: () => {},
  settle: () => {},
  announce: () => {},
  seen: () => {},
};

const PeopleContext = createContext<People>(NOBODY);

export function usePeople(): People {
  return useContext(PeopleContext);
}

function subscribeVisibility(fire: () => void) {
  document.addEventListener('visibilitychange', fire);
  return () => document.removeEventListener('visibilitychange', fire);
}
const isVisible = () => document.visibilityState === 'visible';
const alwaysVisible = () => true;

export function PeopleProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname() ?? '/';
  const { user } = useUser();
  const userId = user?.id ?? null;
  const visible = useSyncExternalStore(subscribeVisibility, isVisible, alwaysVisible);

  const inRoom = path.startsWith('/room/');
  const onPeople = path === '/record' || path.startsWith('/people/');

  const [owedHeld, setOwedHeld] = useState<{ for: string; owed: Owed | null } | null>(null);
  /** `list: null` is a read that failed - NOT "nobody", and never rendered as it. */
  const [keptHeld, setKeptHeld] = useState<{ for: string; list: Kept[] | null } | null>(null);
  const [latest, setLatest] = useState<Record<string, Note>>({});
  const [live, setLive] = useState<Record<string, Note[]>>({});
  const [here, setHere] = useState<Set<string>>(() => new Set());
  const [knockState, setKnock] = useState<Knock | null>(null);
  const [seenTick, setSeenTick] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);
  const [settleTick, setSettleTick] = useState(0);
  const channels = useRef(new Map<string, RealtimeChannel>());

  const owed = owedHeld && owedHeld.for === userId ? owedHeld.owed : null;
  const kept = useMemo(
    () => (keptHeld && keptHeld.for === userId ? (keptHeld.list ?? []) : []),
    [keptHeld, userId],
  );
  const keptFailed = Boolean(keptHeld && keptHeld.for === userId && keptHeld.list === null);

  /**
   * Mirrors for the handlers, which are created once per connection and would
   * otherwise close over whatever was true when it opened. Written after the
   * commit, never during render - the React 19 rules fail the build on that.
   */
  const keptRef = useRef<Kept[]>([]);
  const knockRef = useRef<Knock | null>(null);
  useEffect(() => {
    keptRef.current = kept;
    knockRef.current = knockState;
  }, [kept, knockState]);

  /** What is owed, asked again on every screen change - the same as the lobby's own room. */
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    let alive = true;
    void fetchOwed(userId).then((o) => {
      if (alive) setOwedHeld({ for: userId, owed: o });
    });
    return () => {
      alive = false;
    };
  }, [userId, path, settleTick]);

  /** Who is kept, read when it can matter: on You, in a thread, and after a change. */
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    let alive = true;
    void (async () => {
      const list = await keptBy(userId);
      if (!alive) return;
      // A failed read is an answer too - "we could not read it" - so a screen
      // waiting on this never sits blank for ever. It is never shown as nobody.
      setKeptHeld({ for: userId, list });
      if (!list) return;
      const last = await newest(
        list.map((k) => k.id),
        userId,
      );
      if (alive) setLatest((was) => ({ ...was, ...last }));
    })();
    return () => {
      alive = false;
    };
  }, [userId, refreshTick, onPeople]);

  /**
   * One channel per person kept, while not in a room.
   *
   * Inside a room nobody is reachable here - a knock landing on somebody
   * mid-call is an interruption, not a feature - so the channels close and the
   * other person sees them as not here. Messages still wait in the table.
   */
  const connKey = userId && !inRoom ? `${userId}:${kept.map((k) => k.id).join(',')}` : '';

  useEffect(() => {
    if (!connKey || !userId) return;
    const client = getSupabase();
    if (!client) return;

    const open = channels.current;

    for (const k of keptRef.current) {
      const topic = `kept:${k.id}`;
      // Supabase keeps one channel per topic, and `.on()` after `subscribe()`
      // throws - React mounts every effect twice in development, so this is
      // every load, not an edge case. Same guard as lobby.ts.
      for (const existing of client.getChannels()) {
        if (existing.topic === topic || existing.topic === `realtime:${topic}`) {
          void client.removeChannel(existing);
        }
      }

      const channel = client.channel(topic, {
        config: { presence: { key: userId, enabled: true }, broadcast: { self: false } },
      });

      channel.on('presence', { event: 'sync' }, () => {
        const there = Object.keys(channel.presenceState()).some((key) => key !== userId);
        setHere((was) => {
          if (was.has(k.id) === there) return was;
          const next = new Set(was);
          if (there) next.add(k.id);
          else next.delete(k.id);
          return next;
        });
      });

      channel.on('broadcast', { event: 'note' }, ({ payload }) => {
        const n = payload as Partial<Note> & { author?: string };
        if (typeof n.id !== 'string' || typeof n.text !== 'string') return;
        // Our page cannot send this and the table will not keep it
        // (moderation.sql), so one arriving live came from a hand-made client.
        if (!fitToShow(n.text)) return;
        // The far end is a person's browser. Anything that does not look like
        // a message is dropped rather than rendered.
        const note: Note = {
          id: n.id,
          mine: false,
          text: n.text.slice(0, 500),
          at: typeof n.at === 'number' ? n.at : Date.now(),
        };
        setLive((was) => ({ ...was, [k.id]: [...(was[k.id] ?? []), note] }));
        setLatest((was) => ({ ...was, [k.id]: note }));
        if (document.visibilityState !== 'visible') callThemBack('Xorics', 'Somebody you kept wrote to you.');
      });

      channel.on('broadcast', { event: 'knock' }, ({ payload }) => {
        const room = String((payload as { room?: unknown }).room ?? '');
        if (!/^k[a-z0-9]{6,20}$/.test(room)) return;
        setKnock((was) => was ?? { side: 'in', pair: k.id, room, at: Date.now() });
        if (document.visibilityState !== 'visible') {
          callThemBack('Somebody you kept is here', 'They want to sit now.');
        }
      });

      channel.on('broadcast', { event: 'let' }, ({ payload }) => {
        const room = String((payload as { room?: unknown }).room ?? '');
        const was = knockRef.current;
        if (!was || was.side !== 'out' || was.pair !== k.id || was.room !== room) return;
        setKnock(null);
        unflash();
        router.push(`/room/${room}?with=${encodeURIComponent(k.other)}`);
      });

      channel.on('broadcast', { event: 'no' }, () => {
        setKnock((was) => (was && was.side === 'out' && was.pair === k.id ? { ...was, refused: true } : was));
      });

      channel.on('broadcast', { event: 'stop' }, () => {
        setKnock((was) => (was && was.side === 'in' && was.pair === k.id ? null : was));
      });

      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') void channel.track({ at: Date.now() });
      });
      open.set(k.id, channel);
    }

    return () => {
      for (const channel of open.values()) void client.removeChannel(channel);
      open.clear();
      setHere(new Set());
    };
    // The kept list is read through `keptRef`; `connKey` carries every id in
    // it, so a keep made or let go opens the channels again.
  }, [connKey, userId, router]);

  const send = useCallback((pair: string, event: string, payload: Record<string, unknown>) => {
    void channels.current.get(pair)?.send({ type: 'broadcast', event, payload });
  }, []);

  /**
   * Nobody waits at a knock for ever, on either side. Checked on a second hand
   * rather than in an effect watching the clock: an effect that writes state
   * the moment a derived value flips is a cascading render, and the React 19
   * rules are right to refuse it.
   */
  useEffect(() => {
    if (!knockState || knockState.refused) return;
    const id = setInterval(() => {
      const k = knockRef.current;
      if (!k || k.refused || Date.now() - k.at < KNOCK_MS) return;
      if (k.side === 'out') {
        send(k.pair, 'stop', {});
        setKnock({ ...k, refused: true });
      } else {
        setKnock(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [knockState, send]);

  const knock = useCallback(
    (pair: string) => {
      if (owed || !channels.current.has(pair)) return;
      const room = keptRoom();
      setKnock({ side: 'out', pair, room, at: Date.now() });
      send(pair, 'knock', { room });
    },
    [owed, send],
  );

  const stopKnocking = useCallback(() => {
    if (knockState?.side === 'out' && !knockState.refused) send(knockState.pair, 'stop', {});
    setKnock(null);
  }, [knockState, send]);

  const letIn = useCallback(() => {
    if (!knockState || knockState.side !== 'in' || owed) return;
    const them = kept.find((k) => k.id === knockState.pair);
    send(knockState.pair, 'let', { room: knockState.room });
    setKnock(null);
    router.push(`/room/${knockState.room}?with=${encodeURIComponent(them?.other ?? '')}`);
  }, [knockState, owed, kept, send, router]);

  const notNow = useCallback(() => {
    if (knockState?.side === 'in') send(knockState.pair, 'no', {});
    setKnock(null);
  }, [knockState, send]);

  const announce = useCallback(
    (pair: string, note: Note) => {
      send(pair, 'note', { id: note.id, text: note.text, at: note.at });
      setLatest((was) => ({ ...was, [pair]: note }));
    },
    [send],
  );

  const seen = useCallback((pair: string) => {
    markSeen(pair);
    setSeenTick((n) => n + 1);
  }, []);

  const refresh = useCallback(() => setRefreshTick((n) => n + 1), []);
  const settle = useCallback(() => setSettleTick((n) => n + 1), []);

  const unread = useMemo(() => {
    void seenTick;
    const out = new Set<string>();
    for (const k of kept) {
      const last = latest[k.id];
      if (!last || last.mine) continue;
      if (path === `/people/${k.id}`) continue;
      if (last.at > seenAt(k.id)) out.add(k.id);
    }
    return out;
  }, [kept, latest, path, seenTick]);

  // Signed out, or no project configured, there is nothing to wait for.
  const owedKnown = !userId || !isSupabaseConfigured || owedHeld?.for === userId;
  const keptKnown = !userId || !isSupabaseConfigured || keptHeld?.for === userId;

  const value = useMemo<People>(
    () => ({
      owed,
      owedKnown,
      kept,
      keptKnown,
      keptFailed,
      here,
      unread,
      live,
      knock,
      refresh,
      settle,
      announce,
      seen,
    }),
    [owed, owedKnown, kept, keptKnown, keptFailed, here, unread, live, knock, refresh, settle, announce, seen],
  );

  const knocked = knockState ? kept.find((k) => k.id === knockState.pair) : undefined;

  return (
    <PeopleContext.Provider value={value}>
      {children}
      {knockState && knocked && !inRoom && (
        <div className="door-layer">
          <KnockScreen
            knock={knockState}
            kept={knocked}
            owes={Boolean(owed)}
            visible={visible}
            onStop={stopKnocking}
            onLetIn={letIn}
            onNotNow={notNow}
            onWrite={() => {
              setKnock(null);
              router.push(`/people/${knockState.pair}`);
            }}
          />
        </div>
      )}
    </PeopleContext.Provider>
  );
}

/* ---- the knock ----------------------------------------------------------- */

/**
 * On paper, because it is the system telling somebody something, and a
 * decision, so the frame steps aside for it. The words are short on purpose:
 * these two already know each other as well as this product will ever let them.
 */
function KnockScreen({
  knock,
  kept,
  owes,
  visible,
  onStop,
  onLetIn,
  onNotNow,
  onWrite,
}: {
  knock: Knock;
  kept: Kept;
  owes: boolean;
  visible: boolean;
  onStop: () => void;
  onLetIn: () => void;
  onNotNow: () => void;
  onWrite: () => void;
}) {
  useChrome({ paper: true, focus: true });
  const when = day(kept.madeAt);

  return (
    <main className="on-paper flex flex-col">
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          {knock.side === 'in' ? 'SOMEBODY YOU KEPT' : knock.refused ? 'NOT RIGHT NOW' : 'KNOCKING'}
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-paper-label)' }}>
          YOU SAT TOGETHER {when}
        </p>
      </header>

      <div className="flex-1 px-5 pt-10 md:px-16 md:pt-16">
        <h1 className="t-display max-w-[16ch]">
          {knock.side === 'in'
            ? 'They want to sit now.'
            : knock.refused
              ? 'Not right now.'
              : 'Waiting for them.'}
        </h1>
        {kept.theirs && (
          <div className="mt-8 max-w-[52ch]">
            <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
              THEY CAME IN WITH
            </p>
            <p className="t-read mt-1.5">{kept.theirs}</p>
          </div>
        )}
        {knock.side === 'out' && knock.refused && (
          <p className="t-read mt-8 max-w-[46ch]">Write to them and agree a time.</p>
        )}
        {knock.side === 'in' && !visible && (
          <p className="t-label mt-8" style={{ color: 'var(--on-paper-label)' }}>
            THEY WAIT A MINUTE.
          </p>
        )}
      </div>

      <div className="action-bar is-pinned on-paper">
        {knock.side === 'out' && !knock.refused && (
          <button type="button" onClick={onStop} className="btn btn-secondary">
            Stop
          </button>
        )}
        {knock.side === 'out' && knock.refused && (
          <>
            <button type="button" onClick={onStop} className="btn btn-secondary">
              Close
            </button>
            <button type="button" onClick={onWrite} className="btn btn-primary act-accent">
              Write to them
            </button>
          </>
        )}
        {knock.side === 'in' && (
          <>
            <button type="button" onClick={onNotNow} className="btn btn-secondary">
              Not now
            </button>
            {owes ? (
              <Link href="/debrief" onClick={onNotNow} className="btn btn-primary act-accent">
                First, your last room
              </Link>
            ) : (
              <button type="button" onClick={onLetIn} className="btn btn-primary act-accent">
                Let&rsquo;s go
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function day(at: number): string {
  if (!at) return '';
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
}
