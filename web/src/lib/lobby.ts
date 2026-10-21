/**
 * The waiting room: being in it, being paired, and the door.
 *
 * WHO IS HERE IS THE DATABASE'S, SINCE 21 OCTOBER. It used to be one Supabase
 * presence channel that everybody waiting joined and announced their whole card
 * on - and everybody reading Rooms or Home joined too, to read it. Every arrival,
 * every departure and every knock was copied to every one of them. Supabase
 * counts each copy, allows 100 a second on the free plan for the whole project,
 * and disconnects everybody past it: with two hundred people online that is one
 * arrival every two seconds. So:
 *
 *  - Being here is asking the matchmaker (`match_me()`, scale.sql) every few
 *    seconds while a room is up. It already doubled as "I am still here"; now it
 *    is the only way, and a browser not heard from in ninety seconds is gone.
 *  - Who is here, for the Rooms screen, is `rooms_now()` - read by
 *    `components/Waiting.tsx`, not by this file.
 *  - Everything addressed to one person goes to THEIR inbox (`inbox.ts`): one
 *    copy, to the one person, over plain HTTP.
 *
 * The numbers the pairing reads never reach a browser; a pairing is a proposal
 * until both browsers have asked, so a closed tab never becomes a room somebody
 * sits in alone.
 *
 * ---------------------------------------------------------------------------
 * TWO WAYS A ROOM CLOSES, AND ONLY ONE OF THEM NEEDS CONSENT.
 *
 * The matchmaker pairs two people. Neither chose the other and neither can, so
 * it goes straight to the room and there is nothing to ask about.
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
 *   enter  I have walked into your room. Carries my card - you may never have
 *          seen me, because somebody reading Rooms has no room of their own.
 *   let    Come in. (Sent by the owner, or by their countdown running out - or
 *          by whoever said yes second to a pairing, so the first goes too.)
 *   no     Not this one. Sent either way: the owner refusing, or the person
 *          outside giving up before an answer comes.
 *   look   The matchmaker has just paired you - ask it now rather than on your
 *          next tick. Carries nothing but the address; the answer comes from
 *          the database, never from the person who sent it.
 */

import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { refusalKey } from './joining.ts';
import { roomIdFor, topical, type WaitingPeer } from './matching.ts';
import { ask, stepOut, type Answer } from './matchmaker.ts';
import type { Notice } from './reading.ts';
import { received, type Brief } from './brief.ts';
import { loadAvoidKeys } from './safety.ts';
import { INBOX, deliver, inboxOf } from './inbox.ts';

/**
 * How often a waiting browser asks the matchmaker on its own. A nudge, or
 * coming back from a door, asks at once; this is the clock that keeps them
 * counted as here (ninety seconds without one and they are not) and lets
 * patience widen when nothing else happens.
 */
const ASK_EVERY_MS = 4000;

/**
 * Where this browser is.
 *
 * `waiting` is the only state that matches. Both halves of a knock step out of
 * the matchmaker's lobby at once - the room is off the lobby before the
 * sentence saying so is on screen, not after somebody presses something.
 */
type Standing = 'idle' | 'waiting' | 'asked' | 'asking' | 'gone';

/** Why somebody ended up back in the lobby. The screen never says which. */
export type TurnedAway = 'refused' | 'no-answer';

export type LobbyHandlers = {
  onMatched: (roomId: string, partnerId: string) => void;
  /** Somebody walked into your room. Nothing has started; it is yours to decide. */
  onAsked: (peer: WaitingPeer, at: number) => void;
  /** You walked into theirs. They are reading it. */
  onAsking: (peer: WaitingPeer, at: number) => void;
  /** It did not happen. `refused` and `no-answer` are never distinguished on screen. */
  onTurnedAway: (why: TurnedAway) => void;
  onError: (message: string) => void;
};

/** The database's matchmaker, as this file uses it. Replaceable so a test can stand in for it. */
export type Matchmaker = {
  ask: (refusals: string[], topics: string[]) => Promise<Answer>;
  stepOut: () => Promise<void>;
};

export type LobbyOptions = {
  /**
   * Ask the database's matchmaker while a room is up. On in the app. Off in
   * check-door.ts, whose people are not signed in and only knock.
   */
  server?: boolean;
  /** A stand-in matchmaker (tests). Defaults to the database's. */
  matchmaker?: Matchmaker;
  /**
   * What inbox topics are called. check-door.ts gives every run its own
   * prefix, so a test can never knock on somebody actually waiting.
   */
  inbox?: string;
};

export type QueueRequest = {
  userId: string;
  /**
   * Their own words. This is the room card; there are no labels.
   *
   * EMPTY IS A REAL AND IMPORTANT CASE - it means watching rather than
   * waiting: reading Rooms, able to knock, never matched. See `watching`.
   */
  said: string;
  notices: Notice[];
  /** The card's title lines. See `WaitingPeer.asks`. */
  asks?: string[];
  /** The problem as they let it stand. See `WaitingPeer.brief`. */
  brief?: Brief | null;
  /**
   * When this wait began, if it began before this join - the doubt's own
   * opening time, so reopening the app tomorrow never moves anybody down a
   * list that says "longest wait first". Omitted, it is now.
   */
  joinedAt?: number;
};

