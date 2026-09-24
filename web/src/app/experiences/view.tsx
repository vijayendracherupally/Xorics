'use client';

/**
 * What they actually asked - the write-ups.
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
import { matching, newestFirst, type Writeup } from '@/lib/writeup';
import { NOT_PUBLISHED, useWriteups } from '@/lib/writeups';
import { Icon } from '@/components/Icons';
import { ScreenHead } from '@/components/ui';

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

      {/* A title and the one action. It used to open with a pitch, on a page
          people come to read, not to be sold. His words, 10 September: "why
          are you being so detailist on every page like even on write ups".
          24 September, his words again: he could not "see the professionalism
          anyway" here - so the head is the front page's, the search is a real
          field, and each card is laid out as the thing it is: a company, the
          role, how it went, the rounds, and the first round in their words. */}
      <ScreenHead
        eyebrow={
          <>
            WRITE-UPS {known && <b>{all.length}</b>}
          </>
        }
        title="What they actually asked."
        sub="Interview rounds, written up by the people who sat them. Nobody checks them, and every one says so."
        right={
          <Link href="/write-up" className="btn btn-primary">
            <Icon name="plus" size={18} />
            Write one up
          </Link>
        }
      />

      <div className="mt-8 px-5 md:px-16">
        <label className="search" htmlFor="find">
          <Icon name="search" size={19} />
          <input
            id="find"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search the write-ups"
            placeholder="Search a company, a role, or a kind of round"
            autoComplete="off"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="icon-btn" aria-label="Clear the search">
              <Icon name="close" size={16} />
            </button>
          )}
        </label>
      </div>

      <div className="mt-8 flex-1 px-5 pb-12 md:px-16">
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
          <div className="panel max-w-[60ch]">
            <p className="panel-empty">Nothing matches &ldquo;{query}&rdquo;. Try a company&rsquo;s name, or a kind of round like OA or HR.</p>
          </div>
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
  const kinds = writeup.rounds.map((r) => r.what.trim()).filter(Boolean);

  // Rows settle in one after another when the shelf arrives, and a row the
  // search brings back settles in on its own. Capped, so the tenth is not
  // kept waiting behind the first nine.
  return (
    <Link
      href={`/experiences/${writeup.id}`}
      className="settle card p-5 md:p-6"
      style={{ animationDelay: `${Math.min(order, 8) * 45}ms` }}
    >
      {/* The company first, because that is what somebody is scanning for.
          Only what they said, as ever - an outcome or a date they did not
          give is simply not there. */}
      <div className="flex items-start gap-4">
        <span className="monogram" aria-hidden>
          {writeup.company.trim().charAt(0).toUpperCase() || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="t-lede truncate" style={{ fontWeight: 650, color: 'var(--on-ink)' }}>
            {writeup.company}
          </p>
          {writeup.role && (
            <p className="t-label truncate" style={{ color: 'var(--on-ink-label)' }}>
              {writeup.role.toUpperCase()}
            </p>
          )}
        </div>
        {writeup.outcome && <span className="chip shrink-0">{OUTCOME_WORD[writeup.outcome]}</span>}
      </div>

      {writeup.rounds.length > 0 && (
        <p className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="t-label mr-1" style={{ color: 'var(--on-ink-faint)' }}>
            {writeup.rounds.length} ROUND{writeup.rounds.length === 1 ? '' : 'S'}
          </span>
          {kinds.slice(0, 3).map((k, i) => (
            <span key={`${k}-${i}`} className="chip" style={{ minHeight: 26 }}>
              {k.length > 18 ? `${k.slice(0, 17)}…` : k}
            </span>
          ))}
          {kinds.length > 3 && (
            <span className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
              +{kinds.length - 3}
            </span>
          )}
        </p>
      )}

      {writeup.rounds.length > 0 && writeup.rounds[0].said && (
        <p className="t-read mt-3 line-clamp-3" style={{ lineHeight: 1.5 }}>
          {writeup.rounds[0].said}
        </p>
      )}

      {/* The foot sits at the bottom of the card, so a row of cards ends on one line. */}
      <p
        className="t-label mt-auto flex items-center justify-between gap-3 pt-4"
        style={{ color: 'var(--on-ink-faint)' }}
      >
        <span className="truncate">
          {[writeup.happened, writeup.how ? HOW_WORD[writeup.how] : '', pay(writeup.package)]
            .filter(Boolean)
            .join(' · ')
            .toUpperCase()}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {days !== null && (days === 0 ? 'TODAY' : `${days}D AGO`)}
          <Icon name="arrow" size={16} />
        </span>
      </p>
    </Link>
  );
}

const OUTCOME_WORD: Record<NonNullable<Writeup['outcome']>, string> = {
  offered: 'OFFER',
  rejected: 'REJECTED',
  ghosted: 'GHOSTED',
  withdrew: 'WITHDREW',
  waiting: 'WAITING',
};

const HOW_WORD: Record<NonNullable<Writeup['how']>, string> = {
  'on-campus': 'on campus',
  'off-campus': 'off campus',
  referral: 'referral',
};

/** A package only when it says what it is - a bare "12" says nothing on a card. */
function pay(text: string): string {
  const t = text.trim();
  return t && !/^[₹\s]*[0-9][0-9,.]*$/.test(t) ? t : '';
}

function Unreached({ onAgain }: { onAgain: () => void }) {
  return (
    <div className="panel max-w-[60ch]">
      <div className="panel-empty">
        <span className="eyebrow">THAT ONE IS ON US</span>
        <span>We couldn&rsquo;t fetch the write-ups.</span>
        <button type="button" onClick={onAgain} className="btn btn-secondary">
          Try it again
        </button>
      </div>
    </div>
  );
}

function Nothing() {
  return (
    <div className="panel max-w-[60ch]">
      <div className="panel-empty">
        <span className="t-lede" style={{ color: 'var(--on-ink)', fontWeight: 650 }}>
          Nothing in here yet.
        </span>
        <span>Sat a round somewhere? Say how it went, and it becomes the first one here.</span>
        <Link href="/write-up" className="btn btn-primary">
          <Icon name="plus" size={18} />
          Write one up
        </Link>
      </div>
    </div>
  );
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
