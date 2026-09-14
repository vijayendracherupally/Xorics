/**
 * Consent, before somebody walks into your room.
 *
 * The lobby has two ways of closing a room and they are not the same thing.
 * The matcher pairs two people who both ran the same rules over the same list -
 * nobody chose anybody, and there is nothing to consent to. But a posted room
 * is readable, and somebody can read yours and walk in. THEY CHOSE YOU AND YOU
 * DID NOT CHOOSE THEM, so that half needs a moment that belongs to you.
 *
 * Everything here is a pure function of the waiting list plus the clock, for
 * the same reason as matching.ts: both browsers have to reach the same answer
 * with no server in the middle, and this file has to be checkable in a second
 * without a microphone, a room or an account.
 *
 * THREE THINGS THIS FILE DELIBERATELY DOES NOT DO.
 *
 * It does not count sessions and it does not report how many times somebody has
 * been reported. The artboard asked for "41 sessions here - nobody has ever
 * reported them" and that line cannot be written honestly: we do not keep a
 * count of anybody's sessions, on purpose, and the reports table is not even
 * live. A safety number that is really a zero dressed up as a record is worse
 * than no number, so what we do not know is printed instead, in the same words
 * the record already uses. See UNKNOWN.
 *
 * It does not say whether you two have sat together before. Until 12 September
 * that was because rooms left nothing behind at all; since then a room leaves a
 * private fact - who with, how long (`sittings` in people.sql) - so this screen
 * COULD know, and simply does not say. It is not listed as unknown either,
 * because it no longer is. Showing it is his call.
 *
 * And it never states our reading of a person as a fact to a stranger. Every
 * notice that crosses this screen is marked a guess whatever `confident` says,
 * because `confident` is about how sure we are, and this is about somebody
 * being handed a sentence about a person they have not met.
 */

import { carried, pairKey, type WaitingPeer } from './matching.ts';

/**
 * How long the room's owner has before it opens by itself.
 *
 * The default is yes. Somebody who posted a room and is sitting in the lobby is
 * already waiting to be pulled into one, and a screen that needed a press to
 * proceed would turn every hesitation into a refusal by accident. So the press
 * is on the way OUT, refusing is the deliberate act, and the screen says out
 * loud that it will open on its own - a countdown nobody is told about would be
 * a trapdoor.
 */
export const AUTO_MS = 12_000;

/**
 * How long the person who walked in waits before deciding nobody is there.
 *
 * MUST stay comfortably above AUTO_MS. If it were shorter, somebody would be
 * told the room closed while the owner's countdown was still running, and then
 * both browsers would go to different places. check-joining.ts pins the gap.
 */
export const GIVE_UP_MS = 20_000;

/** One line of the receipt: what it is, what it says, and whether we made it up. */
export type Fact = {
  label: string;
  text: string;
  /** True when this is our reading rather than their words. Always true for a notice. */
  guess: boolean;
};

/**
 * What we do not know about the person standing at the door.
 *
 * This panel is the honest half of the screen and it is longer than the half
 * that makes claims, which is the correct proportion. Every line is a real
 * consequence of a decision made elsewhere in the product, not a disclaimer.
 */
/*
 * Three lines, and they used to be three paragraphs.
 *
 * Every one of them was true and the panel was still wrong: on the screen where
 * somebody is deciding whether to be alone with a stranger, ninety words of us
 * explaining our own data model is not honesty, it is noise in front of the
 * decision. It also pushed the buttons off the bottom of the screen.
 *
 * What each line has to keep saying is unchanged and check-joining.ts still
 * holds it to that - no report count, nobody is asked who they are, the
 * sentence is all there is. The reasoning belongs here, in the code, not at 12px in
 * front of somebody with twelve seconds.
 */
export const UNKNOWN: readonly string[] = [
  'Whether anybody has ever reported them.',
  // Was "whether the two of you sat together before - rooms leave nothing
  // behind". Since 12 September a room leaves a private fact behind (see
  // `sittings` in people.sql), so that line stopped being true; this one is.
  'Their name, their college, their face — nobody here is asked for any of it.',
  'Anything they did not put in that sentence.',
];

