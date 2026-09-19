'use client';

/**
 * Waiting, wherever you are in the product.
 *
 * THE LOBBY USED TO LIVE INSIDE `/lobby`, AND LEAVING THE PAGE LEFT THE LOBBY.
 * The presence channel was opened by the page's own effect and torn down when
 * it unmounted, so somebody waiting who tapped Write-ups to read while they
 * waited vanished from everybody else's list: their room went NOT HERE NOW,
 * the matcher stopped considering them, and a knock had nowhere to land. That
 * was survivable when the only way off the page was a small wordmark. With a
 * tab bar on every screen it is one press - and it is exactly what his rule
 * says people should do: check in, then go and do your own work until a sound
 * brings you back. Uber keeps a ride request alive while you use the rest of
 * the app. This is the same.
 *
 * SO THE LOBBY IS OWNED HERE, in the root layout, and outlives every route
 * except a room. `/lobby` is a view of it.
 *
 * WHEN THIS BROWSER IS IN THE LOBBY, AND AS WHAT:
 *  - WAITING when this person has a room up - an open doubt in the table - on
 *    any screen but a room. Tracked, matchable, knockable. The sentence comes
 *    from the table, not from this tab's storage, which also fixes a quieter
 *    bug: somebody who closed the tab and came back to their open room used to
 *    sit on `/lobby` as a WATCHER, invisible, while their own room told
 *    everybody else NOT HERE NOW.
 *  - WATCHING on Home and Rooms without a room up: reading who is here, never
 *    tracked, never auto-matched (see `watching` in lobby.ts). Home's count
 *    comes from here rather than from a second channel on the same topic -
 *    Supabase keeps one channel per topic, and two owners tear each other down.
 *  - OFF everywhere else, and always inside a room.
 *
 * WHO IS PAIRED WITH WHOM IS THE ENGINE'S, SINCE 13 SEPTEMBER. The lobby asks
 * the database's matchmaker (`server: true`, see lobby.ts and engine.sql), and
 * pairs locally only where that has not been run. The Rooms list is ordered
 * for the person reading it the same way (`order`), with the longest-waiting
 * room never below second.
 *
 * POSTING IS AN ACT, NOT A SIDE EFFECT OF LOOKING. The lobby page used to put
 * up whatever sentence was in this tab every time it opened - harmless while
 * getting there took deliberate clicks, wrong the moment Rooms is a tab: after
 * sitting with somebody, which takes a doubt down (his rule), the next glance
 * at Rooms would have put the same doubt straight back up. It goes up now from
 * the places somebody says so - "put it in the lobby", "put my room back up" -
 * and from the abort path, which the room page already owns.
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
  open as openDoubts,
  post as postDoubt,
  type Doubt,
} from '@/lib/doubts';
import { roomsOrder } from '@/lib/matchmaker';
import { CLEAR, canPost, type Standing } from '@/lib/standing';
import { useStanding } from '@/lib/use-standing';
import { arm, callThemBack, unflash } from '@/lib/alarm';
import { useUser } from '@/lib/use-user';
import { canMeet, checksOn, mustCheck, useChecks } from '@/lib/checks';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase-client';
import { connectionKey, modeFor, type WaitMode } from '@/lib/waiting';

/**
 * Presence takes two to three seconds to converge - measured, not guessed - so
 * nothing says "nobody is here" before this. See the note in CLAUDE.md.
 */
const GRACE_MS = 4000;

/**
 * The open list is re-read this often while somebody is on Rooms. Presence
 * pushes; a doubt whose owner is not here is not urgent by definition.
 */
const REFRESH_MS = 20_000;

type Mode = WaitMode;
type Door = { side: 'mine' | 'theirs'; peer: WaitingPeer; at: number };

/** Everything one connection has learned. Keyed, so a new one starts clean. */
type Conn = {
  key: string;
  peers: WaitingPeer[];
  settled: boolean;
  error: string | null;
  door: Door | null;
  turned: TurnedAway | null;
  avoid: string[];
};

