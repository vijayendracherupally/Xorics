/**
 * The peer connection: live audio and screen share between two browsers.
 *
 * This is the riskiest part of the whole product, which is why it is built
 * first and kept completely separate from any UI. If this file works reliably
 * on real Indian networks, everything else is ordinary web development.
 *
 * Three things to understand before changing anything here:
 *
 * 1. Local tracks are added only once signaling is connected AND someone else
 *    is in the room. Adding a track immediately fires onnegotiationneeded, and
 *    an offer produced before the socket is open is an offer nobody receives.
 *    That race is why a call can work once and then never again.
 *
 * 2. It implements the WebRTC "perfect negotiation" pattern, so either person
 *    can start sharing their screen at any moment without the two browsers
 *    talking over each other and deadlocking.
 *
 * 3. When a partner leaves, the connection is torn down and rebuilt from
 *    scratch. A used RTCPeerConnection cannot be handed to the next partner:
 *    its transceivers and ICE state belong to the person who left.
 */

import type { Signaling } from './signaling';

/**
 * What happened when somebody pressed SHARE SCREEN.
 *
 * `cancelled` is the one that says nothing on screen: dismissing the picker is
 * a decision, not a fault, and remarking on it would be the product commenting
 * on somebody changing their mind.
 */
export type ShareResult = 'sharing' | 'cancelled' | 'unsupported' | 'failed';

/** Everything the UI needs in order to show what is actually happening. */
export interface ConnectionDiagnostics {
  connectionState: RTCPeerConnectionState;
  iceState: RTCIceConnectionState;
  /** 'relay' means traffic is going through a TURN server, which costs money. */
  path: 'unknown' | 'direct' | 'relay';
  /**
   * Whether a relay was on offer to this call at all. The could-not-connect
   * screen says different things when a relay was tried and still failed.
   */
  relayOffered: boolean;
  localCandidate: string;
  remoteCandidate: string;
  roundTripMs: number | null;
}

export interface PeerHandlers {
  /** The stream carrying the other person's audio, and their screen if shared. */
  onRemoteStream: (stream: MediaStream) => void;
  /** Whether the other person is currently sharing their screen. */
  onRemoteVideo: (sharing: boolean) => void;
  /** A chat message typed by the other person. */
  onChatMessage: (text: string) => void;
  /**
   * The one line the other person came in with - what they are stuck on, and
   * what they wanted out of it. Sent once when the channel opens.
   *
   * It travels on the same peer-to-peer channel as the notes, which means it
   * never reaches a server either. That matters: it is the only thing either of
   * them learns about the other, and a version that fetched it from us would be
   * us telling one person about another.
   */
  onCarried: (carried: Carrying) => void;
  /** Whether chat can currently be sent. */
  onChatReady: (ready: boolean) => void;
  onDiagnostics: (d: ConnectionDiagnostics) => void;
  onPeerJoined: () => void;
  onPeerLeft: () => void;
  /**
   * The browser refused the microphone. NOT an error: the room carries on
   * without it and the person types instead. Kept apart from `onError` because
   * the two screens that explain them make completely different claims, and
   * showing "your two networks cannot reach each other" to somebody whose
   * college machine blocked a microphone is simply a lie.
   */
  onMicBlocked: () => void;
  /**
   * They pressed for another fifteen minutes at the half hour.
   *
   * It only extends the room when BOTH have pressed. If one does and the other
   * does not, the room ends by the other person simply leaving - and leaving
   * looks identical to a connection dropping, so nobody is ever told which one
   * it was. That is the design, and it needs no timer to enforce.
   */
  onMoreTime: () => void;
  /**
   * The first-minute puzzle (`puzzles.ts`). Its answers travel on this channel
   * like the notes, so what two people answered never reaches a server either.
   */
  onPuzzle?: (message: PuzzleMessage) => void;
  onError: (message: string) => void;
}

/**
 * The puzzle's messages. `pz-seen` goes over when the channel opens: the ids
 * this side has already had, so the choosing side can pick one neither has,
 * and a random `nonce` - the higher of the two picks. Not the negotiation's
 * politeness: that can flip for a moment while a departed tab's presence
 * lingers, and two sides reading it at different moments meant neither picked.
 * `pz-set` is that choice; `pz-pick` an answer; `pz-reveal` the answer shown.
 * `pz-over` goes INSTEAD of `pz-seen` from a side that has already been
 * through this room's puzzle - a partner whose connection dropped and came
 * back goes straight on, rather than both being handed a new one mid-talk.
 * Ids are checked against the bank by the room, not here.
 */
