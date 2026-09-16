/**
 * When it is worth spending a model read on somebody who is still talking.
 *
 * WHY THIS EXISTS. Three screens fill in while a person speaks - the margin on
 * /speak, the read on /debrief, the lines on /hello - and all three used to ask
 * the model every time the words stopped changing for a moment. /speak was
 * capped at six on 14 September; /debrief and /hello were never capped at all,
 * so a forty-second answer with five breaths in it cost five reads, after every
 * single room.
 *
 * HIS RULE, 16 SEPTEMBER, AND IT DECIDES THE SHAPE: cut what we spend, but the
 * experience comes first - "you can't let the users disappear just because of
 * cost". So this is NOT a budget that degrades the screen when it runs out.
 * Three things make that true:
 *
 * 1. THE FIRST READ IS NEVER MADE TO WAIT. Whatever the caller counts as enough
 *    words, the first read goes at that moment. /debrief and /hello have no
 *    free word list behind them - nothing is on those screens until a model
 *    answers - so gating the first read on growth would have left them blank for
 *    seven seconds. The growth rule below is about the SECOND read onwards.
 *
 * 2. THE LAST READ IS RESERVED, NOT RATIONED. A person who stops for
 *    `SETTLE_MS` has finished the thought and is about to press the button.
 *    That read is outside the preview budget, because it is the one that decides
 *    whether the next screen is instant or makes them wait nine seconds.
 *
 * 3. THE FLOOR IS FREE WHERE THERE IS ONE. `notice()` in reading.ts is pure and
 *    runs on every keystroke, so /speak's margin is populated from the first
 *    words whether or not a model ever answers. Fewer previews means the free
 *    reading stands for longer. It never means an empty screen.
 *
 * So: one read as soon as there is something to read, a couple more only if they
 * say something genuinely new, then one good read the moment they stop - which
 * the next screen picks up already done.
 *
 * Pure on purpose - no React, no network - so `check-margin.ts` can run a whole
 * two-minute doubt through it and pin what it costs.
 */

/**
 * A SECOND or later preview is worth buying only once this many new words have
 * been said. Was 8, which is about one clause: somebody thinking out loud
 * crosses it every few seconds and the preview barely changes for the money.
 * 25 is roughly a sentence and a half - a genuinely different thing to read.
 */
export const GROWTH = 25;

/**
 * At most this many previews while somebody is still talking, the first one
 * included. Was 6 on /speak and unlimited on the other two.
 */
export const MOST = 3;

/**
 * A pause this long means they have stopped, not drawn breath.
 *
 * Deliberately far longer than the growth pause: this one is meant to catch the
 * end of speaking, not a gap in it. Note that the timer is armed and torn down
 * on every keystroke, so it only ever reaches the end of its wait when the words
 * have genuinely stopped changing - which is exactly the moment it is for.
 */
export const SETTLE_MS = 7_000;

/**
 * Total reads one screen may ever buy, previews and reserved reads together.
 *
 * Settle reads are deliberately not rationed, and somebody who thinks in long
 * silences can legitimately trigger several. This is only here so that no
 * behaviour, however odd, can run the bill away on one screen - it is a
 * backstop, not a budget, and normal use never reaches it.
 */
export const CEILING = 8;

/** What a screen has already spent. Held in a ref; never rendered. */
export type Spent = {
  /** Word count at the last read of any kind - the growth arithmetic needs a number. */
  words: number;
  /**
   * The exact words last read, so the same text is never read twice.
   *
   * A COUNT IS NOT ENOUGH, and this started as one. "More words than last time"
   * means somebody who deletes a paragraph and rewrites it shorter never gets
   * read again - on /speak the read-back covers for that, but /debrief and
   * /hello have no word list behind them and would sit showing an answer to a
   * sentence that no longer exists. Found by driving the real screen.
   */
  mark: string;
  /** How many PREVIEWS have gone. Reserved reads are not counted here. */
  times: number;
  /** Every read this screen has bought, against `CEILING`. */
  all: number;
};

export const FRESH: Spent = { words: 0, mark: '', times: 0, all: 0 };

/** Which of the two moments a read is being spent on. */
export type Moment = 'growth' | 'settle';

/**
 * A preview read, while they are still going.
 *
 * The caller has already decided there are enough words to be worth reading, so
 * the first one always goes. After that it takes a real new chunk.
 */
export function worthGrowing(words: number, spent: Spent): boolean {
  if (spent.all >= CEILING) return false;
  if (spent.times >= MOST) return false;
  if (spent.times === 0) return true;
  return words - spent.words >= GROWTH;
}

/**
 * The reserved read, when they have stopped.
 *
 * Allowed whatever the preview budget says - refusing this one is what would
 * make the next screen slow, which is the one saving that would actually cost us
 * a user. It asks only that there are words nobody has read yet: a stop that
 * adds nothing to what a preview already covered is free.
 */
export function worthSettling(mark: string, spent: Spent): boolean {
  if (spent.all >= CEILING) return false;
  return mark !== spent.mark;
}

/** What the screen has spent once a read of that kind has gone out. */
export function after(moment: Moment, words: number, mark: string, spent: Spent): Spent {
  return {
    words,
    mark,
    times: moment === 'growth' ? spent.times + 1 : spent.times,
    all: spent.all + 1,
  };
}

/**
 * What a whole stretch of talking costs, given the word count at each moment the
 * person paused long enough to be read.
 *
 * `pauses` is the running word count at each SHORT pause; `stops` are the
 * indexes of the pauses that were long enough to count as stopping. This is the
 * only place the two rules are composed, so it is also the honest answer to
 * "how many calls is a doubt now".
 */
export function reads(pauses: number[], stops: number[] = []): number {
  const stopped = new Set(stops);
  let spent = FRESH;
  let n = 0;
  pauses.forEach((words, i) => {
    // The suite talks in word counts, so a count stands in for the text here.
    // Two pauses at the same count are the same words, which is what it means.
    const mark = `w${words}`;
    if (worthGrowing(words, spent)) {
      spent = after('growth', words, mark, spent);
      n += 1;
    }
    if (stopped.has(i) && worthSettling(mark, spent)) {
      spent = after('settle', words, mark, spent);
      n += 1;
    }
  });
  return n;
}
