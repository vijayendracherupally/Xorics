'use client';

/**
 * Waiting, wherever you are in the product.
 *
 * THE LOBBY USED TO LIVE INSIDE `/lobby`, AND LEAVING THE PAGE LEFT THE LOBBY:
 * somebody waiting who tapped Write-ups to read while they waited vanished
 * from everybody else's list. His rule is that people check in and go and do
 * their own work until a sound brings them back - Uber keeps a ride request
 * alive while you use the rest of the app. So the lobby is owned here, in the
 * root layout, and outlives every route except a room. `/lobby` is a view of it.
 *
 * WHEN THIS BROWSER IS IN THE LOBBY, AND AS WHAT (`waiting.ts`):
 *  - WAITING when this person has a room up - an open doubt in the table - on
 *    any screen but a room. In the matchmaker's lobby, knockable.
 *  - WATCHING on Rooms without a room up: able to knock and be answered, never
 *    matched (see `watching` in lobby.ts).
 *  - OFF everywhere else, and always inside a room.
 *
 * WHO IS HERE COMES FROM THE DATABASE, SINCE 21 OCTOBER, not from a live
 * channel everybody joined (see lobby.ts for why that could not hold two
 * hundred people). While Rooms is on screen it asks `rooms_now()` every ten
 * seconds - who is here, in the order best for this reader - and reads each
 * new person's card once. Home and the front page ask `lobby_count()`. Nothing
 * is asked from a hidden tab.
 *
 * POSTING IS AN ACT, NOT A SIDE EFFECT OF LOOKING. A doubt goes up from the
 * places somebody says so - "put it in the lobby", "put my room back up" - and
 * from the abort path, which the room page already owns.
 *
 * THE DOOR OPENS OVER WHATEVER YOU ARE LOOKING AT. A knock can land while
 * somebody is reading a write-up, so the two door screens are an overlay from
 * here rather than states of `/lobby`, and the screen underneath stays mounted:
 * a write-up half dictated is not lost to a stranger knocking.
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
import { usePathname, useRouter } from 'next/navigation';
import Joining, { Knocking } from './Joining';
import { usePeople } from './People';
import { abandoned, expired } from '@/lib/joining';
import { Lobby, type TurnedAway } from '@/lib/lobby';
import type { WaitingPeer } from '@/lib/matching';
import type { Notice } from '@/lib/reading';
import type { Filing } from '@/lib/filing';
import { briefKey, type Brief } from '@/lib/brief';
import {
  close as closeDoubt,
  mine as myDoubt,
  openOf,
  openRecent,
  post as postDoubt,
  type Doubt,
} from '@/lib/doubts';
import { lobbyCount, roomsNow } from '@/lib/matchmaker';
import { CLEAR, canPost, type Standing } from '@/lib/standing';
import { useStanding } from '@/lib/use-standing';
import { arm, callThemBack, unflash } from '@/lib/alarm';
import { useUser } from '@/lib/use-user';
import { canMeet, checksOn, mustCheck, useChecks } from '@/lib/checks';
import { mustIntroduce, useIntroduced } from '@/lib/intros';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase-client';
import { connectionKey, modeFor, type WaitMode } from '@/lib/waiting';

/** Who is here, re-read this often while Rooms is on screen. */
const HERE_EVERY_MS = 10_000;
/** The away rooms, and every card read again (a revised doubt), this often. */
const CARDS_EVERY_MS = 90_000;
/** How many rooms have somebody here, re-read this often on Home and the front page. */
const COUNT_EVERY_MS = 30_000;
/** At most this many away rooms on Rooms: the newest. */
const AWAY_SHOWN = 24;

type Mode = WaitMode;
type Door = { side: 'mine' | 'theirs'; peer: WaitingPeer; at: number };

/** Everything one connection has learned. Keyed, so a new one starts clean. */
type Conn = {
  key: string;
  error: string | null;
  door: Door | null;
  turned: TurnedAway | null;
  avoid: string[];
};

function blank(key: string): Conn {
  return { key, error: null, door: null, turned: null, avoid: [] };
}

