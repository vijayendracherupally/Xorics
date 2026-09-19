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
  const [notesReady, setNotesReady] = useState(false);
  const [reporting, setReporting] = useState(false);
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
      onChatMessage: (text) =>
        setNotes((prev) => [
          ...prev,
          fitToShow(text)
            ? { id: crypto.randomUUID(), mine: false, text }
            : { id: crypto.randomUUID(), mine: false, text: HELD_BACK, held: true },
        ]),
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
        notes={notes.length}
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

  return (
    // Pinned to the viewport on a desktop, where the notes panel and the
    // controls should stay put and the middle scrolls inside itself. On a phone
    // it is an ordinary page that scrolls, because a fixed height there just
    // stacks the two columns on top of each other and buries the controls.
    <main className="flex min-h-dvh shrink-0 flex-col md:h-dvh">
      <header className="flex shrink-0 flex-col gap-1 px-5 pt-7 md:flex-row md:items-baseline md:justify-between md:gap-8 md:px-14">
        <p className="t-label">
          <span
            className={status === 'connected' && !reconnecting ? 'breathe' : ''}
            style={{
              color: status === 'connected' && !reconnecting ? 'var(--accent)' : 'var(--on-ink-drop)',
            }}
          >
            ●
          </span>
          {'  '}
          {reconnecting
            ? 'RECONNECTING'
            : status === 'connected'
              ? timeUp
                ? 'THIRTY MINUTES, DONE'
                : quiet
                  ? 'LIVE, BUT QUIET'
                  : 'LIVE'
              : headline(status)}
          {status === 'connected' && `  /  ${elapsed(ms)} OF ${elapsed(upFor)}`}
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          {diagnostics?.path === 'direct' || diagnostics?.path === 'relay'
            ? `${diagnostics.path.toUpperCase()}${diagnostics.roundTripMs != null ? `, ${diagnostics.roundTripMs}MS` : ''}`
            : 'OPENING A LINE'}
          {'  /  '}THE CALL IS NOT RECORDED
          {partnerId && (
            <>
              {'  /  '}
              <button
                type="button"
                onClick={() => setReporting(true)}
                className="cursor-pointer underline decoration-1 underline-offset-4"
                style={{ color: 'var(--on-ink-label)' }}
              >
                REPORT
              </button>
            </>
          )}
          {status === 'connected' && (
            <>
              {'  /  '}
              <button
                type="button"
                onClick={() => setSilenced((s) => !s)}
                aria-pressed={silenced}
                className="cursor-pointer underline decoration-1 underline-offset-4"
                style={{ color: silenced ? 'var(--accent)' : 'var(--on-ink-label)' }}
              >
                {silenced ? 'HEAR THEM' : 'SILENCE THEM'}
              </button>
            </>
          )}
          {status === 'connected' && remoteSharing && screenShown && (
            <>
              {'  /  '}
              <button
                type="button"
                onClick={() => setScreenShown(false)}
                className="cursor-pointer underline decoration-1 underline-offset-4"
                style={{ color: 'var(--on-ink-label)' }}
              >
                HIDE THEIR SCREEN
              </button>
            </>
          )}
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-5 pt-8 md:px-14">
          {status !== 'connected' ? (
            <Alone status={status} roomId={roomId} mine={mine} userId={user?.id ?? null} />
          ) : remoteSharing && !screenShown ? (
            <TheirScreen onShow={() => setScreenShown(true)} />
          ) : remoteSharing ? (
            <video
              ref={showRemote}
              autoPlay
              playsInline
              muted
              className="max-h-full w-full rounded-sm"
              style={{ border: '1px solid var(--ink-rule)', background: '#000' }}
            />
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
            <p className="t-label mt-6 max-w-[80ch]" style={{ color: 'var(--accent)' }}>
              YOU ARE SHOWING YOUR ENTIRE SCREEN &mdash; EVERY WINDOW, EVERY NOTIFICATION.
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
            <p className="t-label mt-6 max-w-[80ch]" style={{ color: 'var(--accent)' }}>
              {shareTrouble === 'unsupported'
                ? 'THIS BROWSER CANNOT SHARE A SCREEN. NO PHONE CAN — USE THE NOTES.'
                : 'THE SCREEN DID NOT GO ACROSS. THAT ONE IS ON US — TRY IT AGAIN.'}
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
        <ReportDialog
          partnerId={partnerId}
          onClose={() => setReporting(false)}
          onDone={leaveReported}
        />
      )}

      <Diagnostics data={diagnostics} />
    </main>
  );
}

