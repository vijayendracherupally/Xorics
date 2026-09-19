'use client';

/**
 * One write-up.
 *
 * The rounds in order, in the words of the person who sat them, and then the
 * two things that make it readable honestly.
 *
 * "WE HAVE NOT CHECKED A WORD OF THIS" is not a footer. It sits under the
 * company name at a size somebody reads, because a reader deciding how much to
 * trust something needs that before they read it rather than after. There is no
 * verified badge and there never will be: we cannot verify any of this, and a
 * badge would be a lie we then had to maintain. What replaces verification is
 * everything we DO know - when it was posted, how old the account is, how many
 * others they have written - all of it observed rather than claimed, so
 * somebody can weigh it themselves.
 *
 * And the package figure carries its own warning, unhedged, because overstating
 * it is close to universal in Indian placements and a product that displays the
 * number without saying so is participating.
 *
 * DRAWN BY THE SERVER FIRST (19 September). `page.tsx` reads the write-up from
 * the public view and hands it in as `initial`, so the HTML carries every word
 * of it - an assistant, a link preview or a search engine reading the page
 * without running it used to get an empty <main>. The browser's own shelf still
 * loads as before and wins once it has the write-up (it is fresher); until then,
 * or if it never finds it (it holds the newest 500), the server's copy stands.
 * Nothing that depends on who is looking - the report control, the
 * not-published line - is drawn until the browser knows, so the server's HTML
 * and the first render in the browser are the same.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { PACKAGE_WARNING, UNCHECKED, summary, type Writeup } from '@/lib/writeup';
import { NOT_PUBLISHED, reportWriteup, useWriteups, type Reported } from '@/lib/writeups';
import { WRITEUP_REPORTS, type WriteupReport } from '@/lib/moderation';
import { useUser } from '@/lib/use-user';
import { Icon } from '@/components/Icons';

export function WriteupView({
  id,
  initial,
  gone = false,
}: {
  id: string;
  initial: Writeup | null;
  /** The server asked and it is not one anybody may read: say so now, not after the browser asks again. */
  gone?: boolean;
}) {
  const shelf = useWriteups();

  const writeup = useMemo(
    () => shelf.all.find((w) => w.id === id) ?? initial,
    [shelf.all, id, initial],
  );

  if (!writeup && !shelf.ready && !gone) return <main className="min-h-screen" />;

  if (!writeup) {
    return (
      <main className="flex min-h-screen flex-col justify-between gap-16">
        <header className="page-head">
          <Link href="/experiences" className="btn-quiet">
            <Icon name="back" size={18} />
            ALL WRITE-UPS
          </Link>
        </header>
        <div className="px-5 md:px-16">
          <h1 className="t-display max-w-[16ch]">That one is not here.</h1>
        </div>
        <div className="action-bar">
          <Link href="/experiences" className="btn btn-primary">
            Read the others
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <Link href="/experiences" className="btn-quiet">
          <Icon name="back" size={18} />
          ALL WRITE-UPS
        </Link>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          {writeup.happened.toUpperCase() || 'WHEN NOT SAID'}
          {writeup.how && `  /  ${writeup.how.toUpperCase()}`}
        </p>
      </header>

      {shelf.ready && shelf.kind === 'local' && (
        <p className="t-label mt-9 max-w-[88ch] px-5 md:px-16" style={{ color: 'var(--accent)' }}>
          {NOT_PUBLISHED}
        </p>
      )}

      <div className="mt-14 px-5 md:px-16">
        <h1 className="t-display">{writeup.company}</h1>
        <p className="t-label mt-4" style={{ color: 'var(--on-ink-label)' }}>
          {summary(writeup).join('  /  ').toUpperCase()}
        </p>

        {/* Still under the company name, before a word of it is read - but one
            short line now, not a paragraph in the brightest ink. The paper
            panel of account ages and gaps that used to close the page went
            too: detail nobody reading an interview came for. */}
        <p className="t-label mt-2" style={{ color: 'var(--on-ink-faint)' }}>
          {UNCHECKED.toUpperCase()}
          {writeup.package.trim() && ` ${PACKAGE_WARNING.toUpperCase()}`}
        </p>
      </div>

      <div className="mt-12 flex-1 px-5 md:px-16">
        {writeup.rounds.map((round, i) => (
            <div key={`${i}-${round.what}`} className="rule-top flex flex-col gap-2 py-7 md:flex-row md:gap-10">
              <div className="t-label shrink-0 md:w-[200px]">
                <span style={{ color: 'var(--accent)' }}>ROUND {i + 1}</span>
                <br />
                <span style={{ color: 'var(--on-ink-faint)' }}>
                  {[round.what, round.howLong].filter(Boolean).join(', ')}
                </span>
              </div>
              <p className="t-read min-w-0 flex-1 max-w-[62ch]" style={{ color: 'var(--on-ink)' }}>
                {round.said}
              </p>
            </div>
        ))}

        {writeup.advice && (
          <div className="rule-top flex flex-col gap-2 py-7 md:flex-row md:gap-10">
            <p className="t-label shrink-0 md:w-[200px]" style={{ color: 'var(--on-ink)' }}>
              WHAT I WOULD TELL
              <br />
              SOMEBODY ELSE
            </p>
            <p
              className="min-w-0 flex-1 max-w-[46ch] t-lede"
              style={{ lineHeight: 1.3, letterSpacing: '-0.022em' }}
            >
              {writeup.advice}
            </p>
          </div>
        )}
      </div>

      {/* Only once the browser knows which store this is. */}
      {shelf.ready && <Report id={writeup.id} local={shelf.kind === 'local'} />}

      <footer className="action-bar mt-12">
        <Link href="/experiences" className="btn btn-secondary">
          All write-ups
        </Link>
        <Link href="/write-up" className="btn btn-primary">
          Add yours
        </Link>
      </footer>
    </main>
  );
}

/**
 * Telling us this one should come down.
 *
 * His rule, 14 September: anybody can read these and anybody can write them,
 * so a reader who finds something wrong needs a way to say so - and a report is
 * an opinion, not a verdict. Three different accounts take it down until we
 * have looked (moderation.sql), and nothing is ever deleted by a report.
 * Signed in only, because a report nobody has to own is one person reloading
 * until anything they dislike is gone. Quiet on purpose: this sits under a
 * stranger's interview, and the page is for reading it.
 */
function Report({ id, local }: { id: string; local: boolean }) {
  const { user, loading } = useUser();
  const [state, setState] = useState<'closed' | 'choosing' | 'sending' | Reported>('closed');

  // Not "sign in to report" at somebody who is signed in and not read yet.
  if (local || loading) return null;

  const send = async (why: WriteupReport) => {
    setState('sending');
    setState(await reportWriteup(id, why));
  };

  const after: Record<Exclude<Reported, 'failed'>, string> = {
    noted: 'THANKS — WE’LL LOOK AT IT.',
    hidden: 'THANKS — WE’LL LOOK AT IT.',
    gone: 'THANKS — WE’LL LOOK AT IT.',
    yours: 'THIS ONE IS YOURS.',
    absent: 'REPORTING ISN’T SWITCHED ON YET.',
  };

  return (
    <div className="mt-12 px-5 md:px-16">
      {!user ? (
        <Link href="/#get-in" className="btn-quiet" style={{ color: 'var(--on-ink-faint)' }}>
          SIGN IN TO REPORT THIS
        </Link>
      ) : state === 'closed' || state === 'failed' ? (
        <>
          {state === 'failed' && (
            <p className="t-label" style={{ color: 'var(--accent)' }}>
              THAT DIDN&rsquo;T GO THROUGH &mdash; TRY AGAIN.
            </p>
          )}
          <button
            type="button"
            className="btn-quiet"
            style={{ color: 'var(--on-ink-faint)' }}
            onClick={() => setState('choosing')}
          >
            REPORT THIS WRITE-UP
          </button>
        </>
      ) : state === 'choosing' || state === 'sending' ? (
        <div className="settle rule-top pt-6">
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            WHAT IS WRONG WITH IT
          </p>
          <ul className="mt-2 flex flex-col">
            {WRITEUP_REPORTS.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  disabled={state === 'sending'}
                  onClick={() => void send(r.id)}
                  className="cursor-pointer text-left"
                  style={{ fontSize: 'var(--fs-read)', minHeight: 44, color: 'var(--on-ink-label)' }}
                >
                  {r.label}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-quiet mt-2" onClick={() => setState('closed')}>
            NOT NOW
          </button>
        </div>
      ) : (
        <p className="settle t-label" style={{ color: 'var(--on-ink-faint)' }}>
          {after[state]}
        </p>
      )}
    </div>
  );
}