export type Waiting = {
  mode: Mode;
  /** Everybody else here right now with a room up, with their cards. Rooms only. */
  peers: WaitingPeer[];
  /** Rooms has heard who is here at least once. Until then no count is a claim. */
  settled: boolean;
  error: string | null;
  /** Open doubts to show on Rooms: everybody here, and the newest away ones. */
  posted: Doubt[];
  /**
   * The order the engine would put the rooms in for this reader, as user ids -
   * best first, the longest-waiting never below second. Null when there is no
   * engine to ask, and then the list stays longest-waiting first.
   */
  order: string[] | null;
  /**
   * How many rooms have somebody here right now, not counting yours. Null when
   * we do not know - which the screens show as nothing, never as zero.
   */
  count: number | null;
  /** This person's open doubt, if they have a room up. */
  mine: Doubt | null;
  /**
   * A door is open over whatever screen they are on - somebody knocking, or
   * them knocking. The voice partner goes quiet for it (`/talk`).
   */
  atDoor: boolean;
  /** Rooms this person has turned away, so they vanish from their own list too. */
  myAvoid: string[];
  /** The last door that did not open. Said once, never which way it went. */
  turned: TurnedAway | null;
  standing: Standing;
  /** A second hand, running while Rooms or a door is on screen. */
  now: number;
  /** Whether the notification has been offered this visit. */
  offered: boolean;
  /**
   * Put a room up, or revise the one that is up. Keeps the wait already had.
   * `filing` is how the model filed it for the engine, when a model read it.
   */
  post: (
    said: string,
    notices: Notice[],
    asks?: string[],
    filing?: Filing | null,
    /** The problem as they let it stand on the read-back. See brief.ts. */
    brief?: Brief | null,
  ) => Promise<void>;
  /** Knock on somebody's room. */
  goIn: (peerId: string) => void;
  /** Ask for the notification, on the click that asked for it. */
  tellMe: () => void;
  /** Take the room down: sorted, or just not any more. Kept apart on purpose. */
  takeDown: (why: 'solved' | 'withdrew') => void;
  /**
   * The last post did not reach the table - a dropped connection, usually.
   * Said on Rooms with a way to try again, rather than leaving somebody
   * reading "you haven't put a doubt up" about the doubt they just put up.
   */
  postFailed: boolean;
  /** Try the last post again, exactly as it was. */
  postAgain: () => void;
};

const OFF: Waiting = {
  mode: 'off',
  peers: [],
  settled: false,
  error: null,
  posted: [],
  order: null,
  count: null,
  mine: null,
  atDoor: false,
  myAvoid: [],
  turned: null,
  standing: CLEAR,
  now: 0,
  offered: false,
  post: async () => {},
  goIn: () => {},
  tellMe: () => {},
  takeDown: () => {},
  postFailed: false,
  postAgain: () => {},
};

const WaitingContext = createContext<Waiting>(OFF);

export function useWaiting(): Waiting {
  return useContext(WaitingContext);
}

/** A row of the table, in the shape the door and the list use. */
export function asPeer(d: Doubt): WaitingPeer {
  return {
    id: d.userId,
    said: d.said,
    asks: d.asks,
    brief: d.brief,
    notices: d.notices,
    joinedAt: d.openedAt,
    avoid: [],
  };
}

/**
 * Whether they are actually looking at this tab. An environment fact, so
 * `useSyncExternalStore` rather than state written from an effect.
 */
function subscribeVisibility(fire: () => void) {
  document.addEventListener('visibilitychange', fire);
  return () => document.removeEventListener('visibilitychange', fire);
}
const isVisible = () => document.visibilityState === 'visible';
const alwaysVisible = () => true;

/** Who is here, as Rooms last heard it. `here` null: not heard yet. */
type Room = {
  here: string[] | null;
  /** True when the database could not say who is here (scale.sql not run) - then every open room is offered. */
  unknown: boolean;
  order: string[] | null;
  cards: Record<string, Doubt>;
  away: Doubt[];
  failed: number;
};
const NO_ROOM: Room = { here: null, unknown: false, order: null, cards: {}, away: [], failed: 0 };

