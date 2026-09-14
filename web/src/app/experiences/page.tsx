'use client';

/**
 * What companies actually asked.
 *
 * The one public thing in the product, and the answer to the question that has
 * been the flagged existential risk from the start: how does anybody find this
 * place. A live room is invisible to everybody who has not already heard of us.
 * A write-up is searchable, linkable, and useful to somebody who has never
 * signed in and may never.
 *
 * THE PITCH IS A FACT ABOUT THE INTERNET, not a claim about us: every write-up
 * online is Google, Amazon or Meta, and almost nobody interviews there. A
 * final-year student in India sits a dozen rounds at companies nobody has
 * written a word about.
 *
 * NOTHING RANKS. Newest first and only newest first - no sorting by package, no
 * offers above rejections, no popularity. The rejections are the ones almost
 * nobody posts and the ones somebody walking into that round in November
 * actually needs, and a list that quietly buried them would defeat the point.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { matching, newestFirst, summary, type Writeup } from '@/lib/writeup';
import { NOT_PUBLISHED, useWriteups } from '@/lib/writeups';
import { Icon } from '@/components/Icons';

export default function ExperiencesPage() {
  const shelf = useWriteups();
  const [query, setQuery] = useState('');
  const [now] = useState(() => Date.now());

  const all = useMemo(() => newestFirst(shelf.all), [shelf.all]);
  const shown = useMemo(() => matching(all, query), [all, query]);

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--on-ink)' }}>
          WRITE-UPS
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          {/* A count we could not read is not zero, so it is not printed. */}
          {shelf.ready && !shelf.failed ? `${all.length} WRITE-UP${all.length === 1 ? '' : 'S'}` : ''}
        </p>
      </header>

      {shelf.ready && shelf.kind === 'local' && <NotPublished />}

      {/* A title and the one action. This used to open with a pitch - Google,
          Amazon, Meta, "almost nobody interviews there", a line about which
          ones are worth writing - on a page people come to read, not to be
          sold. His words, 10 September: "why are you being so detailist on
          every page like even on write ups". That each one is unchecked is
          still said, on the write-up itself, under the company name. */}
      <div className="mt-10 flex flex-col gap-6 px-5 md:flex-row md:items-end md:justify-between md:px-16">
        <h1
          className="t-head max-w-[20ch]"
          style={{ fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.1 }}
        >
          What companies actually asked
        </h1>
        <Link href="/write-up" className="btn btn-primary">
          <Icon name="plus" size={18} />
          Write one up
        </Link>
      </div>

      <div className="mt-10 px-5 md:px-16">
        <input
          id="find"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search the write-ups"
          placeholder="Search a company, or a kind of round"
          className="w-full max-w-[40ch] bg-transparent outline-none"
          style={{
            borderBottom: '1px solid var(--ink-rule)',
            fontSize: 'var(--fs-lede)',
            letterSpacing: '-0.02em',
            paddingBottom: 6,
            color: 'var(--on-ink)'
          }}
        />
      </div>

      <div className="mt-12 flex-1 px-5 pb-12 md:px-16">
        {/*
          A FAILED READ IS NOT AN EMPTY SHELF. Both used to render as "There is
          nothing in here yet. Somebody has to be first." - a claim about the
          world built out of our own dropped query, on the one screen anybody
          can reach without an account, hiding whatever is actually in there.
        */}
        {!shelf.ready ? null : shelf.failed ? (
          <Unreached onAgain={shelf.again} />
        ) : all.length === 0 ? (
          <Nothing />
        ) : shown.length === 0 ? (
          <p className="t-read max-w-[46ch]">Nothing matches that.</p>
        ) : (
          shown.map((w, i) => <Row key={w.id} writeup={w} now={now} order={i} />)
        )}
      </div>
    </main>
  );
}

function Row({ writeup, now, order }: { writeup: Writeup; now: number; order: number }) {
  const days = Math.max(0, Math.floor((now - writeup.postedAt) / (24 * 60 * 60 * 1000)));

  // Rows settle in one after another when the shelf arrives, and a row the
  // search brings back settles in on its own. Capped, so the tenth is not
  // kept waiting behind the first nine.
  return (
    <Link
      href={`/experiences/${writeup.id}`}
      className="settle rule-top block py-7"
      style={{ animationDelay: `${Math.min(order, 8) * 45}ms` }}
    >
      <div className="flex flex-col gap-2 md:flex-row md:gap-10">
        {/* Only what they said. "WHEN NOT SAID" and "route not said" printed
            our own gaps on every row. */}
        <div className="t-label shrink-0 md:w-[180px]">
          {writeup.happened && (
            <span style={{ color: 'var(--on-ink-read)' }}>{writeup.happened.toUpperCase()}</span>
          )}
          {writeup.happened && writeup.how && <br />}
          {writeup.how && (
            <span style={{ color: 'var(--on-ink-faint)' }}>{writeup.how.toUpperCase()}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="t-statement t-head" style={{ fontWeight: 500 }}>
            {writeup.company}
          </p>
          {summary(writeup).length > 0 && (
            <p className="t-label mt-1" style={{ color: 'var(--on-ink-label)' }}>
              {summary(writeup).join('  /  ')}
            </p>
          )}
          {writeup.rounds.length > 0 && (
            <p className="t-read mt-2 max-w-[62ch] line-clamp-2">{writeup.rounds[0].said}</p>
          )}
        </div>

        <p className="t-label shrink-0 md:w-[130px] md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          {days === 0 ? 'TODAY' : `${days}D AGO`}
        </p>
      </div>
    </Link>
  );
}

function Unreached({ onAgain }: { onAgain: () => void }) {
  return (
    <div>
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        THAT ONE IS ON US
      </p>
      <h2 className="t-statement mt-3 max-w-[24ch] t-head">We could not fetch these.</h2>
      <button type="button" onClick={onAgain} className="btn btn-secondary mt-7">
        Try it again
      </button>
    </div>
  );
}

function Nothing() {
  return <h2 className="t-statement max-w-[24ch] t-head">Nothing in here yet.</h2>;
}

/**
 * Loud, and it stays loud.
 *
 * A write-up nobody else can read is a diary, and the whole point of these is
 * that anybody can read them. Letting the local store look like the real thing
 * would be the product lying about the only public part of itself.
 */
function NotPublished() {
  return (
    <div className="mt-9 px-5 md:px-16">
      <p className="t-label max-w-[88ch]" style={{ color: 'var(--accent)' }}>
        {NOT_PUBLISHED}
      </p>
    </div>
  );
}
