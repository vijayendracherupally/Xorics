'use client';

/**
 * A doubt, the way a list shows one: what they are asking as a title, and their
 * own words under it - two lines of them, until somebody asks for the rest.
 *
 * WHY THIS EXISTS. The lobby set a posted doubt as the whole paragraph at lede
 * size, so one person who had talked for a minute filled the screen. His words,
 * 10 September: "how could we even place the entire thing into one place". Every
 * list anybody uses gives a post a title and a preview.
 *
 * The title is what the reading heard them ask (`asks.ts`), one line per doubt.
 * With no reading it is the start of what they said, and the preview carries on
 * from there rather than printing the same words twice.
 *
 * Lobby, Home and both door screens use this one, so a card reads the same
 * everywhere it appears.
 */

import { useState } from 'react';
import { titlesFor } from '@/lib/asks';
import { HELD_BACK, fitToShow } from '@/lib/moderation';

/** Past this the preview is folded to two lines with a way to open it. */
const FOLD_OVER = 150;

export function DoubtCard({
  asks,
  said,
  paper = false,
}: {
  asks?: string[];
  said: string;
  /** On a paper screen - the door - the greys are the paper set. */
  paper?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const flat = said.replace(/\s+/g, ' ').trim();
  const titles = titlesFor(asks, flat);
  const read = (asks ?? []).some((a) => a.trim());
  const rest = read ? flat : flat.slice((titles[0] ?? '').replace(/…$/, '').length).trim();
  const faint = paper ? 'var(--on-paper-label)' : 'var(--on-ink-faint)';

  // This came from somebody else's browser. Our page never sends what fails
  // this; a hand-made one can, and a card is the biggest type they would get
  // in front of a stranger - in Rooms, on Home, and on the door.
  if (!fitToShow(said) || !(asks ?? []).every(fitToShow)) {
    return (
      <p className="t-label" style={{ color: faint }}>
        {HELD_BACK}
      </p>
    );
  }

  return (
    <div className="min-w-0">
      <div className="flex flex-col gap-1.5">
        {titles.map((title) => (
          <p
            key={title}
            className="t-lede"
            style={{ lineHeight: 1.25, letterSpacing: '-0.02em', fontWeight: 500 }}
          >
            {title}
          </p>
        ))}
      </div>

      {rest && (
        <p
          className={`t-read mt-2 max-w-[68ch] ${open ? '' : 'line-clamp-2'}`}
          style={{ color: faint }}
        >
          {rest}
        </p>
      )}

      {rest.length > FOLD_OVER && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="btn-quiet"
          style={{ color: faint }}
        >
          {open ? 'SHOW LESS' : 'READ ALL'}
        </button>
      )}
    </div>
  );
}
