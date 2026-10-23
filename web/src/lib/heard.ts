/**
 * What a speech model says it heard, cleaned before anybody sees it (21 Oct).
 *
 * MEASURED, not assumed: given a fan and nothing else, Whisper wrote "Thank
 * you."; given near-silence, the same; and once it simply read back the hint
 * we gave it ("DSA doubt."). Those are the model filling a silence with the
 * commonest thing said at the end of a video. Words that nobody said, put
 * into somebody's own sentence, is the one thing a speaking surface must
 * never do - so a phrase that is only one of those, or only our own hint said
 * back, is dropped here, and a phrase stuck repeating itself is cut to once.
 *
 * Pure, no imports: `server/check-phrases.ts` holds it to that.
 */

/* ---- English, always ----------------------------------------------------- */

/**
 * ENGLISH IS THE ONLY WAY OUT - his words, 23 Oct night: "the only language
 * the user gonna speak is English... you need not hallucinate and translate
 * that into a different language... Doesn't matter if a user speaks Hindi or
 * anything, you only need to be doing English." Every model here is told
 * English and it is still not enough - MEASURED 23 Oct: Whisper, with
 * `language=en`, wrote "यार, मुझे DP समझ नहीं आ रहा" for a Hinglish clip
 * (another clip of the same kind came back in English letters). So what a
 * model hands back in another script is never shown as it came: the hearing
 * chain asks the next model (hearing.ts), and what is still in another script
 * at the end is "…" - never our guess at what it meant.
 */
const FOREIGN_CHAR = '(?:(?![\\p{Script=Latin}\\p{Script=Inherited}])[\\p{L}\\p{M}])';
const FOREIGN = new RegExp(FOREIGN_CHAR, 'u');
const FOREIGN_RUN = new RegExp(`${FOREIGN_CHAR}+(?:[\\s,.'’-]+${FOREIGN_CHAR}+)*`, 'gu');

/** Any letter that is not an English letter: Devanagari, Telugu, Urdu... */
export function foreign(text: string): boolean {
  return FOREIGN.test(text);
}

