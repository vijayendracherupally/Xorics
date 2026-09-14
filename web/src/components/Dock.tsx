'use client';

/**
 * The microphone, in the same place on every screen where somebody talks.
 *
 * There were five speaking screens and five microphones: a 44px square in the
 * bottom-left corner of a 1149px bar on `/speak`, a caps text button on
 * `/debrief`, `/write-up` and `/assessment`, and a copy of the first one on
 * `/return` - plus a second, text-only toggle on `/speak` sitting above its own
 * square. His words, 10 September: "even to start the microphone button doesn't
 * seem to be placed at the right place".
 *
 * The place is the one every voice product on a phone already taught people:
 * bottom centre, under the thumb, one big square. Whatever gets you out of the
 * screen sits to its right, anything secondary to its left. Voice Memos,
 * WhatsApp's voice note, a camera shutter - the same three slots.
 *
 * Its top edge is the old "how much has been said" line, which approaches the
 * full width and never arrives. It is deliberately not a progress bar: there is
 * no point at which somebody has said enough.
 */

import { Icon } from './Icons';

export function Dock({
  listening,
  supported,
  onMic,
  left,
  right,
  said,
}: {
  listening: boolean;
  /** This browser has no speech engine at all. The field still takes typing. */
  supported: boolean;
  onMic: () => void;
  /** The quiet thing: clear it, not now. Short, because a phone gives it 130px. */
  left?: React.ReactNode;
  /** The way on. */
  right?: React.ReactNode;
  /** Words so far, for the line along the top. Omit and the line stays a rule. */
  said?: number;
}) {
  const share = said === undefined ? null : 1 - Math.exp(-said / 45);

  return (
    <div className="dock">
      <div className="dock-meter" aria-hidden>
        {share !== null && <span style={{ width: `${share * 100}%` }} />}
      </div>

      <div className="dock-left">{left}</div>

      <button
        type="button"
        className="mic"
        data-on={listening}
        disabled={!supported}
        onClick={onMic}
        aria-pressed={listening}
        aria-label={
          !supported
            ? 'This browser cannot listen - type instead'
            : listening
              ? 'Pause the microphone'
              : 'Start the microphone'
        }
        title={supported ? 'Esc starts and stops the microphone' : undefined}
      >
        <Icon name={!supported ? 'micOff' : listening ? 'pause' : 'mic'} size={26} />
      </button>

      <div className="dock-right">{right}</div>
    </div>
  );
}