export type PuzzleMessage =
  | { k: 'pz-over' }
  | { k: 'pz-seen'; seen: string[]; nonce: number }
  | { k: 'pz-set'; id: string }
  | { k: 'pz-pick'; id: string; choice: number }
  | { k: 'pz-reveal'; id: string };

/** Long enough for a code snippet, short enough not to be a weapon. */
export const MAX_CHAT_LENGTH = 2000;

/**
 * Everything that goes down the data channel, in an envelope.
 *
 * Two kinds travel on it now - the notes the two of them pass, and the one line
 * each carries in - so the raw string it used to send is no longer enough to
 * tell them apart. Anything unrecognised is dropped rather than shown: the
 * other end of this channel is a stranger's browser, and a message that fails
 * to parse is not something to render into a room.
 */
/**
 * What one side carries into the room. `brief` is the problem as they let it
 * stand (brief.ts) and arrives as whatever the far end sent - the room cleans
 * it with `received`, exactly as a model's reply is cleaned.
 */
export type Carrying = { wall: string; want: string; ask: string; brief: unknown };

type Message =
  | { k: 'note'; text: string }
  | ({ k: 'carried' } & Carrying)
  | { k: 'more' }
  | PuzzleMessage;

const PUZZLE_ID = /^[a-z0-9-]{1,40}$/;

function puzzleEnvelope(value: Record<string, unknown>): PuzzleMessage | null {
  if (value.k === 'pz-over') return { k: 'pz-over' };
  if (value.k === 'pz-seen') {
    const seen = Array.isArray(value.seen)
      ? value.seen.filter((s): s is string => typeof s === 'string' && PUZZLE_ID.test(s)).slice(0, 200)
      : [];
    const nonce = value.nonce;
    if (typeof nonce !== 'number' || !Number.isInteger(nonce) || nonce < 0 || nonce > 0xffffffff) return null;
    return { k: 'pz-seen', seen, nonce };
  }
  const id = typeof value.id === 'string' && PUZZLE_ID.test(value.id) ? value.id : null;
  if (!id) return null;
  if (value.k === 'pz-set') return { k: 'pz-set', id };
  if (value.k === 'pz-reveal') return { k: 'pz-reveal', id };
  if (value.k === 'pz-pick') {
    const choice = value.choice;
    return typeof choice === 'number' && Number.isInteger(choice) && choice >= 0 && choice < 10
      ? { k: 'pz-pick', id, choice }
      : null;
  }
  return null;
}

