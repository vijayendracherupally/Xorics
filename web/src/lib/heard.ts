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
