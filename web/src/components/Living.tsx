'use client';

/**
 * Xorics, there to talk to (23 October). The mark, alive: the brackets are
 * the room, the cream dot is you and the accent dot is the other mind - which,
 * when nobody else is here, is Xorics. His words: the product "looks so
 * static"; and a voice you can talk to should be at the heart of it, "not
 * just a tiny button". So the mark itself is the thing you talk to: it
 * breathes while it waits, your dot swells with your voice, its dot with its
 * own, and it glows while it thinks.
 *
 * The levels are read every frame from refs (`live-talking.ts`) and written
 * straight onto the circles - never a React render per frame. With no levels
 * (Home, before a conversation) it only breathes. Reduced motion: still.
 */

import { useEffect, useRef, type MutableRefObject } from 'react';
import { BRACKETS, STROKE, THEM, YOU } from '@/lib/mark';

export type LivingState = 'idle' | 'waking' | 'quiet' | 'you' | 'thinking' | 'xo' | 'off';

export function Living({
  state,
  levels,
  size = 220,
  className,
}: {
  state: LivingState;
  levels?: { you: MutableRefObject<number>; xo: MutableRefObject<number> };
  size?: number | string;
  className?: string;
}) {
  const you = useRef<SVGCircleElement>(null);
  const them = useRef<SVGCircleElement>(null);
  const glow = useRef<SVGCircleElement>(null);

  useEffect(() => {
    if (!levels) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let y = 0;
    let x = 0;
    const frame = () => {
      y = y * 0.7 + levels.you.current * 0.3;
      x = x * 0.7 + levels.xo.current * 0.3;
      you.current?.setAttribute('r', (YOU.r * (1 + 0.7 * y)).toFixed(3));
      them.current?.setAttribute('r', (THEM.r * (1 + 0.6 * x)).toFixed(3));
      if (glow.current) glow.current.style.opacity = (0.18 + Math.min(0.8, x * 1.6)).toFixed(3);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [levels]);

  return (
    <div
      className={`living${className ? ` ${className}` : ''}`}
      data-state={state}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="1 1 30 30" width="100%" height="100%" focusable={false}>
        <defs>
          <radialGradient id="living-glow">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.9" />
            <stop offset="45%" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle ref={glow} className="living-glow" cx={THEM.cx} cy={THEM.cy} r={9} fill="url(#living-glow)" />
        <circle className="living-ring" cx={THEM.cx} cy={THEM.cy} r={THEM.r} fill="none" stroke="var(--accent)" strokeWidth={0.5} />
        <circle className="living-ring is-late" cx={THEM.cx} cy={THEM.cy} r={THEM.r} fill="none" stroke="var(--accent)" strokeWidth={0.5} />
        <path
          className="living-room"
          d={BRACKETS}
          pathLength={100}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE * 0.62}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle ref={you} className="living-you" cx={YOU.cx} cy={YOU.cy} r={YOU.r} fill="currentColor" />
        <circle ref={them} className="living-them" cx={THEM.cx} cy={THEM.cy} r={THEM.r} fill="var(--accent)" />
      </svg>
    </div>
  );
}