/* ---- the room while it is live ------------------------------------------ */

function Live({
  mine,
  theirs,
  heard,
  split,
  line,
  onAnother,
}: {
  mine: Carried;
  theirs: Carried;
  heard: ReturnType<typeof useHeard>;
  split: { mine: number; theirs: number } | null;
  line: string;
  onAnother: () => void;
}) {
  const note = split ? aboutShare(split.mine, mine.want === 'explain') : '';

  return (
    <div className="flex flex-1 flex-col justify-between gap-8 pb-6">
      {/* THEIR PROBLEM FIRST, whole (19 September): the other person "should
          really understand what exactly this user is trying to say". A title
          and a guess about somebody's wall was all this used to carry; a
          problem from a class assignment or somebody's own project needs the
          problem. Theirs leads because it is the one you cannot see. */}
      <div className="flex flex-col gap-8 md:flex-row md:gap-14">
        {theirs.ask || theirs.brief ? (
          <div className="min-w-0 max-w-[60ch] flex-1">
            <p className="t-label" style={{ color: 'var(--accent)' }}>
              THEIR PROBLEM
            </p>
            <div className="mt-2">
              <DoubtCard asks={theirs.ask ? [theirs.ask] : []} said="" brief={theirs.brief} />
            </div>
          </div>
        ) : (
          theirs.wall && (
            <div className="max-w-[34ch]">
              <p className="t-label">THEY CAME IN STUCK ON</p>
              <p className="t-read mt-1.5" style={{ color: 'var(--on-ink)' }}>
                {theirs.wall}
              </p>
            </div>
          )
        )}
        {(mine.ask || mine.wall) && (
          <div className="max-w-[34ch] shrink-0">
            <p className="t-label">YOURS</p>
            <p className="t-read mt-1.5" style={{ color: 'var(--on-ink)' }}>
              {mine.ask || mine.wall}
            </p>
          </div>
        )}
      </div>

      <p className="t-display">
        {heard.themNow && !heard.meNow
          ? 'They’re talking.'
          : heard.meNow && !heard.themNow
            ? 'You’re talking.'
            : heard.meNow && heard.themNow
              ? 'Both of you.'
              : 'Nobody, just now.'}
      </p>

      <div>
        {split ? (
          <>
            <p className="t-label">WHO HAS BEEN TALKING, ACROSS THE WHOLE SESSION</p>
            <div className="mt-3 flex max-w-[52ch] gap-1">
              <div style={{ width: `${split.theirs}%` }}>
                <div className="h-1.5" style={{ background: 'var(--on-ink-label)' }} />
                <p className="t-label mt-1.5">THEM &mdash; {split.theirs}%</p>
              </div>
              <div style={{ width: `${split.mine}%` }}>
                <div className="h-1.5" style={{ background: 'var(--accent)' }} />
                <p className="t-label mt-1.5" style={{ color: 'var(--accent)' }}>
                  YOU &mdash; {split.mine}%
                </p>
              </div>
            </div>
            <p className="t-label mt-4 max-w-[74ch]" style={{ color: 'var(--on-ink-faint)' }}>
              SHOWN BECAUSE MOST PEOPLE HAVE NO IDEA. Nobody is scored on it and there is no
              right number
              {note ? ` — but ${note}.` : '.'}
            </p>
          </>
        ) : (
          <p className="t-label" style={{ color: 'var(--on-ink-drop)' }}>
            NOT ENOUGH SAID YET TO SPLIT IT HONESTLY
          </p>
        )}
      </div>

      <div>
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          IF YOU DO NOT KNOW WHAT TO ASK NEXT
        </p>
        <p className="t-statement mt-2 max-w-[36ch] t-lede">
          &ldquo;{line}&rdquo;
        </p>
        <button
          type="button"
          onClick={onAnother}
          className="t-label mt-2 cursor-pointer underline decoration-1 underline-offset-4"
          style={{ color: 'var(--on-ink-faint)' }}
        >
          GIVE ME ANOTHER
        </button>
      </div>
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
    <div className="flex flex-1 flex-col justify-between gap-8 pb-6">
      <div>
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          {inWords(seconds).toUpperCase()} SECONDS OF NOTHING
        </p>
        <h2 className="t-display mt-3 max-w-[20ch]">
          Neither of you has said anything for a minute.
        </h2>
        <p className="t-read mt-6 max-w-[52ch]">
          This is completely normal with a stranger and it is not a sign the session is going
          badly. Both of you are seeing this, so nobody has to be the one who admits it.
        </p>
      </div>

      <div>
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          {want === 'explain'
            ? 'SAY THIS ONE IF YOU CAME TO EXPLAIN'
            : want === 'understand'
              ? 'SAY THIS ONE IF YOU CAME TO UNDERSTAND'
              : 'ONE WORTH SAYING'}
        </p>
        <p className="t-statement mt-2 max-w-[36ch] t-head">
          &ldquo;{line}&rdquo;
        </p>
        <button
          type="button"
          onClick={onAnother}
          className="t-label mt-2 cursor-pointer underline decoration-1 underline-offset-4"
          style={{ color: 'var(--accent)' }}
        >
          GIVE ME ANOTHER
        </button>
      </div>

      <div>
        <p className="t-label max-w-[86ch]" style={{ color: 'var(--on-ink-label)' }}>
          YOUR BROWSER MEASURES THIS. WE ARE NOT LISTENING.
        </p>
        <p className="t-label mt-3" style={{ color: 'var(--on-ink-drop)' }}>
          THIS GOES AWAY THE SECOND EITHER OF YOU SPEAKS &mdash; OR PRESS ESCAPE AND IT WILL NOT
          COME BACK THIS SESSION
        </p>
      </div>
    </div>
  );
}

