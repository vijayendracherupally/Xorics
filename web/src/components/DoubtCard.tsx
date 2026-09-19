'use client';

/**
 * A doubt, the way a list shows one: what they are asking as a title, then the
 * problem - until somebody asks for the rest.
 *
 * WHY THIS EXISTS. The lobby set a posted doubt as the whole paragraph at lede
 * size, so one person who had talked for a minute filled the screen. His words,
 * 10 September: "how could we even place the entire thing into one place". Every
 * list anybody uses gives a post a title and a preview.
 *
 * The title is what the reading heard them ask (`asks.ts`), one line per doubt.
 * Under it, since 19 September, THE PROBLEM as they let it stand on the
 * read-back (`brief.ts`) - because a title and a minute of rough transcription
 * is enough for Coin Change and nothing like enough for a problem from a class
 * assignment or somebody's own project, and his rule is that the other person
 * "should really understand what exactly this user is trying to say". Opened,
 * it adds what they tried, where it breaks, and their own words last.
 *
 * With no reading at all the title is the start of what they said, and the
 * preview carries on from there rather than printing the same words twice.
 *
 * Lobby, Home and both door screens use this one, so a card reads the same
 * everywhere it appears.
 */

import { useState } from 'react';
import { titlesFor } from '@/lib/asks';
import { showable, type Brief } from '@/lib/brief';
import { HELD_BACK, fitToShow } from '@/lib/moderation';

/** Past this the preview is folded to two lines with a way to open it. */
const FOLD_OVER = 150;

export function DoubtCard({
  asks,
  said,
  brief,
  paper = false,
}: {
  asks?: string[];
  said: string;
  /** The problem as they let it stand. Absent from an older build, or no reading. */
  brief?: Brief | null;
  /** On a paper screen - the door - the greys are the paper set. */
  paper?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const flat = said.replace(/\s+/g, ' ').trim();
  const titles = titlesFor(asks, flat);
  const read = (asks ?? []).some((a) => a.trim());
  const rest = read ? flat : flat.slice((titles[0] ?? '').replace(/…$/, '').length).trim();
  const faint = paper ? 'var(--on-paper-label)' : 'var(--on-ink-faint)';
  const body = paper ? 'var(--on-paper-read)' : 'var(--on-ink-read)';
  // A brief that fails the screen is dropped, not the card: the title and their
  // words passed on their own, and a hand-made client is the only way here.
  const problem = brief && showable(brief) ? brief : null;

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

      {problem ? (
        <>
          <p className={`t-read mt-2 max-w-[68ch] ${open ? '' : 'line-clamp-2'}`} style={{ color: body }}>
            {problem.problem}
          </p>
          {open && (
            <dl className="settle mt-4 flex max-w-[68ch] flex-col gap-3">
              {problem.known && <Part label="LOOKS LIKE" text={problem.known} faint={faint} body={body} />}
              {problem.tried && <Part label="TRIED" text={problem.tried} faint={faint} body={body} />}
              {problem.stuck && <Part label="STUCK AT" text={problem.stuck} faint={faint} body={body} />}
              {flat && <Part label="IN THEIR WORDS" text={flat} faint={faint} body={faint} />}
            </dl>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="btn-quiet"
            style={{ color: faint }}
          >
            {open ? 'SHOW LESS' : 'READ ALL'}
          </button>
        </>
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}

function Part({ label, text, faint, body }: { label: string; text: string; faint: string; body: string }) {
  return (
    <div>
      <dt className="t-label" style={{ color: faint }}>
        {label}
      </dt>
      <dd className="t-read mt-0.5" style={{ color: body }}>
        {text}
      </dd>
    </div>
  );
}