function envelope(raw: string): Message | null {
  try {
    const value = JSON.parse(raw.slice(0, MAX_CHAT_LENGTH * 2)) as Partial<Message>;
    if (typeof value.k === 'string' && value.k.startsWith('pz-')) {
      return puzzleEnvelope(value as Record<string, unknown>);
    }
    if (value.k === 'note') {
      const text = String((value as { text?: unknown }).text ?? '').slice(0, MAX_CHAT_LENGTH);
      return text ? { k: 'note', text } : null;
    }
    if (value.k === 'more') return { k: 'more' };
    if (value.k === 'carried') {
      const v = value as { wall?: unknown; want?: unknown; ask?: unknown; brief?: unknown };
      return {
        k: 'carried',
        wall: String(v.wall ?? '').slice(0, 200),
        want: String(v.want ?? 'either').slice(0, 20),
        ask: typeof v.ask === 'string' ? v.ask.slice(0, 140) : '',
        brief: v.brief ?? null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * The public STUN servers are free and only help each side discover its own
 * public address. They never see call content. A relay (TURN), which carries
 * the call when no direct path exists, is added per sitting - see `relay.ts`.
 */
const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];

const RELAYING = /^turns?:/i;

/**
 * Why a call gave up, as `onError` hands it to the room. Short on purpose: the
 * room shows them only in its faintest line, and chooses its words by these.
 */
export const LINE_FAILED = 'ice failed';
export const ROOM_FULL = 'room full';

/**
 * WHEN A LINE IS WORTH ANOTHER TRY, AND WHEN IT IS NOT (18 September).
 *
 * Until then the first `failed` ended the call: the room put up "could not
 * open a line" for good, the microphone stayed on behind it, and a phone
 * that moved from wifi to mobile data, or a line that dropped for a moment,
 * was treated exactly like two networks that can never reach each other. It
 * asks for a fresh path now (`restartIce`, carried by the same perfect
 * negotiation as everything else) before it gives up:
 *
 * - a line that DROPPED usually heals itself inside a few seconds, so a fresh
 *   path is asked for only after `RESTART_AFTER_MS` of `disconnected`, and on
 *   each `failed` - up to `TRIES_AFTER_DROP` - with the room saying
 *   RECONNECTING, and given up after `DROP_GIVE_UP_MS` without a line;
 * - a line that NEVER OPENED gets one fresh try (`TRIES_BEFORE_LINE`): a
 *   `failed`, or `FIRST_NUDGE_MS` with nothing, which also covers a first
 *   offer lost in transit - and is given up after `FIRST_GIVE_UP_MS`.
 *
 * A partner who actually left is not this: presence says so within seconds
 * and the connection is rebuilt for whoever comes next, timers and all.
 */
const RESTART_AFTER_MS = 4_000;
const TRIES_AFTER_DROP = 3;
const DROP_GIVE_UP_MS = 60_000;
const TRIES_BEFORE_LINE = 1;
const FIRST_NUDGE_MS = 20_000;
const FIRST_GIVE_UP_MS = 45_000;

export interface PeerOptions {
  /**
   * The relay servers for this sitting (`relayServers` in `relays.ts`). Asked
   * for alongside the microphone, before the room is joined. Must not reject;
   * an empty list is a call with STUN only.
   */
  relays?: () => Promise<RTCIceServer[]>;
  /**
   * Refuse every direct path, so the call works through the relay or not at
   * all. Only for proving the relay works: two tabs on one machine always find
   * a direct path, so nothing else can show it. The room reads it from
   * `?relay=only`.
   */
  onlyRelay?: boolean;
  /**
   * The puzzle ids this side has seen, read at the moment the channel opens -
   * a getter, so it is the list as it is then and not as it was at mount.
   * Null once this room's puzzle is behind it: `pz-over` goes instead.
   */
  puzzlesSeen?: () => { seen: string[]; nonce: number } | null;
}

const STATS_INTERVAL_MS = 1000;

type SignalPayload = {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

export class PeerSession {
  private pc: RTCPeerConnection;

  // Perfect-negotiation bookkeeping. These four flags are what prevent a glare
  // deadlock when both sides try to negotiate at the same moment.
  private polite = true;
  private makingOffer = false;
  private ignoreOffer = false;
  private settingRemoteAnswerPending = false;

  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private remoteStream = new MediaStream();
  private closed = false;

  localStream: MediaStream | null = null;
  private mediaAttached = false;
  private screenSender: RTCRtpSender | null = null;
  private screenTrack: MediaStreamTrack | null = null;
  private chatChannel: RTCDataChannel | null = null;
  /** Held until there is a channel to send it down. See `carry`. */
  private carrying: Carrying | null = null;
  /** STUN, plus this sitting's relay once it arrives. Rebuilt connections reuse it. */
  private servers: RTCIceServer[] = ICE_SERVERS;

  // Getting a line back (see RESTART_AFTER_MS). Per connection: one rebuilt
  // for the next partner starts with none of it.
  /** This connection has carried a call at least once, so losing it is a drop. */
  private hadLine = false;
  /** Fresh paths asked for since the line was last up. */
  private tries = 0;
  /** Asks for a fresh path if the line has not come (back) by then. */
  private nudgeTimer: ReturnType<typeof setTimeout> | null = null;
  /** Gives the call up if the line has not come (back) by then. */
  private giveUpTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private signaling: Signaling,
    private handlers: PeerHandlers,
    private options: PeerOptions = {},
  ) {
    this.pc = this.createPeerConnection();
    this.attachSignalingEvents();
  }

  // ---------------------------------------------------------------- lifecycle

  /**
   * Ask for the microphone and join the room. Call this once.
   *
   * A REFUSED MICROPHONE IS NOT A FAILURE TO JOIN. Shared and college machines
   * say no to microphones constantly, and the product's answer to that is that
   * you take part by typing: you can still be matched, still sit in the room,
   * still read their screen, still hear them, and still write in the notes.
   * An earlier version returned here, which meant none of that was true - the
   * room was simply unreachable for anybody whose browser said no.
   */
  async start(roomId: string) {
    // Asked for now, while the microphone prompt is up, so it costs no time of
    // its own on a normal day.
    const reaching = this.options.relays
      ? this.options.relays().catch(() => [])
      : Promise.resolve([]);

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
    } catch {
      this.localStream = null;
      // Its own signal, not onError. A blocked microphone and two networks
      // that cannot reach each other are completely different problems and the
      // screens that explain them say completely different things.
      this.handlers.onMicBlocked();
    }

    // If the component unmounted while we were waiting on the microphone,
    // release it again rather than leaving the light on.
    if (this.closed) {
      this.localStream?.getTracks().forEach((t) => t.stop());
      return;
    }

    // Before joining: nothing looks for a path until somebody is here to
    // negotiate with, so the relay is on the list before the first candidate.
    const relays = await reaching;
    if (this.closed) return;
    this.takeRelays(relays);

    // Relay-only with no relay finds no path at all, and a connection with no
    // path never reaches 'failed' - it sits at 'new' for ever, and so would the
    // room. Say so at once instead.
    if (this.options.onlyRelay && !this.relayOffered) {
      this.handlers.onError('relay only, and no relay for this call');
      return;
    }

    // Note the order: connect signaling first, add tracks later. Tracks are
    // added by the join / peer-joined handlers, once there is somebody to
    // negotiate with and a socket able to carry the offer.
    await this.signaling.join(roomId);
    this.startStatsPolling();
  }

  /** Hang up and release the microphone and screen. */
  close() {
    this.closed = true;
    this.stopWatching();
    if (this.statsTimer) clearInterval(this.statsTimer);
    this.statsTimer = null;
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.screenTrack?.stop();
    this.screenTrack = null;
    this.pc.close();
    this.signaling.close();
  }

  // ----------------------------------------------------------------- controls

  /** Returns the new muted state. */
  toggleMute(): boolean {
    const track = this.localStream?.getAudioTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return !track.enabled;
  }

  /**
   * Start sharing this screen. Adding a track mid-call triggers renegotiation,
   * which the perfect-negotiation logic below handles on its own.
   *
   * IT USED TO RETURN A BARE `false` FOR EVERYTHING, and that is why a screen
   * share that could never work looked exactly like one somebody changed their
   * mind about: the button flipped back and said nothing at all. The three
   * cases are not the same thing and the screen has to be able to tell them
   * apart - most of this audience is on a phone, and no mobile browser
   * implements `getDisplayMedia`, so `unsupported` is not a rare branch here.
   * It is probably the common one.
   */
  async startScreenShare(onEnded: () => void): Promise<ShareResult> {
    if (!navigator.mediaDevices?.getDisplayMedia) return 'unsupported';

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const track = stream.getVideoTracks()[0];
      this.screenTrack = track;
      this.screenSender = this.pc.addTrack(track, stream);

      // Fires when the user stops sharing from the browser bar rather than ours.
      track.onended = () => {
        this.stopScreenShare();
        onEnded();
      };
      return 'sharing';
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      // Dismissing the picker is the overwhelmingly common NotAllowedError and
      // it is not a failure - saying anything about it would be the product
      // commenting on somebody changing their mind. A policy block raises the
      // same name and is told the same way; there is no way to separate them
      // from here, and guessing wrong in the other direction is worse.
      if (name === 'NotAllowedError' || name === 'AbortError') return 'cancelled';
      if (name === 'NotSupportedError' || name === 'TypeError') return 'unsupported';
      return 'failed';
    }
  }

  stopScreenShare() {
    if (this.screenSender) {
      try {
        this.pc.removeTrack(this.screenSender);
      } catch {
        // The connection may already be gone; nothing to undo.
      }
      this.screenSender = null;
    }
    this.screenTrack?.stop();
    this.screenTrack = null;
  }

  // ---------------------------------------------------------------- internals

  private config(): RTCConfiguration {
    return {
      iceServers: this.servers,
      // 'all' lets the browser rank direct paths first and the relay last.
      iceTransportPolicy: this.options.onlyRelay ? 'relay' : 'all',
    };
  }

  private get relayOffered(): boolean {
    return this.servers.some(
      (s) => Boolean(s.username && s.credential) && [s.urls].flat().some((u) => RELAYING.test(u)),
    );
  }

  /**
   * Put the relay on the list, by building a fresh connection with it.
   *
   * NOT `setConfiguration()`, AND THIS IS THE WHOLE REASON FOR THE SHAPE.
   * Chrome answers new ICE servers on an existing connection by asking to
   * renegotiate: `onnegotiationneeded` fires, an offer with nothing in it goes
   * out into a room nobody else is in yet, and the connection then sits in
   * `have-local-offer` for ever, with every later offer queued behind the one
   * nobody answered. Found on 14 September with a trace, before any relay was
   * live - it would have stopped every call connecting the moment the key went
   * in. Rule 1 at the top of this file, broken from a direction nobody expected.
   * Nothing is attached to the connection yet (tracks and the notes channel go
   * on once somebody arrives), so swapping it here loses nothing.
   *
   * If the browser refuses the list, the call carries on with STUN alone -
   * exactly the call it was before there was a relay.
   */
  private takeRelays(relays: RTCIceServer[]) {
    if (relays.length === 0) return;
    const before = this.servers;
    this.servers = [...ICE_SERVERS, ...relays];
    try {
      const next = this.createPeerConnection();
      this.pc.close();
      this.pc = next;
    } catch {
      this.servers = before;
    }
  }

  private createPeerConnection(): RTCPeerConnection {
    const pc = new RTCPeerConnection(this.config());

    pc.onnegotiationneeded = async () => {
      try {
        this.makingOffer = true;
        await pc.setLocalDescription();
        this.signaling.signal({ description: pc.localDescription });
      } catch {
        // Only for the connection still in use: one closed underneath its own
        // offer (the partner left mid-negotiation) is not a failed call.
        if (pc === this.pc && !this.closed) this.handlers.onError('offer failed');
      } finally {
        this.makingOffer = false;
      }
    };

    // A connection that finishes looking and found no path at all can never
    // connect - and it never says 'failed' either, it sits at 'new' for ever.
    // That happens when the only allowed path is a relay that did not answer.
    let found = 0;
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) {
        found += 1;
        this.signaling.signal({ candidate });
      } else if (found === 0 && pc === this.pc && !this.closed) {
        this.handlers.onError('no path found for this call');
      }
    };

    pc.ontrack = ({ track }) => {
      this.remoteStream.addTrack(track);
      this.handlers.onRemoteStream(this.remoteStream);
      this.reportRemoteVideo();

      // A remote screen share ends as either 'ended' or 'muted' depending on
      // the browser, so watch both or the last frame stays frozen on screen.
      const drop = () => {
        this.remoteStream.removeTrack(track);
        this.handlers.onRemoteStream(this.remoteStream);
        this.reportRemoteVideo();
      };
      track.onended = drop;
      track.onmute = drop;
    };

    pc.onconnectionstatechange = () => {
      this.watchLine(pc);
      void this.reportDiagnostics();
    };
    pc.oniceconnectionstatechange = () => void this.reportDiagnostics();

    return pc;
  }

  /**
   * What a change in the line means. See RESTART_AFTER_MS for the rules; the
   * room only ever hears the end of it - the line back, or `LINE_FAILED`.
   */
  private watchLine(pc: RTCPeerConnection) {
    if (pc !== this.pc || this.closed) return;
    const state = pc.connectionState;
    if (state === 'connected') {
      this.hadLine = true;
      this.tries = 0;
      this.stopWatching();
    } else if (state === 'disconnected') {
      this.awaitLine(RESTART_AFTER_MS, DROP_GIVE_UP_MS);
    } else if (state === 'failed') {
      if (this.tries < this.triesAllowed) {
        this.freshPath();
        this.awaitLine(null, this.hadLine ? DROP_GIVE_UP_MS : FIRST_GIVE_UP_MS);
      } else {
        this.giveUp();
      }
    }
  }

  private get triesAllowed(): number {
    return this.hadLine ? TRIES_AFTER_DROP : TRIES_BEFORE_LINE;
  }

  /**
   * Wait for the line, with a nudge (a fresh path) after `nudgeMs` and the end
   * after `giveUpMs`. Neither is restarted while it is already running, so a
   * line flickering between states cannot keep putting its own end off.
   */
  private awaitLine(nudgeMs: number | null, giveUpMs: number) {
    const pc = this.pc;
    if (nudgeMs !== null && !this.nudgeTimer) {
      this.nudgeTimer = setTimeout(() => {
        this.nudgeTimer = null;
        if (pc !== this.pc || this.closed || pc.connectionState === 'connected') return;
        if (this.tries < this.triesAllowed) this.freshPath();
      }, nudgeMs);
    }
    if (!this.giveUpTimer) {
      this.giveUpTimer = setTimeout(() => {
        this.giveUpTimer = null;
        if (pc !== this.pc || this.closed || pc.connectionState === 'connected') return;
        this.giveUp();
      }, giveUpMs);
    }
  }

  /**
   * Ask both browsers to look for a path again. `restartIce` marks the next
   * offer as a restart and fires `onnegotiationneeded`, so it goes through the
   * same perfect negotiation as a screen share: if both sides ask at once, the
   * polite one yields, and the answer to the other's restart is its own.
   */
  private freshPath() {
    this.tries += 1;
    try {
      this.pc.restartIce();
    } catch {
      // A browser without restartIce (Safari before 14.1): the line will be
      // given up on its clock, and the room offers to try again from scratch.
    }
  }

  private giveUp() {
    this.stopWatching();
    if (!this.closed) this.handlers.onError(LINE_FAILED);
  }

  private stopWatching() {
    if (this.nudgeTimer) clearTimeout(this.nudgeTimer);
    if (this.giveUpTimer) clearTimeout(this.giveUpTimer);
    this.nudgeTimer = null;
    this.giveUpTimer = null;
  }

  /**
   * Attach the microphone, any screen already being shared, and the chat
   * channel. Safe to call more than once; it only does the work the first time.
   *
   * All of it happens together on purpose, so one round of negotiation covers
   * everything instead of three.
   */
  private attachLocalMedia() {
    if (this.mediaAttached || this.closed) return;
    this.mediaAttached = true;
    // Somebody is here, so from now on there should be a line. If there is
    // none by FIRST_NUDGE_MS, ask again; by FIRST_GIVE_UP_MS, say so.
    if (!this.hadLine) this.awaitLine(FIRST_NUDGE_MS, FIRST_GIVE_UP_MS);

    // The notes channel opens whether or not there is a microphone. It used to
    // sit behind the same guard as the audio, so somebody whose browser refused
    // the microphone got a room with no way to say anything in it at all.
    this.openChatChannel();

    const local = this.localStream;
    if (local) for (const track of local.getTracks()) this.pc.addTrack(track, local);
    if (this.screenTrack && this.screenTrack.readyState === 'live') {
      this.screenSender = this.pc.addTrack(
        this.screenTrack,
        new MediaStream([this.screenTrack]),
      );
    }
  }

  /**
   * Chat rides the same peer-to-peer connection as the audio, so messages go
   * straight between the two browsers and never reach a server. Nothing is
   * stored anywhere, including by us.
   *
   * The channel is "negotiated" with a fixed id, meaning both sides open the
   * same channel independently. That avoids one side having to announce it to
   * the other, which would go wrong whenever the roles get reassigned.
   */
  private openChatChannel() {
    const channel = this.pc.createDataChannel('chat', { negotiated: true, id: 0 });
    this.chatChannel = channel;

    // What this side says first: what it carries, and which puzzles it has had.
    const greet = () => {
      if (this.carrying) this.send({ k: 'carried', ...this.carrying });
      const offer = this.options.puzzlesSeen?.();
      if (offer === null) this.send({ k: 'pz-over' });
      else if (offer) this.send({ k: 'pz-seen', seen: offer.seen.slice(-150), nonce: offer.nonce });
    };
    /**
     * SAID AGAIN, ONCE, WHEN THEY FIRST SAY ANYTHING (19 September). Each side
     * makes this channel only when it learns the other is here, and presence
     * tells the two sides seconds apart - so the side that opens first sends
     * its greeting into a channel the other has not made yet, and a negotiated
     * channel drops it without a word. Found with two tabs: one side never got
     * the other's problem, and never its puzzle list either (the room only
     * got a puzzle because the side that did hear chose it). The first message
     * from them proves their end exists. Every handler for these ignores a
     * repeat, so saying it twice costs nothing.
     */
    let heard = false;

    channel.onopen = () => {
      this.handlers.onChatReady(true);
      // Whatever this side was told to carry goes over the moment there is
      // somewhere to send it. Held until then, because the channel opening is
      // the first moment there is another person at all.
      greet();
    };
    channel.onclose = () => this.handlers.onChatReady(false);
    channel.onmessage = (event) => {
      if (!heard) {
        heard = true;
        greet();
      }
      const message = envelope(String(event.data));
      if (!message) return;
      if (message.k === 'note') this.handlers.onChatMessage(message.text);
      else if (message.k === 'more') this.handlers.onMoreTime();
      else if (message.k === 'carried')
        this.handlers.onCarried({ wall: message.wall, want: message.want, ask: message.ask, brief: message.brief });
      else this.handlers.onPuzzle?.(message);
    };
  }

  sendPuzzle(message: PuzzleMessage): boolean {
    return this.send(message);
  }

  /**
   * What this side carries into the room.
   *
   * Set before or after the channel opens; either way it goes exactly once.
   * The room is joined before the other person arrives more often than not, so
   * a version that only sent on connect would silently send nothing half the
   * time.
   */
  carry(carried: Carrying) {
    this.carrying = carried;
    if (this.chatChannel?.readyState === 'open') this.send({ k: 'carried', ...carried });
  }

  /** Say you would stay another fifteen. Only counts if they say it too. */
  askForMore(): boolean {
    return this.send({ k: 'more' });
  }

  /** Returns false if the message could not be sent. */
  sendChat(text: string): boolean {
    const trimmed = text.trim().slice(0, MAX_CHAT_LENGTH);
    if (!trimmed) return false;
    return this.send({ k: 'note', text: trimmed });
  }

  private send(message: Message): boolean {
    if (this.chatChannel?.readyState !== 'open') return false;
    this.chatChannel.send(JSON.stringify(message));
    return true;
  }

  /**
   * Throw away the connection and build a fresh one for the next partner.
   * Tracks are deliberately not re-added here: they go back on when somebody
   * new actually arrives, so we never negotiate with an empty room.
   */
  private resetPeerConnection() {
    this.stopWatching();
    this.hadLine = false;
    this.tries = 0;
    this.pc.close();
    this.makingOffer = false;
    this.ignoreOffer = false;
    this.settingRemoteAnswerPending = false;
    this.mediaAttached = false;
    this.screenSender = null;
    this.chatChannel = null;

    this.remoteStream = new MediaStream();
    this.pc = this.createPeerConnection();

    this.handlers.onRemoteStream(this.remoteStream);
    this.handlers.onRemoteVideo(false);
    this.handlers.onChatReady(false);
  }

  private attachSignalingEvents() {
    this.signaling.onMessage(async (msg) => {
      switch (msg.type) {
        case 'joined':
          this.polite = msg.polite;
          // Only negotiate if somebody is actually here to negotiate with.
          if (msg.peerPresent) {
            // They were here first. The room has to know that as much as when
            // somebody arrives after: until 18 September it did not, so
            // whoever joined second read "nobody else is in here yet" while
            // the line opened - and sat on the no-show clock, which must only
            // ever run against somebody who never arrived.
            this.handlers.onPeerJoined();
            this.attachLocalMedia();
          }
          return;

        case 'peer-joined':
          this.polite = msg.polite;
          this.handlers.onPeerJoined();
          this.attachLocalMedia();
          return;

        case 'peer-left':
          this.handlers.onPeerLeft();
          this.resetPeerConnection();
          return;

        case 'room-full':
          this.handlers.onError(ROOM_FULL);
          return;

        case 'signal':
          await this.handleSignal(msg.data as SignalPayload);
          return;
      }
    });
  }

  /**
   * The perfect-negotiation message handler. The polite peer rolls back its own
   * offer when both sides offer at once; the impolite peer ignores the
   * collision and carries on. Without this, adding a screen-share track at the
   * wrong moment can wedge the connection permanently.
   */
  private async handleSignal(payload: SignalPayload) {
    if (this.closed || this.pc.signalingState === 'closed') return;
    const pc = this.pc;

    try {
      if (payload.description) {
        const description = payload.description;
        const readyForOffer =
          !this.makingOffer &&
          (this.pc.signalingState === 'stable' || this.settingRemoteAnswerPending);
        const offerCollision = description.type === 'offer' && !readyForOffer;

        this.ignoreOffer = !this.polite && offerCollision;
        if (this.ignoreOffer) return;

        this.settingRemoteAnswerPending = description.type === 'answer';
        await this.pc.setRemoteDescription(description);
        this.settingRemoteAnswerPending = false;

        if (description.type === 'offer') {
          await this.pc.setLocalDescription();
          this.signaling.signal({ description: this.pc.localDescription });
        }
      } else if (payload.candidate) {
        try {
          await this.pc.addIceCandidate(payload.candidate);
        } catch {
          // Candidates arriving for a connection we already replaced, or during
          // an ignored offer, are expected noise rather than a failure.
        }
      }
    } catch {
      // NOT the end of the call, since 18 September. A step of the handshake
      // that fails for the connection in use - a stale answer after two
      // restarts crossed, a screen share's renegotiation - used to put up the
      // could-not-connect screen over a call that was often still working.
      // A working line carries on; one that is not up yet is nudged, and
      // given up on its clock like any other.
      if (pc !== this.pc || this.closed || pc.connectionState === 'connected') return;
      this.awaitLine(RESTART_AFTER_MS, this.hadLine ? DROP_GIVE_UP_MS : FIRST_GIVE_UP_MS);
    }
  }

  // -------------------------------------------------------------- diagnostics

  private reportRemoteVideo() {
    const live = this.remoteStream
      .getVideoTracks()
      .some((t) => t.readyState === 'live');
    this.handlers.onRemoteVideo(live);
  }

  private startStatsPolling() {
    this.statsTimer = setInterval(
      () => void this.reportDiagnostics(),
      STATS_INTERVAL_MS,
    );
  }

  /**
   * Reads the active candidate pair to work out whether this call is direct or
   * relayed. A candidate type of 'relay' on either end means a TURN server is
   * carrying the media, which is the cost line in the spec.
   */
  private async reportDiagnostics() {
    if (this.closed) return;

    const result: ConnectionDiagnostics = {
      connectionState: this.pc.connectionState,
      iceState: this.pc.iceConnectionState,
      path: 'unknown',
      relayOffered: this.relayOffered,
      localCandidate: '-',
      remoteCandidate: '-',
      roundTripMs: null,
    };

    try {
      const stats = await this.pc.getStats();
      const byId = new Map<string, RTCStats>();
      let selectedPair: Record<string, unknown> | null = null;

      stats.forEach((report) => {
        byId.set(report.id, report);
        const r = report as unknown as Record<string, unknown>;
        if (r.type === 'candidate-pair' && r.state === 'succeeded') {
          // Not every browser sets 'nominated', so fall back to the first
          // succeeded pair we come across.
          if (r.nominated === true || !selectedPair) selectedPair = r;
        }
      });

      if (selectedPair) {
        const pair = selectedPair as Record<string, unknown>;
        const local = byId.get(pair.localCandidateId as string) as
          | (RTCStats & { candidateType?: string })
          | undefined;
        const remote = byId.get(pair.remoteCandidateId as string) as
          | (RTCStats & { candidateType?: string })
          | undefined;

        result.localCandidate = local?.candidateType ?? '-';
        result.remoteCandidate = remote?.candidateType ?? '-';
        result.path =
          local?.candidateType === 'relay' || remote?.candidateType === 'relay'
            ? 'relay'
            : 'direct';

        const rtt = pair.currentRoundTripTime;
        if (typeof rtt === 'number') result.roundTripMs = Math.round(rtt * 1000);
      }
    } catch {
      // Stats are diagnostics only. Never let them break a working call.
    }

    this.handlers.onDiagnostics(result);
  }
}
