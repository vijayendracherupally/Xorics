/**
 * Interview write-ups.
 *
 * The second half of the product, and the opposite of everything else in it.
 * Rooms are not recorded, the record is private, the lobby exists only while
 * people stand in it - and write-ups are public, permanent, readable without an
 * account and linkable from outside. That is deliberate: it is also the answer
 * to distribution, because a live room is invisible to anybody who has not
 * already heard of us and a write-up is not.
 *
 * WHY THEY EXIST AT ALL. Every write-up on the internet is Google, Amazon or
 * Meta. Almost nobody interviews there. A final-year student in India sits
 * through a dozen rounds at companies nobody has written a word about, and then
 * walks into each one knowing nothing. That gap is the whole opportunity.
 *
 * THREE RULES, AND THEY ARE THE PRODUCT.
 *
 * 1. WE HAVE NOT CHECKED A WORD OF IT, AND EVERY SINGLE ONE SAYS SO. Not in a
 *    footer, not in a policy - on the write-up, at a size somebody reads. There
 *    is no verified badge and there never will be, because we cannot verify any
 *    of this and a badge would be a lie we then had to maintain. What replaces
 *    verification is context somebody can weigh themselves: when it was posted,
 *    how old that account is, how many others they have written.
 *
 * 2. THE REJECTIONS ARE WORTH MORE THAN THE OFFERS. Almost nobody posts them,
 *    and the person reading in November needs to know what the round actually
 *    looked like rather than who won. So nothing here ranks an offer above a
 *    rejection, nothing sorts by package, and the outcome is never styled as
 *    good news or bad news.
 *
 * 3. NEVER THE USERNAME, NEVER THE COLLEGE. Saying which company asked what can
 *    cost somebody an offer if it is attached to them. The author column exists
 *    so a person can delete their own; nothing ever renders it.
 *
 * Pure, like the rest of the thinking in this product, so the whole shape can be
 * proved without a database - which matters more than usual here, because the
 * table does not exist yet.
 */

/* ---- what one is ---------------------------------------------------------- */

/**
 * How it ended.
 *
 * `null` is a first-class answer and the commonest honest one: plenty of people
 * write this up before they have heard anything. Nothing in the product treats
 * any of these as better than another.
 */
export type Outcome = 'offered' | 'rejected' | 'ghosted' | 'withdrew' | 'waiting';

export const OUTCOMES: Outcome[] = ['offered', 'rejected', 'ghosted', 'withdrew', 'waiting'];

/** How they got in front of the company. */
export type How = 'on-campus' | 'off-campus' | 'referral';

export const HOWS: How[] = ['on-campus', 'off-campus', 'referral'];

export type Round = {
  /** "online", "technical", "design", "HR" - their word for it. */
  what: string;
  /** "90 minutes", "an hour" - their words, never a parsed number. */
  howLong: string;
  /** What actually happened in it. The part anybody is reading for. */
  said: string;
};

export type Writeup = {
  id: string;
  company: string;
  role: string;
  /**
   * Kept as text, never a number.
   *
   * "14 LPA", "6.5 LPA", "not disclosed", "stipend only" are all real answers,
   * and the moment it becomes numeric somebody sorts by it - which is the exact
   * behaviour this product exists to not encourage. It is also, as every screen
   * showing it says, the most-exaggerated number in Indian placements.
   */
  package: string;
  outcome: Outcome | null;
  how: How | null;
  /** Roughly when, in their words: "August 2025". */
  happened: string;
  rounds: Round[];
  /** The one thing they would tell somebody else. The line people come back for. */
  advice: string;
  /** Epoch ms. */
  postedAt: number;
  /** Whole days the account has existed. Coarse on purpose. */
  authorDays: number;
  /** How many they have written, this one included. */
  authorWriteups: number;
};

export const BLANK: Writeup = {
  id: '',
  company: '',
  role: '',
  package: '',
  outcome: null,
  how: null,
  happened: '',
  rounds: [],
  advice: '',
  postedAt: 0,
  authorDays: 0,
  authorWriteups: 0,
};

