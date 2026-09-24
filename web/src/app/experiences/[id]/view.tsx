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
import { PACKAGE_WARNING, UNCHECKED, type Writeup } from '@/lib/writeup';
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
        <div className="stagger px-5 md:px-16">
          <p className="eyebrow">NOT HERE</p>
          <h1 className="screen-title max-w-[16ch]">That one is not here.</h1>
          <p className="screen-sub">It may have been taken down, or the link is wrong.</p>
        </div>
        <div className="action-bar">
          <Link href="/experiences" className="btn btn-primary">
            Read the others
            <Icon name="arrow" size={18} />
          </Link>
        </div>
      </main>
    );
  }

  /*
   * LAID OUT AS AN ARTICLE, 24 SEPTEMBER. His words: he could not "see the
   * professionalism anyway" in the write-ups. It was a giant company name, a
   * line of caps, and rounds separated by hairlines beside a 200px caps column.
   * Now: the company as a heading with its facts as chips, the rounds as a
   * numbered timeline you read down, and the facts and their advice in a
   * column beside it. UNCHECKED stays under the name, before a word is read.
   */
  const facts: [string, string][] = [
    ['ROLE', writeup.role],
    ['WHEN', writeup.happened],
    ['HOW THEY GOT IN', writeup.how ? HOW_WORD[writeup.how] : ''],
    ['HOW IT ENDED', writeup.outcome ? OUTCOME_WORD[writeup.outcome] : ''],
    ['PACKAGE', writeup.package.trim()],
  ].filter(([, v]) => Boolean(v)) as [string, string][];

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <Link href="/experiences" className="btn-quiet">
          <Icon name="back" size={18} />
          ALL WRITE-UPS
        </Link>
      </header>

      {shelf.ready && shelf.kind === 'local' && (
        <p className="t-label mt-9 max-w-[88ch] px-5 md:px-16" style={{ color: 'var(--accent)' }}>
          {NOT_PUBLISHED}
        </p>
      )}

      <div className="stagger px-5 pt-8 md:px-16 md:pt-12">
        <div className="flex items-center gap-5">
          <span className="monogram is-large" aria-hidden>
            {writeup.company.trim().charAt(0).toUpperCase() || '?'}
          </span>
          <div className="min-w-0">
            <p className="eyebrow">INTERVIEW WRITE-UP</p>
            <h1 className="screen-title" style={{ marginTop: 4 }}>
              {writeup.company}
            </h1>
          </div>
        </div>
        {/* Still under the company name, before a word of it is read. */}
        <p className="t-label mt-4 flex items-center gap-2" style={{ color: 'var(--on-ink-faint)' }}>
          <Icon name="info" size={16} />
          {UNCHECKED.toUpperCase()}
        </p>
      </div>

      <div className="grid flex-1 content-start gap-6 px-5 pt-10 md:px-16 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
        <section className="min-w-0">
          {writeup.rounds.length > 0 ? (
            <ol className="timeline">
              {writeup.rounds.map((round, i) => (
                <li key={`${i}-${round.what}`}>
                  <span className="timeline-node" aria-hidden>
                    {i + 1}
                  </span>
                  <div className="min-w-0 pb-8">
                    <p className="t-label" style={{ color: 'var(--on-ink)' }}>
                      {(round.what || `ROUND ${i + 1}`).toUpperCase()}
                      {round.howLong && (
                        <span style={{ color: 'var(--on-ink-faint)' }}> · {round.howLong.toUpperCase()}</span>
                      )}
                    </p>
                    {round.said && (
                      <p className="t-read mt-2 max-w-[64ch]" style={{ color: 'var(--on-ink-read)', lineHeight: 1.6 }}>
                        {round.said}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="t-read">No rounds described.</p>
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-5">
          {writeup.advice && (
            <section className="panel" style={{ borderColor: 'rgba(255, 74, 28, 0.4)' }}>
              <div className="panel-head">
                <span style={{ color: 'var(--accent)' }}>WHAT THEY&rsquo;D TELL YOU</span>
              </div>
              <p className="panel-body t-lede" style={{ fontWeight: 600, lineHeight: 1.35 }}>
                &ldquo;{writeup.advice}&rdquo;
              </p>
            </section>
          )}

          {facts.length > 0 && (
            <section className="panel">
              <div className="panel-head">
                <span>THE FACTS, AS THEY TOLD THEM</span>
              </div>
              <dl className="rows">
                {facts.map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-4 px-5 py-3">
                    <dt className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                      {label}
                    </dt>
                    <dd className="t-read text-right" style={{ color: 'var(--on-ink)' }}>
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              {writeup.package.trim() && (
                <p className="t-label px-5 pb-4" style={{ color: 'var(--on-ink-faint)' }}>
                  {PACKAGE_WARNING.toUpperCase()}
                </p>
              )}
            </section>
          )}

          {/* Only once the browser knows which store this is. */}
          {shelf.ready && <Report id={writeup.id} local={shelf.kind === 'local'} />}
        </aside>
      </div>

      <footer className="action-bar mt-12">
        <Link href="/experiences" className="btn btn-secondary">
          All write-ups
        </Link>
        <Link href="/write-up" className="btn btn-primary">
          <Icon name="plus" size={18} />
          Add yours
        </Link>
      </footer>
    </main>
  );
}

const OUTCOME_WORD: Record<NonNullable<Writeup['outcome']>, string> = {
  offered: 'Offer',
  rejected: 'Rejected',
  ghosted: 'Ghosted',
  withdrew: 'Withdrew',
  waiting: 'Still waiting',
};

const HOW_WORD: Record<NonNullable<Writeup['how']>, string> = {
  'on-campus': 'On campus',
  'off-campus': 'Off campus',
  referral: 'Referral',
};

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

  if (!user) {
    return (
      <Link href="/#get-in" className="btn-quiet self-start" style={{ color: 'var(--on-ink-faint)' }}>
        <Icon name="flag" size={15} />
        SIGN IN TO REPORT THIS
      </Link>
    );
  }
  if (state === 'closed' || state === 'failed') {
    return (
      <div>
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
          <Icon name="flag" size={15} />
          REPORT THIS WRITE-UP
        </button>
      </div>
    );
  }
  if (state === 'choosing' || state === 'sending') {
    return (
      <section className="panel settle">
        <div className="panel-head">
          <span>WHAT&rsquo;S WRONG WITH IT</span>
          <button type="button" className="icon-btn -mr-3" onClick={() => setState('closed')} aria-label="Not now">
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="rows">
          {WRITEUP_REPORTS.map((r) => (
            <button
              key={r.id}
              type="button"
              disabled={state === 'sending'}
              onClick={() => void send(r.id)}
              className="row-link w-full text-left"
            >
              <span className="t-read" style={{ color: 'var(--on-ink-read)' }}>
                {r.label}
              </span>
              <Icon name="arrow" size={16} className="shrink-0" />
            </button>
          ))}
        </div>
      </section>
    );
  }
  return (
    <p className="settle t-label" style={{ color: 'var(--on-ink-faint)' }}>
      {after[state]}
    </p>
  );
}
