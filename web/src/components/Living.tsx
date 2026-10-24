'use client';

/**
 * The two of you, alive - the mark's two dots as characters (24 October).
 *
 * The brackets are the room, the cream dot is you and the orange one is the
 * other mind - which, when nobody else is here, is Xorics. Until 23 October it
 * was an orb of moving light; his verdict on that whole look was "AI slop",
 * and from three directions he picked the Notebook (B): the dots get eyes,
 * they look at the cursor and blink, Xorics hops when you reach for it, and a
 * third dot - a person - peeks in when you reach for a person.
 *
 * Calm where it matters (said to him before he chose): while you are talking
 * to Xorics nothing hops or rolls its eyes. It looks at you while you talk,
 * looks up while it thinks, and swells a little with its own voice. NO MOUTH:
 * the first version opened one while it spoke, and his words were that it
 * "really damages the entire perspective of that logo" - these are the mark's
 * two dots, and they stay that. The levels are read every frame from refs
 * (`live-talking.ts`) and written as two CSS numbers (--you, --xo) - never a
 * React render per frame.
 *
 * Reduced motion: still, eyes ahead.
 */

import { useEffect, useRef, type MutableRefObject } from 'react';

export type LivingState = 'idle' | 'waking' | 'quiet' | 'you' | 'thinking' | 'xo' | 'off';

/** The room, drawn by hand: two brackets with a little wobble in them. */
const LEFT = 'M52 10 Q27 9 28 28 L27 96 Q27 115 52 113';
const RIGHT = 'M148 10 Q173 9 172 28 L173 96 Q173 115 148 113';
const YOU = { cx: 76, cy: 62 };
const XO = { cx: 124, cy: 62 };
const R = 24;

export function Living({
  state,
  levels,
  size = 220,
  className,
  follow,
  lean = null,
  labels = false,
}: {
  state: LivingState;
  levels?: { you: MutableRefObject<number>; xo: MutableRefObject<number> };
  /** Its width; the height follows. */
  size?: number | string;
  className?: string;
  /** Eyes follow the cursor. On by default while idle. */
  follow?: boolean;
  /** What they are reaching for: Xorics hops, or a person peeks in. */
  lean?: 'xo' | 'people' | null;
  /** "you" and "xorics" written under the dots. */
  labels?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const watching = follow ?? state === 'idle';

  useEffect(() => {
    if (!levels) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let y = 0;
    let x = 0;
    const frame = () => {
      y = y * 0.7 + levels.you.current * 0.3;
      x = x * 0.7 + levels.xo.current * 0.3;
      root.current?.style.setProperty('--you', Math.min(1, y * 1.2).toFixed(3));
      root.current?.style.setProperty('--xo', Math.min(1, x * 1.4).toFixed(3));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [levels]);

  // The eyes find the cursor: a pointer anywhere on the page, at most a few
  // units off centre. One listener, one frame at a time.
  useEffect(() => {
    if (!watching) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia?.('(hover: hover)').matches) return;
    let raf = 0;
    let px = 0;
    let py = 0;
    const move = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = root.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const dx = px - (r.left + r.width / 2);
        const dy = py - (r.top + r.height / 2);
        const d = Math.max(1, Math.hypot(dx, dy));
        const k = Math.min(4, d / 60) / d;
        el.style.setProperty('--lx', (dx * k).toFixed(2));
        el.style.setProperty('--ly', (dy * k * 0.8).toFixed(2));
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [watching]);

  // Room for the person who peeks in - only where they can (Home's hero).
  const width = labels ? 216 : 200;
  const height = labels ? 146 : 124;
  return (
    <div
      ref={root}
      className={`living${className ? ` ${className}` : ''}`}
      data-state={state}
      data-lean={lean ?? undefined}
      data-follow={watching ? 'on' : undefined}
      style={{ width: size }}
      aria-hidden
    >
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" focusable={false}>
        <path className="lv-room" d={LEFT} pathLength={100} />
        <path className="lv-room" d={RIGHT} pathLength={100} />

        {/* A person, peeking in from beside the room. */}
        {labels && (
          <g className="lv-peek">
            <circle cx={198} cy={64} r={14} className="lv-peek-body" />
            <g className="lv-look">
              <ellipse cx={193} cy={62} rx={2.2} ry={3.2} className="lv-peek-eye" />
              <ellipse cx={203} cy={62} rx={2.2} ry={3.2} className="lv-peek-eye" />
            </g>
          </g>
        )}

        <g className="lv-you">
          <circle cx={YOU.cx} cy={YOU.cy} r={R} className="lv-body" />
          <g className="lv-look">
            <g className="lv-eyes">
              <ellipse cx={YOU.cx - 7.5} cy={YOU.cy - 2} rx={3.4} ry={5} className="lv-eye" />
              <ellipse cx={YOU.cx + 7.5} cy={YOU.cy - 2} rx={3.4} ry={5} className="lv-eye" />
            </g>
          </g>
        </g>

        <g className="lv-xo">
          <g className="lv-hop">
            <circle cx={XO.cx} cy={XO.cy} r={R} className="lv-body" />
            <g className="lv-look">
              <g className="lv-eyes">
                <ellipse cx={XO.cx - 7.5} cy={XO.cy - 2} rx={3.4} ry={5} className="lv-eye" />
                <ellipse cx={XO.cx + 7.5} cy={XO.cy - 2} rx={3.4} ry={5} className="lv-eye" />
              </g>
            </g>
          </g>
          {/* Thinking: three small dots going up, one after another. */}
          <g className="lv-think">
            <circle cx={140} cy={30} r={2.2} />
            <circle cx={147} cy={22} r={2.8} />
            <circle cx={156} cy={13} r={3.4} />
          </g>
        </g>

        {labels && (
          <g className="lv-labels">
            <text x={YOU.cx} y={140} textAnchor="middle">
              you
            </text>
            <text x={XO.cx - 20} y={140} className="lv-label-xo">
              {lean === 'xo' ? 'xorics! let’s go' : 'xorics'}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
