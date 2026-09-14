/**
 * The ledger. Everything we think we know about somebody, and where it came from.
 *
 * This is the only durable thing in the product. Rooms are not recorded, the
 * lobby exists only while people stand in it, and what somebody says at intake
 * dies with the tab. What survives is a short list of things we believe about a
 * person, each one carrying its own receipt.
 *
 * THREE RULES, AND THEY ARE THE WHOLE DESIGN.
 *
 * 1. NOTHING IS HERE WITHOUT ITS SOURCE. A belief that cannot say where it came
 *    from is a rumour. Every entry knows whether the person said it, whether we
 *    guessed it and they let it stand, or whether somebody they sat with
 *    thought so afterwards - and the screen says which, in those words.
 *
 * 2. IT FADES ON ITS OWN. Confidence is not stored, it is computed from age and
 *    from how many separate times we have seen the same thing. A belief formed
 *    once, a month ago, from one sentence, is nearly gone by now and should be:
 *    people change, and a product that remembers a bad week forever is worse
 *    than one that forgets. The screen renders that decay literally - the
 *    fainter and smaller a line is, the less we are claiming.
 *
 * 3. WRONG MEANS GONE. Marking something wrong deletes it. It is not
 *    down-weighted, not kept for the model, not argued with. If somebody has to
 *    fight their own record, the record is not theirs.
 *
 * Kept in this browser for now. The shape is deliberately a plain serialisable
 * list so it can move behind a table without anything above it changing - see
 * `supabase/schema.sql`, which is where it goes when there is a reason for it
 * to follow somebody between devices.
 *
 * THIS HALF IS PURE. No React, no storage, no browser - so `check-ledger.ts` can
 * run it in a second, AND so a route handler can reason about a record without
 * dragging `useSyncExternalStore` into a server bundle, which is a real build
 * error rather than a matter of taste. Where it is kept and how a component
 * watches it live next door in `use-ledger.ts`.
 */

/** How we came to think a thing. Shown on the record, in the person's terms. */
export type Source =
  /** They said it themselves, at intake. */
  | 'said'
  /** We noticed it, showed them, and they let it stand. */
  | 'agreed'
  /** Somebody they sat with thought so afterwards. Their read, not ours. */
  | 'partner'
  /** They told us when they signed up. */
  | 'signup';

export type Belief = {
  /** Stable across reinforcement, derived from the text. */
  id: string;
  /** The noticing itself. Never a verdict - see `reading.ts` and `reader.ts`. */
  text: string;
  source: Source;
  /** Epoch ms, first time we thought it. */
  first: number;
  /** Epoch ms, last time something confirmed it. */
  last: number;
  /** How many separate occasions have pointed at it. */
  times: number;
  /** Whether it was a guess when it was made. Guesses start lower and fade faster. */
  confident: boolean;
  /**
   * The person's own words, on the occasions we have them. Never a paraphrase:
   * `reader.quoted` checks every one of these against the transcript it came
   * from and drops anything that is not literally in there.
   *
   * This is rule one taken as far as it goes. "We noticed it three times and
   * you let it stand" is a receipt somebody has to take on trust. Three dates
   * and three of their own sentences is a receipt they can argue with, and
   * arguing with it is the entire point - it is how they find the one that is
   * wrong. It is also what makes the assessment invite evidence rather than an
   * assertion.
   *
   * Optional, because records written before this existed do not have it and a
   * belief without its words is still a belief with its source.
   */
  said?: Quote[];
};

export type Quote = {
  /** Their words, exactly. */
  text: string;
  /** When they said it. */
  at: number;
  /** What they were working on, if they named it themselves. Never assigned. */
  about?: string;
};

/**
 * How many of somebody's own sentences we keep against one belief.
 *
 * Three, because three dated occasions is the point at which a coincidence
 * stops being one, and because a record is meant to be readable in a glance
 * rather than to be a transcript. The oldest goes when a fourth arrives - the
 * recent ones are the ones that still describe this person.
 */
