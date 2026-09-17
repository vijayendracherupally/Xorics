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
 * Neither is a score. Nothing about an answer is written anywhere - only which
 * puzzles somebody has already had (`puzzle-seen.ts`), so none comes round twice.
 */

import { useState } from 'react';
import { Icon } from './Icons';
import {
  choose,
  letter,
  mayReveal,
  puzzleById,
  seedOf,
  type Puzzle,
  type Together,
} from '@/lib/puzzles';
import { markSeen, useSeenPuzzles } from '@/lib/puzzle-seen';

function Question({ puzzle }: { puzzle: Puzzle }) {
  return (
    <>
      <p className="t-read mt-3 max-w-[56ch]" style={{ color: 'var(--on-ink)' }}>
        {puzzle.ask}
      </p>
      {puzzle.code && <pre className="puzzle-code mt-4">{puzzle.code}</pre>}
    </>
  );
}

function Options({
  puzzle,
  mine,
  theirs,
  revealed,
  onPick,
}: {
  puzzle: Puzzle;
  mine: number | null;
  /** Only passed once it may be shown: both have answered. */
  theirs: number | null;
  revealed: boolean;
  onPick: (choice: number) => void;
}) {
  const locked = mine !== null || revealed;
  return (
    <div className={`puzzle-options mt-5${revealed ? ' is-revealed' : ''}`}>
      {puzzle.options.map((text, i) => {
        const right = revealed && i === puzzle.answer;
        const tags = [
          mine === i && theirs !== null ? 'YOU' : null,
          theirs === i ? 'THEM' : null,
          right ? 'ANSWER' : null,
        ].filter(Boolean);
        return (
          <button
            key={text}
            type="button"
            disabled={locked}
            aria-pressed={mine === i}
            onClick={() => onPick(i)}
            className={`btn btn-secondary puzzle-option${right ? ' is-right' : ''}`}
          >
            <span className="puzzle-letter">{letter(i)}</span>
            <span className="min-w-0 flex-1">{text}</span>
            {tags.length > 0 && <span className="puzzle-tag">{tags.join(' · ')}</span>}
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
  const puzzle = state ? puzzleById(state.id) : null;

  if (!state || !puzzle) {
    return (
      <div className="flex shrink-0 flex-col gap-8 pb-6">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          A QUICK ONE FIRST
        </p>
      </div>
    );
  }

  const both = state.mine !== null && state.theirs !== null;
  const open = mayReveal(state, now);
  const status = state.revealed
    ? `THE ANSWER IS ${letter(puzzle.answer)}`
    : both
      ? state.mine === state.theirs
        ? `YOU BOTH SAID ${letter(state.mine as number)}. SAY WHY.`
        : `YOU SAID ${letter(state.mine as number)}, THEY SAID ${letter(state.theirs as number)}. TALK IT THROUGH.`
      : state.mine !== null
        ? 'LOCKED IN. WAITING FOR THEIRS.'
        : state.theirs !== null
          ? 'THEY’VE ANSWERED'
          : 'ANSWER IT, THEN SAY WHY';

  return (
    <div className="settle flex shrink-0 flex-col gap-8 pb-6">
      <div>
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          A QUICK ONE FIRST &mdash; THE SAME PUZZLE ON BOTH SCREENS
        </p>
        <Question puzzle={puzzle} />
        <Options
          puzzle={puzzle}
          mine={state.mine}
          theirs={both || state.revealed ? state.theirs : null}
          revealed={state.revealed}
          onPick={onPick}
        />
      </div>

      <div>
        <p
          className="t-label"
          style={{ color: both || state.revealed ? 'var(--accent)' : 'var(--on-ink-label)' }}
        >
          {status}
        </p>
        {state.revealed ? (
          <p className="t-read mt-3 max-w-[56ch]">{puzzle.why}</p>
        ) : (
          hint && (
            <p className="t-read mt-3 max-w-[56ch]" style={{ color: 'var(--on-ink-read)' }}>
              {puzzle.hint}
            </p>
          )
        )}
        <div className="actions mt-5">
          {!state.revealed && !hint && (
            <button type="button" onClick={() => setHint(true)} className="btn-quiet">
              A HINT
            </button>
          )}
          {state.revealed ? (
            <button type="button" onClick={onDone} className="btn btn-primary">
              On to your doubts
              <Icon name="arrow" size={18} />
            </button>
          ) : (
            <button type="button" onClick={onReveal} disabled={!open} className="btn btn-primary">
              {open
                ? 'Show the answer'
                : state.mine === null
                  ? 'Pick an answer first'
                  : 'Waiting for their answer'}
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

  if (!seen) return null;
  const puzzle =
    (pinned ? puzzleById(pinned) : null) ??
    choose([...seen, ...passed], [], seedOf(userId ?? 'signed-out') + passed.length);

  const next = () => {
    setPassed((p) => [...p, puzzle.id]);
    setPinned(null);
    setPicked(null);
    setHint(false);
  };

  return (
    <section className="settle card max-w-[46rem] p-5 md:p-7">
      <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
        {label}
      </p>
      <Question puzzle={puzzle} />
      <Options
        puzzle={puzzle}
        mine={picked}
        theirs={null}
        revealed={picked !== null}
        onPick={(choice) => {
          setPinned(puzzle.id);
          setPicked(choice);
          markSeen(userId, puzzle.id);
        }}
      />
      <div className="mt-5">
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
            <p
              className="t-label"
              style={{ color: picked === puzzle.answer ? 'var(--accent)' : 'var(--on-ink-label)' }}
            >
              {picked === puzzle.answer ? 'RIGHT' : `NOT QUITE. IT’S ${letter(puzzle.answer)}`}
            </p>
            <p className="t-read mt-2 max-w-[56ch]">{puzzle.why}</p>
            <button type="button" onClick={next} className="btn btn-secondary mt-5">
              Another one
              <Icon name="arrow" size={18} />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
