/**
 * The waiting room.
 *
 * Everyone looking for a partner joins one Supabase presence channel and
 * announces what they are stuck on. Presence is the entire queue: there is no
 * table, no rows, no writes. The queue exists only while people are standing in
 * it, which is exactly the guarantee the product makes about everything else.
 *
 * Matching is not done here. Every browser runs the same pure functions in
 * matching.ts over the same waiting list and reaches the same pairing, so two
 * people who have been matched with each other both navigate to the same room
 * without anyone coordinating it.
 *
 * SINCE 13 SEPTEMBER THAT IS THE FALLBACK. The engine - numbers per person that
 * nobody sees, person against problem - cannot run here, because presence is
 * readable by anybody with developer tools. With `server: true` a waiting
 * browser asks the database instead (`matchmaker.ts`, `match_me()` in
 * engine.sql), and only if that function is not there yet does it pair locally
 * as it always has. Asking doubles as saying "I am still here", and a pairing
 * is a proposal until BOTH browsers have asked, so a closed tab never becomes a
 * room somebody sits in alone. The door, the knock, `let` and `no` below are
 * unchanged - and check-door.ts, whose people are not signed in, goes on
 * driving the local path it always has.
 *
 * The cost of that simplicity: every browser holds the whole waiting list. It
 * is the right trade at this size and will need a real matching service
 * somewhere in the low hundreds of concurrent waiters.
 *
 * ---------------------------------------------------------------------------
 * TWO WAYS A ROOM CLOSES, AND ONLY ONE OF THEM NEEDS CONSENT.
 *
 * The matcher pairs two people who both ran the same rules over the same list.
 * Neither chose the other and neither can, so it goes straight to the room and
 * there is nothing to ask about.
 *
 * A posted room is readable, though, and somebody can read yours and walk in.
 * THEY CHOSE YOU AND YOU DID NOT CHOOSE THEM. So that path stops at the door:
 * the owner gets a moment, the person outside is told they are being decided
 * about, and only then does anybody navigate. See joining.ts for the clocks and
 * for what the screen is allowed to claim.
 *
 * Four messages carry it, and all four are addressed - both sides derive the
 * room name from the same two ids, so nothing anybody has to be trusted about
 * travels on the wire.
 *
 *   enter  I have walked into your room.
 *   let    Come in. (Sent by the owner, or by their countdown running out.)
 *   no     Not this one. Sent either way: the owner refusing, or the person
 *          outside giving up before an answer comes.
 *   look   The matchmaker has just paired you - ask it now rather than on your
 *          next tick. Carries nothing but the address; the answer comes from
 *          the database, never from the person who sent it.
 */

import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { refusalKey } from './joining.ts';
import { partnerFor, roomIdFor, topical, type WaitingPeer } from './matching.ts';
import { ask, stepOut, type Answer } from './matchmaker.ts';
import type { Notice } from './reading.ts';
import { received, type Brief } from './brief.ts';
import { loadAvoidKeys } from './safety.ts';

const LOBBY_CHANNEL = 'lobby';

/**
 * Eligibility widens with time, so the pairing has to be recomputed on a clock
 * as well as whenever presence changes. Without this, two people who are not
 * yet eligible would sit there forever even after the ladder opened up.
 */
const REEVALUATE_MS = 2000;

/**
 * How often a waiting browser asks the matchmaker on its own. Somebody arriving,
 * a nudge, or coming back from a door asks at once; this is only the clock that
 * lets patience widen when nothing else happens.
 */
const ASK_EVERY_MS = 4000;

/**
 * After somebody arrives, wait this long (plus a little at random) before
 * asking. Presence tells everybody at once, and a lobby's worth of browsers
 * asking in the same millisecond would all queue on the same lock.
 */
const ASK_AFTER_SYNC_MS = 400;

/**
 * Where this browser is.
 *
 * `waiting` is the only state that advertises and the only state that matches.
 * Both halves of a knock untrack immediately - the artboard's header says the
 * room is already off the lobby, and that has to be true before the sentence is
 * on screen, not after somebody presses something.
 */
type Standing = 'idle' | 'waiting' | 'asked' | 'asking' | 'gone';

/** Why somebody ended up back in the lobby. The screen never says which. */
export type TurnedAway = 'refused' | 'no-answer';

