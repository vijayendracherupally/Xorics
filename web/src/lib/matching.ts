/**
 * Who gets paired with whom.
 *
 * Everything here is a pure function of the waiting list plus the current time.
 * That is the whole design: every browser sees the same waiting list through
 * Supabase presence, runs this same code, and arrives at the same pairing. No
 * server, no matching service, no race where two people each think they got
 * someone else's partner.
 *
 * The ladder starts as narrow as possible - two people stuck on the exact same
 * problem right now - and widens the longer someone has been waiting. That
 * matters more than it sounds: with a small user base, narrow matching alone
 * would mean nobody ever matches at all, and a queue that never resolves is
 * worse than a slightly less relevant partner.
 */

import { weigh } from './reading.ts';
import type { Notice } from './reading.ts';
import type { Brief } from './brief.ts';

export type WaitingPeer = {
  /** The user's auth id. Never shown to anyone else. */
  id: string;
  /**
   * What they said, in their own words. This IS the room card.
   *
   * There is no topic and no level here, and there never will be. Making
   * somebody pick from a dropdown is the product admitting it cannot understand
   * them, and a label on a room lets people judge how basic a problem is before
   * they have read a word of it.
   */
  said: string;
  /**
   * What they are asking, one short line per doubt, in their own terms.
   *
   * The room card's title. A spoken doubt is a paragraph, and a paragraph set
   * as the card filled the lobby with one person. Optional because a browser
   * running an older build sends none, and the card falls back to their words.
   */
  asks?: string[];
  /**
   * The problem as they let it stand on the read-back - what whoever opens
   * their card reads first. Optional for the same reason `asks` is.
   */
  brief?: Brief | null;
  /** What we read in it - the one line a browser shows under the wait. */
  notices: Notice[];
  /** Epoch milliseconds. Shared, so every browser computes the same waits. */
  joinedAt: number;
  /**
   * Pair keys this person will not be matched on, from blocks and reports.
   *
   * These have to travel with the waiting list rather than staying private,
   * because every browser computes the same pairing from the same list. If a
   * block were known to only one side, the two would reach different answers
   * and somebody would be sent to a room nobody else ever joins.
   *
   * A key is just the two user ids sorted and joined, and both ids are already
   * visible in the waiting list, so publishing it reveals nothing new about
   * who is here - only that these two will not be put together.
   */
  avoid?: string[];
};

/**
 * The words in what somebody said that carried any weight.
 *
 * This is what the auto-match runs on, and it is deliberately the SAME
 * judgement the screen makes: `weigh()` decides which words matter, the person
 * watches it decide while they talk, and then the pairing uses exactly what
 * they watched. Nothing is matched on that was not lit up in front of them.
 *
 * Pure, so every browser derives the same set from the same sentence and two
 * people reach the same answer with no server in the middle.
 */
export function carried(said: string): Set<string> {
  return new Set(
    weigh(said)
      .filter((t) => !t.gap && (t.weight === 'key' || t.weight === 'kept'))
      .map((t) => t.text.toLowerCase()),
  );
}

/**
 * The TOPIC words only - what somebody is stuck on, never that they are stuck.
 *
 * MEASURED 12 SEPTEMBER: `weigh()` marks "stuck", "why" and "don't know" as the
 * most important words in a sentence, which they are for the screen - they are
 * the accent on the wall. For matching they are noise: everybody says them. A
 * graphs doubt and a dp doubt paired instantly on four of them, while coin
 * change and house robber did not pair at all. `key` is the wall words and
 * nothing else, so the topic is exactly what is left: `kept`.
 */
export function topical(said: string): Set<string> {
  return new Set(
    weigh(said)
      .filter((t) => !t.gap && t.weight === 'kept')
      .map((t) => t.text.toLowerCase()),
  );
}

/** How much two people's topics overlap. The fallback, when nothing has been filed. */
export function shared(a: WaitingPeer, b: WaitingPeer): number {
  const mine = topical(a.said);
  let count = 0;
  for (const word of topical(b.said)) if (mine.has(word)) count += 1;
  return count;
}

/** The shared name for a relationship between two people, order-independent. */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * What each rung of the search means. Labels only - how long you wait to reach
 * one depends on how many people are actually here.
 */
export const LADDER = [
  'somebody near the same place',
  'somebody working on anything close',
  'anybody who is waiting',
] as const;

