/**
 * What may be put in front of people who did not choose to read it.
 *
 * His rule, 14 September 2026: write-ups can be read by anyone and written by
 * anyone, so if we do not check what goes up and whether it belongs there, "we
 * are giving up our user". And he was right that it had been missed: until
 * today the abuse screen ran on a doubt and on a kept thread, and on nothing
 * else - not on the only PUBLIC thing in the product, not on the notes two
 * strangers pass each other inside a room, and not on anything arriving from
 * the other end of a channel, where a hand-made client can send whatever it
 * likes past the screen its own page would have run.
 *
 * THREE LAYERS, because each one covers what the one above cannot:
 *
 *  1. THIS FILE, in the writer's browser - instant, on every keystroke, and it
 *     shows the exact word so a mis-hear can be corrected. The floor.
 *  2. `supabase/moderation.sql` - the same floor enforced by the table, so a
 *     request built by hand cannot skip it. `check-moderation-sql.ts` runs it on
 *     real Postgres and proves it agrees with this file.
 *  3. People and us. A reader can report a write-up; three different accounts
 *     take it down until we have looked at it, and nothing is ever deleted by a
 *     report - his rule that a report is an opinion and WE judge.
 *
 * And a fourth that is not a gate: when a model key exists, the extraction also
 * reads for things no word list can see - a real person named, a college, an
 * insult in plain words, text that is not an interview at all. Those come back
 * as CONCERNS the writer sees and decides on; a model guess is never a wall,
 * the same rule as everything else this product thinks about somebody.
 *
 * STRICTER THAN A DOUBT, deliberately. A doubt goes to one stranger who chose
 * to open Rooms, and a swear word inside a real question is a warning there. A
 * write-up is public, linkable and permanent, so any flagged word keeps it
 * down until it is changed - with the word shown, because we may have
 * misheard. Frustration at a question ("the second one was stupid") is still
 * not a flag at all; `screen()` only counts the mild words when they are
 * pointed at a person.
 *
 * Pure, and imports only pure files with `.ts` on them, so the suites run it.
 */

import { screen } from './language.ts';
import { heldBack, type Held } from './after.ts';

/* ---- links ---------------------------------------------------------------- */

/**
 * Where a write-up or a note may point: the places the problems themselves
 * live. Everything else is how a public page becomes an advert - "paid
 * referrals, message on Telegram" is the commonest scam aimed at exactly this
 * audience.
 */
export const PRACTICE = [
  'leetcode.com',
  'geeksforgeeks.org',
  'hackerrank.com',
  'codeforces.com',
  'codechef.com',
  'interviewbit.com',
  'atcoder.jp',
  'cses.fi',
  'neetcode.io',
  'takeuforward.org',
];

/**
 * A link: a scheme, a `www.`, or a real web address with a path after it. A
 * bare "naukri.com" in a sentence is somebody saying where they applied and is
 * left alone; "bit.ly/x", "t.me/x" and anything with https:// are links.
 *
 * The web address has to end in a real top-level domain, because write-ups
 * carry code: "arr.length/2" is a domain-shaped thing followed by a slash, and
 * refusing it as a link would be the product not knowing what it is for.
 * MIRRORED in moderation.sql, and `check-moderation-sql.ts` proves they agree.
 */
export const TLDS =
  'com|in|io|org|net|me|co|gg|ly|app|dev|xyz|link|info|site|online|ai|jp|fi|us|uk|to|be|cc|tv|sh|so|ru|cn|top|club|live|store|shop|tech|page|biz|pro|click|fun|space|website';

const LINK = new RegExp(
  `(?:https?:\\/\\/|www\\.)[^\\s<>()"']+|\\b[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.(?:${TLDS})\\/[^\\s<>()"']*`,
  'gi',
);

function hostOf(link: string): string {
  return link
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#:]/)[0];
}

/** The first link in the text that does not go to a practice site, if any. */
export function strayLink(text: string): string | null {
  for (const found of text.match(LINK) ?? []) {
    const host = hostOf(found);
    if (!PRACTICE.some((site) => host === site || host.endsWith(`.${site}`))) return found;
  }
  return null;
}

/** A way to find somebody off this product, or a link to somewhere that is not a problem. */
export type Contact = Held | 'link';