export function WaitingProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname() ?? '/';
  const { user } = useUser();
  const userId = user?.id ?? null;
  const { standing } = useStanding(userId);
  const visible = useSyncExternalStore(subscribeVisibility, isVisible, alwaysVisible);

  /**
   * This person's open doubt, tagged with whose it is so a sign-out never
   * shows the last person's room to the next.
   */
  const [held, setHeld] = useState<{ userId: string; doubt: Doubt | null } | null>(null);
  const mine = held && held.userId === userId ? held.doubt : null;
  /** Writes in flight, and when the last one happened - a slower read must not undo them. */
  const inFlight = useRef(0);
  const lastWrite = useRef(0);

  const [room, setRoom] = useState<{ for: string; room: Room } | null>(null);
  const rooms = room && room.for === userId ? room.room : NO_ROOM;
  const [counted, setCounted] = useState<{ for: string | null; n: number | null }>({ for: null, n: null });
  const [offered, setOffered] = useState(false);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const lastPost = useRef<Parameters<Waiting['post']> | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [conn, setConn] = useState<Conn>(() => blank(''));
  const lobby = useRef<Lobby | null>(null);

  const onLobby = path === '/lobby';
  // Somebody who has not answered about their last room is not in the lobby -
  // not matchable, not knockable - until they do. His rule, 12 September. And
  // the moment they do, they are back, with the wait they had: owing is never
  // a mark that lasts (his rule again, 13 September).
  const owes = Boolean(usePeople().owed);
  // His rule, 15 September: nobody meets anybody on a username and a password
  // alone. Until the checks are done they read Rooms and are never in it - the
  // database refuses their room and the matcher skips them anyway (checks.sql);
  // this keeps the honest client from pretending otherwise.
  const checks = useChecks(userId);
  const unchecked = mustCheck(checks);
  const gateOn = checksOn(checks);
  // Xorics' three questions come before going into anybody's room (27 Oct).
  const introduced = useIntroduced(userId);
  // Read by the door handler, which is built once per connection.
  const gateRef = useRef(false);
  useEffect(() => {
    gateRef.current = gateOn;
  }, [gateOn]);
  const mode = modeFor({
    signedIn: Boolean(userId),
    configured: isSupabaseConfigured,
    path,
    roomUp: Boolean(mine),
    owed: owes,
    unchecked,
    atDoor: Boolean(conn.door),
  });

  // What the connection is FOR. The path is not in it, so moving between tabs
  // does not touch the channel at all - `check-waiting.ts` pins that.
  const said = mode === 'waiting' && mine ? mine.said.trim() : '';
  // The titles are in the key too: a card whose title changed has to go into
  // the next knock as it is now.
  const connKey = connectionKey(
    mode,
    userId,
    said,
    mine ? [...mine.notices.map((n) => n.text), ...mine.asks, briefKey(mine.brief)] : [],
  );
  const c = connKey && conn.key === connKey ? conn : blank(connKey);

  // Read at join time rather than keyed on, for the reason above.
  const noticesRef = useRef<Notice[]>([]);
  const asksRef = useRef<string[]>([]);
  const briefRef = useRef<Brief | null>(null);
  const openedRef = useRef(0);
  useEffect(() => {
    noticesRef.current = mine?.notices ?? [];
    asksRef.current = mine?.asks ?? [];
    briefRef.current = mine?.brief ?? null;
    openedRef.current = mine?.openedAt ?? 0;
  }, [mine]);

  /**
   * Whether there is a room up, asked again on screen changes.
   *
   * It is what notices a room going back up somewhere this provider did not
   * see - the room page re-posting after an abort, another tab. Rooms and Home
   * always ask; elsewhere at most every twenty seconds, because two hundred
   * people moving between tabs made it a steady stream of the same question.
   */
  const askedMine = useRef<{ for: string | null; at: number }>({ for: null, at: 0 });
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    const matters = path === '/lobby' || path === '/home';
    if (!matters && askedMine.current.for === userId && Date.now() - askedMine.current.at < 20_000) return;
    askedMine.current = { for: userId, at: Date.now() };
    let alive = true;
    const started = Date.now();
    void myDoubt(userId).then((doubt) => {
      if (!alive || inFlight.current > 0 || lastWrite.current > started) return;
      setHeld({ userId, doubt });
    });
    return () => {
      alive = false;
    };
  }, [userId, path]);

  /** The connection itself. Only its purpose changing opens a new one. */
  useEffect(() => {
    if (!connKey || !userId) return;
    const supabase = getSupabase();
    if (!supabase) return;

    const key = connKey;
    let alive = true;
    const patch = (next: Partial<Conn>) => {
      if (alive) setConn((was) => ({ ...(was.key === key ? was : blank(key)), ...next }));
    };

    const joined = new Lobby(
      supabase,
      {
        onMatched: (roomId, partnerId) => {
          // The moment he described: they went and did their own work, and this
          // is what brings them back.
          if (document.visibilityState !== 'visible') {
            callThemBack('You have been matched', 'Somebody is in the room with you.');
          }
          unflash();
          // They got what the room was for. A doubt comes down when it is solved
          // or when they sat with somebody - and this is the second.
          lastWrite.current = Date.now();
          void closeDoubt(userId, 'sat');
          setHeld({ userId, doubt: null });
          patch({ door: null });
          router.push(`/room/${roomId}?with=${encodeURIComponent(partnerId)}`);
        },
        onAsked: (peer, at) => {
          if (!gateRef.current) {
            patch({ door: { side: 'mine', peer, at }, turned: null });
            return;
          }
          // A knock from somebody who may not meet people - only a hand-made
          // client can send one - is turned away before any door opens.
          void canMeet(peer.id).then((yes) => {
            if (!alive) return;
            if (yes) patch({ door: { side: 'mine', peer, at }, turned: null });
            else joined.turnAway();
          });
        },
        onAsking: (peer, at) => patch({ door: { side: 'theirs', peer, at }, turned: null }),
        onTurnedAway: (why) => patch({ door: null, turned: why, avoid: [...joined.avoidKeys()] }),
        onError: (message) => patch({ error: message }),
      },
      // The engine pairs people. See lobby.ts.
      { server: true },
    );

    lobby.current = joined;
    void joined
      .join({
        userId,
        said,
        notices: said ? noticesRef.current : [],
        asks: said ? asksRef.current : [],
        brief: said ? briefRef.current : null,
        // The wait they already had. Rejoining - a new tab, tomorrow - must
        // not move anybody down a list that says "longest wait first".
        joinedAt: said && openedRef.current ? openedRef.current : undefined,
      })
      .catch((e: unknown) => {
        patch({ error: e instanceof Error ? e.message : 'Could not reach the lobby.' });
      });

    return () => {
      alive = false;
      joined.leave();
      if (lobby.current === joined) lobby.current = null;
    };
  }, [connKey, userId, said, router]);

  const door = c.door;

  // The last answer, read by the refresh below and by goIn - neither should
  // restart or change identity every time the list does.
  const roomsRef = useRef<Room>(NO_ROOM);
  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  /**
   * Who is here, while Rooms is on screen and the tab is in front of them.
   * Each new person's card is read once and kept; the away rooms and every
   * card are read again now and then, for a revised doubt.
   */
  useEffect(() => {
    if (!userId || !onLobby || !visible || !isSupabaseConfigured) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let alive = true;
    let lastCards = 0;

    const refresh = async () => {
      const answer = await roomsNow(supabase);
      if (!alive) return;
      // scale.sql not run yet: nobody can say who is here, so every open room
      // is offered and a knock on an empty one simply goes unanswered.
      const unknown = answer === 'absent';
      const full = unknown || Date.now() - lastCards > CARDS_EVERY_MS;
      const away = full ? await openRecent(AWAY_SHOWN) : null;
      if (!alive) return;
      if (full) lastCards = Date.now();

      if (answer === null) {
        setRoom((was) => {
          const r = was && was.for === userId ? was.room : NO_ROOM;
          return { for: userId, room: { ...r, failed: r.failed + 1, away: away ?? r.away } };
        });
        return;
      }

      const known = roomsRef.current.cards;
      const here = unknown ? (away ?? []).map((d) => d.userId).filter((id) => id !== userId) : answer.here;
      const missing = here.filter((id) => full || !known[id]);
      const read = missing.length ? await openOf(missing) : [];
      if (!alive) return;
      const cards: Record<string, Doubt> = {};
      for (const id of here) if (known[id]) cards[id] = known[id];
      for (const d of read) cards[d.userId] = d;
      for (const d of away ?? []) if (here.includes(d.userId)) cards[d.userId] = d;
      setRoom((was) => {
        const r = was && was.for === userId ? was.room : NO_ROOM;
        return {
          for: userId,
          room: {
            here,
            unknown,
            order: unknown ? null : answer.order,
            cards,
            away: away ?? r.away,
            failed: 0,
          },
        };
      });
    };

    void refresh();
    const id = setInterval(() => void refresh(), HERE_EVERY_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [userId, onLobby, visible]);

  /** How many, on Home and the front page - one small question, now and then. */
  const counting = Boolean(userId) && isSupabaseConfigured && visible && (path === '/home' || path === '/');
  useEffect(() => {
    if (!counting) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let alive = true;
    const read = async () => {
      const n = await lobbyCount(supabase);
      if (alive && n !== null) setCounted({ for: userId, n });
    };
    void read();
    const id = setInterval(() => void read(), COUNT_EVERY_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [counting, userId]);

  /**
   * A second hand, while there is something on screen that counts. Kicked
   * once straight away so a door never opens on a minutes-old clock.
   */
  const ticking = Boolean(door) || onLobby;
  useEffect(() => {
    if (!ticking) return;
    const kick = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(kick);
      clearInterval(id);
    };
  }, [ticking]);

  // Never earlier than the knock itself, whatever the second hand last said.
  const doorNow = door ? Math.max(now, door.at) : now;

  /**
   * The two clocks at a door, carried out here because this is what holds the
   * connection they are carried out over.
   *
   * THE AUTO-ACCEPT DOES NOT RUN WHILE THE TAB IS HIDDEN. Waiting in another
   * tab plus a twelve-second default yes is a trap: the room opens against an
   * empty chair and the abort rule records a no-show against the person who
   * was waiting exactly as designed. A door that opens while they are away is
   * not answered; the knocker's own clock ends it, and "nobody was there" is
   * precisely what happened.
   */
  useEffect(() => {
    if (!door) return;
    if (door.side === 'mine' && visible && expired(door.at, doorNow)) lobby.current?.letThemIn();
    if (door.side === 'theirs' && abandoned(door.at, doorNow)) lobby.current?.giveUp();
  }, [door, doorNow, visible]);

  /** Call them back when a door opens and they are not looking. */
  useEffect(() => {
    if (!door || visible) return;
    callThemBack(
      door.side === 'mine' ? 'Somebody is at your room' : 'Xorics',
      'They are waiting on you.',
    );
  }, [door, visible]);

  /**
   * Unlock the sound on the first touch of any page. Browsers will not play
   * anything until somebody has interacted, and it asks for no permission, so
   * this can never put a permission box in front of anybody.
   */
  useEffect(() => {
    const once = () => arm(false);
    document.addEventListener('pointerdown', once, { once: true });
    document.addEventListener('keydown', once, { once: true });
    return () => {
      document.removeEventListener('pointerdown', once);
      document.removeEventListener('keydown', once);
    };
  }, []);

  const post = useCallback(
    async (
      text: string,
      notices: Notice[],
      asks: string[] = [],
      filing: Filing | null = null,
      brief: Brief | null = null,
    ) => {
      const clean = text.trim();
      if (!userId || !clean) return;
      // The database refuses a suspended person's insert anyway - see
      // `not_suspended()` - and Rooms says why. Asking first saves the call.
      if (!canPost(standing, Date.now())) return;
      // Same for somebody who owes an answer about their last room
      // (`nothing_owed()`), and Rooms says that too. And for somebody who has
      // not done the checks (`can_meet()`), whom /understood sends to them.
      if (owes || unchecked) return;

      lastPost.current = [text, notices, asks, filing, brief];
      setFailedFor(null);
      inFlight.current += 1;
      lastWrite.current = Date.now();
      // Up at once, so the lobby that opens next already has them in it.
      // Revising keeps the wait they had, the same as the table does.
      setHeld((was) => ({
        userId,
        doubt: {
          ...(was?.userId === userId && was.doubt
            ? was.doubt
            : { id: 'pending', userId, openedAt: Date.now() }),
          said: clean,
          notices,
          asks,
          brief,
        },
      }));
      try {
        const saved =
          (await postDoubt(userId, clean, notices, asks, filing, brief)) ?? (await myDoubt(userId));
        setHeld({ userId, doubt: saved });
        if (!saved) setFailedFor(userId);
      } finally {
        inFlight.current -= 1;
        lastWrite.current = Date.now();
      }
    },
    [userId, standing, owes, unchecked],
  );

  const goIn = useCallback(
    (peerId: string) => {
      if (owes) return;
      if (unchecked) {
        router.push('/verify?next=/lobby');
        return;
      }
      if (mustIntroduce(introduced, userId)) {
        router.push('/hello?next=/lobby');
        return;
      }
      const r = roomsRef.current;
      const card = r.cards[peerId] ?? r.away.find((d) => d.userId === peerId);
      if (!card) return;
      const peer = asPeer(card);
      if (!gateOn) {
        lobby.current?.walkIn(peer);
        return;
      }
      // Their room should not be on the list at all (the read policy hides
      // it), so this only ever stops a room a hand-made client put there.
      void canMeet(peerId).then((yes) => {
        if (yes) lobby.current?.walkIn(peer);
      });
    },
    [owes, unchecked, introduced, userId, gateOn, router],
  );

  const postAgain = useCallback(() => {
    const was = lastPost.current;
    if (was) void post(...was);
  }, [post]);

  /** A real click, which is the only thing a browser accepts for this. */
  const tellMe = useCallback(() => {
    arm(true);
    setOffered(true);
  }, []);

  /**
   * 'solved' and 'withdrew' are recorded apart on purpose. Rolling "I gave up
   * on this" into "I sorted it" would be the product flattering itself.
   */
  const takeDown = useCallback(
    (why: 'solved' | 'withdrew') => {
      if (!userId) return;
      lastWrite.current = Date.now();
      void closeDoubt(userId, why);
      setHeld({ userId, doubt: null });
      setRoom((was) =>
        was && was.for === userId
          ? { for: userId, room: { ...was.room, away: was.room.away.filter((d) => d.userId !== userId) } }
          : was,
      );
    },
    [userId],
  );

  const letIn = useCallback(() => {
    lobby.current?.letThemIn();
  }, []);

  // Refusing and walking off are both your own doing, so neither announces
  // itself back to you the way being turned away does.
  const turnAway = useCallback(() => {
    const l = lobby.current;
    if (!l) return;
    l.turnAway();
    const avoid = [...l.avoidKeys()];
    setConn((was) => ({ ...was, door: null, avoid }));
  }, []);

  const stopKnocking = useCallback(() => {
    lobby.current?.stopAsking();
    setConn((was) => ({ ...was, door: null }));
  }, []);

  // What Rooms draws: everybody here with a card, and the newest away rooms.
  const peers = useMemo(
    () =>
      (rooms.here ?? [])
        .filter((id) => id !== userId && rooms.cards[id])
        .map((id) => asPeer(rooms.cards[id])),
    [rooms, userId],
  );
  const posted = useMemo(() => {
    const byUser = new Map<string, Doubt>();
    for (const d of rooms.away) byUser.set(d.userId, d);
    for (const d of Object.values(rooms.cards)) byUser.set(d.userId, d);
    return [...byUser.values()];
  }, [rooms]);
  // Rooms knows exactly; elsewhere the count, less your own room if it is up.
  const count = onLobby
    ? rooms.here === null
      ? null
      : peers.length
    : counted.for === userId && counted.n !== null
      ? Math.max(0, counted.n - (mode === 'waiting' ? 1 : 0))
      : null;
  const error = c.error ?? (rooms.failed >= 3 ? 'Could not read who is here right now.' : null);

  const value = useMemo<Waiting>(
    () => ({
      mode,
      peers,
      settled: rooms.here !== null,
      error,
      posted,
      order: rooms.order,
      count,
      mine,
      atDoor: Boolean(door),
      myAvoid: c.avoid,
      turned: c.turned,
      standing,
      now,
      offered,
      post,
      goIn,
      tellMe,
      takeDown,
      postFailed: failedFor === userId && !mine,
      postAgain,
    }),
    [mode, peers, rooms.here, rooms.order, error, posted, count, mine, door, c.avoid, c.turned, standing, now, offered, post, goIn, tellMe, takeDown, failedFor, userId, postAgain],
  );

  return (
    <WaitingContext.Provider value={value}>
      {children}

      {door?.side === 'mine' && (
        <div className="door-layer">
          <Joining
            peer={door.peer}
            askedAt={door.at}
            now={doorNow}
            onLetIn={letIn}
            onTurnAway={turnAway}
          />
        </div>
      )}

      {door?.side === 'theirs' && (
        <div className="door-layer">
          <Knocking peer={door.peer} onStop={stopKnocking} />
        </div>
      )}
    </WaitingContext.Provider>
  );
}