export class Lobby {
  private channel: RealtimeChannel | null = null;
  private me: WaitingPeer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private standing: Standing = 'idle';
  /**
   * Reading Rooms without a room of your own.
   *
   * A watcher listens on their inbox - a knock they make is answered there -
   * and is never in the matchmaker's lobby: they have nothing to match on, and
   * being dropped into a room you did not choose is the thing the door exists
   * to prevent. They get in one way only - by reading somebody and knocking.
   */
  private watching = false;
  /** Who is at the door, either way round. Held so a stray message cannot move us. */
  private counterpart: WaitingPeer | null = null;

  /** 'on' asks the database; 'absent' found it was not there; 'off' never asks. */
  private server: 'off' | 'on' | 'absent';
  /** One question to the matchmaker at a time, and one more if something happened meanwhile. */
  private inFlight = false;
  private askAgain = false;
  private lastAsked = 0;
  private soon: ReturnType<typeof setTimeout> | null = null;

  private client: SupabaseClient;
  private handlers: LobbyHandlers;
  private matchmaker: Matchmaker;
  private prefix: string;

  /**
   * Written out longhand rather than as constructor parameter properties,
   * because node's type stripping refuses those outright and check-door.ts
   * drives this exact class against the live project. A class that can only be
   * exercised through a browser is a class whose timing bugs are found by users.
   */
  constructor(client: SupabaseClient, handlers: LobbyHandlers, options: LobbyOptions = {}) {
    this.client = client;
    this.handlers = handlers;
    this.server = options.server ? 'on' : 'off';
    this.matchmaker = options.matchmaker ?? {
      ask: (refusals, topics) => ask(client, refusals, topics),
      stepOut: () => stepOut(client),
    };
    this.prefix = options.inbox ?? INBOX;
  }