/** In the room, but nobody else is yet. */
function Alone({
  status,
  roomId,
  mine,
  userId,
}: {
  status: Status;
  roomId: string;
  mine: Carried;
  userId: string | null;
}) {
  const waitingOnSomebody = status === 'waiting' || status === 'connecting';
  return (
    <div className="flex flex-1 flex-col justify-between gap-8 pb-6">
      <div>
        {/* Two in a room, one seat still empty: their dot breathes until they
            arrive, and this whole panel goes when they do. Only while we are
            actually waiting on a person - not while the microphone starts. */}
        {waitingOnSomebody && (
          <span className="mb-8 block" style={{ color: 'var(--on-ink)' }}>
            <Mark size={44} motion="wait" />
          </span>
        )}
        <h2 className="t-display max-w-[18ch]">{headlineBig(status)}</h2>
        <p className="t-read mt-6 max-w-[50ch]">{subtext(status, roomId)}</p>
      </div>

      {/* Something to do instead of watching an empty seat. It goes the
          moment they arrive, and the shared puzzle takes its place. */}
      {waitingOnSomebody && <SoloPuzzle userId={userId} label="WHILE YOU WAIT" />}

      {(mine.brief || mine.wall) && (
        <div>
          <p className="t-label">WHAT THEY WILL SEE WHEN THEY ARRIVE</p>
          {mine.brief ? (
            <div className="mt-2 max-w-[60ch]">
              <DoubtCard asks={mine.ask ? [mine.ask] : []} said="" brief={mine.brief} />
            </div>
          ) : (
            <p className="t-read mt-1.5 max-w-[40ch]" style={{ color: 'var(--on-ink)' }}>
              {mine.wall}
            </p>
          )}
          <p className="t-label mt-3" style={{ color: 'var(--on-ink-faint)' }}>
            NO NAME. NO LEVEL. NO TOPIC LABEL. JUST WHAT YOU SAID.
          </p>
        </div>
      )}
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
    <aside
      className="flex w-full shrink-0 flex-col border-t md:w-[340px] md:border-t-0 md:border-l"
      style={{ borderColor: 'var(--ink-rule)' }}
    >
      {/* Stacked, not justified across: the panel is 340px and two labels
          fighting for that width both wrap into two lines each. */}
      <div className="px-6 pt-7">
        <p className="t-label" style={{ color: 'var(--on-ink)' }}>
          NOTES TO EACH OTHER
        </p>
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          GONE WHEN YOU LEAVE
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5" style={{ minHeight: '7rem' }}>
        {notes.length === 0 ? (
          <p className="t-label" style={{ color: 'var(--on-ink-drop)' }}>
            A problem link, an index, a line of code. Anything speech is bad at. It goes straight
            to them and to nowhere else.
          </p>
        ) : (
          <ul className="flex flex-col gap-5">
            {notes.map((n) => (
              <li key={n.id}>
                <p className="t-label" style={{ color: n.mine ? 'var(--accent)' : 'var(--on-ink-faint)' }}>
                  {n.mine ? 'YOU' : 'THEM'}
                </p>
                {n.held ? (
                  <p className="t-label mt-0.5" style={{ color: 'var(--on-ink-faint)' }}>
                    {n.text}
                  </p>
                ) : (
                  <p
                    className="mt-0.5 whitespace-pre-wrap break-words"
                    style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--on-ink-read)' }}
                  >
                    {n.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <div ref={endRef} />
      </div>

      <div className="px-6 pb-6">
        {draft.trim() && !verdict.ok && (
          <p className="settle t-label mb-2" style={{ color: 'var(--accent)' }}>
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
          placeholder={ready ? 'Write something — enter to send' : 'Waiting for them'}
          rows={2}
          spellCheck={false}
          className="w-full resize-none bg-transparent outline-none disabled:opacity-50"
          style={{
            borderTop: '1px solid var(--ink-rule)',
            paddingTop: 12,
            fontSize: 15,
            lineHeight: 1.5,
            color: 'var(--on-ink)'
          }}
        />
      </div>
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
      <div className="px-5 pt-11 md:px-14">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          BEFORE YOU MEET ANYBODY
        </p>
        <h1 className="t-display mt-4 max-w-[18ch]">
          {why === 'sign-in' ? 'Sign in first.' : 'Check your number and email first.'}
        </h1>
        <p className="t-read mt-6 max-w-[48ch]">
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
          href={why === 'sign-in' ? '/#get-in' : `/verify?next=${encodeURIComponent(back)}`}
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
    <div className="settle flex flex-col items-start gap-5 pb-6">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        THEY&rsquo;RE SHARING THEIR SCREEN
      </p>
      <button type="button" onClick={onShow} className="btn btn-secondary">
        <Icon name="share" size={20} />
        Show it
      </button>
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
  // A call's controls, laid out the way every call app does it: the state on
  // the left where there is room for it, and three buttons of one size - mute,
  // share, leave - with leaving as the accent. They were three caps labels
  // with a letter in front of each ("M   MIC ON"), the shortest of them 20px
  // tall, on the one screen where somebody is also talking to a stranger.
  return (
    <footer
      className="flex shrink-0 items-center gap-2.5 px-5 py-3 md:gap-3 md:px-14"
      style={{ borderTop: '1px solid var(--ink-rule)' }}
    >
      <p
        className="t-label mr-auto hidden md:block"
        style={{
          color: silenced || (muted && !noMic) ? 'var(--accent)' : noMic ? 'var(--on-ink-faint)' : 'var(--on-ink-label)',
        }}
      >
        {silenced
          ? 'YOU HAVE SILENCED THEM — THEY ARE NOT TOLD'
          : noMic
          ? 'NO MICROPHONE — YOU ARE HERE IN TEXT'
          : muted
            ? 'MICROPHONE OFF — THEY CANNOT HEAR YOU'
            : 'MICROPHONE ON'}
      </p>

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
    <div className="flex flex-1 flex-col justify-between gap-8 pb-6">
      <div>
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          THE CALL IS STILL OPEN &mdash; NOTHING HAS BEEN CUT OFF
        </p>
        <h2 className="t-display mt-3 max-w-[20ch]">
          That&rsquo;s the half hour you both agreed to.
        </h2>
        <p className="t-read mt-6 max-w-[52ch]">
          We are telling you rather than hanging up on you. Staying is fine and it is common
          &mdash; but the two of you should decide it, rather than drift into an hour because
          nobody wanted to be the one to say stop.
        </p>
      </div>

      <div className="flex flex-col gap-5 md:flex-row md:gap-12">
        <div className="flex-1">
          <button type="button" onClick={onStay} disabled={waiting} className="btn btn-primary">
            {waiting ? 'Waiting for them to agree too' : 'Another fifteen'}
          </button>
          <p className="t-label mt-2 max-w-[44ch]" style={{ color: 'var(--on-ink-faint)' }}>
            {waiting
              ? 'IF THEY DO NOT, IT ENDS — AND NEITHER OF YOU IS TOLD WHICH ONE IT WAS.'
              : theyAsked
                ? 'THEY HAVE ALREADY SAID THEY WOULD STAY. PRESS IT AND YOU BOTH DO.'
                : 'BOTH OF YOU HAVE TO PRESS IT. IF ONLY ONE DOES, IT ENDS AND NEITHER OF YOU IS TOLD WHICH ONE IT WAS.'}
          </p>
        </div>

        <div className="flex-1">
          <button type="button" onClick={onStop} className="btn btn-secondary">
            Stop here
          </button>
          <p className="t-label mt-2 max-w-[44ch]" style={{ color: 'var(--on-ink-faint)' }}>
            THEN SAY HOW IT WENT.
          </p>
        </div>
      </div>

      <div>
        {split && (
          <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
            YOU TALKED {split.mine}%{'  /  '}THEY TALKED {split.theirs}%
            <br />
            <span style={{ color: 'var(--on-ink-faint)' }}>
              no judgement attached to that, and no score
            </span>
          </p>
        )}
      </div>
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
    <div className="mt-8 max-w-[80ch]">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        YOUR BROWSER SAID NO TO THE MICROPHONE &mdash; YOU ARE IN THE ROOM ANYWAY
      </p>
      <p className="t-read mt-2">
        You can hear them, read anything they share, and answer in the notes. In Chrome:
        the icon at the left end of the address bar, site settings, microphone, allow, reload.
      </p>
      <p className="t-label mt-2" style={{ color: 'var(--on-ink-faint)' }}>
        THE ROOM STILL WORKS WITHOUT ONE.
      </p>
    </div>
  );
}

/* ---- when it ends ------------------------------------------------------- */

/**
 * They went, and we do not know why.
 *
 * The one line that matters on this screen is the refusal to interpret it. A
 * dropped connection, a closed tab and somebody walking away from a laptop are
 * indistinguishable from here, and every product in the world picks the
 * flattering reading or the cruel one. This picks neither and says so.
 */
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
      <p className="t-label px-5 pt-11 md:px-16" style={{ color: 'var(--accent)' }}>
        NOBODY CAME
      </p>
      <div className="px-5 md:px-16">
        <h1 className="t-display max-w-[20ch]">This one is over.</h1>
        <p className="t-read mt-6 max-w-[46ch]">
          Your room is back up, in the same place in the queue.
        </p>
      </div>
      <div className="action-bar">
        <button type="button" onClick={onLeave} className="btn btn-primary">
          Back to the lobby
        </button>
      </div>
    </main>
  );
}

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
        <p className="t-label">
          ENDED AT {elapsed(ms)}
          {'  /  '}THE ROOM IS CLOSED
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          THE NOTES AND THE AUDIO ARE ALREADY GONE
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-12 px-5 pt-12 md:flex-row md:gap-14 md:px-14">
        <section className="min-w-0 flex-1">
          <h1 className="t-display max-w-[16ch]">They’re gone, and we don’t know why.</h1>
          <p className="t-read mt-8 max-w-[48ch]">
            Their connection dropped, or they closed the tab, or they walked away from the laptop.
            From here those look identical. We are not going to pick the flattering one for you,
            and we are not going to pick the cruel one either.
          </p>
          <div className="mt-10">
            <SoloPuzzle userId={userId} label="WHILE YOU’RE HERE" />
          </div>
        </section>

        <aside
          className="w-full shrink-0 border-t pt-9 md:w-[440px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
          style={{ borderColor: 'var(--ink-rule)' }}
        >
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            WHAT YOU GOT BEFORE IT ENDED
          </p>
          <div className="mt-4">
            <Row left={`${howLong}, both of you talking`} right="OBSERVED" />
            <Row
              left={`${notes} note${notes === 1 ? '' : 's'} passed between you`}
              right="OBSERVED"
            />
            <Row left="Whether any of it landed" right="ONLY YOU KNOW" faint />
          </div>
          {sat && (
            <p className="t-label mt-6 max-w-[52ch]" style={{ color: 'var(--on-ink-faint)' }}>
              {seconds < TOO_SHORT_TO_ASK
                ? 'TWO TAPS ON HOW IT WENT, THEN YOU ARE FREE.'
                : 'TWO TAPS, THEN SAY WHAT YOU UNDERSTOOD.'}
            </p>
          )}

          {partnerId && (
            <p className="t-label mt-8 max-w-[52ch]" style={{ color: 'var(--on-ink-label)' }}>
              IF IT ENDED BADLY.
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
          {sat ? 'Say how it went' : 'Back to the lobby'}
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
 * for a relay", which nobody can do. It claimed BOTH OF YOU ARE SEEING THIS
 * without knowing it, printed raw connection states under a caps lead-in, said
 * the same thing whether the line never opened or opened and dropped, left the
 * microphone on, and had no way to simply try again. Now: what happened, one
 * thing that helps, and Try again - a new call from scratch.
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
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          {label}
        </p>
      </header>

      <div className="px-5 pt-12 md:px-14">
        <h1 className="t-display max-w-[20ch]">{heading}</h1>
        <p className="t-read mt-8 max-w-[52ch]">{line}</p>
        {!full && (
          <p className="t-label mt-10" style={{ color: 'var(--on-ink-drop)' }}>
            {detail ?? 'ice failed'}
            {relayTried ? ' · relay tried' : ' · no relay'}
          </p>
        )}
      </div>

      <div className="flex-1" />

      <footer className="action-bar">
        {full ? (
          <>
            <button type="button" onClick={onLeave} className="btn-quiet action-note">
              LEAVE IT FOR NOW
            </button>
            <button type="button" onClick={onPutBack} className="btn btn-primary">
              Back to the lobby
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
              Back to the lobby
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
    <div className="rule-top flex items-baseline justify-between gap-6 py-3.5">
      <span
        style={{
          fontSize: 'var(--fs-read)',
          lineHeight: 1.3,
          color: faint ? 'var(--on-ink-label)' : 'var(--on-ink-read)'
        }}
      >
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
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ background: 'rgba(11,11,12,0.88)' }}
    >
      <div
        className="on-paper w-full max-w-lg p-8"
        style={{ maxHeight: '90vh', overflowY: 'auto' }}
      >
        <h2 id="report-title" className="t-statement t-head">
          Report this person
        </h2>
        <p className="t-read mt-4">
          You will leave the session and will never be matched with them again. Nothing from this
          call was recorded, so what we receive is what you write here.
        </p>

        <fieldset className="mt-6 flex flex-col gap-2.5">
          <legend className="sr-only">Reason</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r} className="flex cursor-pointer items-start gap-3" style={{ fontSize: 17 }}>
              <input
                type="radio"
                name="reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="mt-1"
                style={{ accentColor: 'var(--accent)' }}
              />
              <span>{r}</span>
            </label>
          ))}
        </fieldset>

        <label htmlFor="detail" className="t-label mt-6 block" style={{ color: 'var(--on-paper-label)' }}>
          ANYTHING ELSE? OPTIONAL.
        </label>
        <textarea
          id="detail"
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          rows={3}
          maxLength={400}
          className="mt-1.5 w-full resize-none bg-transparent outline-none"
          style={{ borderBottom: '1px solid var(--paper-rule)', fontSize: 17, lineHeight: 1.5 }}
        />

        {error && (
          <p className="t-label mt-4" style={{ color: 'var(--accent)' }}>
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={submit} disabled={busy} className="btn btn-primary">
            {busy ? 'Sending…' : 'Report and leave'}
          </button>
          <button type="button" onClick={onClose} disabled={busy} className="btn-quiet">
            CANCEL
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The connection facts, shown rather than hidden. 'relay' in the path row is the
 * expensive case: it means a TURN server would be carrying this call.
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
      className="shrink-0 px-5 py-3 md:px-14"
      style={{ borderTop: '1px solid var(--ink-rule)', background: 'var(--ink-raised)' }}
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
                      : 'var(--on-ink-faint)'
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
      return 'GETTING YOUR MICROPHONE';
    case 'waiting':
      return 'YOUR ROOM IS OPEN';
    case 'connecting':
      return 'OPENING A LINE';
    default:
      return 'LIVE';
  }
}

function headlineBig(status: Status): string {
  switch (status) {
    case 'starting':
      return 'Getting your microphone ready.';
    case 'waiting':
      return 'Nobody else is in here yet.';
    case 'connecting':
      return 'Opening a line between the two of you.';
    default:
      return '';
  }
}

function subtext(status: Status, roomId: string): string {
  switch (status) {
    case 'starting':
      return 'Allow the microphone when your browser asks. If it says no, you can still do all of this by typing.';
    case 'waiting':
      return `The room stays open and you do not need to reload. Open this same code in another window to test it: ${roomId}`;
    case 'connecting':
      return 'This usually takes a few seconds.';
    default:
      return '';
  }
}