export type LobbyHandlers = {
  /** Everyone currently waiting, including you. */
  onWaitingChange: (peers: WaitingPeer[]) => void;
  onMatched: (roomId: string, partnerId: string) => void;
  /** Somebody walked into your room. Nothing has started; it is yours to decide. */
  onAsked: (peer: WaitingPeer, at: number) => void;
  /** You walked into theirs. They are reading it. */
  onAsking: (peer: WaitingPeer, at: number) => void;
  /** It did not happen. `refused` and `no-answer` are never distinguished on screen. */
  onTurnedAway: (why: TurnedAway) => void;
  onError: (message: string) => void;
};

export type LobbyOptions = {
  /**
   * Ask the database's matchmaker rather than pairing in this browser. Falls
   * back to pairing here, for the rest of this connection, the first time the
   * database says it has no matchmaker.
   */
  server?: boolean;
};

export type QueueRequest = {
  userId: string;
  /**
   * Their own words. This is the room card; there are no labels.
   *
   * EMPTY IS A REAL AND IMPORTANT CASE - it means watching rather than
   * waiting. See `watching` on the class.
   */
  said: string;
  notices: Notice[];
  /** The card's title lines. See `WaitingPeer.asks`. */
  asks?: string[];
  /** The problem as they let it stand. See `WaitingPeer.brief`. */
  brief?: Brief | null;
  /**
   * When this wait began, if it began before this join.
   *
   * Since 10 September the lobby is joined from the root layout rather than
   * the page, from the doubt in the table, so the same wait can be joined again
   * tomorrow or from a new tab. Stamping it with the moment of joining would
   * move somebody down a list that says "longest wait first" every time they
   * reopened the app. Omitted, it is now - which is what check-door.ts and
   * every earlier caller get.
   */
  joinedAt?: number;
};

export class Lobby {
  private channel: RealtimeChannel | null = null;
  private me: WaitingPeer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private standing: Standing = 'idle';
  /**
   * Reading the lobby without being in it.
   *
   * THIS EXISTS BECAUSE THE LOBBY WAS UNREACHABLE WITHOUT IT, and that was the
   * worst bug in the product. `/lobby` used to refuse to subscribe at all
   * unless the browser already had a sentence in sessionStorage, so somebody
   * who signed in and opened the lobby joined nothing: they saw an empty room
   * list for ever AND were invisible to everybody else. Since sessionStorage
   * dies with the tab, closing it and coming back did the same thing.
   *
   * Worse, it killed one of the two ways a room is supposed to close. The
   * model is that somebody reads YOUR sentence and walks in - and a person who
   * came to read other people's doubts is exactly the person who has not
   * written one. That path could never run.
   *
   * A watcher subscribes and reads presence but never tracks, so they are not
   * advertising a room they do not have. AND A WATCHER IS NEVER AUTO-MATCHED:
   * they have nothing in the pool to match on, and being dropped into a room
   * you did not choose is the thing the door screen exists to prevent. They
   * get in one way only - by reading somebody and knocking.
   */
  private watching = false;
  /** Who is at the door, either way round. Held so a stray message cannot move us. */
  private counterpart: WaitingPeer | null = null;
  /**
   * Everybody we have seen in the list, kept after they leave it.
   *
   * Knocking untracks - the person walking in is off the lobby before their
   * knock lands - so by the time we read the message they may already be gone
   * from presence, and the whole screen is built out of their entry. This is
   * how the owner still has their sentence to show. It is bounded by the number
   * of people who have stood in the lobby this session, which is the lobby.
   */
  private lastSeen = new Map<string, WaitingPeer>();

  /** 'on' asks the database; 'absent' found it was not there; 'off' never asks. */
  private server: 'off' | 'on' | 'absent';
  /** One question to the matchmaker at a time, and one more if something happened meanwhile. */
  private inFlight = false;
  private askAgain = false;
  private lastAsked = 0;
  private soon: ReturnType<typeof setTimeout> | null = null;

  private client: SupabaseClient;
  private handlers: LobbyHandlers;
  private topic: string;