/**
 * How long somebody is held back before the search widens, given the size of
 * the room they are standing in.
 *
 * THIS USED TO BE A FIXED CLOCK AND THAT WAS WRONG AT EVERY SIZE. Waiting is
 * only worth something if a better partner might turn up while you wait. With
 * two people in the lobby nobody is turning up, so holding them apart for two
 * minutes buys nothing and costs the only two users we have. With two hundred,
 * thirty seconds of patience buys a genuinely better half hour.
 *
 * So patience scales with the crowd. The first tier is not an edge case to be
 * tolerated - it is the normal state of this product for a long time yet, and
 * it should behave as though it knows that.
 */
export function ladderFor(crowd: number): readonly [number, number, number] {
  // The only two people here. There is no better answer coming; the few seconds
  // are for presence to finish converging, nothing more.
  if (crowd <= 2) return [0, 3_000, 6_000];
  // A handful. Worth a moment, not worth a minute.
  if (crowd <= 5) return [0, 12_000, 30_000];
  if (crowd <= 12) return [0, 30_000, 90_000];
  return [0, 45_000, 150_000];
}

/** Which rung this person has reached. `crowd` is everybody waiting, them included. */
export function stageOf(peer: WaitingPeer, now: number, crowd: number): number {
  const rungs = ladderFor(crowd);
  const waited = now - peer.joinedAt;
  let stage = 0;
  for (let i = 0; i < rungs.length; i += 1) {
    if (waited >= rungs[i]) stage = i;
  }
  return stage;
}

/**
 * Whether these two may be paired yet.
 *
 * The governing stage is the *more* patient of the two, so one person waiting a
 * long time pulls a newcomer into range rather than both being made to wait.
 *
 * Each rung is checked independently rather than as an exclusive branch, so
 * widening never takes away a match that already qualified.
 */
export function eligible(
  a: WaitingPeer,
  b: WaitingPeer,
  now: number,
  crowd: number,
): boolean {
  if (a.id === b.id) return false;

  // A block outranks every rung of the ladder, including "anyone will do".
  // Checked from both sides so it holds even if one list arrives late.
  const key = pairKey(a.id, b.id);
  if (a.avoid?.includes(key) || b.avoid?.includes(key)) return false;

  const stage = Math.max(stageOf(a, now, crowd), stageOf(b, now, crowd));
  if (stage >= 2) return true;

  const overlap = shared(a, b);
  if (overlap >= 2) return true;
  if (stage >= 1 && overlap >= 1) return true;

  return false;
}

/**
 * Pair everyone who can be paired.
 *
 * Longest-waiting person is served first, and takes the longest-waiting partner
 * available to them. Ties break on id so the result never depends on the order
 * presence happened to hand us the list.
 */
export function computePairs(
  peers: WaitingPeer[],
  now: number,
): Array<[string, string]> {
  const sorted = [...peers].sort(
    (a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1),
  );

  const taken = new Set<string>();
  const pairs: Array<[string, string]> = [];

  for (const a of sorted) {
    if (taken.has(a.id)) continue;
    for (const b of sorted) {
      if (b.id === a.id || taken.has(b.id)) continue;
      if (!eligible(a, b, now, peers.length)) continue;
      taken.add(a.id);
      taken.add(b.id);
      pairs.push(a.id < b.id ? [a.id, b.id] : [b.id, a.id]);
      break;
    }
  }

  return pairs;
}

/** The partner this user has been paired with, or null. */
export function partnerFor(
  userId: string,
  peers: WaitingPeer[],
  now: number,
): string | null {
  for (const [a, b] of computePairs(peers, now)) {
    if (a === userId) return b;
    if (b === userId) return a;
  }
  return null;
}

/**
 * A room name both people derive independently.
 *
 * It is a hash rather than the two ids joined together, so the URL does not
 * hand either person a piece of the other's account id.
 */
export function roomIdFor(userA: string, userB: string): string {
  const [first, second] = userA < userB ? [userA, userB] : [userB, userA];
  return `m${hash(`${first}|${second}`, 0x811c9dc5)}${hash(`${second}|${first}`, 0x01000193)}`;
}

/** FNV-1a. Small, synchronous, and identical in every browser. */
function hash(input: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(7, '0');
}

/** What the person waiting is told we are currently looking for. */
export function searchDescription(peer: WaitingPeer, now: number, crowd: number): string {
  return LADDER[stageOf(peer, now, crowd)];
}