export const QUOTES_KEPT = 3;

export type Ledger = {
  beliefs: Belief[];
  /** How many times somebody has actually posted a doubt. */
  sessions: number;
  /** Epoch ms of the first thing we ever wrote down. */
  since: number;
  /**
   * Fingerprints of beliefs this person has deleted.
   *
   * Rule three needs help the moment a record exists in two places. Delete a
   * line on a laptop and the phone still holding a copy pushes it back the next
   * time it is opened - the person deleted it and watched it return, which is
   * worse than never having offered the delete. So a deletion has to be a fact
   * that travels rather than an absence.
   *
   * FINGERPRINTS, NEVER THE ID. Ids are slugs of the sentence, so a list of
   * them would be a readable list of exactly the lines somebody asked us to
   * forget. See `fingerprintOf` for what that is worth and what it is not.
   *
   * Optional, like `said`: records written before this existed do not have it.
   */
  forgotten?: string[];
  /**
   * Epoch ms of the last DELETE ALL OF IT.
   *
   * Same problem as `forgotten`, larger blast radius - a second device holding
   * the old record would restore all of it. A wipe travels as a timestamp, and
   * a device seeing one newer than it knows about drops what it has.
   */
  wipedAt?: number;
};

export const EMPTY: Ledger = { beliefs: [], sessions: 0, since: 0 };

/**
 * How many deletions we keep the fingerprints of.
 *
 * Bounded because the list only ever grows, and unbounded growth in the one
 * durable thing is how a record becomes a liability. The oldest fall off, which
 * means a belief deleted long ago could in principle return from a device that
 * has been offline since - and that is the right way round to fail, because the
 * alternative is keeping every deletion forever.
 */
export const FORGOTTEN_KEPT = 300;

/* ---- how a belief decays ------------------------------------------------ */

/**
 * How long until a single observation is worth half what it was.
 *
 * Three weeks is a guess, and it is the right kind of guess: long enough that a
 * belief survives somebody taking a week off, short enough that being wrong
 * about a person costs weeks rather than months. It is the number to tune first
 * when there is any real data to tune it against.
 */
export const HALF_LIFE_MS = 21 * 24 * 60 * 60 * 1000;

/**
 * What we would still claim for this, from 0 to 1.
 *
 * Age halves it. Repetition raises it, with diminishing returns - the second
 * time we notice something is worth far more than the ninth. A guess never
 * starts as high as something somebody said outright.
 */
export function weightOf(belief: Belief, now: number): number {
  const age = Math.max(0, now - belief.last);
  const fade = Math.pow(0.5, age / HALF_LIFE_MS);

  // Diminishing returns, capped: 1 → 0.55, 2 → 0.72, 4 → 0.86, 9 → 1.
  const repetition = Math.min(1, 0.55 + 0.45 * (Math.log(belief.times) / Math.log(9)));
  const base = belief.confident ? 1 : 0.72;

  return Math.max(0, Math.min(1, fade * repetition * base));
}

/**
 * Whether we would act on this without asking first.
 *
 * Below the line a belief is still shown - it is theirs and they should see
 * everything we hold - but it does not steer anything on its own.
 */
export const ACT_ABOVE = 0.45;

export function actsOn(belief: Belief, now: number): boolean {
  return weightOf(belief, now) >= ACT_ABOVE;
}

/* ---- writing it down ---------------------------------------------------- */

/**
 * Same noticing, however it was punctuated.
 *
 * Exported because the debrief has to answer "is this new, or is this the third
 * time" BEFORE anything is written down, and it has to get the same answer
 * `note` will get a moment later. Two spellings of that rule would drift.
 */