export function contactIn(text: string): Contact | null {
  return heldBack(text) ?? (strayLink(text) ? 'link' : null);
}

/* ---- a write-up, field by field -------------------------------------------- */

export type Field = { key: string; label: string; text: string };

/** The parts of a write-up that are text somebody wrote. Screened one by one, as the table does. */
export function fieldsOf(w: {
  company: string;
  role: string;
  package: string;
  happened: string;
  advice: string;
  rounds: { what: string; howLong: string; said: string }[];
}): Field[] {
  return [
    { key: 'company', label: 'COMPANY', text: w.company },
    { key: 'role', label: 'ROLE', text: w.role },
    { key: 'package', label: 'PACKAGE', text: w.package },
    { key: 'happened', label: 'WHEN', text: w.happened },
    { key: 'advice', label: 'WHAT YOU WOULD TELL SOMEBODY', text: w.advice },
    ...w.rounds.flatMap((r, i) => [
      { key: `round-${i}-what`, label: `ROUND ${i + 1}`, text: r.what },
      { key: `round-${i}-howLong`, label: `ROUND ${i + 1}`, text: r.howLong },
      { key: `round-${i}-said`, label: `ROUND ${i + 1}`, text: r.said },
    ]),
  ];
}

export type Problem =
  | { key: string; label: string; kind: 'words'; words: string[] }
  | { key: string; label: string; kind: 'contact'; contact: Contact }
  | { key: string; label: string; kind: 'mash'; word: string };

/* ---- text that is not words ------------------------------------------------ */

/**
 * A key held down, a hand dragged across the keyboard: "sdfkf", "asdfgh",
 * "jjjjj". Not abuse - so never the language screen's business - but not
 * something to put on a public page or in front of a stranger either.
 *
 * FOUND 14 SEPTEMBER, and he was the one who saw it: a write-up whose role was
 * "sdfkf" sat on the public shelf for days, and then on everybody's Home the
 * moment Home started showing the newest write-ups. Nothing anywhere checked
 * whether posted text was words at all.
 *
 * The rules, each chosen so real text passes: no vowel in four letters or more;
 * one letter four times running; four keys in a row along the middle or bottom
 * row (no English word holds that), five along the top row ("property" holds
 * e-r-t-y); five consonants running. An acronym typed in capitals - KPMG, HDFC
 * - is a name, not mash, and the line under a flagged field says so.
 */
const MASH_ALLOWED = new Set([
  // Filler people really type.
  'hmmm', 'hmmmm', 'mmmm', 'shhh', 'psst', 'pfft', 'brrr',
  // Words English really has.
  'strengths', 'lengths', 'twelfths', 'angsts',
  // Names and formats people type in lower case.
  'html', 'xhtml', 'http', 'https', 'grpc', 'xlsx', 'nltk', 'kpmg', 'hdfc', 'hsbc', 'jpmc', 'msft', 'nvda', 'bnym',
]);

const LOW_ROWS = ['asdfghjkl', 'zxcvbnm'];
const TOP_ROW = 'qwertyuiop';

function hasRun(word: string, row: string, n: number): boolean {
  for (const line of [row, [...row].reverse().join('')]) {
    for (let i = 0; i + n <= line.length; i += 1) {
      if (word.includes(line.slice(i, i + n))) return true;
    }
  }
  return false;
}

/** One token, letters only, judged on its own. */
export function isMash(token: string): boolean {
  if (token.length < 4 || !/^[A-Za-z]+$/.test(token)) return false;
  const w = token.toLowerCase();
  if (MASH_ALLOWED.has(w)) return false;
  if (/(.)\1{3,}/.test(w)) return true;
  if (LOW_ROWS.some((row) => hasRun(w, row, 4)) || hasRun(w, TOP_ROW, 5)) return true;
  // Past here the rules are about vowels, which acronyms do not have.
  if (token === token.toUpperCase()) return false;
  if (!/[aeiouy]/.test(w)) return true;
  return /[^aeiouy]{5,}/.test(w);
}

/** The first token in the text that is not a word, if any. */
export function mashIn(text: string): string | null {
  for (const token of text.split(/[^A-Za-z]+/)) {
    if (isMash(token)) return token;
  }
  return null;
}

