/**
 * What the room knows about itself.
 *
 * Pure, and it has to be, because the room is the one place in this product
 * where nothing can be sent anywhere to be worked out. Audio and text go
 * straight between the two browsers; we never hear a word of it and we never
 * will. So everything the room says about what is happening inside it - who has
 * been talking, whether it has gone quiet, what might be worth asking next - is
 * computed here, on the machine, out of numbers the browser already has.
 *
 * THAT CONSTRAINT IS THE FEATURE. "Nothing said in a room ever leaves" is only
 * a real promise if the room is built so that it could not leave. A version of
 * this that posted the last minute of conversation somewhere to get a better
 * suggested question would be a better suggestion and a worse product.
 *
 * NOTHING IN HERE IS A SCORE. The talking share is the one number the product
 * shows about somebody and it exists because most people genuinely do not know
 * theirs. It is never compared to anybody, never stored, never put on a record,
 * and the screen says out loud that there is no right number.
 */

import type { Brief } from './brief.ts';

/* ---- who has been talking ----------------------------------------------- */

/**
 * A running tally of how long each side has had the floor.
 *
 * Seconds of audio above the floor, counted on this machine from both streams.
 * It dies with the room like everything else in here.
 */
export type Floor = { mine: number; theirs: number };

export const SILENT: Floor = { mine: 0, theirs: 0 };

/**
 * Below this a stream is room tone rather than a person.
 *
 * The same figure `listen.ts` uses to decide a microphone is sitting in an empty
 * room, and for the same reason: it is the level at which a laptop microphone
 * picks up a fan and a street, measured rather than guessed.
 */
export const SILENCE_FLOOR = 0.012;

/**
 * How long since either of them made a sound before the room says so.
 *
 * A minute. Long enough that an ordinary pause - somebody reading a problem,
 * somebody thinking - never trips it, and short enough that two strangers who
 * have both frozen are not left in it for five minutes each waiting for the
 * other one to be the brave one.
 */
export const QUIET_AFTER_MS = 60_000;

/**
 * The share of the talking, as a percentage, or null when there is not yet
 * enough to say anything honest about.
 *
 * Twenty seconds of audio between them. Before that the number swings wildly on
 * a cough and putting it on screen would be the product making something up
 * with a percent sign after it.
 */
export const ENOUGH_TO_SHARE_S = 20;

export function share(floor: Floor): { mine: number; theirs: number } | null {
  const total = floor.mine + floor.theirs;
  if (total < ENOUGH_TO_SHARE_S) return null;
  const mine = Math.round((floor.mine / total) * 100);
  return { mine, theirs: 100 - mine };
}

/**
 * What the room says about the split, if anything.
 *
 * It is allowed to point at one thing and only one: somebody who came here to be
 * made to explain something, and has said almost nothing, is not getting what
 * they came for. That is the product's own stated purpose, checked against a
 * measurement, and it is worth saying. Everything else - who "should" talk more,
 * whether a number is good - is not ours to have an opinion about, and the
 * screen says there is no right number.
 */
export function aboutShare(mine: number, cameToExplain: boolean): string {
  if (cameToExplain && mine < 35) {
    return 'you came here to be made to explain something, and that is not much of you';
  }
  return '';
}

/* ---- what to say when nobody is saying anything -------------------------- */

/**
 * Something worth saying, when neither of them can think of anything.
 *
 * A written bank, not a model. Nothing said inside a room reaches us, so there
 * is nothing to send anywhere and nothing that could make these responsive to
 * the conversation - and that is the correct trade. What they can be keyed on is
 * what each person said BEFORE the room, which we did read and which they both
 * agreed to.
 *
 * Every one of them is a sentence somebody could actually say out loud to a
 * stranger at one in the morning. Nothing that reads like a facilitator, nothing
 * that reads like a prompt card, and nothing that makes either of them sound
 * like they are running a meeting.
 */
export type Opener = {
  /** Who it is for: somebody here to understand, somebody here to explain, either. */
  for: 'understand' | 'explain' | 'either';
  text: string;
};

export const OPENERS: Opener[] = [
  { for: 'understand', text: 'Can you say the whole thing again, slower, from the start?' },
  { for: 'understand', text: 'How did you picture it when it finally clicked?' },
  { for: 'understand', text: 'What was the wrong way you were thinking about it before?' },
  { for: 'understand', text: 'Where exactly did it stop making sense for you?' },
  { for: 'understand', text: 'What would have made it land, a week ago?' },
  { for: 'explain', text: 'Tell me the bit that stopped making sense, exactly where it stopped.' },
  { for: 'explain', text: 'Say back to me what you think I just said.' },
  { for: 'explain', text: 'What did you try before you got stuck?' },
  { for: 'explain', text: 'What do you think the answer is, even as a guess?' },
  { for: 'either', text: 'What are we actually storing here, in one sentence?' },
  { for: 'either', text: 'Can we do the smallest possible case out loud together?' },
  { for: 'either', text: 'What would break if we did it the other way?' },
  // The one nobody ever says, and the reason it is in the bank at all: somebody
  // has to be allowed to admit this, and it is much easier when the screen has
  // already said it for them.
  { for: 'either', text: 'I have gone blank. Give me twenty seconds.' },
];