export function idFor(text: string): string {
  return text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

/**
 * Note something, or strengthen it if we already thought it.
 *
 * Deliberately not a blind append. The same noticing arriving a fourth time is
 * the single most useful signal in here - it is the difference between a guess
 * from one sentence and a pattern - and it is lost entirely if every session
 * writes a new row.
 */
export function note(
  ledger: Ledger,
  entry: { text: string; source: Source; confident: boolean; quote?: Quote },
  now: number,
): Ledger {
  const text = entry.text.trim();
  if (!text) return ledger;

  const id = idFor(text);
  if (!id) return ledger;

  const quote = entry.quote?.text.trim() ? entry.quote : undefined;

  const existing = ledger.beliefs.find((b) => b.id === id);
  if (existing) {
    return {
      ...ledger,
      beliefs: ledger.beliefs.map((b) =>
        b.id === id
          ? {
              ...b,
              last: now,
              times: b.times + 1,
              // Seeing it again from a firmer source firms it up; never the reverse.
              confident: b.confident || entry.confident,
              source: b.source === 'said' ? b.source : entry.source,
              said: withQuote(b.said, quote),
            }
          : b,
      ),
      since: ledger.since || now,
    };
  }

  return {
    ...ledger,
    beliefs: [
      ...ledger.beliefs,
      {
        id,
        text,
        source: entry.source,
        first: now,
        last: now,
        times: 1,
        confident: entry.confident,
        said: withQuote(undefined, quote),
      },
    ],
    since: ledger.since || now,
  };
}

/**
 * Add one of somebody's sentences, keeping the newest few.
 *
 * The same sentence twice is one occasion of saying it, not two - somebody
 * going back and forth on `/understood` and agreeing again must not make their
 * own record look like they said the same thing three times.
 */
function withQuote(existing: Quote[] | undefined, quote: Quote | undefined): Quote[] | undefined {
  if (!quote) return existing;
  const kept = (existing ?? []).filter((q) => q.text.trim() !== quote.text.trim());
  return [...kept, quote].slice(-QUOTES_KEPT);
}

/**
 * A value that can be compared and must never be read.
 *
 * Two rounds of FNV-1a, written out longhand because it has to give the same
 * answer in a browser, in node and in a test, and the browser has no
 * synchronous hash at all. `forget` is called straight out of a click on the
 * record, so
 * an async digest would mean either a slower delete or a delete that is not
 * final until a promise settles - and neither is acceptable for the button that
 * carries rule three.
 *
 * BE STRAIGHT ABOUT WHAT THIS IS WORTH. It makes the text unreadable, not
 * unrecoverable: somebody holding the table and a list of candidate sentences
 * could hash them and look for matches. It is the honest floor for a value we
 * must be able to compare and must never keep in words, and it is an enormous
 * improvement on storing the id, which is the sentence with the spaces taken
 * out.
 */
export function fingerprintOf(id: string): string {
  return fnv(id, 0x811c9dc5) + fnv(id, 0x7fffffff);
}

/** FNV-1a, 32 bits, in `Math.imul` because BigInt is above this project's target. */
function fnv(input: string, seed: number): string {
  let hash = seed;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Wrong means gone. Not down-weighted, not kept, not argued with.
 *
 * The fingerprint stays so that another device holding a copy cannot push it
 * back up. That is the deletion travelling, not the belief surviving - what is
 * kept cannot be read, and nothing in the product ever looks at this list
 * except the merge, which uses it to refuse.
 */
export function forget(ledger: Ledger, id: string): Ledger {
  const mark = fingerprintOf(id);
  const forgotten = [...(ledger.forgotten ?? []).filter((f) => f !== mark), mark];
  return {
    ...ledger,
    beliefs: ledger.beliefs.filter((b) => b.id !== id),
    forgotten: forgotten.slice(-FORGOTTEN_KEPT),
  };
}

/**
 * Whether a line is ours to be argued with, or theirs to stand.
 *
 * His rule, 9 September: whatever the person says should just stand, and
 * anything WE assumed should be correctable rather than only deletable.
 *
 * So the two sources that are not the person's own word are the two that can be
 * rewritten. `said` and `signup` are things they told us; a product that let
 * itself edit those would be doing the one thing this record exists to prevent.
 * The way out of one of those is still the same as it ever was - WRONG?, and it
 * is gone.
 */
export function correctable(belief: Belief): boolean {
  return belief.source === 'agreed' || belief.source === 'partner';
}

/**
 * Their sentence in place of ours.
 *
 * Deleting was the only answer this record had, and it is the wrong one most of
 * the time: a noticing is usually not wrong so much as slightly beside the
 * point, and somebody whose only option is to erase it either erases something
 * half true or leaves something half wrong standing. Neither is a record they
 * would recognise as theirs.
 *
 * WHAT A CORRECTION DOES, AND WHY EACH PART OF IT:
 *
 *  - OUR LINE GOES, and it goes the way rule three says - deleted, with its
 *    fingerprint kept, so the laptop still holding our version cannot put it
 *    back the next time it is opened. A correction that syncs away is worse
 *    than no correction, because they watched it happen.
 *  - THE NEW LINE IS `said`, ONCE, TODAY. They wrote it, so the source is
 *    theirs and the receipt reads that way. `times` starts at one whatever ours
 *    stood at: the number of occasions WE noticed OUR sentence is not evidence
 *    for THEIRS, and inflating it would make the product more confident because
 *    somebody disagreed with it.
 *  - THE QUOTES DO NOT COME ACROSS. They are the person's own sentences and
 *    they were verified, so this is not about trusting them - it is that they
 *    were gathered as the evidence for our wording, and hanging three-week-old
 *    sentences under a line dated today whose receipt says "you said so once"
 *    puts two contradictory claims on one row. The person keeps their line; we
 *    stop keeping our working for a claim that is no longer ours.
 *  - A LINE THEY HAVE JUST WRITTEN IS NOT A LINE THEY DELETED. If the corrected
 *    text happens to be something erased before, the old fingerprint is lifted,
 *    or `merge` would quietly take it away again on the next sign-in.
 *
 * Refuses rather than throws: an empty field is not a correction (deleting has
 * its own button and should stay a deliberate press), and neither is retyping
 * the same sentence.
 */
export function correct(ledger: Ledger, id: string, text: string, now: number): Ledger {
  const belief = ledger.beliefs.find((b) => b.id === id);
  if (!belief || !correctable(belief)) return ledger;

  const next = text.trim();
  if (!next || next === belief.text.trim()) return ledger;

  const mark = idFor(next);
  if (!mark) return ledger;

  // Ours goes, deletion and all. Then the new line's own fingerprint is lifted
  // - which in the case where only the punctuation changed is the very mark
  // `forget` just wrote, so both paths land in the same place.
  const dropped = forget(ledger, id);
  const cleared = {
    ...dropped,
    forgotten: (dropped.forgotten ?? []).filter((f) => f !== fingerprintOf(mark)),
  };

  return note(cleared, { text: next, source: 'said', confident: true }, now);
}

/**
 * Two copies of one person's record into one.
 *
 * Pure, and it has to be: it decides what somebody's own record says after
 * their phone and their laptop disagree, and that is not a thing to work out
 * inside a network callback.
 *
 * THE RULES DECIDE EVERY CASE HERE, which is why there is no cleverness in it.
 *
 *  - A deletion on either side wins, always. Rule three.
 *  - A wipe newer than the other side's knowledge throws that side away whole.
 *  - `times` takes the larger, never the sum. Syncing twice is not evidence,
 *    and inflating it would make the record more confident for no reason -
 *    which is the one failure the product cannot have. Same for `sessions`.
 *  - `confident` takes the weaker. A guess recorded as a guess anywhere stays
 *    a guess; humility does not lose a merge.
 *  - Everything else takes the wider truth: earliest `first`, latest `last`,
 *    the union of what they actually said.
 */
export function merge(mine: Ledger, theirs: Ledger): Ledger {
  const myWipe = mine.wipedAt ?? 0;
  const theirWipe = theirs.wipedAt ?? 0;

  // Somebody pressed DELETE ALL OF IT somewhere else, after anything this copy
  // knows about. It means it.
  if (theirWipe > myWipe) return { ...theirs, wipedAt: theirWipe };
  if (myWipe > theirWipe) return { ...mine, wipedAt: myWipe };

  const forgotten = [...new Set([...(mine.forgotten ?? []), ...(theirs.forgotten ?? [])])].slice(
    -FORGOTTEN_KEPT,
  );
  const gone = new Set(forgotten);

  const beliefs = new Map<string, Belief>();
  for (const belief of [...mine.beliefs, ...theirs.beliefs]) {
    if (gone.has(fingerprintOf(belief.id))) continue;
    const already = beliefs.get(belief.id);
    beliefs.set(belief.id, already ? both(already, belief) : belief);
  }

  const sinces = [mine.since, theirs.since].filter((s) => s > 0);

  return {
    beliefs: [...beliefs.values()],
    sessions: Math.max(mine.sessions, theirs.sessions),
    since: sinces.length ? Math.min(...sinces) : 0,
    forgotten,
    wipedAt: myWipe,
  };
}

/** One belief held in two places. See the rules on `merge`. */
function both(a: Belief, b: Belief): Belief {
  const older = a.first <= b.first ? a : b;
  const quotes = [...(a.said ?? []), ...(b.said ?? [])];
  const kept: Quote[] = [];
  for (const quote of quotes.sort((x, y) => x.at - y.at)) {
    if (kept.some((q) => q.text.trim() === quote.text.trim())) continue;
    kept.push(quote);
  }

  return {
    ...older,
    first: Math.min(a.first, b.first),
    last: Math.max(a.last, b.last),
    // The larger, never the sum - see the note on merge.
    times: Math.max(a.times, b.times),
    // A guess anywhere stays a guess.
    confident: a.confident && b.confident,
    // The source that was there first, because that is when the belief formed.
    source: older.source,
    said: kept.length ? kept.slice(-QUOTES_KEPT) : undefined,
  };
}

export function forgetText(ledger: Ledger, text: string): Ledger {
  return forget(ledger, idFor(text));
}

/**
 * What DELETE ALL OF IT leaves behind, which is not a record.
 *
 * Empty, and stamped. The stamp is the only thing that can tell another device
 * still holding the old copy not to put it back, so an erase that left nothing
 * at all is an erase that gets quietly undone the next time somebody opens
 * their phone.
 */
export function wiped(now: number): Ledger {
  return { ...EMPTY, wipedAt: now };
}

/** Somebody posted a doubt. The only thing we count. */
export function countSession(ledger: Ledger, now: number): Ledger {
  return { ...ledger, sessions: ledger.sessions + 1, since: ledger.since || now };
}

/** Heaviest first, so the strongest claim is the one at the top. */
export function ordered(ledger: Ledger, now: number): Belief[] {
  return [...ledger.beliefs].sort(
    (a, b) => weightOf(b, now) - weightOf(a, now) || b.last - a.last || (a.id < b.id ? -1 : 1),
  );
}

/* ---- what the record says about where each line came from --------------- */

export function receipt(belief: Belief, now: number): string {
  const days = Math.floor((now - belief.last) / (24 * 60 * 60 * 1000));
  const when =
    days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} day${days === 1 ? '' : 's'} ago`;

  const how =
    belief.source === 'said'
      ? belief.times > 1
        ? `you have said so ${belief.times} times`
        : 'you said so once'
      : belief.source === 'agreed'
        ? belief.times > 1
          ? `we noticed it ${belief.times} times and you let it stand`
          : 'we noticed it once and you let it stand'
        : belief.source === 'partner'
          ? 'somebody you sat with thought so — their read, not ours'
          : 'you told us at signup';

  return `${when}|${how}`;
}