/**
 * Most of it is not words. For long text, where one stray token is a variable
 * name somebody typed ("my ptrs cross") and not a hand on the keyboard.
 */
export function mostlyMash(text: string): boolean {
  const words = text.split(/[^A-Za-z]+/).filter((t) => t.length >= 2);
  if (words.length === 0) return false;
  const mash = words.filter(isMash).length;
  return mash > 0 && mash * 2 >= words.length;
}

export function problemsIn(fields: Field[]): Problem[] {
  const out: Problem[] = [];
  for (const f of fields) {
    if (!f.text.trim()) continue;
    const s = screen(f.text);
    if (s.level !== 'clear') out.push({ key: f.key, label: f.label, kind: 'words', words: s.flags.map((x) => x.word) });
    const c = contactIn(f.text);
    if (c) out.push({ key: f.key, label: f.label, kind: 'contact', contact: c });
    // A short field is a name or a label, and one token of mash is the whole
    // of it. A long one is somebody's account, where it takes most of it.
    const long = f.key === 'advice' || f.key.endsWith('-said');
    const junk = long ? (mostlyMash(f.text) ? mashIn(f.text) : null) : mashIn(f.text);
    if (junk) out.push({ key: f.key, label: f.label, kind: 'mash', word: junk });
  }
  return out;
}

/** Whether it may go up, and whether one already up may be shown. The same answer, on purpose. */
export function publishable(w: Parameters<typeof fieldsOf>[0]): boolean {
  return problemsIn(fieldsOf(w)).length === 0;
}

/** The one line under a field that cannot go up. Caps, short, and it shows the word. */
export function problemLine(p: Problem): string {
  if (p.kind === 'words') {
    // Only an action that exists: change the word. "We may have misheard" is
    // the humility, said once, with nowhere else to press.
    return `WE WON'T PUT ${p.words.map((w) => `“${w.toUpperCase()}”`).join(', ')} UP — CHANGE IT. WE MAY HAVE MISHEARD.`;
  }
  if (p.kind === 'mash') {
    return `“${p.word.toUpperCase()}” DOESN’T READ AS A WORD — CHANGE IT, OR WRITE A NAME IN CAPITALS.`;
  }
  return 'NO NUMBERS, EMAILS, HANDLES OR LINKS — ANYONE CAN READ THIS.';
}

/** What the publish button says while something is marked. `shortOf`'s instinct: name the one thing. */
export const MARKED = 'Change the marked lines';

/* ---- what a model noticed --------------------------------------------------- */

/**
 * Things a word list cannot see. Proposed to the writer, never enforced: a
 * model that thinks "Morgan Stanley" is a person must not be able to stop a
 * write-up going up.
 */
export type ConcernKind = 'person' | 'college' | 'abuse' | 'off-topic';
export type Concern = { kind: ConcernKind; quote: string };

const KINDS: ConcernKind[] = ['person', 'college', 'abuse', 'off-topic'];

const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * A model's concerns, checked rather than trusted: a known kind, and a quote
 * that is really in what they said. Anything else is dropped.
 */
export function cleanConcerns(raw: unknown, said: string): Concern[] {
  if (!Array.isArray(raw)) return [];
  const hay = ` ${flat(said)} `;
  const out: Concern[] = [];
  for (const item of raw) {
    const c = item as { kind?: unknown; quote?: unknown } | null;
    const kind = String(c?.kind ?? '') as ConcernKind;
    const quote = String(c?.quote ?? '').trim().slice(0, 160);
    if (!KINDS.includes(kind) || !flat(quote)) continue;
    if (kind !== 'off-topic' && !hay.includes(` ${flat(quote)} `)) continue;
    if (out.some((o) => o.kind === kind && flat(o.quote) === flat(quote))) continue;
    out.push({ kind, quote });
    if (out.length === 5) break;
  }
  return out;
}

/** Only the concerns whose words are still in the write-up - an edit that took them out answered them. */
export function liveConcerns(concerns: Concern[], fields: Field[]): Concern[] {
  const hay = ` ${fields.map((f) => flat(f.text)).join(' ')} `;
  return concerns.filter((c) => c.kind === 'off-topic' || hay.includes(` ${flat(c.quote)} `));
}