/**
 * Pick one, avoiding anything already offered this session.
 *
 * `seed` is whatever the caller has that changes between presses. Deterministic
 * on purpose so a screen re-rendering does not shuffle the line somebody is
 * halfway through reading.
 */
export function opener(
  want: 'understand' | 'explain' | 'either',
  used: string[],
  seed: number,
): string {
  const fits = OPENERS.filter((o) => o.for === want || o.for === 'either');
  const fresh = fits.filter((o) => !used.includes(o.text));
  const pool = fresh.length ? fresh : fits;
  return pool[Math.abs(Math.trunc(seed)) % pool.length].text;
}

/* ---- the clock ---------------------------------------------------------- */

/**
 * How long a room is nominally for.
 *
 * Half an hour, and it is what the product promises: "half an hour of hearing
 * how somebody else went at the same thing". It is a shape for the session, not
 * a limit on anybody - nothing is cut off when it passes, and `TimeUp` says so.
 * The rule that there is no limit on how long somebody may talk is about the
 * intake microphone, which costs money by the minute. This costs nothing.
 */
export const ROOM_MS = 30 * 60 * 1000;

/**
 * What another fifteen means.
 *
 * Fifteen rather than another thirty, because the second half hour is where
 * these things quietly stop being the thing somebody signed up for and start
 * being a chat. Both of them have to ask for it.
 */
export const MORE_MS = 15 * 60 * 1000;

export function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** "Sixty-four seconds of nothing" reads better than "64s". */
export function inWords(seconds: number): string {
  const n = Math.max(0, Math.round(seconds));
  const ones = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
    'seventeen', 'eighteen', 'nineteen',
  ];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty'];

  if (n < 20) return ones[n];
  if (n < 60) {
    const t = tens[Math.floor(n / 10)];
    const r = n % 10;
    return r ? `${t}-${ones[r]}` : t;
  }
  if (n < 120) return n === 60 ? 'sixty' : `sixty-${inWords(n - 60)}`;
  return `${Math.floor(n / 60)} minutes`;
}

/* ---- what each of them came in with -------------------------------------- */

/**
 * The one line each person carries into the room.
 *
 * Both sides read it before the room from what they said and agreed to, and they
 * swap it over the same data channel the notes use - so it never touches a
 * server either. It is what makes the room a meeting between two specific people
 * rather than two strangers on a call, and it is the only thing either of them
 * knows about the other.
 */
export type Carried = {
  /** What they are blocked on, in the words they let stand. */
  wall: string;
  /** What they said they wanted out of it, when they said. */
  want: 'understand' | 'explain' | 'either';
  /** What they are asking - their card's first title. Empty with no reading. */
  ask: string;
  /**
   * The problem as they let it stand on the read-back (brief.ts), so whoever
   * sits with them can start on it before a word is said. 19 September.
   */
  brief: Brief | null;
};

export const NOTHING_CARRIED: Carried = { wall: '', want: 'either', ask: '', brief: null };

/**
 * Read out of a `Notice[]` without needing the whole reading library.
 *
 * Kept here rather than in `reading.ts` because it is about what a ROOM shows,
 * and the room is allowed to know only these two things about somebody.
 */
export function carriedFrom(
  notices: { text: string; wall?: boolean }[] | undefined,
  also: { asks?: string[]; brief?: Brief | null } = {},
): Carried {
  const ask = also.asks?.find((a) => a.trim())?.trim() ?? '';
  const brief = also.brief ?? null;
  if (!notices || notices.length === 0) return { ...NOTHING_CARRIED, ask, brief };
  const wall = notices.find((n) => n.wall)?.text ?? '';

  // What they want out of it, if any of the notices said so. Deliberately
  // crude: two answers and a shrug, because a room only has to decide which
  // half of the opener bank to reach into.
  const all = notices.map((n) => n.text.toLowerCase()).join(' ');
  const explain = /\bexplain|say it out loud|articulate|put it into words\b/.test(all);
  const understand = /\bunderstand|click|get why|make sense|intuition\b/.test(all);

  return {
    wall,
    want: explain && !understand ? 'explain' : understand && !explain ? 'understand' : 'either',
    ask,
    brief,
  };
}
