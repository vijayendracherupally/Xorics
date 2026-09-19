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
 *
 * DRAWN BY THE SERVER FIRST (19 September). `page.tsx` reads the shelf from the
 * public view and hands it in as `initial`, so the HTML carries every card and
 * every link to a write-up - which is how a search engine finds them at all.
 * The browser's own read still runs and takes over once it lands. `initial` is
 * null when the server could not ask, and then this is exactly the page it was.
 */

import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { matching, newestFirst, summary, type Writeup } from '@/lib/writeup';
import { NOT_PUBLISHED, useWriteups } from '@/lib/writeups';
import { Icon } from '@/components/Icons';

/** Nothing to subscribe to: the only question is whether this is the browser yet. */
const never = () => () => {};

export function ExperiencesView({ initial }: { initial: Writeup[] | null }) {
  const shelf = useWriteups();
  const [query, setQuery] = useState('');
  // "3D AGO" is only true for the moment it is read, and the server's HTML is
  // kept for minutes: the age is drawn by the browser, after it takes over.
  const [opened] = useState(() => Date.now());
  const browser = useSyncExternalStore(never, () => true, () => false);
  const now = browser ? opened : null;

  // The browser's own read once it has landed; the server's until then - or
  // instead, if the browser's failed and the server's did not.
  const fresh = shelf.ready && !shelf.failed;
  const known = fresh || initial !== null;
  const all = useMemo(() => newestFirst(fresh ? shelf.all : (initial ?? [])), [fresh, shelf.all, initial]);
  const shown = useMemo(() => matching(all, query), [all, query]);

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      {shelf.ready && shelf.kind === 'local' && <NotPublished />}

      {/* A title and the one action. This used to open with a pitch - Google,
          Amazon, Meta, "almost nobody interviews there", a line about which
          ones are worth writing - on a page people come to read, not to be
          sold. His words, 10 September: "why are you being so detailist on
          every page like even on write ups". That each one is unchecked is
          still said, on the write-up itself, under the company name.
          The caps "WRITE-UPS" that sat over it said the tab's name a second
          time; the frame says where you are now, so only the count is left. */}
      <div className="mt-8 flex flex-col gap-6 px-5 md:mt-16 md:flex-row md:items-end md:justify-between md:px-16">
        <div>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            {/* A count we could not read is not zero, so it is not printed. */}
            {known ? `${all.length} WRITE-UP${all.length === 1 ? '' : 'S'}` : ' '}
          </p>
          <h1
            className="t-head mt-2 max-w-[20ch]"
            style={{ fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.1 }}
          >
            What companies actually asked
          </h1>
        </div>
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
        {!known ? (
          shelf.failed ? <Unreached onAgain={shelf.again} /> : null
        ) : all.length === 0 ? (
          <Nothing />
        ) : shown.length === 0 ? (
          <p className="t-read max-w-[46ch]">Nothing matches that.</p>
        ) : (
          <div className="cards is-grid">
            {shown.map((w, i) => (
              <Row key={w.id} writeup={w} now={now} order={i} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function Row({ writeup, now, order }: { writeup: Writeup; now: number | null; order: number }) {
  const days = now === null ? null : Math.max(0, Math.floor((now - writeup.postedAt) / (24 * 60 * 60 * 1000)));

  // Rows settle in one after another when the shelf arrives, and a row the
  // search brings back settles in on its own. Capped, so the tenth is not
  // kept waiting behind the first nine.
  return (
    <Link
      href={`/experiences/${writeup.id}`}
      className="settle card p-5 md:p-6"
      style={{ animationDelay: `${Math.min(order, 8) * 45}ms` }}
    >
      {/* A card: the company first, because that is what somebody is scanning
          for. When and how it happened used to be a 180px column of its own,
          empty on every write-up that did not say, so the first row of the
          shelf opened on a hole. Only what they said, as ever - "WHEN NOT
          SAID" printed our own gaps on every row. */}
      <div className="flex items-start justify-between gap-4">
        <p className="t-lede min-w-0" style={{ fontWeight: 600 }}>
          {writeup.company}
        </p>
        {days !== null && (
          <p className="t-label shrink-0" style={{ color: 'var(--on-ink-faint)' }}>
            {days === 0 ? 'TODAY' : `${days}D AGO`}
          </p>
        )}
      </div>
      {summary(writeup).length > 0 && (
        <p className="t-label mt-1" style={{ color: 'var(--on-ink-label)' }}>
          {summary(writeup).join('  /  ')}
        </p>
      )}
      {writeup.rounds.length > 0 && (
        <p className="t-read mt-3 line-clamp-3">{writeup.rounds[0].said}</p>
      )}
      {/* The foot sits at the bottom of the card, so a row of cards ends on one line. */}
      {(writeup.happened || writeup.how) && (
        <p className="t-label mt-auto pt-3" style={{ color: 'var(--on-ink-faint)' }}>
          {[writeup.happened, writeup.how].filter(Boolean).join('  /  ').toUpperCase()}
        </p>
      )}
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