export function concernLine(c: Concern): string {
  switch (c.kind) {
    case 'person':
      return 'THIS MAY NAME SOMEBODY';
    case 'college':
      return 'THIS MAY NAME YOUR COLLEGE';
    case 'abuse':
      return 'THIS MAY READ AS AN INSULT';
    case 'off-topic':
      return 'THIS MAY NOT BE ABOUT AN INTERVIEW';
  }
}

/* ---- inside a room ---------------------------------------------------------- */

export type RoomNote = { ok: true; warn: boolean } | { ok: false; why: 'abuse' | Held };

/**
 * A note passed to the person you are sitting with. Links stay - "a problem
 * link, an index, a line of code" is what the panel is for - but a number, an
 * email or a handle does not go: KEEP each other after the room instead, which
 * is the way this product lets two people meet again without either one
 * handing over anything.
 */
export function roomSendable(text: string): RoomNote {
  const clean = text.trim();
  const held = heldBack(clean);
  if (held) return { ok: false, why: held };
  const s = screen(clean);
  if (s.level === 'mostly') return { ok: false, why: 'abuse' };
  return { ok: true, warn: s.level === 'some' };
}

export function roomWhyNot(why: 'abuse' | Held): string {
  return why === 'abuse'
    ? 'THAT WILL NOT GO TO THEM.'
    : 'NO NUMBERS, EMAILS OR HANDLES — KEEP EACH OTHER AFTER THE ROOM INSTEAD.';
}

/* ---- anything arriving from somebody else's browser -------------------------- */

/**
 * Whether text that came from another person's browser - a card in Rooms, a
 * knock, a note in a room or a thread, a partner's read - may be shown.
 *
 * Our own page never sends what fails this. A hand-made client can, and the
 * receiving screen is the last place to stop it, so the far end is screened
 * the same way the near end was.
 */
export function fitToShow(text: string): boolean {
  return screen(text).level !== 'mostly';
}

/** In place of what was held back. Says what happened and nothing about who. */
export const HELD_BACK = 'HELD BACK — IT DID NOT READ AS SOMETHING TO SEND A STRANGER.';

/* ---- a doubt ------------------------------------------------------------------ */

/** A doubt is read by everybody in Rooms. The same promise as the thread: nobody has to hand over a number. */
export function doubtHeld(text: string): Held | null {
  return heldBack(text);
}

export const DOUBT_HELD = 'NO NUMBERS, EMAILS OR HANDLES — EVERYBODY IN ROOMS CAN READ THIS.';

/* ---- reports --------------------------------------------------------------- */

/** Why a reader thinks a write-up should come down. MIRRORED in moderation.sql. */
export const WRITEUP_REPORTS = [
  { id: 'abusive', label: 'It insults or attacks somebody' },
  { id: 'personal', label: 'It names a person or gives their details' },
  { id: 'spam', label: 'It is an advert, a scam or spam' },
  { id: 'fake', label: 'It is not a real interview' },
  { id: 'other', label: 'Something else' },
] as const;

export type WriteupReport = (typeof WRITEUP_REPORTS)[number]['id'];

/** Different accounts, since we last looked, before it comes down to wait for us. MIRRORED. */
export const HIDE_AFTER = 3;

/** Write-ups one account may put up in a day. MIRRORED. */
export const PER_DAY = 3;

/* ---- what the table said ------------------------------------------------------ */

/**
 * The table's refusals, in the screens' words. It raises a short code rather
 * than prose so the words live here, beside the rules they explain.
 */
export function refusal(message: string): string | null {
  if (message.includes('writeup:words')) return "SOME WORDS IN IT CAN'T GO UP — THEY'RE MARKED ABOVE.";
  if (message.includes('writeup:contact')) return 'NO NUMBERS, EMAILS, HANDLES OR LINKS — ANYONE CAN READ THIS.';
  if (message.includes('writeup:too-many')) return `${PER_DAY} A DAY AT MOST — THIS ONE CAN GO UP TOMORROW.`;
  if (message.includes('doubt:words')) return 'THIS IS NOT GOING TO A ROOM.';
  if (message.includes('doubt:contact')) return DOUBT_HELD;
  if (message.includes('note:words')) return 'THAT WILL NOT GO TO THEM.';
  return null;
}
