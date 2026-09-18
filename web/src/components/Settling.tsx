'use client';

/**
 * The wait, as their own words arriving into their weight - never "One moment."
 *
 * There are no spinners in this product: waiting is somebody's own sentence
 * settling on paper, weighed by the same `weigh()` they watched run while they
 * were talking. What somebody is anxious about in those seconds is whether we
 * heard them, and their own words say we did. The stagger is animation-delay
 * per word, not a timer, so there is nothing to tear down when the answer
 * lands mid-sentence, and reduced motion turns it off with the rest.
 *
 * Moved out of /understood on 18 September so the worked answer waits the same
 * way. Entered at the 30px rung so a long transcript does not push the screen
 * off a laptop, and one lower again on a phone.
 */

import { useMemo } from 'react';
import { fit } from '@/lib/fitting';
import { weigh, type Token, type Weight } from '@/lib/reading';

const SETTLE_ENTERS_AT = 341;
const SETTLE_ENTERS_AT_SM = 641;
const SETTLE_WINDOW_MS = 2400;
const SETTLE_STEP_MAX_MS = 46;

/** The weights, on paper. The dark-ground set lives in `Saying`. */
const PAPER_WEIGHT: Record<Weight, string> = {
  drop: 'var(--on-paper-faint)',
  soft: 'var(--on-paper-label)',
  kept: 'var(--on-paper)',
  key: 'var(--accent)',
};

export function Settling({ text }: { text: string }) {
  const wide = fit(Math.max(text.length, SETTLE_ENTERS_AT));
  const narrow = fit(Math.max(text.length, SETTLE_ENTERS_AT_SM));

  const laid = useMemo(() => {
    const tokens = weigh(text);
    const words = tokens.reduce((n, token) => (token.gap ? n : n + 1), 0);
    const step = Math.min(SETTLE_STEP_MAX_MS, SETTLE_WINDOW_MS / Math.max(words, 1));

    // A plain loop: the accumulator is the whole point, and React's compiler
    // will not have a local reassigned inside a callback.
    const out: { token: Token; delay: number }[] = [];
    let word = 0;
    let last = 0;
    for (const token of tokens) {
      if (!token.gap) {
        last = word * step;
        word += 1;
      }
      out.push({ token, delay: last });
    }
    return out;
  }, [text]);

  return (
    <p
      className="settling-line mt-8"
      style={
        {
          maxWidth: wide.maxWidth,
          lineHeight: wide.lineHeight,
          '--settling-size': wide.fontSize,
          '--settling-tracking': wide.letterSpacing,
          '--settling-size-sm': narrow.fontSize,
          '--settling-tracking-sm': narrow.letterSpacing,
        } as React.CSSProperties
      }
    >
      {laid.map(({ token, delay }, i) => (
        <span
          key={i}
          className="settling"
          style={{ color: PAPER_WEIGHT[token.weight], animationDelay: `${delay}ms` }}
        >
          {token.text}
        </span>
      ))}
    </p>
  );
}
