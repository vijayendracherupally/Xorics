'use client';

/**
 * The room.
 *
 * Two people, live audio, optional screen share, and a text channel for the
 * things speech is bad at - a link, an index, a line of code. It is the half
 * hour the whole product exists to arrange, and it is the one screen where the
 * product knows almost nothing about what is happening.
 *
 * THAT IS DELIBERATE AND IT IS THE PROMISE. Audio and notes go straight between
 * the two browsers. We do not receive them, there is no recording, and there is
 * nothing on a server to read afterwards - which is what makes people willing
 * to be bad at something out loud in front of a stranger. Everything this
 * screen says about what is going on inside it is worked out in this browser
 * out of numbers it already has: who is making a sound, how the talking has
 * split, whether it has gone quiet. See `room.ts` and `loudness.ts`.
 *
 * THE ONE NUMBER. The talking share is the only figure the product ever shows
 * about somebody, and it is here because most people have no idea what theirs
 * is. It is never stored, never compared to anybody, never put on a record, and
 * the screen says out loud that there is no right number. The single thing it
 * is allowed to point at is somebody who came to be made to explain something
 * and has said almost nothing - because that is this product's own stated
 * purpose failing, measured rather than guessed.
 *
 * THE DIAGNOSTICS STRIP AT THE BOTTOM IS NOT DEBUG CLUTTER. It answers the
 * question the whole build order hangs on: do connections between two Indian
 * students go direct, or do they need a relay server somebody has to pay for?
 * Nobody knows yet, because there have not been enough real calls.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useWaiting } from '@/components/Waiting';
import { createSignaling, signalingKind } from '@/lib/create-signaling';
import { REPORT_REASONS, reportUser } from '@/lib/safety';
import { TOO_SHORT_TO_ASK } from '@/lib/debrief';
import { keep as keepSat } from '@/lib/sat';
import { useSpoken } from '@/lib/session';
import { useHeard } from '@/lib/loudness';
import { Icon } from '@/components/Icons';
import {
  MORE_MS,
  NOTHING_CARRIED,
  QUIET_AFTER_MS,
  ROOM_MS,
  aboutShare,
  carriedFrom,
  elapsed,
  inWords,
  opener,
  share,
  type Carried,
} from '@/lib/room';
import {
  PeerSession,
  MAX_CHAT_LENGTH,
  ROOM_FULL,
  type Carrying,
  type ConnectionDiagnostics,
} from '@/lib/webrtc';
import { relayServers } from '@/lib/relays';
import { HELD_BACK, fitToShow, roomSendable, roomWhyNot } from '@/lib/moderation';
import { outgoing, received, showable } from '@/lib/brief';
import { DoubtCard } from '@/components/DoubtCard';
import { Mark } from '@/components/Mark';
import { ABORT_AFTER_MS } from '@/lib/standing';
import { record as recordAbort } from '@/lib/use-standing';
import { latest as latestDoubt, post as postDoubt } from '@/lib/doubts';
import { holdOpen } from '@/lib/following';
import { answer as answerSitting, open as openSitting, tick as tickSitting } from '@/lib/sittings';
import { useUser } from '@/lib/use-user';
import { useChecks } from '@/lib/checks';
import { PairPuzzle, SoloPuzzle } from '@/components/Puzzle';
import { PUZZLE_WAIT_MS, choose, puzzleById, seedOf, type Together } from '@/lib/puzzles';
import { markSeen, useSeenPuzzles } from '@/lib/puzzle-seen';

type Status =
  | 'starting'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'peer-left'
  | 'aborted'
  | 'error';

/**
 * How long a call that was closed keeps a place in the room's presence after
 * it goes: 2-3 seconds, measured (CLAUDE.md, "Presence takes 2-3 seconds").
 */
const REJOIN_AFTER_MS = 3_500;

/** `held`: what arrived was mostly abuse, and HELD_BACK is shown in its place. */
type Note = { id: string; mine: boolean; text: string; held?: boolean };