/** The words with every run in another script made "…". */
export function englishOnly(text: string): string {
  return text
    .replace(FOREIGN_RUN, '…')
    .replace(/…(?:[\s,.]*…)+/g, '…')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Whole phrases a speech model produces from silence or noise, normalised. */
const INVENTED = new Set([
  'thank you',
  'thank you very much',
  'thank you so much',
  'thanks',
  'thanks for watching',
  'thank you for watching',
  'thanks for listening',
  'thank you for listening',
  'please subscribe',
  'subscribe',
  'like and subscribe',
  'bye',
  'bye bye',
  'goodbye',
  'you',
  'the end',
  'music',
  'applause',
  'silence',
  'hmm',
  'um',
  'uh',
]);

export function normal(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cut a run of the same words said over and over to one (a model stuck in a loop). */
function unloop(text: string): string {
  const words = text.split(/\s+/);
  for (let n = 1; n <= 6; n += 1) {
    for (let i = 0; i + n * 3 < words.length + 1; i += 1) {
      const gram = words.slice(i, i + n).join(' ').toLowerCase();
      let repeats = 1;
      while (words.slice(i + repeats * n, i + (repeats + 1) * n).join(' ').toLowerCase() === gram) repeats += 1;
      if (repeats >= 3) {
        words.splice(i + n, (repeats - 1) * n);
      }
    }
  }
  return words.join(' ');
}

/**
 * Too few words for how long somebody spoke. People say two or three words a
 * second; a phrase heard as far fewer has very likely had part of it skipped
 * - Whisper's known failure, seen 21 Oct when a whole sentence of a doubt
 * came back as only its last clause. Then a second model is asked, and the
 * fuller answer kept. Short phrases are exempt: "um, so" is honestly short.
 */
export const WORDS_PER_SECOND_AT_LEAST = 1.1;
export const CHECKED_FROM_MS = 3000;

export function tooFew(text: string, voicedMs: number): boolean {
  if (voicedMs < CHECKED_FROM_MS) return false;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return words < (voicedMs / 1000) * WORDS_PER_SECOND_AT_LEAST;
}

/**
 * @param text what the model returned
 * @param terms the spellings the model was given, to catch it reading them back
 * @param before the words it was told came just before, to catch it repeating them
 * @returns the words to put down, or '' when there were none
 */
export function cleanHeard(text: string, terms = '', before = ''): string {
  let out = text
    // Stage directions some models add: [Music], (silence), *coughs*.
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!out) return '';
  const said = normal(out);
  if (!said || INVENTED.has(said)) return '';
  // Our own list read back: three or more of its terms, in its order. Never
  // fewer - somebody saying just "binary search" is saying "binary search".
  const told = normal(terms);
  if (told && said.split(' ').length >= 3 && told.includes(said)) return '';
  // The words just before, said again word for word.
  const prior = normal(before);
  if (prior && said.split(' ').length >= 4 && prior.endsWith(said)) return '';
  out = unloop(out);
  return out;
}

/* ---- joining one phrase onto the last (23 October) ---------------------- */

/**
 * The words just before, as the model is told them: without a full stop at
 * the end. MEASURED 23 Oct: told "So I was using binary search." the model
 * heard the next phrase as a new sentence ("On the answer, but..."); told the
 * same words without the stop, it heard "on the answer, but..." - and a real
 * new sentence ("Can you help me with it?") still came back with its
 * capital. So the model's own capital decides how a phrase joins.
 */
export function asBefore(said: string): string {
  return said.trim().replace(/\.$/, '');
}

/** Words that keep their capital wherever they fall. */
const PROPER = new Set([
  'i',
  "i'm",
  "i've",
  "i'll",
  "i'd",
  'dijkstra',
  'kadane',
  'floyd',
  'prim',
  'kruskal',
  'bellman',
  'euler',
  'python',
  'java',
  'javascript',
  'google',
  'amazon',
  'microsoft',
  'flipkart',
  'leetcode',
  'codeforces',
  'codechef',
  'hackerrank',
]);

/** Whether a phrase's first word may lose its capital when it carries a sentence on. */
function lowerable(phrase: string): boolean {
  const first = phrase.split(/\s+/)[0]?.replace(/[^A-Za-z']/g, '') ?? '';
  if (!/^[A-Z][a-z']*$/.test(first)) return false; // TLE, LeetCode, a number
  return !PROPER.has(first.toLowerCase());
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * One heard phrase put on the end of what is already there, the way the
 * sentence was actually said. The model hears a phrase at a time and ends
 * every one with a full stop, so a thought paused over mid-sentence came out
 * as two sentences. Now:
 *  - the earlier words end in "." and the model began this phrase in lower
 *    case: one sentence - the stop goes;
 *  - the earlier words end mid-sentence ("and", a comma, "..."): this phrase
 *    carries on in lower case ("I", names and acronyms keep their capitals);
 *  - otherwise, as heard: a new sentence after a question, an exclamation,
 *    or a stop the model meant.
 */
export function joinHeard(base: string, phrase: string): string {
  const b = base.replace(/\s+$/, '');
  const p = phrase.trim();
  if (!b) return p;
  if (!p) return b;
  if (/[?!]["')\]]*$/.test(b)) return `${b} ${p}`;
  if (/(?:\.\.\.|…)$/.test(b)) return `${b.replace(/\s*(?:\.\.\.|…)$/, '')} ${lowerable(p) ? lowerFirst(p) : p}`;
  if (/\.$/.test(b)) return /^[a-z]/.test(p) ? `${b.slice(0, -1)} ${p}` : `${b} ${p}`;
  if (/[A-Za-z0-9,;:'-]$/.test(b)) return `${b} ${lowerable(p) ? lowerFirst(p) : p}`;
  return `${b} ${p}`;
}
