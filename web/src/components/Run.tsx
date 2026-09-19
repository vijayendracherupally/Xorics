'use client';

/**
 * Watch it run (19 September).
 *
 * After a code puzzle's answer is shown, its code runs in front of them: the
 * line that just ran is lit, every variable sits beside it (a value that has
 * just changed flashes), and what it has printed so far is underneath. It plays
 * on its own and can be stopped, stepped back and forth, or scrubbed. His rule
 * for the puzzles was that somebody should come away having learned something;
 * a machine doing the thing is the clearest explanation there is of what the
 * machine does. The trace itself is pure and proven - see trace.ts.
 */

import { useEffect, useMemo, useState } from 'react';
import { trace } from '@/lib/trace';

/** Slow enough to follow on a short puzzle, quick enough on a long one. */
function speedFor(steps: number): number {
  return Math.round(Math.max(160, Math.min(700, 9000 / Math.max(1, steps))));
}

function Glyph({ d, label }: { d: string; label: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden focusable="false">
      <title>{label}</title>
      <path d={d} fill="currentColor" />
    </svg>
  );
}

const PLAY = 'M8 5v14l11-7z';
const PAUSE = 'M7 5h4v14H7zM13 5h4v14h-4z';
const BACK = 'M7 6h2v12H7zM10 12l9-6v12z';
const FORWARD = 'M15 6h2v12h-2zM14 12L5 18V6z';
const AGAIN = 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z';

export function WatchItRun({ code }: { code: string }) {
  const run = useMemo(() => trace(code), [code]);
  const lines = useMemo(() => code.split('\n'), [code]);
  const total = run.steps.length;
  /** 0 is before anything runs; k is just after step k. */
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const moving = playing && at < total;
  const speed = speedFor(total);

  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => setAt((a) => Math.min(total, a + 1)), at === 0 ? 350 : speed);
    return () => clearTimeout(timer);
  }, [moving, at, total, speed]);

  if (run.error || total === 0) return null;

  const step = at > 0 ? run.steps[at - 1] : null;
  const before = at > 1 ? new Map(run.steps[at - 2].vars) : new Map<string, string>();
  const out = step ? run.out.slice(0, step.printed) : [];
  const finished = at >= total;

  const go = (next: number) => {
    setPlaying(false);
    setAt(Math.max(0, Math.min(total, next)));
  };

  return (
    <div className="run settle" role="group" aria-label="The code, running a line at a time">
      <div className="run-code" aria-hidden>
        {lines.map((text, i) => (
          <div key={i} className={`run-line${step?.line === i ? ' is-now' : ''}`}>
            <span className="run-no">{i + 1}</span>
            <span className="run-text">{text || ' '}</span>
          </div>
        ))}
      </div>

      <div className="run-side">
        <div>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            VALUES
          </p>
          {step && step.vars.length > 0 ? (
            <dl className="run-vars">
              {step.vars.map(([name, value]) => (
                <div key={name} className="run-var">
                  <dt>{name}</dt>
                  <dd key={`${name}=${value}`} className={before.get(name) !== value ? 'is-new' : ''}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="run-empty">{step ? 'nothing yet' : 'press play'}</p>
          )}
        </div>
        <div>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            PRINTS
          </p>
          <pre className={`run-out${finished ? ' is-done' : ''}`}>{out.join('\n') || ' '}</pre>
        </div>
      </div>

      <div className="run-controls">
        <button type="button" className="run-btn" onClick={() => go(0)} aria-label="From the top">
          <Glyph d={AGAIN} label="From the top" />
        </button>
        <button type="button" className="run-btn" onClick={() => go(at - 1)} disabled={at === 0} aria-label="One step back">
          <Glyph d={BACK} label="One step back" />
        </button>
        <button
          type="button"
          className="run-btn is-main"
          onClick={() => {
            if (finished) {
              setAt(0);
              setPlaying(true);
            } else setPlaying((p) => !p);
          }}
          aria-label={moving ? 'Pause' : 'Play'}
        >
          <Glyph d={moving ? PAUSE : PLAY} label={moving ? 'Pause' : 'Play'} />
        </button>
        <button type="button" className="run-btn" onClick={() => go(at + 1)} disabled={finished} aria-label="One step on">
          <Glyph d={FORWARD} label="One step on" />
        </button>
        <label className="run-scrub">
          <span className="sr-only">Step</span>
          <input
            type="range"
            min={0}
            max={total}
            value={at}
            onChange={(e) => go(Number(e.target.value))}
          />
        </label>
        <span className="run-count">
          {at}/{total}
        </span>
      </div>
    </div>
  );
}