/* ---- what is still missing ------------------------------------------------ */

/**
 * The fields worth asking about, in the order they are worth asking about.
 *
 * NOT a required-field list. Somebody writing up an interview they sat six
 * months ago genuinely may not remember the package, and a form that insists is
 * a form people abandon. This drives one line on the screen - "still missing:
 * role, package, outcome" - and a question at the END rather than an
 * interruption in the middle.
 */
const WANTED: { key: keyof Writeup; label: string }[] = [
  { key: 'company', label: 'company' },
  { key: 'happened', label: 'when' },
  { key: 'rounds', label: 'the rounds' },
  { key: 'role', label: 'role' },
  { key: 'outcome', label: 'how it ended' },
  { key: 'package', label: 'package' },
  { key: 'advice', label: 'what you would tell somebody' },
];

export function missing(w: Writeup): string[] {
  return WANTED.filter(({ key }) => {
    const value = w[key];
    if (Array.isArray(value)) return value.length === 0;
    return !String(value ?? '').trim();
  }).map(({ label }) => label);
}

/**
 * Enough to be worth publishing.
 *
 * A company and something that actually happened. Everything else can be
 * missing and the screen will say which - a write-up that names a company and
 * one real round is more use to somebody than no write-up, and holding it back
 * for a package figure would lose exactly the posts worth having.
 */
export function enough(w: Writeup): boolean {
  return Boolean(w.company.trim()) && (w.rounds.length > 0 || Boolean(w.advice.trim()));
}

/**
 * The one thing still standing between this and being posted, in their words.
 *
 * `enough` answers yes or no, and a button that is merely dead answers neither.
 * Somebody who has filled in half a form and cannot press the only button on
 * the screen is owed the reason, and the reason is never "all of it" - it is
 * one of exactly two things.
 */
export function shortOf(w: Writeup): string | null {
  if (!w.company.trim()) return 'the company';
  if (w.rounds.length === 0 && !w.advice.trim()) {
    return 'one round, or the one thing you would tell somebody';
  }
  return null;
}

/* ---- reading a package figure --------------------------------------------- */

/**
 * What somebody probably meant by what they typed in the package field.
 *
 * HIS RULE, 9 SEPTEMBER: somebody who types `12` means twelve lakh a year, and
 * expecting them to know to write `12 LPA` is the product asking the person to
 * adapt to it. It should be the other way round.
 *
 * IT IS A SUGGESTION AND NEVER AN EDIT. The screen offers the reading and the
 * person takes it or ignores it, which is the same rule as every other thing
 * this product thinks about somebody - and it matters more here than usual,
 * because this is the number that gets exaggerated in Indian placements and a
 * figure we silently doubled would be the worst thing on the page.
 *
 * IT STAYS TEXT, WHICH IS RULE TWO. "12 LPA" is a string like "not disclosed"
 * and "stipend only" are strings. Reading `12` as `12 LPA` makes it legible; it
 * does not make it a number, because the moment there is a number somebody
 * sorts by it and the rejections sink.
 *
 * IT ONLY SPEAKS WHEN IT IS SURE. A wrong suggestion costs more than a missing
 * one - the same reason `MISHEARD` in `reading.ts` only carries mis-hears
 * actually observed - so anything genuinely ambiguous gets no suggestion at
 * all. A bare `45000` could be a monthly stipend or an annual figure and we do
 * not know which, so we say nothing.
 *
 * Pure and instant, on purpose. It runs on a keystroke in a field somebody is
 * still typing into, it has to work when every key in `.env.local` has run out,
 * and a model would be slower and less certain at exactly the cases that are
 * worth doing at all.
 */