/** Seconds left before the room opens on its own. Never negative. */
export function secondsLeft(askedAt: number, now: number): number {
  return Math.max(0, Math.ceil((askedAt + AUTO_MS - now) / 1000));
}

/** Whether the countdown has run out. Kept separate so the screen never rounds its way into opening early. */
export function expired(askedAt: number, now: number): boolean {
  return now - askedAt >= AUTO_MS;
}

/** Whether the person who walked in should stop waiting. */
export function abandoned(askedAt: number, now: number): boolean {
  return now - askedAt >= GIVE_UP_MS;
}

/** `0:12`. Minutes are there because a bare `12` reads as a score. */
export function clock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

/**
 * The words both sentences lit up.
 *
 * This is the only thing on the screen that connects the two of you, and it is
 * deliberately the same judgement everything else uses: `weigh()` decided which
 * words carried, both people watched it decide while they were talking, and the
 * matcher runs on exactly this. Nothing is inferred that was not already shown
 * to both of them.
 *
 * Ordered as they appear in THEIR sentence, so reading the list reads like
 * reading them rather than like reading yourself.
 */
export function shares(mine: string, theirs: string): string[] {
  const ours = carried(mine);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const word of carried(theirs)) {
    if (!ours.has(word) || seen.has(word)) continue;
    seen.add(word);
    out.push(word);
  }
  return out;
}

/**
 * What we actually have on them, in order of how much it is worth.
 *
 * Their own words are not in here - they are the largest thing on the screen
 * and they are not a receipt about a person, they are the person talking.
 */
export function known(peer: WaitingPeer, now: number): Fact[] {
  const facts: Fact[] = [
    { label: 'THEY POSTED', text: ago(peer.joinedAt, now), guess: false },
  ];

  // At most two. A wall first, because that is the thing somebody is deciding
  // whether they want half an hour of.
  // Number(undefined) is NaN and a comparator that returns NaN silently sorts
  // nothing at all, so the wall would have stayed wherever the reading happened
  // to put it. Coerce to 0/1 rather than trusting the field to be present.
  const notices = [...peer.notices].sort((a, b) => (b.wall ? 1 : 0) - (a.wall ? 1 : 0));
  for (const notice of notices.slice(0, 2)) {
    if (!notice.text.trim()) continue;
    facts.push({ label: 'WHAT WE READ IN IT', text: notice.text, guess: true });
  }

  return facts;
}

/**
 * Whether this room is still open TO YOU.
 *
 * A refusal adds the pair to the owner's `avoid`, which already travels with
 * the waiting list because the matcher needs both sides to agree about blocks.
 * The lobby filters on the same key, so a room somebody has turned you away
 * from genuinely stops existing for you - which is what makes it true to tell
 * you the room closed, rather than merely kind.
 *
 * Checked from BOTH sides, exactly as `eligible()` checks a block, because the
 * two lists converge a moment apart. If only the owner's copy counted, the room
 * would flicker back into your lobby for the second or two before their
 * re-track arrived - and you would have watched a room you were just told had
 * closed sitting there open.
 */
export function stillOpenTo(peer: WaitingPeer, myId: string, myAvoid: string[] = []): boolean {
  const key = pairKey(peer.id, myId);
  return !peer.avoid?.includes(key) && !myAvoid.includes(key);
}

/** The key a refusal writes. Same key a block writes, and that is deliberate. */
export function refusalKey(a: string, b: string): string {
  return pairKey(a, b);
}

/**
 * Whole minutes. A wait with seconds on it is a stopwatch, and nobody standing
 * at somebody's door should be reading a stopwatch.
 */
export function ago(at: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - at) / 60_000);
  if (minutes < 1) return 'JUST NOW';
  if (minutes < 60) return `${minutes} MINUTE${minutes === 1 ? '' : 'S'} AGO`;
  const hours = Math.floor(minutes / 60);
  return `${hours} HOUR${hours === 1 ? '' : 'S'} AGO`;
}
