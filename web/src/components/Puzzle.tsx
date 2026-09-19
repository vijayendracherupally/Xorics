'use client';

/**
 * A small puzzle, two ways.
 *
 * `PairPuzzle` is the first minute of a room: the same puzzle on both screens,
 * each person's answer locked on the first tap and kept from the other until
 * both have answered - so neither just agrees - and the answer shown once both
 * have, or after a minute. Two different letters on screen is the point: that
 * is where the talking starts. No skipping, his call; the doubts come after.
 *
 * `SoloPuzzle` is the same bank alone: waiting for somebody, after somebody has
 * gone, or while Rooms is quiet. Tap, see why, another one.
 *
 * 19 SEPTEMBER - "NOT ATTRACTIVE, NOT PROFESSIONAL". His words: the questions
 * were fine, but the playfulness, the interactivity and the pull were far too
 * low - "you gotta be more creative" - and people should come away having
 * learned something. So it plays like two people in a room, which is what the
 * mark has always drawn: YOUR dot (cream) drops onto what you pick; THEIR dot
 * (orange) waits beside their name, breathing while they think and solid once
 * they have locked in, then flies onto their answer the moment both are in.
 * Picking the same letter makes the mark itself; two letters make A vs C. The
 * right answer draws its tick. A code puzzle can then be watched running, line
 * by line (Run.tsx), and every card names the idea it practises.
 *
 * Neither is a score. Nothing about an answer is written anywhere - only which
 * puzzles somebody has already had (`puzzle-seen.ts`), so none comes round twice.
 */

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Icon } from './Icons';
import { Mark } from './Mark';
import { WatchItRun } from './Run';
import {
  choose,
  letter,
  mayReveal,
  puzzleById,
  REVEAL_AFTER_MS,
  seedOf,
  type Puzzle,
  type Together,
} from '@/lib/puzzles';
import { markSeen, useSeenPuzzles } from '@/lib/puzzle-seen';

function Chip({ puzzle }: { puzzle: Puzzle }) {
  return (
    <span className="pz-chip">
      {puzzle.kind === 'code' ? 'CODE' : 'THINKING'} &middot; {puzzle.topic.toUpperCase()}
    </span>
  );
}

function Question({ puzzle, running }: { puzzle: Puzzle; running: boolean }) {
  return (
    <>
      <p className="pz-ask">{puzzle.ask}</p>
      {puzzle.code &&
        (running ? <WatchItRun code={puzzle.code} /> : <pre className="puzzle-code mt-4">{puzzle.code}</pre>)}
    </>
  );
}