function blank(key: string): Conn {
  return { key, peers: [], settled: false, error: null, door: null, turned: null, avoid: [] };
}

export type Waiting = {
  mode: Mode;
  /** Everyone tracked right now, this person included when they are waiting. */
  peers: WaitingPeer[];
  /** Presence has had its grace period. Until then no count is a claim. */
  settled: boolean;
  error: string | null;
  /** Every open doubt, whether or not its owner is here. Read on Rooms only. */
  posted: Doubt[];
  /**
   * The order the engine would put the rooms in for this reader, as user ids -
   * best first, the longest-waiting never below second. Null when there is no
   * engine to ask, and then the list stays longest-waiting first.
   */
  order: string[] | null;
  /** This person's open doubt, if they have a room up. */
  mine: Doubt | null;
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
};

const OFF: Waiting = {
  mode: 'off',
  peers: [],
  settled: false,
  error: null,
  posted: [],
  order: null,
  mine: null,
  myAvoid: [],
  turned: null,
  standing: CLEAR,
  now: 0,
  offered: false,
  post: async () => {},
  goIn: () => {},
  tellMe: () => {},
  takeDown: () => {},
};

const WaitingContext = createContext<Waiting>(OFF);

export function useWaiting(): Waiting {
  return useContext(WaitingContext);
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

  const [posted, setPosted] = useState<Doubt[]>([]);
  const [order, setOrder] = useState<string[] | null>(null);
  const [offered, setOffered] = useState(false);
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
  });

  // What the connection is FOR. The path is not in it, so moving between tabs
  // does not touch the channel at all - `check-waiting.ts` pins that.
  const said = mode === 'waiting' && mine ? mine.said.trim() : '';
  // The titles are in the key too: a card whose title changed has to be
  // re-announced, or everybody else goes on reading the old one.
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
   * Whether there is a room up, asked again on every screen change.
   *
   * Cheap, and it is what notices a room going back up somewhere this provider
   * did not see - the room page re-posting after an abort, another tab.
   */
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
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

    const grace = setTimeout(() => patch({ settled: true }), GRACE_MS);

    const joined = new Lobby(
      supabase,
      {
        onWaitingChange: (peers) => patch({ peers }),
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
      undefined,
      // The engine pairs people, where engine.sql has been run. See lobby.ts.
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
      clearTimeout(grace);
      joined.leave();
      if (lobby.current === joined) lobby.current = null;
    };
  }, [connKey, userId, said, router]);

  const door = c.door;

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
   * channel they are carried out over.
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
   * The open list, while somebody is looking at it - and the order the engine
   * would put it in for them, asked at the same moment so the two never
   * disagree about who is in the list.
   */
  useEffect(() => {
    if (!userId || !onLobby) return;
    let alive = true;
    const refresh = async () => {
      const supabase = getSupabase();
      const [list, ranked] = await Promise.all([
        openDoubts(),
        supabase ? roomsOrder(supabase) : Promise.resolve(null),
      ]);
      if (!alive) return;
      setPosted(list);
      setOrder(ranked);
    };
    void refresh();
    const id = setInterval(() => void refresh(), REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [userId, onLobby]);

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
      if (!gateOn) {
        lobby.current?.walkIn(peerId);
        return;
      }
      // Their room should not be on the list at all (the read policy hides
      // it), so this only ever stops a room a hand-made client put there.
      void canMeet(peerId).then((yes) => {
        if (yes) lobby.current?.walkIn(peerId);
      });
    },
    [owes, unchecked, gateOn, router],
  );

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
      setPosted((list) => list.filter((d) => d.userId !== userId));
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

  const value = useMemo<Waiting>(
    () => ({
      mode,
      peers: c.peers,
      settled: c.settled,
      error: c.error,
      posted,
      order,
      mine,
      myAvoid: c.avoid,
      turned: c.turned,
      standing,
      now,
      offered,
      post,
      goIn,
      tellMe,
      takeDown,
    }),
    [mode, c.peers, c.settled, c.error, posted, order, mine, c.avoid, c.turned, standing, now, offered, post, goIn, tellMe, takeDown],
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
