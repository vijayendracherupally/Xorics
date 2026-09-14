/**
 * What somebody is asking, as a line you can scan.
 *
 * A doubt arrives as a paragraph, because it is spoken - and the lobby used to
 * set the whole paragraph as the room card, so one person who talked for a
 * minute filled the screen. His words: "how could we even place the entire
 * thing into one place". Every list anybody has ever used gives a post a title
 * and a preview; this is the title.
 *
 * It is also what makes several doubts at once legible. People run two or
 * three things together in one breath, and the reading used to be allowed one
 * wall and nothing else, so the other two simply disappeared. Each is its own
 * line here, in the order they were said.
 *
 * An ask is THEIR question, not our reading of them - so it is not hedged, and
 * it is still held to the rule that nothing we print about a person may be a
 * verdict. Pure, no imports: node runs it as it ships.
 */

export const MAX_ASKS = 3;

/** Past this it is a paragraph again, which is the thing this exists to stop. */
const LONGEST = 140;

/** The fallback title, when nothing read it: about one line on a phone. */
const FIRST_LINE = 90;

/** The same rule `check-reading.ts` holds everything else to. */
const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;

/**
 * What a model handed back, made safe to put on a card.
 *
 * Generous about the shape, strict about the content - the same bargain as
 * `clean` in reader.ts.
 */
export function cleanAsks(asks: unknown): string[] {
  if (!Array.isArray(asks)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of asks) {
    if (typeof raw !== 'string') continue;
    const line = raw.replace(/\s+/g, ' ').trim().replace(/[.]+$/, '');
    if (!line || line.length > LONGEST) continue;
    if (VERDICT.test(line)) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line.charAt(0).toUpperCase() + line.slice(1));
    if (out.length === MAX_ASKS) break;
  }
  return out;
}

/**
 * The card's title lines: what they asked, or - with no reading at all - the
 * start of what they said, cut at a word rather than mid-way through one.
 */
export function titlesFor(asks: string[] | undefined, said: string): string[] {
  const clean = (asks ?? []).filter((a) => a.trim());
  if (clean.length) return clean.slice(0, MAX_ASKS);
  const first = firstLine(said);
  return first ? [first] : [];
}

/** The first sentence, or the first line's worth of it. */
export function firstLine(said: string): string {
  const flat = said.replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const end = flat.search(/[.?!](\s|$)/);
  const sentence = end > 0 ? flat.slice(0, end + 1) : flat;
  if (sentence.length <= FIRST_LINE) return sentence;
  const cut = sentence.slice(0, FIRST_LINE);
  const space = cut.lastIndexOf(' ');
  return `${(space > 40 ? cut.slice(0, space) : cut).replace(/[,;:\s]+$/, '')}…`;
}