function Tick() {
  return (
    <svg className="pz-tick" width="18" height="18" viewBox="0 0 24 24" aria-hidden focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Options({
  puzzle,
  mine,
  theirs,
  revealed,
  locked,
  onPick,
  themDots,
}: {
  puzzle: Puzzle;
  mine: number | null;
  /** Only passed once it may be shown: both have answered. */
  theirs: number | null;
  revealed: boolean;
  locked: boolean;
  onPick: (choice: number) => void;
  /** Where their dot lands, so it can fly there from their name. */
  themDots?: RefObject<(HTMLSpanElement | null)[]>;
}) {
  return (
    <div className={`pz-options${revealed ? ' is-revealed' : ''}`}>
      {puzzle.options.map((text, i) => {
        const right = revealed && i === puzzle.answer;
        const wrong = revealed && mine === i && i !== puzzle.answer;
        const says = [mine === i ? 'your answer' : '', theirs === i ? 'their answer' : '', right ? 'the answer' : '']
          .filter(Boolean)
          .join(', ');
        return (
          <button
            key={text}
            type="button"
            disabled={locked}
            aria-pressed={mine === i}
            onClick={() => onPick(i)}
            className={`pz-option${mine === i ? ' is-mine' : ''}${right ? ' is-right' : ''}${wrong ? ' is-wrong' : ''}`}
          >
            <span className="pz-letter">{right ? <Tick /> : letter(i)}</span>
            <span className="min-w-0">{text}</span>
            <span className="pz-tokens" aria-hidden>
              {mine === i && <span className="pz-dot is-you" />}
              {theirs === i && (
                <span
                  className="pz-dot is-them"
                  ref={(el) => {
                    if (themDots) themDots.current[i] = el;
                  }}
                />
              )}
            </span>
            {says && <span className="sr-only">, {says}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ---- in a room ---------------------------------------------------------- */

export function PairPuzzle({
  state,
  now,
  onPick,
  onReveal,
  onDone,
}: {
  /** Null for the moment before the two browsers have agreed which one. */
  state: Together | null;
  /** Roughly now, from the room's own clock - never read during render. */
  now: number;
  onPick: (choice: number) => void;
  onReveal: () => void;
  onDone: () => void;
}) {
  const [hint, setHint] = useState(false);
  const [running, setRunning] = useState(false);
  const trayDot = useRef<HTMLSpanElement | null>(null);
  const themDots = useRef<(HTMLSpanElement | null)[]>([]);
  const flown = useRef<number | null>(null);

  const puzzle = state ? puzzleById(state.id) : null;
  const both = Boolean(state && state.mine !== null && state.theirs !== null);
  const shownTheirs = state && (both || state.revealed) ? state.theirs : null;

  // Their dot leaves their name and lands on their answer, the moment it may
  // be shown - measured, not guessed, so it flies from wherever the layout put
  // it on this screen.
  useLayoutEffect(() => {
    if (shownTheirs === null || flown.current === shownTheirs) return;
    flown.current = shownTheirs;
    const target = themDots.current[shownTheirs];
    const from = trayDot.current?.getBoundingClientRect();
    const to = target?.getBoundingClientRect();
    if (!target || !from || !to) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    target.animate(
      [
        { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(1.5)`, opacity: 0.7 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 640, easing: 'cubic-bezier(0.2, 0.8, 0.25, 1.15)' },
    );
  }, [shownTheirs]);

  if (!state || !puzzle) {
    return (
      <div className="card pz-card w-full min-w-0 max-w-[52rem] shrink-0 p-5 md:p-7">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          A QUICK ONE FIRST
        </p>
        <p className="t-label mt-4 flex items-center gap-3" style={{ color: 'var(--on-ink-label)' }}>
          <Mark size={26} motion="wait" />
          FINDING ONE NEITHER OF YOU HAS SEEN
        </p>
      </div>
    );
  }

  const open = mayReveal(state, now);
  const left = Math.max(0, 1 - (now - state.at) / REVEAL_AFTER_MS);
  const same = both && state.mine === state.theirs;
  const theirWord =
    state.theirs === null ? 'THINKING' : shownTheirs !== null ? `SAID ${letter(shownTheirs)}` : 'LOCKED IN';

  return (
    <div className="card pz-card settle w-full min-w-0 max-w-[52rem] shrink-0 p-5 md:p-7">
      {!state.revealed && !both && (
        <div className="pz-clock" aria-hidden>
          <span style={{ transform: `scaleX(${left})` }} />
        </div>
      )}

      <div className="pz-top">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          A QUICK ONE FIRST &mdash; THE SAME ON BOTH SCREENS
        </p>
        <Chip puzzle={puzzle} />
      </div>

      <div className="pz-players">
        <span className="pz-player">
          <span className="pz-dot is-you is-still" />
          YOU <em>{state.mine === null ? 'THINKING' : `SAID ${letter(state.mine)}`}</em>
        </span>
        <span className="pz-player">
          <span
            ref={trayDot}
            className={`pz-dot is-them is-still${state.theirs === null ? ' is-thinking breathe' : ''}`}
          />
          THEM <em>{theirWord}</em>
        </span>
      </div>

      <Question puzzle={puzzle} running={running} />
      <Options
        puzzle={puzzle}
        mine={state.mine}
        theirs={shownTheirs}
        revealed={state.revealed}
        locked={state.mine !== null || state.revealed}
        onPick={onPick}
        themDots={themDots}
      />

      <div className="mt-6">
        {state.revealed ? (
          <>
            <p className="pz-verdict is-right">THE ANSWER IS {letter(puzzle.answer)}</p>
            <p className="t-read mt-2 max-w-[56ch]">{puzzle.why}</p>
          </>
        ) : both ? (
          same ? (
            <div className="pz-moment settle">
              <Mark size={40} motion="meet" />
              <p className="pz-verdict is-right">YOU BOTH SAID {letter(state.mine as number)}. SAY WHY, THEN CHECK.</p>
            </div>
          ) : (
            <div className="pz-moment settle">
              <span className="pz-big is-you">{letter(state.mine as number)}</span>
              <span className="pz-vs">VS</span>
              <span className="pz-big is-them">{letter(state.theirs as number)}</span>
              <p className="pz-verdict is-right">TWO ANSWERS. MAKE YOUR CASE, THEN CHECK.</p>
            </div>
          )
        ) : (
          <>
            <p className="pz-verdict">
              {state.mine !== null
                ? 'LOCKED IN. WAITING FOR THEIRS.'
                : state.theirs !== null
                  ? 'THEY’VE LOCKED IN. YOUR TURN.'
                  : 'PICK ONE. THEN SAY WHY.'}
            </p>
            {hint && <p className="t-read mt-2 max-w-[56ch]" style={{ color: 'var(--on-ink-read)' }}>{puzzle.hint}</p>}
          </>
        )}

        <div className="actions mt-5">
          {!state.revealed && !hint && (
            <button type="button" onClick={() => setHint(true)} className="btn-quiet">
              A HINT
            </button>
          )}
          {state.revealed && puzzle.code && !running && (
            <button type="button" onClick={() => setRunning(true)} className="btn btn-secondary">
              Watch it run
            </button>
          )}
          {state.revealed ? (
            <button type="button" onClick={onDone} className="btn btn-primary">
              On to your doubts
              <Icon name="arrow" size={18} />
            </button>
          ) : (
            <button type="button" onClick={onReveal} disabled={!open} className="btn btn-primary">
              {open ? 'Show the answer' : state.mine === null ? 'Pick an answer first' : 'Waiting for theirs'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---- alone -------------------------------------------------------------- */

export function SoloPuzzle({ userId, label }: { userId: string | null; label: string }) {
  const seen = useSeenPuzzles(userId);
  /** Held once answered, so the list changing underneath never swaps it. */
  const [pinned, setPinned] = useState<string | null>(null);
  /** Passed over this visit, so "another one" moves on even before it is saved. */
  const [passed, setPassed] = useState<string[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const [running, setRunning] = useState(false);

  if (!seen) return null;
  const puzzle =
    (pinned ? puzzleById(pinned) : null) ??
    choose([...seen, ...passed], [], seedOf(userId ?? 'signed-out') + passed.length);

  const next = () => {
    setPassed((p) => [...p, puzzle.id]);
    setPinned(null);
    setPicked(null);
    setHint(false);
    setRunning(false);
  };
  const right = picked !== null && picked === puzzle.answer;

  return (
    <section className="card pz-card w-full min-w-0 max-w-[46rem] p-5 md:p-7">
      {/* Keyed, so each new puzzle is dealt in rather than swapped under them. */}
      <div key={puzzle.id} className="pz-deal">
        <div className="pz-top">
          <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
            {label}
          </p>
          <Chip puzzle={puzzle} />
        </div>
        <Question puzzle={puzzle} running={running} />
        <Options
          puzzle={puzzle}
          mine={picked}
          theirs={null}
          revealed={picked !== null}
          locked={picked !== null}
          onPick={(choice) => {
            setPinned(puzzle.id);
            setPicked(choice);
            markSeen(userId, puzzle.id);
          }}
        />
        <div className="mt-6">
          {picked === null ? (
            hint ? (
              <p className="t-read max-w-[56ch]" style={{ color: 'var(--on-ink-read)' }}>
                {puzzle.hint}
              </p>
            ) : (
              <button type="button" onClick={() => setHint(true)} className="btn-quiet">
                A HINT
              </button>
            )
          ) : (
            <>
              <p className={`pz-verdict settle${right ? ' is-right' : ''}`}>
                {right ? 'RIGHT.' : `NOT QUITE. IT’S ${letter(puzzle.answer)}.`}
              </p>
              <p className="t-read mt-2 max-w-[56ch]">{puzzle.why}</p>
              <div className="actions mt-5">
                {puzzle.code && !running && (
                  <button type="button" onClick={() => setRunning(true)} className="btn btn-secondary">
                    Watch it run
                  </button>
                )}
                <button type="button" onClick={next} className="btn btn-secondary">
                  Another one
                  <Icon name="arrow" size={18} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