  async join(request: QueueRequest): Promise<void> {
    // Blocks and "not this one" travel with every question to the matchmaker,
    // and the Rooms list reads them from there.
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

    const topic = inboxOf(me.id, this.prefix);
    // Supabase caches channels by topic, so asking for the same one a second
    // time hands back the SAME object - already subscribed - and registering a
    // handler on a subscribed channel throws. React runs every effect twice on
    // mount in development, so this is not an edge case, it is every load.
    for (const existing of this.client.getChannels()) {
      if (existing.topic === topic || existing.topic === `realtime:${topic}`) {
        await this.client.removeChannel(existing);
      }
    }

    const channel = this.client.channel(topic, { config: { broadcast: { self: false } } });
    channel.on('broadcast', { event: 'enter' }, ({ payload }) => this.knocked(payload));
    channel.on('broadcast', { event: 'let' }, ({ payload }) => this.admitted(payload));
    channel.on('broadcast', { event: 'no' }, ({ payload }) => this.declined(payload));
    channel.on('broadcast', { event: 'look' }, ({ payload }) => this.looked(payload));

    await new Promise<void>((resolve, reject) => {
      channel.subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          // A reconnect says SUBSCRIBED again; only the first one changes anything.
          if (this.channel === channel) return;
          this.channel = channel;
          this.standing = 'waiting';
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (this.channel === channel) return;
          reject(new Error(err?.message ?? 'Could not reach the lobby.'));
        }
      });
    });

    if (!this.watching && this.server === 'on') {
      this.askSoon('now');
      this.timer = setInterval(() => this.askSoon('tick'), ASK_EVERY_MS);
    }
  }

  leave() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.soon) clearTimeout(this.soon);
    this.soon = null;
    // Out of the matchmaker's lobby too, so nobody is proposed to a tab that
    // has gone. If this never lands the proposal lapses on its own.
    if (this.server === 'on' && this.me && !this.watching) void this.matchmaker.stepOut();
    const channel = this.channel;
    this.channel = null;
    this.me = null;
    this.counterpart = null;
    this.standing = 'idle';
    this.watching = false;
    if (channel) void this.client.removeChannel(channel);
  }

  /**
   * Walk into somebody's room.
   *
   * Not straight to the room: on this path one person chose and the other did
   * not, and the one who did not gets the say. We knock - carrying our card,
   * because the owner may never have seen us - and step out of the lobby; a
   * `let` or a `no` comes back, or nothing does and joining.ts's clock ends it.
   * An owner already at somebody else's door answers `no` at once, and a
   * browser that has closed answers nothing.
   */
  walkIn(peer: WaitingPeer) {
    const me = this.me;
    if (!this.channel || !me || this.standing !== 'waiting' || peer.id === me.id) return;

    this.standing = 'asking';
    this.counterpart = peer;
    this.send('enter', peer.id, { card: this.card() });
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
   * The refusal goes into our own `avoid`, which goes to the matchmaker with
   * every question - so the pair is never proposed, and this room stops being
   * listed for them (rooms_now reads it). They are told the room closed, and
   * for them it has: that is what makes the line true rather than only tactful.
   *
   * It is not kept anywhere else. A block is a lasting statement about a person
   * and goes to a table; this is "not right now", and it lasts as long as this
   * stay in the lobby.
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
   * never fire while an answer is still coming. Told as the same thing a
   * refusal is told as: which one it was is not knowable from here anyway.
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
    if (!me || !from || to !== me.id || from === me.id) return;

    // Already at a door, or already gone - or only watching, with no room up to
    // walk into. Answer at once rather than leaving somebody looking at a
    // screen that is never going to resolve.
    if (this.standing !== 'waiting' || this.watching) {
      this.send('no', from);
      return;
    }

    // Their card, out of the knock itself. Somebody reading Rooms without a
    // room of their own is the commonest knocker there is, and nothing else
    // anywhere holds what they look like.
    const peer = cardOf(payload, from);
    if (!peer) {
      this.send('no', from);
      return;
    }

    this.standing = 'asked';
    this.counterpart = peer;
    // The header says the room is already off the lobby. Make that true first.
    this.busy();
    this.handlers.onAsked(peer, Date.now());
  }

  /**
   * `let` arrives on two paths and they are not the same conversation.
   *
   *  - Standing at their door: they read it and said come in. Only ever from
   *    the person we knocked on.
   *  - Standing in the lobby: the matchmaker paired us and they said yes
   *    second, and are telling us so - we may not have asked again yet.
   *
   * NO "have we seen them" TEST ON THE SECOND, AND THAT IS THE POINT: the one
   * browser that has not caught up yet is exactly the one that needs telling.
   * What it costs: anybody could address a `let` at somebody waiting and pull
   * them into a room - a stranger who wanted you rather than a stranger who was
   * given you, in a room that is two people looking at each other. The knock
   * path is the one where that judgement is the person's own to make, and it
   * has the screen to match.
   */
  private admitted(payload: unknown) {
    const me = this.me;
    const { from, to } = addressed(payload);
    if (!me || !from || to !== me.id || from === me.id) return;

    const atTheirDoor = this.standing === 'asking' && this.counterpart?.id === from;
    const theMatcher = this.standing === 'waiting' && !this.watching;
    if (!atTheirDoor && !theMatcher) return;

    this.standing = 'gone';
    if (this.soon) clearTimeout(this.soon);
    this.soon = null;
    this.handlers.onMatched(roomIdFor(me.id, from), from);
  }

  private declined(payload: unknown) {
    const me = this.me;
    const { from, to } = addressed(payload);
    if (!me || !from || to !== me.id) return;
    if (this.counterpart?.id !== from) return;

    if (this.standing === 'asking') {
      // They said no. Their room comes off our list for this stay.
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

  /** Back in the lobby, with the wait we already had. */
  private backToWaiting() {
    this.counterpart = null;
    if (!this.me || !this.channel) {
      this.standing = this.channel ? 'waiting' : 'idle';
      return;
    }
    this.standing = 'waiting';
    // A watcher goes back to watching. They never had a room to put back up.
    if (this.watching) return;
    // The same joinedAt - being knocked on is not a reason to lose your place -
    // and back in the matchmaker's lobby straight away, not on the next tick.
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
    this.sendAll(event, [to], extra);
  }

  private sendAll(event: 'enter' | 'let' | 'no' | 'look', to: string[], extra?: Record<string, unknown>) {
    const me = this.me;
    if (!me || to.length === 0) return;
    void deliver(
      this.client,
      to.map((id) => ({ to: id, event, payload: { ...extra, from: me.id, to: id } })),
      this.prefix,
    ).then((ok) => {
      if (!ok) console.warn(`[lobby] a "${event}" did not go out`);
    });
  }

  /* ---- the database's matchmaker --------------------------------------- */

  /** Ask soon: at once when told to, on the clock otherwise. Never two at a time. */
  private askSoon(why: 'tick' | 'now') {
    if (this.server !== 'on' || this.soon || this.watching || this.standing !== 'waiting') return;
    const since = Date.now() - this.lastAsked;
    // A little at random on the clock, so a room full of browsers that opened
    // together does not ask in the same millisecond for ever.
    const wait = why === 'now' ? 0 : Math.max(0, ASK_EVERY_MS - since) + Math.random() * 400;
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
    const answer = await this.matchmaker.ask(me.avoid ?? [], [...topical(me.said)]);
    this.inFlight = false;
    // Moved on while the question was out - a door opened, or we left.
    if (this.me !== me || this.standing !== 'waiting') return;
    this.handle(answer);
    if (this.askAgain) {
      this.askAgain = false;
      this.askSoon('now');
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
        this.sendAll('look', answer.nudge);
        return;
      case 'absent':
        // No matchmaker in this database, or not signed in. Knocking still
        // works; nothing pairs anybody automatically.
        this.server = 'absent';
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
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
    if (this.server === 'on' && !this.watching) void this.matchmaker.stepOut();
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
 * What their browser says about itself - checked field by field, and only ever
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
