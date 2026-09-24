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
import { AUTO_MS, clock, secondsLeft } from '@/lib/joining';
import type { WaitingPeer } from '@/lib/matching';
import { DoubtCard } from './DoubtCard';
import { Icon } from './Icons';
import { Mark } from './Mark';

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
      <div className="stagger px-5 pt-11 md:px-16 md:pt-16">
        <span style={{ color: 'var(--on-paper)' }}>
          <Mark size={56} motion="wait" />
        </span>
        <p className="eyebrow mt-6">
          <span className="breathe">●</span> KNOCKING
        </p>
        <h1 className="screen-title max-w-[20ch]">Waiting for them to let you in.</h1>
        <p className="screen-sub">It takes a few seconds. If nobody answers, you&rsquo;re back in the rooms.</p>
      </div>

      <div className="px-5 pt-10 md:px-16">
        <section className="panel max-w-[64ch]">
          <div className="panel-head">
            <span>THEIR ROOM</span>
          </div>
          <div className="panel-body">
            <DoubtCard asks={peer.asks} said={peer.said} brief={peer.brief} paper />
          </div>
        </section>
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
  const share = Math.max(0, Math.min(1, (askedAt + AUTO_MS - now) / AUTO_MS));
  const posted = peer.said.trim().length > 0;

  // A decision with a clock on it. No tab bar to wander off through - leaving
  // mid-decision tears down the channel it is being made over - and paper,
  // because the system is the one asking.
  useChrome({ paper: true, focus: true });

  return (
    <main className="on-paper door-in flex min-h-screen shrink-0 flex-col">
      <div className="stagger px-5 pt-11 md:px-16 md:pt-16">
        <span style={{ color: 'var(--on-paper)' }}>
          <Mark size={56} motion="wait" />
        </span>
        <p className="eyebrow mt-6">SOMEBODY WANTS TO JOIN YOUR ROOM</p>
        <h1 className="screen-title max-w-[20ch]">Someone&rsquo;s at your door.</h1>
        {!posted && (
          <p className="screen-sub">They haven&rsquo;t put up a doubt of their own. They read yours.</p>
        )}
      </div>

      <div className="flex-1 px-5 pt-8 md:px-16">
        {posted && (
          <section className="panel max-w-[64ch]">
            <div className="panel-head">
              <span>WHAT THEY&rsquo;RE STUCK ON</span>
            </div>
            <div className="panel-body">
              <DoubtCard asks={peer.asks} said={peer.said} brief={peer.brief} paper />
            </div>
          </section>
        )}
      </div>

      {/* Pinned: the clock and both answers are the whole screen, and a long
          doubt must never push them under the fold while the room opens by
          itself - which is what happened on 9 September. The bar drains so
          the clock can be read at a glance. */}
      <div className="sticky bottom-0 mt-10" style={{ background: 'var(--paper)' }}>
        <div className="door-clock" aria-hidden>
          <span style={{ transform: `scaleX(${share})` }} />
        </div>
        <div className="action-bar" style={{ borderTop: 0 }}>
          <p className="action-note t-label" style={{ color: 'var(--on-paper-label)' }}>
            OPENS BY ITSELF IN <span style={{ color: 'var(--accent)' }}>{clock(left)}</span>
          </p>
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