  /**
   * Written out longhand rather than as constructor parameter properties,
   * because node's type stripping refuses those outright and check-door.ts
   * drives this exact class against the live project. A class that can only be
   * exercised through a browser is a class whose timing bugs are found by users.
   *
   * `topic` is overridable for that one reason: a test joining the real lobby
   * could put a phantom in front of somebody actually waiting. check-lobby.ts
   * had to reimplement half of this file to avoid that; this way the thing
   * under test is the thing that ships.
   */
  constructor(
    client: SupabaseClient,
    handlers: LobbyHandlers,
    topic: string = LOBBY_CHANNEL,
    options: LobbyOptions = {},
  ) {
    this.client = client;
    this.handlers = handlers;
    this.topic = topic;
    this.server = options.server ? 'on' : 'off';
  }

  async join(request: QueueRequest): Promise<void> {
    // Map userId onto id explicitly. Spreading the request would leave the
    // field named `userId`, and every peer would then be silently skipped by
    // readWaiting() as malformed - a queue where nobody ever matches.
    // Blocks travel with the waiting list. Every browser computes the pairing
    // from the same data, so an exclusion known to only one side would make the
    // two disagree and send somebody to a room nobody joins.
    const avoid = await loadAvoidKeys();

    const me: WaitingPeer = {
      id: request.userId,
      said: request.said,
      asks: request.asks ?? [],
      brief: request.brief ?? null,
      notices: request.notices,
      joinedAt: request.joinedAt ?? Date.now(),
      avoid,
    };
    this.me = me;
    this.watching = !request.said.trim();

    // Supabase caches channels by topic, so asking for "lobby" a second time
    // hands back the SAME object - already subscribed - and registering a
    // handler on a subscribed channel throws "cannot add presence callbacks
    // after subscribe()". React runs every effect twice on mount in
    // development, so this is not an edge case, it is every single load. Clear
    // any channel left on this topic before building a new one.
    for (const existing of this.client.getChannels()) {
      if (existing.topic === this.topic || existing.topic === `realtime:${this.topic}`) {
        await this.client.removeChannel(existing);
      }
    }

    const channel = this.client.channel(this.topic, {
      config: {
        // Without enabled:true, presenceState() stays empty forever while
        // everything else appears to work. See supabase-signaling.ts.
        presence: { key: request.userId, enabled: true },
        broadcast: { self: false },
      },
    });

    channel.on('presence', { event: 'sync' }, () => this.evaluate('sync'));
    channel.on('broadcast', { event: 'enter' }, ({ payload }) => this.knocked(payload));
    channel.on('broadcast', { event: 'let' }, ({ payload }) => this.admitted(payload));
    channel.on('broadcast', { event: 'no' }, ({ payload }) => this.declined(payload));
    channel.on('broadcast', { event: 'look' }, ({ payload }) => this.looked(payload));

    await new Promise<void>((resolve, reject) => {
      channel.subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          this.channel = channel;
          this.standing = 'waiting';
          // A watcher is subscribed but never tracked - present to read, not
          // to be read. Resolve straight away; there is nothing to advertise.
          if (this.watching) resolve();
          else void channel.track(me).then(() => resolve());
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          reject(new Error(err?.message ?? 'Could not reach the queue.'));
        }
      });
    });

    this.timer = setInterval(() => this.evaluate('tick'), REEVALUATE_MS);
  }

  leave() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.soon) clearTimeout(this.soon);
    this.soon = null;
    // Out of the matchmaker's lobby too, so nobody is proposed to a tab that
    // has gone. If this never lands the proposal lapses on its own.
    if (this.server === 'on' && this.me && !this.watching) void stepOut(this.client);
    const channel = this.channel;
    this.channel = null;
    this.me = null;
    this.counterpart = null;
    this.lastSeen.clear();
    this.standing = 'idle';
    this.watching = false;
    if (channel) void this.client.removeChannel(channel);
  }

  /**
   * Walk into somebody's room.
   *
   * This used to go straight to the room. It does not any more, because on this
   * path one person chose and the other did not, and the one who did not gets
   * the say. What happens here is only that we stop advertising and knock; a
   * `let` or a `no` comes back, or nothing does and joining.ts's clock ends it.
   */
  walkIn(peerId: string) {
    const me = this.me;
    if (!this.channel || !me || this.standing !== 'waiting') return;

    // lastSeen, not the live list, and for the same reason the owner reads it
    // that way. A room goes off the lobby the instant somebody else knocks on
    // it, so between the row being drawn and the click landing it can already
    // be gone from presence - and refusing to send anything would make that a
    // dead click on a row still sitting there under the finger. Knock anyway:
    // an owner already at a door answers `no` at once, and a browser that has
    // closed answers nothing and joining.ts's clock ends it.
    const peer = this.lastSeen.get(peerId);
    if (!peer) return;

    this.standing = 'asking';
    this.counterpart = peer;
    // Knock first, then step out of the queue. The knock carries our own card,
    // because the owner may never have seen us in the list - see `knocked`.
    this.send('enter', peerId, { card: this.card() });
    void this.channel.untrack();
    this.busy();
    this.handlers.onAsking(peer, Date.now());
  }

  /**
   * Let them in.
   *
   * Called by the button and by the countdown running out, and they are the
   * same act - which is why the screen says the countdown is there rather than
   * letting it be a trapdoor.
   */
  letThemIn() {
    const me = this.me;
    const them = this.counterpart;
    if (!me || !them || this.standing !== 'asked') return;

    this.standing = 'gone';
    this.send('let', them.id);
    this.handlers.onMatched(roomIdFor(me.id, them.id), them.id);
  }

  /**
   * Not this one.
   *
   * The refusal is written into our own `avoid`, which already travels with the
   * waiting list, so the pair is excluded from the matcher AND their copy of
   * the lobby stops showing this room. They are told the room closed, and for
   * them it has - that is what makes the line true rather than only tactful.
   * The database's matchmaker is handed the same list every time it is asked.
   *
   * It is not persisted anywhere. A block is a lasting statement about a person
   * and goes to a table; this is "not right now", and it lasts as long as the
   * two of you are stood in the same lobby.
   */
  turnAway() {
    const me = this.me;
    const them = this.counterpart;
    if (!me || !them || this.standing !== 'asked') return;

    this.send('no', them.id);
    this.avoidThem(them.id);
    this.backToWaiting();
  }

  /** Change your mind while standing at a door. Your own doing, so nothing is announced. */
  stopAsking() {
    const them = this.counterpart;
    if (!them || this.standing !== 'asking') return;

    // Tell them, so a room owner is not left reading a sentence about somebody
    // who has already walked off.
    this.send('no', them.id);
    // Deliberately no avoid key. Nobody refused anybody here - the room may
    // simply have been busy, and hiding it afterwards would be the product
    // making a decision on somebody's behalf.
    this.backToWaiting();
  }

  /**
   * Nobody answered.
   *
   * The countdown that would have opened the room runs in THEIR browser, so if
   * that tab is gone nothing is ever sent and this is the only thing that ends
   * it. joining.ts holds the clock and pins it above the countdown, so this can
   * never fire while an answer is still coming.
   *
   * Told as the same thing a refusal is told as. Which one it was is not
   * knowable from here anyway, and the room that ends when somebody leaves is
   * deliberately indistinguishable from a dropped connection for the same
   * reason: there is nothing useful in the difference and plenty that stings.
   */
  giveUp() {
    if (this.standing !== 'asking') return;
    this.stopAsking();
    this.handlers.onTurnedAway('no-answer');
  }

  /** How long this person has been waiting, in milliseconds. */
  waitedMs(): number {
    return this.me ? Date.now() - this.me.joinedAt : 0;
  }

  peerSelf(): WaitingPeer | null {
    return this.me;
  }

  /** The keys this browser is currently excluding, for the lobby's own filter. */
  avoidKeys(): string[] {
    return this.me?.avoid ?? [];
  }

  /* ---- the door -------------------------------------------------------- */

  private knocked(payload: unknown) {
    const me = this.me;
    const { from, to } = addressed(payload);
    if (!me || !from || to !== me.id) return;

    // Already at a door, or already gone - or only watching, with no room up to
    // walk into. Answer at once rather than leaving somebody looking at a
    // screen that is never going to resolve.
    if (this.standing !== 'waiting' || this.watching) {
      this.send('no', from);
      return;
    }

    // Out of lastSeen first: a knocker who was waiting untracked as they
    // knocked, so presence may already have dropped them.
    //
    // THEN THE CARD THEY SENT, AND THIS WAS THE BUG THAT MADE "GO IN" DO
    // NOTHING. Somebody reading the lobby without a room of their own is a
    // watcher - never tracked - so they are never in this list at all. This
    // used to answer `no` to every one of them on the spot, and that `no`
    // wrote a refusal on the knocker's side, so the room they had just pressed
    // vanished from their lobby. That is the commonest way anybody walks in:
    // reading other people's doubts is what you do before you have posted one.
    const peer = this.lastSeen.get(from) ?? cardOf(payload, from);
    if (!peer) {
      this.send('no', from);
      return;
    }

    this.standing = 'asked';
    this.counterpart = peer;
    // The header says the room is already off the lobby. Make that true first.
    void this.channel?.untrack();
    this.busy();
    this.handlers.onAsked(peer, Date.now());
  }

  /**
   * `let` arrives on both paths and they are not the same conversation.
   *
   *  - Standing at their door: they read it and said come in. Only ever from
   *    the person we knocked on.
   *  - Standing in the lobby: their matcher got there first. Both browsers run
   *    the same rules over the same list, so this is not somebody choosing us,
   *    it is us finding out we already agreed. Accepting it is the thing that
   *    stops one of them sitting in a room nobody joins when the two lists
   *    converge a moment apart. With the database's matchmaker it is the other
   *    browser having said yes second, and telling us so.
   *
   * THE SECOND CASE WAS MISSING AND check-door.ts CAUGHT IT. The auto-match
   * used to send `enter`, which had no state test on it at all; splitting the
   * knock out gave `let` a test written for the first case only, and a person
   * matched by somebody else's browser was silently dropped - one of them in a
   * room, the other still reading the lobby. Nothing in a browser shows that;
   * two clients on a network show it immediately.
   */
  private admitted(payload: unknown) {
    const me = this.me;
    const { from, to } = addressed(payload);
    if (!me || !from || to !== me.id) return;

    const atTheirDoor = this.standing === 'asking' && this.counterpart?.id === from;
    const theMatcher = this.standing === 'waiting';
    if (!atTheirDoor && !theMatcher) return;

    // NO "have we seen them in the list" TEST HERE, AND THAT IS THE POINT.
    // It was tried and it stranded people: the browser that has not seen them
    // yet is exactly the browser that needs this message. Their matcher fires
    // on a sync we have not had, they untrack immediately, and we then never
    // see them at all - so requiring them to be in our list means the one
    // person who cannot work it out alone is the one we refuse to tell.
    //
    // What it costs: anybody already in the lobby could address a `let` at
    // anybody else and pull them into a room. Both ids are in the waiting list
    // already, the room is one to one, and nothing happens there that is not
    // two people looking at each other - so the worst case is a stranger who
    // wanted you rather than a stranger who was given you. The knock path is
    // the one where that judgement is the person's own to make, and it has the
    // screen to match.

    this.standing = 'gone';
    void this.channel?.untrack();
    this.handlers.onMatched(roomIdFor(me.id, from), from);
  }

  private declined(payload: unknown) {
    const me = this.me;
    const { from, to } = addressed(payload);
    if (!me || !from || to !== me.id) return;
    if (this.counterpart?.id !== from) return;

    if (this.standing === 'asking') {
      // They said no. Remember it on our side too: their re-track carries the
      // same key, but the two lists converge a moment apart and a room you
      // were just told had closed must not flicker back into the list.
      this.avoidThem(from);
      this.backToWaiting();
      this.handlers.onTurnedAway('refused');
      return;
    }

    if (this.standing === 'asked') {
      // They walked off before we answered. Nothing to tell anybody.
      this.backToWaiting();
    }
  }

  /** Put ourselves back up, with the wait we already had. */
  private backToWaiting() {
    const me = this.me;
    this.counterpart = null;
    if (!me || !this.channel) {
      this.standing = this.channel ? 'waiting' : 'idle';
      return;
    }
    this.standing = 'waiting';
    // A watcher goes back to watching. They were never tracked and have no room
    // to put back up - tracking them here put an empty card in everybody's list
    // that the matcher could then pull into a room nobody chose.
    if (this.watching) return;
    // The same joinedAt. Being knocked on is not a reason to lose your place -
    // the lobby is ordered longest wait first and says so, and resetting the
    // clock here would quietly punish the person who was chosen.
    void this.channel.track(me);
    // Back in the matchmaker's lobby straight away, not on the next tick.
    this.askSoon('now');
  }

  /** What we are, as a knock carries it: our card, never our avoid list. */
  private card(): Omit<WaitingPeer, 'avoid'> | null {
    const me = this.me;
    if (!me) return null;
    return {
      id: me.id,
      said: me.said,
      asks: me.asks ?? [],
      brief: me.brief ?? null,
      notices: me.notices,
      joinedAt: me.joinedAt,
    };
  }

  private avoidThem(peerId: string) {
    const me = this.me;
    if (!me) return;
    const key = refusalKey(me.id, peerId);
    if (!me.avoid) me.avoid = [];
    if (!me.avoid.includes(key)) me.avoid.push(key);
  }

  private send(event: 'enter' | 'let' | 'no' | 'look', to: string, extra?: Record<string, unknown>) {
    const me = this.me;
    if (!this.channel || !me) return;
    void this.channel.send({
      type: 'broadcast',
      event,
      payload: { ...extra, from: me.id, to },
    });
  }

  /* ---- the matcher ----------------------------------------------------- */

  private evaluate(why: 'sync' | 'tick') {
    if (!this.channel || !this.me) return;

    const peers = this.readWaiting();
    this.handlers.onWaitingChange(peers);

    // Standing at a door is not being in the queue. Everything below would
    // pair somebody who is halfway through deciding about a person.
    if (this.standing !== 'waiting') return;

    // A watcher has read the list and that is all they came for. They are not
    // tracked, so they are not in anybody else's list either - pairing them
    // here would put somebody who never posted a doubt into a room with a
    // stranger without either of them choosing it.
    if (this.watching) return;

    if (this.server === 'on') {
      this.askSoon(why);
      return;
    }

    const partner = partnerFor(this.me.id, peers, Date.now());
    if (!partner) return;

    // Stop advertising before handing over, so nobody tries to pair with
    // someone who has already walked into a room.
    this.standing = 'gone';

    // Tell them as well, rather than trusting them to reach the same
    // conclusion. Both browsers compute the pairing independently and their
    // lists converge a moment apart, so one can decide before the other has
    // the same view - and the one who decided first would otherwise sit in a
    // room nobody joins. Whoever gets there first now brings the other.
    //
    // `let`, not `enter`. Nobody chose anybody here - the same rules over the
    // same list picked both of them - so there is nothing to consent to and
    // sending a knock would put a stranger's face at a door they never
    // approached.
    this.send('let', partner);
    void this.channel.untrack();
    this.handlers.onMatched(roomIdFor(this.me.id, partner), partner);
  }

  /* ---- the database's matchmaker --------------------------------------- */

  /**
   * Ask soon: at once when told to, shortly after somebody arrives, and on the
   * clock otherwise. Never two at a time.
   */
  private askSoon(why: 'sync' | 'tick' | 'now') {
    if (this.server !== 'on' || this.soon) return;
    const since = Date.now() - this.lastAsked;
    const wait =
      why === 'now' ? 0 : why === 'sync' ? ASK_AFTER_SYNC_MS + Math.random() * 300 : Math.max(0, ASK_EVERY_MS - since);
    this.soon = setTimeout(() => {
      this.soon = null;
      void this.askServer();
    }, wait);
  }

  private async askServer() {
    const me = this.me;
    if (!me || !this.channel || this.standing !== 'waiting' || this.watching || this.server !== 'on') return;
    if (this.inFlight) {
      this.askAgain = true;
      return;
    }
    this.inFlight = true;
    this.lastAsked = Date.now();
    const answer = await ask(this.client, me.avoid ?? [], [...topical(me.said)]);
    this.inFlight = false;
    // Moved on while the question was out - a door opened, or we left.
    if (this.me !== me || this.standing !== 'waiting') return;
    this.handle(answer);
    if (this.askAgain) {
      this.askAgain = false;
      this.askSoon('sync');
    }
  }

  private handle(answer: Answer) {
    switch (answer.state) {
      case 'go':
        this.go(answer.partner);
        return;
      case 'proposed':
      case 'waiting':
        // Whoever this question paired - us or two other people - is told to
        // ask now. The one who says yes second tells the first with a `let`.
        for (const id of answer.nudge) this.send('look', id);
        return;
      case 'absent':
        // No matchmaker in this database yet. Pair here, as before, from now on.
        this.server = 'absent';
        this.evaluate('tick');
        return;
      default:
        // held, none, error: nothing to do until the next question.
        return;
    }
  }

  /** Both said yes. Tell them - they may not have asked again yet - and go. */
  private go(partner: string) {
    const me = this.me;
    if (!me || this.standing !== 'waiting') return;
    this.standing = 'gone';
    this.send('let', partner);
    void this.channel?.untrack();
    this.handlers.onMatched(roomIdFor(me.id, partner), partner);
  }

  /** The matchmaker just paired us, says somebody. Ask it - never take their word for it. */
  private looked(payload: unknown) {
    const me = this.me;
    const { from, to } = addressed(payload);
    if (!me || !from || to !== me.id) return;
    if (this.server !== 'on' || this.standing !== 'waiting' || this.watching) return;
    if (this.soon) {
      clearTimeout(this.soon);
      this.soon = null;
    }
    void this.askServer();
  }

  /** A door opened, either way round: out of the matchmaker's lobby until it closes. */
  private busy() {
    if (this.soon) clearTimeout(this.soon);
    this.soon = null;
    if (this.server === 'on') void stepOut(this.client);
  }

  /** Turn raw presence state into a clean waiting list. */
  private readWaiting(): WaitingPeer[] {
    if (!this.channel) return [];

    const state = this.channel.presenceState<Partial<WaitingPeer>>();
    const peers: WaitingPeer[] = [];

    for (const entries of Object.values(state)) {
      // Supabase can hold more than one entry per key if someone has two tabs
      // open. The first is enough; they are the same person either way.
      const entry = entries[0];
      if (!entry?.id || !entry.joinedAt || typeof entry.said !== 'string') continue;
      const peer: WaitingPeer = {
        id: entry.id,
        said: entry.said,
        asks: asksOf(entry.asks),
        // A stranger's browser: cleaned exactly as a model's reply is.
        brief: received(entry.brief),
        notices: Array.isArray(entry.notices) ? entry.notices : [],
        joinedAt: entry.joinedAt,
        avoid: Array.isArray(entry.avoid) ? entry.avoid : [],
      };
      peers.push(peer);
      this.lastSeen.set(peer.id, peer);
    }

    return peers;
  }
}