export function readPackage(raw: string): string | null {
  const text = raw
    .trim()
    .toLowerCase()
    .replace(/^(?:₹|rs\.?|inr)\s*/, '')
    .replace(/\s+/g, ' ');
  if (!text) return null;

  const found = /^([0-9][0-9,]*(?:\.[0-9]+)?)\s*(.*)$/.exec(text);
  if (!found) return null;

  const amount = Number(found[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  // Trailing punctuation and filler, so "12 l." and "12 lakhs p.a" both land.
  const unit = found[2].replace(/[.,]/g, '').replace(/\s*(per annum|pa|p a|a year|yearly)$/, '').trim();

  const said = (reading: string) =>
    // Nothing to offer if they have already written what we would have written.
    reading.toLowerCase() === text ? null : reading;

  // Said outright to be monthly. A stipend, nearly always.
  const monthly = /^(k|thousand)?\s*(\/|per |a |p)?\s*(month|mo|m)$/.exec(unit);
  if (monthly) {
    const rupees = monthly[1] ? amount * 1000 : amount;
    return said(`${withCommas(rupees)} a month`);
  }

  if (/^(l|lac|lacs|lakh|lakhs|lpa)$/.test(unit)) return said(`${trimZeros(amount)} LPA`);

  if (unit === '') {
    // A whole annual figure in rupees, written out.
    if (amount >= 100_000) return said(`${trimZeros(amount / 100_000)} LPA`);
    // A bare number in the range people actually say out loud.
    if (amount >= 0.5 && amount <= 100) return said(`${trimZeros(amount)} LPA`);
  }

  // Everything else is genuinely ambiguous and gets no guess. `45000` on its
  // own is a monthly stipend as often as it is anything else.
  return null;
}

/** 12.50 -> "12.5", 12.0 -> "12". Their figure, not our rounding. */
function trimZeros(n: number): string {
  return String(Number(n.toFixed(2)));
}

/** 12000 -> "12,000", in the grouping this audience reads. */
function withCommas(n: number): string {
  return n.toLocaleString('en-IN');
}

/* ---- what we actually know about it --------------------------------------- */

/**
 * Everything we can honestly say about a write-up, none of it verification.
 *
 * Every line is something we observed rather than something anybody told us,
 * which is exactly why it is worth showing. Somebody weighs it themselves; we
 * do not weigh it for them, and there is no score anywhere in the returned
 * strings.
 */
export function known(w: Writeup, now: number): string[] {
  const out: string[] = [];

  const days = Math.max(0, Math.floor((now - w.postedAt) / (24 * 60 * 60 * 1000)));
  out.push(
    days === 0 ? 'posted today' : days === 1 ? 'posted yesterday' : `posted ${days} days ago`,
  );

  out.push(
    w.authorDays < 1
      ? 'the account was made today'
      : w.authorDays < 31
        ? `the account was made ${w.authorDays} days ago`
        : w.authorDays < 365
          ? `the account was made ${Math.round(w.authorDays / 30)} months ago`
          : `the account was made ${Math.floor(w.authorDays / 365)} year${w.authorDays >= 730 ? 's' : ''} ago`,
  );

  out.push(
    w.authorWriteups <= 1
      ? 'their only write-up'
      : `${w.authorWriteups - 1} other write-up${w.authorWriteups === 2 ? '' : 's'} from the same account`,
  );

  return out;
}

/**
 * The line that goes on every one of them, in these words.
 *
 * Not a footer, not a policy, not a tooltip. It is the second thing on the
 * screen after the company name, because a reader deciding how much to trust
 * something needs to know before they read it rather than after.
 */
export const UNCHECKED =
  'We have not checked a word of this, or that it happened at all.';

/**
 * And the one about the number everybody looks at first.
 *
 * It is on every screen that shows a package, and it is not hedged. Overstating
 * the figure is close to universal in Indian placements, and a product that
 * displays it without saying so is participating.
 */
export const PACKAGE_WARNING =
  'Package figures are the most-exaggerated number in Indian placements.';

/* ---- reading a list of them ----------------------------------------------- */

/**
 * Newest first, and nothing else.
 *
 * Deliberately not by package, not by outcome, not by anything that could be
 * read as a ranking. A list that put the offers at the top would quietly bury
 * the rejections, which are the ones almost nobody posts and the ones a person
 * walking into that round in November actually needs.
 */
export function newestFirst(all: Writeup[]): Writeup[] {
  return [...all].sort((a, b) => b.postedAt - a.postedAt || (a.id < b.id ? -1 : 1));
}

/**
 * Find, by whatever somebody typed.
 *
 * Company first, because that is what anybody is looking for; then the rounds
 * and the advice, because "graph problem dressed up as a grid" is exactly the
 * sort of thing somebody searches for the night before and would never find in
 * a company name.
 */
export function matching(all: Writeup[], query: string): Writeup[] {
  const q = query.trim().toLowerCase();
  if (!q) return all;
  const words = q.split(/\s+/).filter(Boolean);

  return all.filter((w) => {
    const hay = [
      w.company,
      w.role,
      w.happened,
      w.how ?? '',
      w.advice,
      ...w.rounds.flatMap((r) => [r.what, r.said]),
    ]
      .join(' ')
      .toLowerCase();
    return words.every((word) => hay.includes(word));
  });
}

/** How many distinct companies are in a list, for the one honest headline number. */
export function companies(all: Writeup[]): number {
  return new Set(all.map((w) => w.company.trim().toLowerCase()).filter(Boolean)).size;
}

/* ---- saying it back ------------------------------------------------------- */

/** The header line: role, package, rounds, outcome - whichever of them exist. */
export function summary(w: Writeup): string[] {
  const bits: string[] = [];
  if (w.role.trim()) bits.push(w.role.trim());
  // A bare number ("12") says nothing on its own in a one-line summary - twelve
  // what? The write-up itself shows it under PACKAGE, where it reads; here it
  // is left out rather than guessed into "12 LPA" (readPackage only proposes).
  const pay = w.package.trim();
  if (pay && !/^[₹\s]*[0-9][0-9,.]*$/.test(pay)) bits.push(pay);
  if (w.rounds.length) {
    bits.push(`${w.rounds.length} round${w.rounds.length === 1 ? '' : 's'}`);
  }
  if (w.outcome) bits.push(w.outcome);
  return bits;
}

/* ---- in a search result ---------------------------------------------------- */

/** Where a search engine cuts a description off. */
export const SHARE_LENGTH = 160;

/**
 * How one reads in a search result, a link preview or an assistant's answer
 * (19 September: until then every write-up was titled "Write-ups" and its HTML
 * was empty). The title is the thing somebody searches for the night before -
 * the company and the role. The description leads with the shape of it and
 * says, before a word of theirs, that it is one person's account and unchecked:
 * rule one, carried into the snippet.
 *
 * NEVER THE PACKAGE. The most-exaggerated number in Indian placements does not
 * go into a line a search engine shows without the warning beside it. And
 * nothing here knows who wrote it, because a Writeup does not.
 */
export function shareOf(w: Writeup): { title: string; description: string } {
  const company = w.company.trim();
  const role = w.role.trim();
  const title = role ? `${company} — ${role} interview write-up — Xorics` : `${company} interview write-up — Xorics`;

  const lead: string[] = [];
  if (w.rounds.length) lead.push(`${w.rounds.length} round${w.rounds.length === 1 ? '' : 's'}`);
  if (w.outcome) lead.push(w.outcome);
  const head = lead.length
    ? `${lead.join(', ')} — told by someone who sat it, unchecked.`
    : 'Told by someone who sat it, unchecked.';
  const body = (w.rounds.find((r) => r.said.trim())?.said ?? w.advice).replace(/\s+/g, ' ').trim();
  return { title, description: clip(body ? `${head} ${body}` : head, SHARE_LENGTH) };
}

/** At most `max` characters, cut at a word and marked as cut. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = text.slice(0, max - 1);
  const at = room.lastIndexOf(' ');
  return `${(at > max / 2 ? room.slice(0, at) : room).replace(/[\s,;:.—-]+$/, '')}…`;
}