export default function RoomPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const roomId = params.id;
  // Present when the matcher put these two together. Absent in a room joined by
  // code, where there is no trustworthy way to know who the other person is.
  const partnerId = searchParams.get('with');
  // Relay or nothing - only for proving the relay works. See `PeerOptions`.
  const onlyRelay = searchParams.get('relay') === 'only';

  const { spoken } = useSpoken();
  const { user, loading: userLoading } = useUser();
  const waiting = useWaiting();
  const sessionRef = useRef<PeerSession | null>(null);
  /** What this side carries in, for whichever call is built next. */
  const carryRef = useRef<Carrying | null>(null);

  /**
   * NO CALL BEFORE THE CHECKS. His rule, 15 September: a username and a
   * password are not enough to be put with a stranger. Asked BEFORE the call
   * opens - never after, which would already have put somebody in front of
   * another person. Every way into a room lands here: matched, knocked, kept,
   * or by code. 'absent' and 'failed' open it: the database is where the rule
   * lives (checks.sql), and a slow question must not shut a room somebody is
   * allowed in.
   */
  const checks = useChecks(user?.id ?? null, { signedOut: true });
  const gate: 'wait' | 'sign-in' | 'checks' | null =
    userLoading || checks === 'unknown'
      ? 'wait'
      : typeof checks !== 'object' || !checks.required
        ? null
        : !user
          ? 'sign-in'
          : checks.complete
            ? null
            : 'checks';
  const callMayOpen = gate === null;
  const audioRef = useRef<HTMLAudioElement>(null);

  const [status, setStatus] = useState<Status>('starting');
  const [error, setError] = useState<string | null>(null);
  /**
   * TRY AGAIN, FROM SCRATCH (18 September). A call the connection gave up on
   * is closed - microphone off, off the room's presence - and this number
   * going up builds a new one: a fresh relay list, a fresh handshake. The
   * other person's browser sees this one leave and come back, which is
   * exactly the path a dropped partner already takes.
   */
  const [attempt, setAttempt] = useState(0);
  /** When the last call was closed; a new one waits out its presence. */
  const closedAt = useRef(0);
  /**
   * The other person was in this room at some point. After that the no-show
   * clock may never record anything against them: they came, and whatever
   * happened next - a network, a closed tab - is not a no-show.
   */
  const metThem = useRef(false);
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  /**
   * Why the screen is not being shared, when it is not for the ordinary reason.
   *
   * Null covers both "not sharing, nobody asked" and "they dismissed the
   * picker" - the second is a decision and gets no remark.
   */
  const [shareTrouble, setShareTrouble] = useState<'unsupported' | 'failed' | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [remoteSharing, setRemoteSharing] = useState(false);
  const [diagnostics, setDiagnostics] = useState<ConnectionDiagnostics | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  /**
   * How many notes crossed, for the screen after. Counted apart from the list
   * because the list is emptied the moment they leave (the notes are theirs as
   * much as yours) - which is exactly when "N notes between you" is read, so it
   * always said 0 (found 24 September, two tabs, two notes).
   */
  const [passed, setPassed] = useState(0);
  const [notesReady, setNotesReady] = useState(false);
  const [reporting, setReporting] = useState(false);
  /** The connection details, one press away - open from the start with ?debug. */
  const [showInfo, setShowInfo] = useState(() => searchParams.has('debug'));
  /** Their voice off, on this side only. They are not told. */
  const [silenced, setSilenced] = useState(false);
  /**
   * Their shared screen, shown only once pressed. With no camera, a shared
   * screen is the only picture one person can put in front of another - so a
   * real share costs one press and an obscene one costs nothing. Back to
   * hidden every time they stop, so a second share asks again.
   */
  const [screenShown, setScreenShown] = useState(false);
  const [theirs, setTheirs] = useState<Carried>(NOTHING_CARRIED);
  const [began, setBegan] = useState(0);
  const [ms, setMs] = useState(0);
  const [hushed, setHushed] = useState(false);
  /**
   * The browser said no to the microphone. Not an error and not a wall: the
   * room carries on and they type. Shared and college machines do this
   * constantly and it is the audience this product is for.
   */
  const [noMic, setNoMic] = useState(false);
  const [usedOpeners, setUsedOpeners] = useState<string[]>([]);
  const [openerSeed, setOpenerSeed] = useState(0);
  /** Extra time, in fifteen-minute pieces, once BOTH of them have asked for it. */
  const [extra, setExtra] = useState(0);
  const [iWouldStay, setIWouldStay] = useState(false);
  const [theyWouldStay, setTheyWouldStay] = useState(false);

  /**
   * How long the two were actually connected, which is not how long the tab was
   * open. A room somebody sat in alone for ten minutes is not ten minutes with
   * somebody, and the debrief would be asking about a conversation that never
   * happened. Accumulated across stretches, because a partner can drop and come
   * back on an ordinary Indian connection and that is still the same session.
   */
  const together = useRef(0);
  const since = useRef<number | null>(null);
  /** Whether the other person went first, so the debrief does not offer to go back. */
  const wentFirst = useRef(false);

  /**
   * Mirrors of the two "I would stay" flags, for the handler that runs when the
   * other person presses - it is created once, inside the effect that builds the
   * session, and would otherwise close over whatever these were at mount.
   *
   * The decision is made at the moment of the second press rather than in an
   * effect watching both flags: an effect that writes state the instant two
   * other pieces of state agree is a cascading render, and the React 19 rules
   * are right to refuse it.
   */
  const iStay = useRef(false);
  const theyStay = useRef(false);

  /**
   * THE FIRST MINUTE IS A PUZZLE (17 September, his call): the same one on
   * both screens, before either of them has to explain their own doubt. One
   * browser chooses - the one with the higher random nonce - from what neither
   * has seen, and tells the other. Every answer goes peer to peer like a note.
   * If the other browser never agrees one (an old tab, a channel that will not
   * open) the room goes on without it after `PUZZLE_WAIT_MS`, rather than
   * holding two people on an empty panel. No way to skip it by hand.
   *
   * The handlers are built once, inside the effect that makes the session, so
   * what they need to read - the seen-list, who is signed in, whether one has
   * been chosen - lives in refs, written in an effect below.
   */
  const seen = useSeenPuzzles(user?.id ?? null);
  const seenRef = useRef<string[]>([]);
  const userIdRef = useRef<string | null>(null);
  const puzzleChosen = useRef<string | null>(null);
  /**
   * This room's puzzle is behind it: answered and shown, finished, or never
   * agreed. Survives the partner dropping and coming back, so the two of them
   * return to their conversation instead of a fresh puzzle - and tells the
   * other browser so on reconnect (`pz-over`).
   */
  const puzzleOver = useRef(false);
  const [pair, setPair] = useState<Together | null>(null);
  const [puzzleDone, setPuzzleDone] = useState(false);
  const [puzzleMissed, setPuzzleMissed] = useState(false);
  useEffect(() => {
    seenRef.current = seen ?? [];
    userIdRef.current = user?.id ?? null;
  }, [seen, user]);

  const bothAgreed = useCallback(() => {
    iStay.current = false;
    theyStay.current = false;
    setIWouldStay(false);
    setTheyWouldStay(false);
    setExtra((e) => e + MORE_MS);
  }, []);

  const stopClock = useCallback(() => {
    if (since.current !== null) {
      together.current += (Date.now() - since.current) / 1000;
      since.current = null;
    }
    return Math.round(together.current);
  }, []);

  /** What this side carries in, from what they said and let stand. */
  const mine = useMemo(
    () => carriedFrom(spoken?.notices, { asks: spoken?.asks, brief: spoken?.brief ?? null }),
    [spoken],
  );

  useEffect(() => {
    // Not a microphone, not a connection, until the checks say so.
    if (!callMayOpen) return;
    // React runs effects twice in development. Without this guard we would open
    // two microphones and two connections for the same person.
    if (sessionRef.current) return;

    const signaling = createSignaling();
    // Which side picks the puzzle: the higher of the two browsers' nonces,
    // both known to both once each `pz-seen` has crossed.
    const puzzleNonce = crypto.getRandomValues(new Uint32Array(1))[0];
    const beginPuzzle = (id: string) => {
      puzzleChosen.current = id;
      setPair({ id, mine: null, theirs: null, revealed: false, at: Date.now() });
      markSeen(userIdRef.current, id);
    };
    const session = new PeerSession(signaling, {
      onRemoteStream: setRemoteStream,
      onRemoteVideo: (on) => {
        setRemoteSharing(on);
        if (!on) setScreenShown(false);
      },
      onChatReady: setNotesReady,
      // The far end is a stranger's browser. What is mostly abuse is not shown;
      // the notes say something was held back rather than pretending nothing came.
      onChatMessage: (text) => {
        setPassed((n) => n + 1);
        setNotes((prev) => [
          ...prev,
          fitToShow(text)
            ? { id: crypto.randomUUID(), mine: false, text }
            : { id: crypto.randomUUID(), mine: false, text: HELD_BACK, held: true },
        ]);
      },
      onCarried: (c) => {
        // A stranger's browser: the brief is cleaned as a model's reply is.
        const brief = received(c.brief);
        setTheirs({
          wall: fitToShow(c.wall) ? c.wall : '',
          want: c.want === 'understand' || c.want === 'explain' ? c.want : 'either',
          ask: c.ask && fitToShow(c.ask) ? c.ask : '',
          brief: showable(brief) ? brief : null,
        });
      },
      onDiagnostics: (d) => {
        setDiagnostics(d);
        if (d.connectionState === 'connected') {
          if (since.current === null) since.current = Date.now();
          setStatus('connected');
          setBegan((b) => b || Date.now());
          setError(null);
        } else if (since.current !== null) {
          // The line is down and the session is getting it back. The time
          // they were together stops here, and starts again when it returns.
          // A `failed` is NOT the end any more: PeerSession tries for a fresh
          // path first and says so through onError only when it gives up.
          together.current += (Date.now() - since.current) / 1000;
          since.current = null;
        }
      },
      onMicBlocked: () => setNoMic(true),
      onMoreTime: () => {
        if (iStay.current) {
          bothAgreed();
          return;
        }
        theyStay.current = true;
        setTheyWouldStay(true);
      },
      onPuzzle: (m) => {
        const current = sessionRef.current;
        if (m.k === 'pz-over') {
          puzzleOver.current = true;
          setPuzzleDone(true);
          return;
        }
        if (m.k === 'pz-seen') {
          if (!current || puzzleNonce <= m.nonce || puzzleChosen.current || puzzleOver.current) return;
          const picked = choose(seenRef.current, m.seen, seedOf(roomId));
          current.sendPuzzle({ k: 'pz-set', id: picked.id });
          beginPuzzle(picked.id);
        } else if (m.k === 'pz-set') {
          if (puzzleChosen.current || puzzleOver.current || !puzzleById(m.id)) return;
          beginPuzzle(m.id);
        } else if (m.k === 'pz-pick') {
          const options = puzzleById(m.id)?.options.length ?? 0;
          if (m.choice >= options) return;
          setPair((t) => (t && t.id === m.id && t.theirs === null ? { ...t, theirs: m.choice } : t));
        } else if (m.id === puzzleChosen.current) {
          puzzleOver.current = true;
          setPair((t) => (t && t.id === m.id ? { ...t, revealed: true } : t));
        }
      },
      onPeerJoined: () => {
        metThem.current = true;
        setStatus((s) => (s === 'connected' ? s : 'connecting'));
      },
      onPeerLeft: () => {
        if (since.current !== null) {
          together.current += (Date.now() - since.current) / 1000;
          since.current = null;
        }
        // Mid-puzzle, it starts again when they are back. Past it, it stays
        // past it: a dropped connection is not a new conversation.
        puzzleChosen.current = null;
        setPair(null);
        if (puzzleOver.current) {
          setPuzzleDone(true);
        } else {
          setPuzzleDone(false);
          setPuzzleMissed(false);
        }
        wentFirst.current = true;
        setStatus('peer-left');
        setRemoteSharing(false);
        setScreenShown(false);
        setRemoteStream(null);
        setError(null);
        // Notes belong to the person who left, not to the room.
        setNotes([]);
      },
      onError: (message) => {
        // The call is over, so everything it held goes: the microphone light,
        // and this browser's place in the room. It used to stay open behind
        // the could-not-connect screen until somebody pressed a button.
        if (since.current !== null) {
          together.current += (Date.now() - since.current) / 1000;
          since.current = null;
        }
        session.close();
        if (sessionRef.current === session) sessionRef.current = null;
        closedAt.current = Date.now();
        setLocalStream(null);
        setRemoteStream(null);
        setRemoteSharing(false);
        setStatus('error');
        setError(message);
      },
    }, {
      relays: relayServers,
      onlyRelay,
      puzzlesSeen: () => (puzzleOver.current ? null : { seen: seenRef.current, nonce: puzzleNonce }),
    });

    sessionRef.current = session;
    // What this side carries, handed to every call as it is built. See carryRef.
    if (carryRef.current) session.carry(carryRef.current);
    void session.start(roomId).then(() => {
      setLocalStream(session.localStream);
      setStatus((s) => (s === 'starting' ? 'waiting' : s));
    });

    return () => {
      session.close();
      if (sessionRef.current === session) sessionRef.current = null;
    };
  }, [roomId, bothAgreed, onlyRelay, callMayOpen, attempt]);

  /**
   * Build the call again. It waits until the last one's presence has cleared
   * (2-3 seconds, measured): rejoining under it, this browser would count its
   * own ghost as a second person and be told the room is full.
   */
  const retry = useCallback(() => {
    // Whatever puzzle was on is started over with the call, exactly as when a
    // partner drops - or the two browsers would each hold a different one.
    puzzleChosen.current = null;
    setPair(null);
    if (puzzleOver.current) setPuzzleDone(true);
    else {
      setPuzzleDone(false);
      setPuzzleMissed(false);
    }
    setError(null);
    setDiagnostics(null);
    setStatus('starting');
    const wait = Math.max(0, closedAt.current + REJOIN_AFTER_MS - Date.now());
    setTimeout(() => setAttempt((a) => a + 1), wait);
  }, []);

  // What this side carries goes over as soon as there is anybody to send it to.
  // It never touches a server: the same peer-to-peer channel as the notes.
  //
  // KEPT IN A REF AS WELL, AND HANDED TO EVERY CALL AS IT IS BUILT (19
  // September). Since the checks were put in front of the call (15 September)
  // the call is built a render or two AFTER this effect has run - `gate` starts
  // at 'wait' - and this effect only runs again when `mine` changes. So nothing
  // anybody carried ever reached the other side: no THEY CAME IN STUCK ON, and
  // no problem. Try again (a new call) had the same hole. Found by two tabs in
  // one room, one of them never shown the other's problem.
  useEffect(() => {
    if (!mine.wall && mine.want === 'either' && !mine.ask && !mine.brief) return;
    const carrying = { wall: mine.wall, want: mine.want, ask: mine.ask, brief: outgoing(mine.brief) };
    carryRef.current = carrying;
    sessionRef.current?.carry(carrying);
  }, [mine]);

  /**
   * The call came up, so this is a sitting - and it is owed an answer.
   *
   * Written HERE, the moment two browsers connect, and not on the way out:
   * that is what makes feedback impossible to skip by closing the tab (his
   * rule, 12 September). What is written is the fact of it - which room, who
   * with, what you came in with - never anything said inside it, which never
   * reaches us at all. `began` is set once, on the first connection, so this
   * runs once; a second write would be nothing anyway.
   */
  const sat = began > 0;
  const about = aboutOf(spoken);
  useEffect(() => {
    if (!began || !user) return;
    void openSitting(user.id, roomId, partnerId, about);
  }, [began, user, roomId, partnerId, about]);

  // Its clock, once a minute, so a room that ends by a dead battery still
  // knows roughly how long it ran and the debrief asks the right questions.
  useEffect(() => {
    if (status !== 'connected' || !user) return;
    const id = setInterval(() => {
      const running = since.current !== null ? (Date.now() - since.current) / 1000 : 0;
      void tickSitting(user.id, roomId, together.current + running);
    }, 60_000);
    return () => clearInterval(id);
  }, [status, user, roomId]);

  // The audio element is always mounted, so an effect keyed on the stream is
  // enough for it.
  useEffect(() => {
    if (audioRef.current) audioRef.current.srcObject = remoteStream;
  }, [remoteStream]);

  // Set on the element itself: the `muted` attribute is only read at mount.
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = silenced;
  }, [silenced]);

  /**
   * The screen is attached when the ELEMENT appears, not when the stream does.
   *
   * THIS IS WHY SCREEN SHARE DID NOT WORK, and the bug survived one fix already
   * - the comment that used to be here says an earlier version assigned to a
   * <video> that had not been mounted yet. Moving it into an effect did not fix
   * it, because the dependency was the stream and the stream never changes:
   * `PeerSession` holds ONE `MediaStream` and calls `addTrack` on it, so
   * `onRemoteStream` hands React the same object every time. `setRemoteStream`
   * with an identical reference is a no-op, so the effect ran exactly once - on
   * the first audio track, when `remoteSharing` was still false and the <video>
   * was not rendered at all. Then the screen arrived, `remoteSharing` flipped,
   * the <video> mounted for the first time, and nothing ever gave it a source.
   * A black rectangle, every time, for both people. The audio worked all along
   * for the same reason: its element is unconditional, so it caught that one
   * run and then picked up new tracks by itself, the stream being mutated in
   * place.
   *
   * A callback ref fires when the element attaches, which is the moment that
   * actually matters, and re-fires if the stream is ever replaced (it is, on a
   * rebuilt connection) because it is rebuilt when `remoteStream` changes.
   */
  const showRemote = useCallback(
    (el: HTMLVideoElement | null) => {
      if (el) el.srcObject = remoteStream;
    },
    [remoteStream],
  );

  useEffect(() => {
    if (!began) return;
    const id = setInterval(() => setMs(Date.now() - began), 500);
    return () => clearInterval(id);
  }, [began]);

  const heard = useHeard(localStream, remoteStream);

  const onToggleMute = useCallback(() => {
    setMuted(sessionRef.current?.toggleMute() ?? false);
  }, []);

  const onToggleShare = useCallback(async () => {
    const session = sessionRef.current;
    if (!session) return;
    if (sharing) {
      session.stopScreenShare();
      setSharing(false);
      setShareTrouble(null);
      return;
    }
    const result = await session.startScreenShare(() => setSharing(false));
    setSharing(result === 'sharing');
    // Cancelling says nothing: dismissing the picker is a decision, not a
    // fault. The other two are ours to admit - a button that quietly does
    // nothing is the worst of the three answers, and it was the only one.
    setShareTrouble(result === 'unsupported' || result === 'failed' ? result : null);
  }, [sharing]);

  const onSendNote = useCallback((text: string) => {
    if (!roomSendable(text).ok) return false;
    if (!sessionRef.current?.sendChat(text)) return false;
    setNotes((prev) => [...prev, { id: crypto.randomUUID(), mine: true, text: text.trim() }]);
    setPassed((n) => n + 1);
    return true;
  }, []);

  /**
   * Leaving.
   *
   * EVERY WAY OUT OF A ROOM THAT HAPPENED GOES THROUGH THE DEBRIEF. His rule,
   * 12 September: feedback after every room, and it is not optional. It used to
   * be offered only after ninety seconds and skippable after that; now any room
   * where the two browsers actually connected asks - two taps for a short one or
   * one that fell over, two taps and twenty seconds for a real one. `after.ts`
   * decides which.
   *
   * A room nobody joined still does not ask. Being asked "so what happened?"
   * after sitting alone is the product pretending something occurred.
   *
   * `putBack` rides along so that "put my room back up" still does what it
   * says - after the answer, not instead of it.
   */
  const leave = useCallback(
    (putBack = false) => {
      const seconds = stopClock();
      sessionRef.current?.close();
      sessionRef.current = null;
      if (sat && user) void tickSitting(user.id, roomId, seconds);

      // Signed out on a local dev server nothing is written, so the old line
      // still decides whether there was a session to ask about.
      if (sat || seconds >= TOO_SHORT_TO_ASK) {
        keepSat({
          room: roomId,
          partner: partnerId,
          seconds,
          theyLeft: wentFirst.current,
          at: Date.now(),
          about,
          putBack,
        });
        router.push('/debrief');
        return;
      }
      if (putBack) {
        if (spoken?.text) void waiting.post(spoken.text, spoken.notices ?? [], spoken.asks ?? [], null, spoken.brief ?? null);
        router.push('/lobby');
        return;
      }
      router.push('/home');
    },
    [router, roomId, partnerId, stopClock, sat, user, about, spoken, waiting],
  );

  /**
   * Reporting somebody IS the answer about that room. Whatever else is true
   * after it, it is not twenty seconds on what you got out of it - and they are
   * never kept with you, because report_user() blocks and a block ends a keep.
   */
  const leaveReported = useCallback(() => {
    const seconds = stopClock();
    sessionRef.current?.close();
    sessionRef.current = null;
    if (!sat) {
      router.push('/home');
      return;
    }
    if (user) void tickSitting(user.id, roomId, seconds);
    void answerSitting(
      roomId,
      { how: 'no', engaged: 'no', again: false, solved: false },
      Boolean(partnerId),
      true,
    ).then(async () => {
      // No doubt left hanging (18 September): a room somebody had to report
      // did not solve anything, so what they came with stays open on Home.
      if (user && about) {
        const row = await latestDoubt(user.id).catch(() => null);
        holdOpen(user.id, {
          id: row?.id ?? null,
          said: row?.said || spoken?.text || about,
          asks: row?.asks.length ? row.asks : (spoken?.asks ?? []),
        });
      }
      router.push('/home');
    });
  }, [stopClock, sat, user, roomId, partnerId, router, about, spoken]);

  /** Back into the lobby with the room up again - after the answer, when one is owed. */
  const putBack = useCallback(() => leave(true), [leave]);

  const onLeave = useCallback(() => leave(), [leave]);

  /**
   * The room aborts if nobody ever turns up.
   *
   * His rule, and chess.com's: a game where the opponent never arrives does not
   * sit open for ever, it aborts. Before this, `waiting` had no end at all -
   * somebody could sit under "YOUR ROOM IS OPEN" until they gave up and closed
   * the tab, which is the worst possible answer because it wastes exactly the
   * half hour they came to spend.
   *
   * IT ONLY FIRES FROM `waiting`, WHICH IS THE WHOLE SAFEGUARD. `connecting` is
   * set the moment the other browser announces itself, so this can only be
   * reached by somebody who NEVER ARRIVED - never by a connection that came up
   * and dropped. That distinction is the difference between a no-show rule and
   * a rule that suspends students for hostel wifi. See standing.ts.
   *
   * The doubt goes back up on the way out: they were taken off the lobby when
   * the match was made, and losing your place because somebody else did not
   * turn up would be the product charging you for their absence.
   */
  useEffect(() => {
    if (status !== 'waiting') return;
    const timer = setTimeout(() => {
      // They were here, and a try-again found the room empty. That is not a
      // no-show and nothing is recorded: it is them gone, said as such.
      if (metThem.current) {
        wentFirst.current = true;
        setStatus((s) => (s === 'waiting' ? 'peer-left' : s));
        return;
      }
      setStatus((s) => (s === 'waiting' ? 'aborted' : s));
      if (partnerId) void recordAbort(roomId, partnerId);
      if (user && spoken?.text) void postDoubt(user.id, spoken.text, spoken.notices ?? [], spoken.asks ?? [], null, spoken.brief ?? null);
    }, ABORT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [status, partnerId, roomId, user, spoken]);

  // Keyboard, as the artboard has it. Not while somebody is typing a note.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
        if (e.key === 'Escape') el.blur();
        return;
      }
      if (e.key === 'm' || e.key === 'M') onToggleMute();
      else if (e.key === 's' || e.key === 'S') void onToggleShare();
      else if (e.key === 'Escape') setHushed(true);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [onToggleMute, onToggleShare]);

  /**
   * Say you would stay another fifteen.
   *
   * It only extends the room when both have said so. If one does and the other
   * does not, the room ends when that person leaves - and leaving is
   * indistinguishable from a connection dropping, so neither of them is ever
   * told which one it was. That is why this needs no timer and no countdown.
   */
  const stayLonger = useCallback(() => {
    sessionRef.current?.askForMore();
    if (theyStay.current) {
      bothAgreed();
      return;
    }
    iStay.current = true;
    setIWouldStay(true);
  }, [bothAgreed]);

  /** An answer, locked on the first tap, sent before it shows here. */
  const pickPuzzle = useCallback(
    (choice: number) => {
      if (!pair || pair.mine !== null || pair.revealed) return;
      sessionRef.current?.sendPuzzle({ k: 'pz-pick', id: pair.id, choice });
      setPair({ ...pair, mine: choice });
    },
    [pair],
  );

  const revealPuzzle = useCallback(() => {
    if (!pair || pair.revealed) return;
    sessionRef.current?.sendPuzzle({ k: 'pz-reveal', id: pair.id });
    puzzleOver.current = true;
    setPair({ ...pair, revealed: true });
  }, [pair]);

  const finishPuzzle = useCallback(() => {
    puzzleOver.current = true;
    setPuzzleDone(true);
  }, []);

  // Connected, and the two browsers have not agreed a puzzle: go on without
  // one after a few seconds rather than hold two people on an empty panel.
  useEffect(() => {
    if (status !== 'connected' || pair || puzzleMissed || puzzleDone) return;
    const timer = setTimeout(() => {
      puzzleOver.current = true;
      setPuzzleMissed(true);
    }, PUZZLE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [status, pair, puzzleMissed, puzzleDone]);

  const split = share(heard.floor);
  const upFor = ROOM_MS + extra;
  const timeUp = status === 'connected' && ms >= upFor;
  // The line went down mid-call and the session is getting it back. Derived,
  // not stored: status stays 'connected' until the session gives up. Silence
  // then is the line, not the two of them, so it is not called quiet.
  const reconnecting =
    status === 'connected' && diagnostics !== null && diagnostics.connectionState !== 'connected';
  const quiet =
    status === 'connected' &&
    !reconnecting &&
    !hushed &&
    heard.measuring &&
    heard.silentFor !== null &&
    heard.silentFor * 1000 > QUIET_AFTER_MS;
  const quietFor = Math.round(heard.silentFor ?? 0);

  if (gate === 'wait') return <main className="min-h-dvh" />;
  if (gate) {
    const query = searchParams.toString();
    return <ChecksFirst why={gate} back={`/room/${roomId}${query ? `?${query}` : ''}`} />;
  }
  if (status === 'aborted') {
    return <Aborted onLeave={onLeave} />;
  }
  if (status === 'peer-left') {
    return (
      <TheyWent
        userId={user?.id ?? null}
        ms={ms}
        notes={passed}
        sat={sat}
        onLeave={onLeave}
        onPutBack={putBack}
        partnerId={partnerId}
      />
    );
  }
  if (status === 'error') {
    return (
      <CannotConnect
        detail={error}
        diagnostics={diagnostics}
        dropped={sat}
        onRetry={retry}
        onLeave={onLeave}
        onPutBack={putBack}
      />
    );
  }

  /*
   * THE ROOM, REDRAWN 24 SEPTEMBER. His words: "even inside the room, I
   * seriously couldn't feel that professional touch". It was a line of caps
   * with slashes for a header, "Nobody, just now." at display size in the
   * middle of the call, a strip of raw connection states along the bottom, and
   * underlined caps for REPORT and SILENCE THEM. Now it reads like a call: a
   * bar with the state and the corner controls, the two of you as the mark's
   * two dots (cream is you, orange is them) that light while each of you
   * talks, their problem in a panel, the notes as a proper panel beside it,
   * and the three controls centred at the foot. The connection details are
   * one press away (the i in the corner, or ?debug in the address) - still
   * there for the Phase 0 question, no longer printed at everybody.
   */
  const connected = status === 'connected';
  const statusLabel = reconnecting
    ? 'RECONNECTING'
    : connected
      ? timeUp
        ? 'HALF HOUR DONE'
        : quiet
          ? 'LIVE · QUIET'
          : 'LIVE'
      : headline(status);

  return (
    // Pinned to the viewport on a desktop, where the notes panel and the
    // controls should stay put and the middle scrolls inside itself. On a phone
    // it is an ordinary page that scrolls, because a fixed height there just
    // stacks the two columns on top of each other and buries the controls.
    <main className="flex min-h-dvh shrink-0 flex-col md:h-dvh">
      <header className="room-top">
        <div className="flex min-w-0 items-center gap-4">
          <Link href="/home" aria-label="Xorics" className="hidden sm:inline-flex" style={{ color: 'var(--on-ink)' }}>
            <Mark size={24} />
          </Link>
          <span className="room-status" data-live={connected && !reconnecting}>
            <i className={`live-dot${connected && !reconnecting ? ' is-on' : ''}`} aria-hidden />
            {statusLabel}
          </span>
          {connected && (
            <span className="t-label whitespace-nowrap" style={{ color: 'var(--on-ink-faint)' }}>
              {elapsed(ms)} / {elapsed(upFor)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <span className="t-label mr-3 hidden whitespace-nowrap lg:inline" style={{ color: 'var(--on-ink-faint)' }}>
            {diagnostics?.path === 'direct' || diagnostics?.path === 'relay'
              ? `${diagnostics.path.toUpperCase()}${diagnostics.roundTripMs != null ? ` · ${diagnostics.roundTripMs}MS` : ''} · `
              : ''}
            NOT RECORDED
          </span>
          {connected && remoteSharing && screenShown && (
            <button
              type="button"
              onClick={() => setScreenShown(false)}
              className="icon-btn"
              title="Hide their screen"
              aria-label="Hide their screen"
            >
              <Icon name="eyeOff" size={19} />
            </button>
          )}
          {connected && (
            <button
              type="button"
              onClick={() => setSilenced((s) => !s)}
              aria-pressed={silenced}
              className="icon-btn"
              title={silenced ? 'Hear them again' : 'Silence them - they are not told'}
              aria-label={silenced ? 'Hear them again' : 'Silence them'}
            >
              <Icon name={silenced ? 'volumeOff' : 'volume'} size={19} />
            </button>
          )}
          {partnerId && (
            <button
              type="button"
              onClick={() => setReporting(true)}
              className="icon-btn"
              title="Report this person"
              aria-label="Report this person"
            >
              <Icon name="flag" size={19} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowInfo((s) => !s)}
            aria-pressed={showInfo}
            className="icon-btn"
            title="Connection details"
            aria-label="Connection details"
          >
            <Icon name="info" size={19} />
          </button>
        </div>
      </header>

      {showInfo && <Diagnostics data={diagnostics} />}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-5 py-6 md:px-10 md:py-8">
          {status !== 'connected' ? (
            <Alone status={status} roomId={roomId} byCode={!partnerId} mine={mine} userId={user?.id ?? null} />
          ) : remoteSharing && !screenShown ? (
            <TheirScreen onShow={() => setScreenShown(true)} />
          ) : remoteSharing ? (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <Seats heard={heard} muted={muted} noMic={noMic} silenced={silenced} compact />
              <video
                ref={showRemote}
                autoPlay
                playsInline
                muted
                className="min-h-0 w-full flex-1 object-contain"
                style={{ border: '1px solid var(--ink-card-edge)', background: '#000' }}
              />
            </div>
          ) : timeUp ? (
            <HalfHour
              split={split}
              waiting={iWouldStay}
              theyAsked={theyWouldStay}
              onStay={stayLonger}
              onStop={onLeave}
            />
          ) : !puzzleDone && !puzzleMissed ? (
            <PairPuzzle
              state={pair}
              now={began + ms}
              onPick={pickPuzzle}
              onReveal={revealPuzzle}
              onDone={finishPuzzle}
            />
          ) : quiet ? (
            <Quiet
              seconds={quietFor}
              line={opener(mine.want, usedOpeners, openerSeed)}
              want={mine.want}
              onAnother={() => {
                setUsedOpeners((u) => [...u, opener(mine.want, u, openerSeed)]);
                setOpenerSeed((s) => s + 1);
              }}
            />
          ) : (
            <Live
              mine={mine}
              theirs={theirs}
              heard={heard}
              muted={muted}
              noMic={noMic}
              silenced={silenced}
              split={split}
              line={opener(mine.want, usedOpeners, openerSeed)}
              onAnother={() => {
                setUsedOpeners((u) => [...u, opener(mine.want, u, openerSeed)]);
                setOpenerSeed((s) => s + 1);
              }}
            />
          )}

          {noMic && <NoMicrophone />}

          {sharing && (
            <p className="settle t-label mt-5" style={{ color: 'var(--accent)' }}>
              YOU ARE SHOWING YOUR SCREEN &mdash; EVERY WINDOW, EVERY NOTIFICATION.
            </p>
          )}

          {/*
            NO PHONE BROWSER CAN SHARE A SCREEN. Not Safari on iOS, not Chrome
            on Android - `getDisplayMedia` is simply not implemented - and most
            of the people this is built for are on one. Before this the button
            flipped back and said nothing, which reads as broken rather than as
            unavailable, and leaves somebody pressing it again. The room still
            works: they talk, and the notes carry code either way.
          */}
          {shareTrouble && (
            <p className="settle t-label mt-5" style={{ color: 'var(--accent)' }}>
              {shareTrouble === 'unsupported'
                ? 'THIS BROWSER CAN’T SHARE A SCREEN. NO PHONE CAN — USE THE NOTES.'
                : 'THE SCREEN DIDN’T GO ACROSS. THAT ONE IS ON US — TRY AGAIN.'}
            </p>
          )}
        </section>

        <Notes notes={notes} ready={notesReady} onSend={onSendNote} />
      </div>

      {/* Remote audio plays whether or not a screen is being shared. */}
      <audio ref={audioRef} autoPlay />

      <Controls
        noMic={noMic}
        muted={muted}
        silenced={silenced}
        sharing={sharing}
        onMute={onToggleMute}
        onShare={onToggleShare}
        onLeave={onLeave}
      />

      {reporting && partnerId && (
        <ReportDialog partnerId={partnerId} onClose={() => setReporting(false)} onDone={leaveReported} />
      )}
    </main>
  );
}

/* ---- the room while it is live ------------------------------------------ */

type HeardNow = ReturnType<typeof useHeard>;

/**
 * The two of you, as the mark draws you: a cream dot and an orange one, each
 * lit while that person is talking. It replaces "They're talking." set at
 * display size - the same fact, shown the way every call app shows it.
 */
function Seats({
  heard,
  muted,
  noMic,
  silenced,
  compact,
}: {
  heard: HeardNow;
  muted: boolean;
  noMic: boolean;
  silenced: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
      <Seat
        who="them"
        talking={heard.themNow && !silenced}
        compact={compact}
        note={silenced ? 'SILENCED ON YOUR SIDE' : heard.themNow ? 'TALKING' : null}
      />
      <Seat
        who="you"
        talking={heard.meNow && !muted}
        compact={compact}
        note={noMic ? 'NO MICROPHONE' : muted ? 'MUTED' : heard.meNow ? 'TALKING' : null}
      />
    </div>
  );
}

function Seat({
  who,
  talking,
  note,
  compact,
}: {
  who: 'you' | 'them';
  talking: boolean;
  note: string | null;
  compact?: boolean;
}) {
  return (
    <div className={`seat${compact ? ' is-compact' : ''}`} data-who={who} data-talking={talking}>
      <span className="seat-dot" aria-hidden />
      <span className="flex flex-col gap-1">
        <span className="t-label" style={{ color: 'var(--on-ink)' }}>
          {who === 'you' ? 'YOU' : 'THEM'}
        </span>
        <span
          className="t-label"
          style={{
            color: note === 'MUTED' || note?.startsWith('SILENCED') ? 'var(--accent)' : 'var(--on-ink-faint)',
            minHeight: '1.65em',
          }}
        >
          {note ?? (compact ? '' : 'QUIET')}
        </span>
      </span>
    </div>
  );
}

function Live({
  mine,
  theirs,
  heard,
  muted,
  noMic,
  silenced,
  split,
  line,
  onAnother,
}: {
  mine: Carried;
  theirs: Carried;
  heard: HeardNow;
  muted: boolean;
  noMic: boolean;
  silenced: boolean;
  split: { mine: number; theirs: number } | null;
  line: string;
  onAnother: () => void;
}) {
  const note = split ? aboutShare(split.mine, mine.want === 'explain') : '';

  return (
    <div className="stagger flex flex-col gap-5 pb-2">
      <Seats heard={heard} muted={muted} noMic={noMic} silenced={silenced} />

      {/* Who has had the floor: the one number, never stored, never scored. */}
      {split ? (
        <div className="panel px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
              WHO&rsquo;S HAD THE FLOOR
            </p>
            <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
              NO RIGHT NUMBER
            </p>
          </div>
          <div className="mt-3 flex h-1.5 gap-1" aria-hidden>
            <span style={{ width: `${split.theirs}%`, background: 'var(--on-ink-label)' }} />
            <span style={{ width: `${split.mine}%`, background: 'var(--accent)' }} />
          </div>
          <div className="mt-2 flex justify-between">
            <span className="t-label">THEM {split.theirs}%</span>
            <span className="t-label" style={{ color: 'var(--accent)' }}>
              YOU {split.mine}%
            </span>
          </div>
          {note && (
            <p className="t-read mt-2" style={{ color: 'var(--on-ink-label)' }}>
              {note.charAt(0).toUpperCase() + note.slice(1)}.
            </p>
          )}
        </div>
      ) : null}

      {/* THEIR PROBLEM FIRST, whole (19 September): the other person "should
          really understand what exactly this user is trying to say". Theirs
          leads because it is the one you cannot see. */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {theirs.ask || theirs.brief ? (
          <section className="panel">
            <div className="panel-head">
              <span style={{ color: 'var(--accent)' }}>THEIR PROBLEM</span>
            </div>
            <div className="panel-body">
              <DoubtCard asks={theirs.ask ? [theirs.ask] : []} said="" brief={theirs.brief} />
            </div>
          </section>
        ) : theirs.wall ? (
          <section className="panel">
            <div className="panel-head">
              <span>THEY CAME IN STUCK ON</span>
            </div>
            <p className="panel-body t-read" style={{ color: 'var(--on-ink)' }}>
              {theirs.wall}
            </p>
          </section>
        ) : null}
        {(mine.ask || mine.wall) && (
          <section className="panel self-start">
            <div className="panel-head">
              <span>YOURS</span>
            </div>
            <p className="panel-body t-read" style={{ color: 'var(--on-ink)' }}>
              {mine.ask || mine.wall}
            </p>
          </section>
        )}
      </div>

      <section className="panel">
        <div className="panel-head">
          <span>NOT SURE WHAT TO ASK NEXT?</span>
          <button type="button" onClick={onAnother} className="btn-quiet" style={{ minHeight: 34 }}>
            ANOTHER
          </button>
        </div>
        <p className="panel-body t-lede" style={{ fontWeight: 600 }}>
          &ldquo;{line}&rdquo;
        </p>
      </section>
    </div>
  );
}

/**
 * A minute with nobody saying anything.
 *
 * The most useful screen in the room and the one that most needed writing
 * carefully. Two strangers who have both frozen will each wait for the other to
 * be the one who admits it, and the whole point of this panel is that neither
 * has to: BOTH of them are looking at it. It offers the sentence nobody ever
 * says out loud, so that saying it costs nothing.
 *
 * It also explains how we know, because the product has spent every other
 * screen saying it cannot hear anything and this one appears to contradict
 * that. It does not: the browser measures whether audio is going down the wire,
 * on this machine, and tells nobody.
 */
function Quiet({
  seconds,
  line,
  want,
  onAnother,
}: {
  seconds: number;
  line: string;
  want: Carried['want'];
  onAnother: () => void;
}) {
  return (
    <div className="stagger flex flex-col gap-5 pb-2">
      <div>
        <p className="eyebrow">{inWords(seconds).toUpperCase()} SECONDS OF QUIET</p>
        <h2 className="screen-title max-w-[22ch]">Neither of you has said anything for a minute.</h2>
        <p className="screen-sub">
          Completely normal with a stranger, and not a sign it&rsquo;s going badly. You&rsquo;re both seeing
          this, so nobody has to be the one who admits it.
        </p>
      </div>

      <section className="panel" style={{ borderColor: 'rgba(255, 74, 28, 0.4)' }}>
        <div className="panel-head">
          <span style={{ color: 'var(--accent)' }}>
            {want === 'explain'
              ? 'SAY THIS ONE IF YOU CAME TO EXPLAIN'
              : want === 'understand'
                ? 'SAY THIS ONE IF YOU CAME TO UNDERSTAND'
                : 'ONE WORTH SAYING'}
          </span>
          <button type="button" onClick={onAnother} className="btn-quiet" style={{ minHeight: 34 }}>
            ANOTHER
          </button>
        </div>
        <p className="panel-body t-head" style={{ fontWeight: 700 }}>
          &ldquo;{line}&rdquo;
        </p>
      </section>

      <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
        YOUR BROWSER MEASURES THIS. WE ARE NOT LISTENING. IT GOES THE MOMENT EITHER OF YOU SPEAKS, OR PRESS
        ESC.
      </p>
    </div>
  );
}

/** In the room, but nobody else is yet. */
function Alone({
  status,
  roomId,
  byCode,
  mine,
  userId,
}: {
  status: Status;
  roomId: string;
  /** Joined by a code rather than matched: the code is how the other person gets in. */
  byCode: boolean;
  mine: Carried;
  userId: string | null;
}) {
  const waitingOnSomebody = status === 'waiting' || status === 'connecting';
  return (
    <div className="stagger flex flex-col gap-6 pb-2">
      <div className="flex items-start gap-5">
        {/* Two in a room, one seat still empty: their dot breathes until they
            arrive, and this whole panel goes when they do. Only while we are
            actually waiting on a person - not while the microphone starts. */}
        {waitingOnSomebody && (
          <span className="mt-1 shrink-0" style={{ color: 'var(--on-ink)' }}>
            <Mark size={46} motion="wait" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="screen-title max-w-[20ch]" style={{ marginTop: 0 }}>
            {headlineBig(status)}
          </h2>
          <p className="screen-sub">{subtext(status)}</p>
          {byCode && status === 'waiting' && (
            <p className="mt-4 flex flex-wrap items-center gap-3">
              <span className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                ROOM CODE
              </span>
              <span className="chip is-accent" style={{ letterSpacing: '0.16em' }}>
                {roomId}
              </span>
            </p>
          )}
        </div>
      </div>

      {(mine.brief || mine.wall) && (
        <section className="panel">
          <div className="panel-head">
            <span>WHAT THEY&rsquo;LL SEE WHEN THEY ARRIVE</span>
            <span className="hidden sm:inline" style={{ color: 'var(--on-ink-faint)' }}>
              NO NAME · NO LEVEL
            </span>
          </div>
          <div className="panel-body">
            {mine.brief ? (
              <DoubtCard asks={mine.ask ? [mine.ask] : []} said="" brief={mine.brief} />
            ) : (
              <p className="t-read" style={{ color: 'var(--on-ink)' }}>
                {mine.wall}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Something to do instead of watching an empty seat. It goes the
          moment they arrive, and the shared puzzle takes its place. */}
      {waitingOnSomebody && <SoloPuzzle userId={userId} label="WHILE YOU WAIT" />}
    </div>
  );
}

/* ---- the notes ---------------------------------------------------------- */

/**
 * Text alongside the call, for the things speech handles badly: a link, an
 * index, a line of code. Notes travel directly between the two browsers and are
 * never stored, so they are gone the moment the session ends.
 */
function Notes({
  notes,
  ready,
  onSend,
}: {
  notes: Note[];
  ready: boolean;
  onSend: (text: string) => boolean;
}) {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [notes]);

  // Checked as they type, the way a doubt is: a problem link goes, a phone
  // number does not - keep each other after the room instead - and something
  // that is mostly abuse does not go to them at all.
  const verdict = roomSendable(draft);
  const send = () => {
    if (!verdict.ok) return;
    if (onSend(draft)) setDraft('');
  };

  return (
    <aside className="room-notes">
      <div className="panel-head">
        <span>NOTES</span>
        <span style={{ color: 'var(--on-ink-faint)' }}>GONE WHEN YOU LEAVE</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" style={{ minHeight: '7rem' }}>
        {notes.length === 0 ? (
          <div className="flex flex-col items-start gap-3 px-1 pt-1">
            <span
              className="grid h-9 w-9 place-items-center"
              style={{ border: '1px solid var(--ink-edge)', color: 'var(--on-ink-faint)' }}
            >
              <Icon name="notes" size={18} />
            </span>
            <p className="t-read" style={{ color: 'var(--on-ink-label)', lineHeight: 1.45 }}>
              A problem link, an index, a line of code. Anything speech is bad at. It goes straight to them.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {notes.map((n) => (
              <li key={n.id} className="note-msg settle" data-mine={n.mine}>
                <span className="sr-only">{n.mine ? 'You:' : 'Them:'}</span>
                {n.held ? (
                  <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                    {n.text}
                  </p>
                ) : (
                  <p className="whitespace-pre-wrap break-words">{n.text}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="note-compose"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {draft.trim() && !verdict.ok && (
          <p className="settle t-label w-full pb-2" style={{ color: 'var(--accent)' }}>
            {roomWhyNot(verdict.why)}
          </p>
        )}
        <label htmlFor="note" className="sr-only">
          Note
        </label>
        <textarea
          id="note"
          value={draft}
          maxLength={MAX_CHAT_LENGTH}
          disabled={!ready}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends; Shift+Enter makes a new line, so pasted code survives.
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={ready ? 'Write a note, enter to send' : 'Opens when they arrive'}
          rows={2}
          spellCheck={false}
          className="min-w-0 flex-1 resize-none bg-transparent outline-none disabled:opacity-50"
          style={{ fontSize: 'var(--fs-read)', lineHeight: 1.45, color: 'var(--on-ink)' }}
        />
        <button
          type="submit"
          disabled={!ready || !draft.trim() || !verdict.ok}
          className="icon-btn"
          title="Send"
          aria-label="Send the note"
          style={{ color: draft.trim() && verdict.ok ? 'var(--accent)' : undefined }}
        >
          <Icon name="arrow" size={20} />
        </button>
      </form>
    </aside>
  );
}

/* ---- before a call, and during one --------------------------------------- */

/**
 * The checks, before any call opens. A bare route, so it carries its own way
 * out; the room it came from is where the checks send them back to.
 */
function ChecksFirst({ why, back }: { why: 'sign-in' | 'checks'; back: string }) {
  return (
    <main className="flex min-h-dvh shrink-0 flex-col justify-between">
      <div className="stagger px-5 pt-11 md:px-14">
        <p className="eyebrow">BEFORE YOU MEET ANYBODY</p>
        <h1 className="screen-title max-w-[18ch]">
          {why === 'sign-in' ? 'Sign in first.' : 'Check your number and email first.'}
        </h1>
        <p className="screen-sub">
          {why === 'sign-in'
            ? 'A room needs an account with a checked number and email.'
            : 'Nobody you meet ever sees them.'}
        </p>
      </div>
      <div className="action-bar">
        <Link href="/home" className="btn btn-secondary">
          Not now
        </Link>
        <Link
          href={why === 'sign-in' ? `/signin?mode=login&next=${encodeURIComponent(back)}` : `/verify?next=${encodeURIComponent(back)}`}
          className="btn btn-primary act-accent"
        >
          {why === 'sign-in' ? 'Sign in' : 'Do the checks'}
        </Link>
      </div>
    </main>
  );
}

/** Their screen, waiting for a press. See `screenShown`. */
function TheirScreen({ onShow }: { onShow: () => void }) {
  return (
    <div className="settle grid flex-1 place-items-center py-10">
      <div className="panel w-full max-w-[520px] text-center">
        <div className="panel-body flex flex-col items-center gap-4 py-10">
          <span
            className="grid h-14 w-14 place-items-center"
            style={{ border: '1px solid rgba(255, 74, 28, 0.5)', color: 'var(--accent)' }}
          >
            <Icon name="share" size={26} />
          </span>
          <p className="t-lede" style={{ fontWeight: 650 }}>
            They&rsquo;re sharing their screen.
          </p>
          <p className="t-read" style={{ color: 'var(--on-ink-label)' }}>
            It stays hidden until you choose to see it.
          </p>
          <button type="button" onClick={onShow} className="btn btn-primary">
            Show it
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---- the controls ------------------------------------------------------- */

function Controls({
  noMic,
  muted,
  silenced,
  sharing,
  onMute,
  onShare,
  onLeave,
}: {
  noMic: boolean;
  muted: boolean;
  silenced: boolean;
  sharing: boolean;
  onMute: () => void;
  onShare: () => void | Promise<void>;
  onLeave: () => void;
}) {
  // A call's controls, laid out the way every call app does it: three buttons
  // of one size in the middle - mute, share, leave - with leaving as the
  // accent, what they mean on the left, the keys on the right.
  return (
    <footer className="room-controls">
      <p
        className="t-label hidden md:block"
        style={{
          color:
            silenced || (muted && !noMic) ? 'var(--accent)' : noMic ? 'var(--on-ink-faint)' : 'var(--on-ink-label)',
        }}
      >
        {silenced
          ? 'YOU SILENCED THEM — THEY AREN’T TOLD'
          : noMic
            ? 'NO MICROPHONE — YOU’RE HERE BY TEXT'
            : muted
              ? 'MUTED — THEY CAN’T HEAR YOU'
              : 'MICROPHONE ON'}
      </p>

      <div className="flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={onMute}
          disabled={noMic}
          aria-pressed={muted}
          className="btn btn-secondary is-tight flex-1 md:flex-none"
        >
          <Icon name={noMic || muted ? 'micOff' : 'mic'} size={20} />
          {noMic ? 'No mic' : muted ? 'Unmute' : 'Mute'}
        </button>

        <button
          type="button"
          onClick={() => void onShare()}
          aria-pressed={sharing}
          className="btn btn-secondary is-tight flex-1 md:flex-none"
        >
          <Icon name="share" size={20} />
          <span className="md:hidden">{sharing ? 'Stop' : 'Share'}</span>
          <span className="hidden md:inline">{sharing ? 'Stop sharing' : 'Share screen'}</span>
        </button>

        <button type="button" onClick={onLeave} className="btn btn-primary is-tight flex-1 md:flex-none">
          <Icon name="leave" size={20} />
          Leave
        </button>
      </div>

      <p className="t-label hidden text-right md:block" style={{ color: 'var(--on-ink-drop)' }}>
        M MUTE · S SHARE
      </p>
    </footer>
  );
}

/**
 * The half hour, reached.
 *
 * The whole design of this moment is in one line of the artboard: it is a fence,
 * not a bell. Nothing is cut off, the call is still open, and we are telling
 * them rather than hanging up. What it prevents is the thing that actually goes
 * wrong - two people drifting into an hour and a half because neither wanted to
 * be the one who said stop. Saying stop is now the screen's job, not theirs.
 *
 * Another fifteen needs both of them. If only one presses, the room ends when
 * the other leaves, and leaving is indistinguishable from a connection dropping
 * - so neither of them is ever told which one it was. That is deliberate, and
 * it is why this needs no timer and no countdown.
 */
function HalfHour({
  split,
  waiting,
  theyAsked,
  onStay,
  onStop,
}: {
  split: { mine: number; theirs: number } | null;
  waiting: boolean;
  theyAsked: boolean;
  onStay: () => void;
  onStop: () => void;
}) {
  return (
    <div className="stagger flex flex-col gap-6 pb-2">
      <div>
        <p className="eyebrow">THE CALL IS STILL OPEN &mdash; NOTHING HAS BEEN CUT OFF</p>
        <h2 className="screen-title max-w-[22ch]">That&rsquo;s the half hour you both agreed to.</h2>
        <p className="screen-sub">
          Staying is fine and it&rsquo;s common. Just decide it together, rather than drifting into an hour
          because nobody wanted to be the one to say stop.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <section className="panel" style={{ borderColor: 'rgba(255, 74, 28, 0.4)' }}>
          <div className="panel-body flex h-full flex-col items-start gap-3">
            <button type="button" onClick={onStay} disabled={waiting} className="btn btn-primary">
              {waiting ? 'Waiting for them to agree' : 'Another fifteen'}
            </button>
            <p className="t-read" style={{ color: 'var(--on-ink-label)' }}>
              {waiting
                ? 'If they don’t, it ends, and neither of you is told which one it was.'
                : theyAsked
                  ? 'They’ve already said they’d stay. Press it and you both do.'
                  : 'Both of you have to press it. If only one does, it ends and neither is told which.'}
            </p>
          </div>
        </section>
        <section className="panel">
          <div className="panel-body flex h-full flex-col items-start gap-3">
            <button type="button" onClick={onStop} className="btn btn-secondary">
              Stop here
            </button>
            <p className="t-read" style={{ color: 'var(--on-ink-label)' }}>
              Then say how it went.
            </p>
          </div>
        </section>
      </div>

      {split && (
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          YOU TALKED {split.mine}% · THEY TALKED {split.theirs}% · NO SCORE, NO JUDGEMENT
        </p>
      )}
    </div>
  );
}

/**
 * The browser said no to the microphone.
 *
 * Not a wall, and it must not read as one. This happens constantly on shared
 * and college machines - the exact machines this product is for - and the
 * answer is that the room works anyway: they hear you nothing, you hear them,
 * you read their screen, and you answer in the notes. What is lost is real and
 * is said plainly rather than glossed.
 */
function NoMicrophone() {
  return (
    <section className="panel settle mt-5">
      <div className="panel-head">
        <span style={{ color: 'var(--accent)' }}>NO MICROPHONE &mdash; YOU&rsquo;RE IN THE ROOM ANYWAY</span>
      </div>
      <p className="panel-body t-read">
        You can hear them, see what they share, and answer in the notes. To allow it in Chrome: the icon at the
        left of the address bar, then microphone, then allow, then reload.
      </p>
    </section>
  );
}

/* ---- when it ends ------------------------------------------------------- */

/**
 * Nobody came.
 *
 * Short on purpose, and it says the two things that actually matter: it is over,
 * and their room is back up so they have not lost their place. What it does NOT
 * do is tell them anything about the other person - we do not know whether
 * somebody walked away or their connection never made it, and this is not the
 * screen to start guessing on.
 */
function Aborted({ onLeave }: { onLeave: () => void }) {
  return (
    <main className="flex min-h-screen flex-col justify-between">
      <div className="stagger px-5 pt-11 md:px-16">
        <p className="eyebrow">NOBODY CAME</p>
        <h1 className="screen-title max-w-[20ch]">This one is over.</h1>
        <p className="screen-sub">Your room is back up, in the same place in the queue.</p>
      </div>
      <div className="action-bar">
        <button type="button" onClick={onLeave} className="btn btn-primary">
          Back to the rooms
          <Icon name="arrow" size={18} />
        </button>
      </div>
    </main>
  );
}

/**
 * They went, and we do not know why.
 *
 * The one line that matters on this screen is the refusal to interpret it. A
 * dropped connection, a closed tab and somebody walking away from a laptop are
 * indistinguishable from here, and every product in the world picks the
 * flattering reading or the cruel one. This picks neither and says so.
 */
function TheyWent({
  userId,
  ms,
  notes,
  sat,
  onLeave,
  onPutBack,
  partnerId,
}: {
  userId: string | null;
  ms: number;
  notes: number;
  /** The two of you were connected, so this room is owed an answer. */
  sat: boolean;
  onLeave: () => void;
  onPutBack: () => void;
  partnerId: string | null;
}) {
  // Said the way somebody would say it, and never rounded up into a claim: a
  // room that lasted nine seconds is a room that lasted nine seconds, and
  // calling it a minute would be the product flattering a session that did not
  // happen.
  const seconds = Math.round(ms / 1000);
  const minutes = Math.round(seconds / 60);
  const howLong =
    seconds < 90 ? `${seconds} second${seconds === 1 ? '' : 's'}` : `${minutes} minutes`;

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow">
          THE ROOM IS CLOSED <b>ENDED AT {elapsed(ms)}</b>
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          THE NOTES AND THE AUDIO ARE ALREADY GONE
        </p>
      </header>

      <div className="grid flex-1 content-start gap-6 px-5 pt-10 md:px-14 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
        <section className="stagger min-w-0">
          <h1 className="screen-title max-w-[16ch]" style={{ marginTop: 0 }}>
            They&rsquo;re gone, and we don&rsquo;t know why.
          </h1>
          <p className="screen-sub">
            Their connection dropped, or they closed the tab, or they walked away. From here those look the
            same, so we won&rsquo;t pick the flattering one for you, or the cruel one.
          </p>
          <div className="mt-8">
            <SoloPuzzle userId={userId} label="WHILE YOU’RE HERE" />
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-4">
          <section className="panel">
            <div className="panel-head">
              <span>BEFORE IT ENDED</span>
            </div>
            <div className="rows">
              <Row left={`${howLong}, both of you there`} right="SEEN" />
              <Row left={`${notes} note${notes === 1 ? '' : 's'} between you`} right="SEEN" />
              <Row left="Whether any of it landed" right="ONLY YOU KNOW" faint />
            </div>
          </section>
          {sat && (
            <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
              {seconds < TOO_SHORT_TO_ASK
                ? 'TWO TAPS ON HOW IT WENT, THEN YOU’RE FREE.'
                : 'A FEW TAPS, THEN A FEW WORDS ON HOW IT WENT.'}
            </p>
          )}
          {partnerId && (
            <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
              IF IT ENDED BADLY, SAY SO ON THE NEXT SCREEN.
            </p>
          )}
        </aside>
      </div>

      {/* JUST LEAVE is gone from a room that happened: every way out of one
          goes through the answer (his rule, 12 September), so a button that
          promised otherwise would be a lie that lands on the same screen. */}
      <footer className="action-bar mt-12">
        {!sat && (
          <button type="button" onClick={onLeave} className="btn-quiet action-note">
            JUST LEAVE
          </button>
        )}
        <button type="button" onClick={onPutBack} className="btn btn-secondary">
          Put my room back up
        </button>
        <button type="button" onClick={onLeave} className={sat ? 'btn btn-primary' : 'btn btn-secondary'}>
          {sat ? 'Say how it went' : 'Back to the rooms'}
          {sat && <Icon name="arrow" size={18} />}
        </button>
      </footer>
    </main>
  );
}

/**
 * A call the connection gave up on - after PeerSession has already asked for
 * a fresh path (RESTART_AFTER_MS in webrtc.ts), so this is never the first
 * hiccup.
 *
 * REWRITTEN 18 SEPTEMBER, after he met the old one on xorics.com. It said
 * "Your two networks will not let your browsers talk to each other" in the
 * biggest type in the product and handed him three jobs - one of them "wait
 * for a relay", which nobody can do. Now: what happened, one thing that
 * helps, and Try again - a new call from scratch.
 *
 * Still honest about the relay. With one tried and failed, a network is
 * blocking calls outright, and another network is the real answer; without
 * one, some pairs of networks cannot meet directly and trying again or moving
 * one of them is.
 */
function CannotConnect({
  detail,
  diagnostics,
  dropped,
  onRetry,
  onLeave,
  onPutBack,
}: {
  detail: string | null;
  diagnostics: ConnectionDiagnostics | null;
  /** The two of them were connected before it went, so this room is owed an answer. */
  dropped: boolean;
  onRetry: () => void;
  onLeave: () => void;
  onPutBack: () => void;
}) {
  const full = detail === ROOM_FULL;
  const relayTried = diagnostics?.relayOffered === true;

  const label = full ? 'THIS ROOM IS FULL' : dropped ? 'THE LINE DROPPED' : 'THE CALL DIDN’T CONNECT';
  const heading = full
    ? 'Two people are already in this room.'
    : dropped
      ? 'The line between you dropped.'
      : 'We couldn’t connect the two of you.';
  const line = full
    ? 'A room holds two.'
    : dropped
      ? 'If they’re still there, trying again usually brings the call back.'
      : relayTried
        ? 'One of your networks is blocking calls. Mobile data usually gets through where college or office wifi doesn’t.'
        : 'Some pairs of networks won’t connect directly. Try again, or one of you try a different network.';

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <div className="stagger flex-1 px-5 pt-11 md:px-14">
        <p className="eyebrow">{label}</p>
        <h1 className="screen-title max-w-[20ch]">{heading}</h1>
        <p className="screen-sub">{line}</p>
        {!full && (
          <p className="t-label mt-8" style={{ color: 'var(--on-ink-drop)' }}>
            {detail ?? 'ice failed'}
            {relayTried ? ' · relay tried' : ' · no relay'}
          </p>
        )}
      </div>

      <footer className="action-bar">
        {full ? (
          <>
            <button type="button" onClick={onLeave} className="btn-quiet action-note">
              LEAVE IT FOR NOW
            </button>
            <button type="button" onClick={onPutBack} className="btn btn-primary">
              Back to the rooms
            </button>
          </>
        ) : dropped ? (
          <>
            <button type="button" onClick={onLeave} className="btn btn-secondary">
              Say how it went
            </button>
            <button type="button" onClick={onRetry} className="btn btn-primary act-accent">
              Try again
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onLeave} className="btn-quiet action-note">
              LEAVE IT FOR NOW
            </button>
            <button type="button" onClick={onPutBack} className="btn btn-secondary">
              Back to the rooms
            </button>
            <button type="button" onClick={onRetry} className="btn btn-primary act-accent">
              Try again
            </button>
          </>
        )}
      </footer>
    </main>
  );
}

function Row({ left, right, faint }: { left: string; right: string; faint?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-6 px-5 py-3.5">
      <span className="t-read" style={{ lineHeight: 1.3, color: faint ? 'var(--on-ink-label)' : 'var(--on-ink-read)' }}>
        {left}
      </span>
      <span className="t-label shrink-0" style={{ color: 'var(--on-ink-faint)' }}>
        {right}
      </span>
    </div>
  );
}

/* ---- reporting ---------------------------------------------------------- */

/**
 * Reporting someone.
 *
 * The copy tells the truth about what this does and does not do, because a
 * safety feature that quietly over-promises is worse than one that is honest
 * about its limits. There is no recording to review - so what is being sent is
 * the report itself, and what happens immediately and reliably is that these
 * two are never put together again.
 */
function ReportDialog({
  partnerId,
  onClose,
  onDone,
}: {
  partnerId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await reportUser(partnerId, reason, detail);
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    onDone();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6"
      style={{ background: 'rgba(11,11,12,0.82)', backdropFilter: 'blur(6px)' }}
    >
      <div className="on-paper door-in w-full max-w-lg" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
        <div className="flex items-center justify-between gap-4 px-6 pt-6 md:px-8 md:pt-7">
          <p className="eyebrow">REPORT</p>
          <button type="button" onClick={onClose} disabled={busy} className="icon-btn -mr-2" aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="px-6 pb-7 md:px-8">
          <h2 id="report-title" className="t-head" style={{ fontWeight: 700 }}>
            Report this person
          </h2>
          <p className="t-read mt-3">
            You&rsquo;ll leave, and you&rsquo;ll never be matched with them again. Nothing from this call was
            recorded, so what we get is what you write here.
          </p>

          <fieldset className="mt-6 flex flex-col gap-2">
            <legend className="sr-only">Reason</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r} className="report-reason" data-on={reason === r}>
                <input
                  type="radio"
                  name="reason"
                  value={r}
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="sr-only"
                />
                <span className="report-tick" aria-hidden />
                <span className="t-read" style={{ color: 'var(--on-paper)' }}>
                  {r}
                </span>
              </label>
            ))}
          </fieldset>

          <label htmlFor="detail" className="t-label mt-6 block">
            ANYTHING ELSE? OPTIONAL.
          </label>
          <textarea
            id="detail"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            rows={3}
            maxLength={400}
            className="rule-field mt-1.5 w-full resize-none bg-transparent pb-1.5"
            style={{
              borderBottom: '1px solid var(--accent)',
              fontSize: 'var(--fs-read)',
              lineHeight: 1.5,
              caretColor: 'var(--accent)',
            }}
          />

          {error && (
            <p className="t-label mt-4" style={{ color: 'var(--accent)' }}>
              {error}
            </p>
          )}

          <div className="actions mt-7">
            <button type="button" onClick={submit} disabled={busy} className="btn btn-primary">
              <Icon name="flag" size={18} />
              {busy ? 'Sending' : 'Report and leave'}
            </button>
            <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The connection facts, one press away (the i in the corner, or ?debug). 'relay'
 * in the path row is the expensive case: it means a TURN server would be
 * carrying this call. It answers the question the build order hangs on - do
 * calls between two Indian students go direct? - so it stays; it just no longer
 * sits along the bottom of everybody's call.
 */
function Diagnostics({ data }: { data: ConnectionDiagnostics | null }) {
  const rows: Array<[string, string]> = [
    ['connection', data?.connectionState ?? '-'],
    ['ice', data?.iceState ?? '-'],
    ['path', data?.path ?? 'unknown'],
    ['local', data?.localCandidate ?? '-'],
    ['remote', data?.remoteCandidate ?? '-'],
    ['rtt', data?.roundTripMs != null ? `${data.roundTripMs} ms` : '-'],
    // Confirms at a glance whether a deployed build is really using Supabase
    // rather than silently falling back to a localhost server nobody is running.
    ['signaling', signalingKind()],
  ];

  return (
    <div
      className="settle shrink-0 px-5 py-3 md:px-10"
      style={{ borderBottom: '1px solid var(--ink-rule)', background: 'var(--ink-raised)' }}
    >
      <div className="t-label flex flex-wrap gap-x-6 gap-y-1">
        {rows.map(([key, value]) => (
          <span key={key} className="flex gap-2">
            <span style={{ color: 'var(--on-ink-drop)' }}>{key.toUpperCase()}</span>
            <span
              style={{
                color:
                  key === 'path' && value === 'relay'
                    ? 'var(--accent)'
                    : key === 'path' && value === 'direct'
                      ? 'var(--on-ink)'
                      : 'var(--on-ink-faint)',
              }}
            >
              {value}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---- helpers ------------------------------------------------------------ */

/**
 * What this person came in with, short, for the sitting and for a keep. Their
 * own title for it when a model read one, or the start of their sentence.
 */
function aboutOf(spoken: { text?: string; asks?: string[] } | null | undefined): string {
  const ask = spoken?.asks?.[0]?.trim();
  if (ask) return ask.slice(0, 300);
  const text = (spoken?.text ?? '').trim().replace(/\s+/g, ' ');
  return text.length > 300 ? `${text.slice(0, 297)}...` : text;
}

function headline(status: Status): string {
  switch (status) {
    case 'starting':
      return 'STARTING';
    case 'waiting':
      return 'WAITING FOR THEM';
    case 'connecting':
      return 'CONNECTING';
    default:
      return 'LIVE';
  }
}

function headlineBig(status: Status): string {
  switch (status) {
    case 'starting':
      return 'Getting your microphone ready.';
    case 'waiting':
      return 'Waiting for them to join.';
    case 'connecting':
      return 'Opening a line between the two of you.';
    default:
      return '';
  }
}

function subtext(status: Status): string {
  switch (status) {
    case 'starting':
      return 'Allow the microphone when your browser asks. If it says no, you can still do all of this by typing.';
    case 'waiting':
      return 'The room stays open while you wait, and you don’t need to reload.';
    case 'connecting':
      return 'This usually takes a few seconds.';
    default:
      return '';
  }
}
