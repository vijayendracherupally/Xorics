'use client';

/**
 * Somebody wants to join your room - and, in this same file on purpose, the
 * other side of that moment: you knocked, and you are waiting.
 *
 * THEY CHOSE YOU AND YOU DID NOT CHOOSE THEM, so this path stops at a door. The
 * matcher's path never does - nobody chose anybody there. Twelve seconds, then it
 * opens by itself and the screen says so, because a press to proceed would turn
 * every hesitation into a refusal by accident. The clocks live in joining.ts.
 *
 * CUT TO WHAT SOMEBODY DECIDING NEEDS, 10 September. This screen carried a
 * paragraph about consent, a panel of what we do not know about the stranger, a
 * promise, a reassurance about the microphone and a sentence explaining the
 * refuse button - on a twelve-second clock. His words: "why are you being so
 * detailist on every page". What is left is their words, the clock and the two
 * answers. It now claims nothing about the stranger at all, which is the
 * strictest way to keep the rule that it must never claim anything false: the
 * artboard's "41 sessions, never reported" was never built, and our reading of
 * them is no longer handed to a third person either.
 *
 * SOMEBODY WHO HAS NOT POSTED CAN KNOCK. Reading the lobby before you have a
 * doubt of your own is the commonest way in, and that knock arrives with no
 * sentence at all - so it says so, rather than drawing a blank under a label.
 */

import { useChrome } from '@/lib/chrome';
import { clock, secondsLeft } from '@/lib/joining';
import type { WaitingPeer } from '@/lib/matching';
import { DoubtCard } from './DoubtCard';
import { Icon } from './Icons';

/**
 * You walked into somebody's room. No countdown on this side: the clock belongs
 * to the person deciding, and a timer in front of somebody waiting to be judged
 * turns a pause into a verdict arriving. joining.ts's GIVE_UP_MS ends it.
 */
export function Knocking({ peer, onStop }: { peer: WaitingPeer; onStop: () => void }) {
  // Paper, and a decision in progress: the frame goes paper with it and the tab
  // bar steps aside, the same as it does for the other half of this moment.
  useChrome({ paper: true, focus: true });

  return (
    <main className="on-paper door-in flex min-h-screen shrink-0 flex-col justify-between">
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--on-paper)' }}>
          <span className="breathe" style={{ color: 'var(--accent)' }}>
            ●
          </span>
          {'  '}WAITING FOR THEM TO LET YOU IN
        </p>
      </header>

      <div className="px-5 md:px-16">
        <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
          THEIR ROOM
        </p>
        <div className="mt-3 max-w-[60ch]">
          <DoubtCard asks={peer.asks} said={peer.said} brief={peer.brief} paper />
        </div>
      </div>

      <div className="action-bar mt-10">
        <button type="button" onClick={onStop} className="btn btn-secondary">
          Cancel
        </button>
      </div>
    </main>
  );
}

export default function Joining({
  peer,
  askedAt,
  now,
  onLetIn,
  onTurnAway,
}: {
  peer: WaitingPeer;
  askedAt: number;
  now: number;
  onLetIn: () => void;
  onTurnAway: () => void;
}) {
  const left = secondsLeft(askedAt, now);
  const posted = peer.said.trim().length > 0;

  // A decision with a clock on it. No tab bar to wander off through - leaving
  // mid-decision tears down the channel it is being made over - and paper,
  // because the system is the one asking.
  useChrome({ paper: true, focus: true });

  return (
    <main className="on-paper door-in flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--on-paper)' }}>
          SOMEBODY WANTS TO JOIN YOUR ROOM
        </p>
      </header>

      <div className="mt-12 flex-1 px-5 md:mt-16 md:px-16">
        {posted ? (
          <>
            <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
              WHAT THEY&rsquo;RE STUCK ON
            </p>
            <div className="mt-3 max-w-[60ch]">
              <DoubtCard asks={peer.asks} said={peer.said} brief={peer.brief} paper />
            </div>
          </>
        ) : (
          <h1 className="t-head max-w-[22ch]">
            They haven&rsquo;t posted a doubt of their own. They read yours.
          </h1>
        )}
      </div>

      {/* Pinned: the clock and both answers are the whole screen, and a long
          doubt must never push them under the fold while the room opens by
          itself - which is what happened on 9 September. */}
      <div className="sticky bottom-0 mt-10" style={{ background: 'var(--paper)' }}>
        <p className="t-label px-5 pt-5 md:px-16" style={{ color: 'var(--on-paper-label)' }}>
          OPENS BY ITSELF IN <span style={{ color: 'var(--on-paper)' }}>{clock(left)}</span>
        </p>
        <div className="action-bar">
          <button type="button" onClick={onTurnAway} className="btn btn-secondary">
            Not this one
          </button>
          <button type="button" onClick={onLetIn} className="btn btn-primary">
            <Icon name="mic" size={20} />
            Let them in
          </button>
        </div>
      </div>
    </main>
  );
}
