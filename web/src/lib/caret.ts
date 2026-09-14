/**
 * Where the caret belongs after the text changed underneath somebody.
 *
 * This is one rule and it is the whole fix for the cursor sticking mid-sentence,
 * so it lives on its own where it can be tested. The microphone cannot be driven
 * from a test or from the in-app browser, but the decision it makes can.
 *
 * The situation: somebody is fixing a mis-heard word in the middle of what they
 * have said, and they have not stopped talking. A finished phrase lands on the
 * end. React re-assigns the textarea's whole value, which throws the caret to
 * the end of it, so something has to put the caret back.
 *
 * The bug this replaces put it back to where the caret was WHEN THE PHRASE
 * ARRIVED. Between a phrase arriving and React committing it, a person typing
 * has already moved on - so every finished phrase dragged them backwards a few
 * characters, over and over, which is exactly what "the cursor gets stuck in
 * between" feels like from the other side.
 *
 * So the position is decided here, at commit, against where they actually are.
 */

/** Words in a stretch of text, counted the way the speech engines send them. */
export function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/**
 * The text with its first `n` words taken off.
 *
 * For words somebody has already claimed by touching them. The engine does
 * not know they were taken: it goes on sending them as the unfinished tail,
 * then once more inside the finished phrase - and they are already in the
 * text, so they come off the front of both.
 */
export function dropWords(text: string, n: number): string {
  const t = text.trim();
  if (n <= 0 || !t) return t;
  return t.split(/\s+/).slice(n).join(' ');
}

/**
 * Returns the position to force the caret to, or null to leave it alone.
 *
 * `caret` is where the person is right now, not where they were.
 */
export function caretAfter(before: string, after: string, caret: number): number | null {
  // Nothing was there, or nothing changed. Not our business.
  if (!before || after === before) return null;

  // Not an append. Somebody edited their own text, or a mis-hear was repaired
  // in the middle of it - the browser already handles that correctly, and
  // touching the selection here would be the thing that breaks it.
  if (!after.startsWith(before)) return null;

  // They were at the end, so they follow the new words. This is somebody
  // dictating with the caret parked where the text is growing.
  if (caret >= before.length) return after.length;

  // They were in the middle of something. The text grew after them, so their
  // position is still exactly where they left it.
  return caret;
}