/** At most three short strings. The far end is a stranger's browser. */
function asksOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
    .map((a) => a.trim().slice(0, 140))
    .slice(0, 3);
}

/**
 * The knocker's card, out of the knock itself.
 *
 * No less trustworthy than a presence entry - both are what their browser says
 * about itself - and it is the only copy there is of somebody who was reading
 * the lobby rather than waiting in it. Checked field by field, and only ever
 * accepted for the id the message came from.
 */
function cardOf(payload: unknown, from: string): WaitingPeer | null {
  const card = (payload as { card?: Partial<WaitingPeer> | null } | null)?.card;
  if (!card || card.id !== from) return null;
  const notices = Array.isArray(card.notices)
    ? card.notices
        .filter((n): n is Notice => typeof (n as Notice | null)?.text === 'string')
        .slice(0, 4)
        .map((n) => ({ text: n.text.slice(0, 200), wall: n.wall === true || undefined, confident: n.confident === true }))
    : [];
  return {
    id: from,
    said: typeof card.said === 'string' ? card.said.slice(0, 4000) : '',
    asks: asksOf(card.asks),
    brief: received(card.brief),
    notices,
    joinedAt: typeof card.joinedAt === 'number' ? card.joinedAt : Date.now(),
    avoid: [],
  };
}

/** Both ids or nothing. The far end is a stranger's browser. */
function addressed(payload: unknown): { from?: string; to?: string } {
  const value = payload as { from?: unknown; to?: unknown } | null;
  return {
    from: typeof value?.from === 'string' ? value.from : undefined,
    to: typeof value?.to === 'string' ? value.to : undefined,
  };
}
