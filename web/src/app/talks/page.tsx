'use client';

/**
 * Your conversations with Xorics (23 October). His words: "why is the
 * conversation not kept? The entire point of the conversation is also to have
 * it... and check it out what exactly is happening." Every one is here,
 * newest first, each with the note it is remembered by. Only they can see it.
 * A flow: the close on a phone returns to the tab they came from.
 *
 * 23 OCTOBER, EVENING - A DAILY TOOL. His words: "we need to really think deep
 * into it... this has been a day-to-day task. Those type of smallest features
 * are really important." Built for the person a month in, with forty of them
 * (the rules are pure, in `lib/talk-list.ts`):
 *  - their week at the top - conversations, minutes, days - a fact, no streak;
 *  - LEFT OPEN: everything left hanging across all of them, each one a press
 *    from being picked up (a new conversation that starts there) or let go;
 *  - search over every word - titles, notes, and what was said;
 *  - filters for what they came in for, only the ones they have used;
 *  - grouped today / yesterday / earlier this week / this month / earlier.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icons';
import { KindIcon } from '@/components/TalkKind';
import { Living } from '@/components/Living';
import { STARTERS } from '@/lib/live-talk';
import { startTalk } from '@/lib/talk-entry';
import {
  agoOf,
  filtered,
  grouped,
  KINDS,
  kindsIn,
  lengthOf,
  rhythm,
  stillOpen,
  type Filter,
} from '@/lib/talk-list';
import { nameOf, patchTalk, useTalks, type Talk } from '@/lib/talks';
import { useUser } from '@/lib/use-user';

export default function TalksPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const { talks, ready, where } = useTalks(user?.id);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [now] = useState(() => Date.now());

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  const shown = useMemo(() => filtered(talks, filter, query), [talks, filter, query]);
  const groups = useMemo(() => grouped(shown, now), [shown, now]);
  const open = useMemo(() => stillOpen(talks), [talks]);
  const kinds = useMemo(() => kindsIn(talks), [talks]);
  const week = useMemo(() => rhythm(talks, now), [talks, now]);

  if (!user) return <main className="min-h-dvh" />;
  const uid = user.id;
  const talk = () => router.push(startTalk({ about: 'open' }));

  return (
    <main className="flex min-h-screen shrink-0 flex-col items-center">
      <div className="talks-wrap">
        <header className="rise flex flex-col gap-5 pt-10 md:flex-row md:items-end md:justify-between md:pt-14">
          <div>
            <h1 className="screen-title">Your conversations</h1>
            <p className="screen-sub">
              {talks.length > 0
                ? `${talks.length} so far. ${where === 'device' ? 'Kept on this device' : 'Kept on your account'} - only you can see them.`
                : 'Everything you talk through with Xorics, kept for you. Only you can see them.'}
            </p>
          </div>
          <button type="button" className="btn btn-primary self-start md:self-auto" onClick={talk}>
            <Icon name="mic" size={18} />
            Talk to Xorics
          </button>
        </header>

        {!ready && talks.length === 0 ? (
          <p className="hint mt-10">
            <span className="breathe">●</span> Looking&hellip;
          </p>
        ) : talks.length === 0 ? (
          <section className="card rise rise-1 mt-10 flex flex-col items-center gap-5 px-6 py-10 text-center">
            <Living state="idle" size={110} />
            <p className="t-lede max-w-[34ch]" style={{ fontWeight: 650 }}>
              Nothing yet. Talk about anything - a problem you solved, one you&rsquo;re stuck on, how today went.
            </p>
            <div className="pills" style={{ marginTop: 0 }}>
              {STARTERS.map((s) => (
                <button key={s.id} type="button" className="chip" onClick={() => router.push(startTalk({ about: s.id }))}>
                  {s.label}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            <section className="card rise rise-1 mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 px-6 py-5">
              <span className="text-[14px] font-semibold" style={{ color: 'var(--on-ink-label)' }}>
                This week
              </span>
              <span className="stat">
                <b>{week.count}</b>
                <span>{week.count === 1 ? 'conversation' : 'conversations'}</span>
              </span>
              <span className="stat">
                <b>{week.minutes}</b>
                <span>minutes</span>
              </span>
              <span className="stat">
                <b>{week.daysTalked}</b>
                <span>{week.daysTalked === 1 ? 'day' : 'days'}</span>
              </span>
              <span className="ml-auto flex items-end gap-[6px]" aria-hidden>
                {week.days.map((d, i) => (
                  <i
                    key={d.day}
                    className="block w-[10px] rounded-full"
                    style={{
                      height: `${Math.max(6, Math.min(40, d.minutes * 1.4))}px`,
                      background: d.count ? 'linear-gradient(180deg, var(--amber), var(--accent))' : 'rgb(255 255 255 / 0.07)',
                      animation: `grow 800ms var(--spring) ${i * 50}ms both`,
                      transformOrigin: 'bottom',
                    }}
                  />
                ))}
              </span>
            </section>

            {open.length > 0 && (
              <section className="rise rise-2 mt-10">
                <div className="section-head">
                  <h2 className="section-title">Left open</h2>
                  <span className="text-[14px] font-medium" style={{ color: 'var(--on-ink-faint)' }}>
                    Pick one up, or let it go
                  </span>
                </div>
                <div className="open-list">
                  {open.slice(0, 6).map((t) => (
                    <OpenCard key={t.id} t={t} uid={uid} now={now} />
                  ))}
                </div>
              </section>
            )}

            <section className="rise rise-3 mt-10 flex flex-col gap-3">
              <div className="searchbox">
                <Icon name="search" size={18} />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search everything you've talked about"
                  aria-label="Search your conversations"
                />
              </div>
              <div className="filters" role="toolbar" aria-label="Show">
                <button type="button" className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                  All
                </button>
                {open.length > 0 && (
                  <button type="button" className="chip" aria-pressed={filter === 'open'} onClick={() => setFilter('open')}>
                    Left open
                  </button>
                )}
                {kinds.length > 1 &&
                  kinds.map((k) => (
                    <button key={k} type="button" className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                      {KINDS[k].short}
                    </button>
                  ))}
              </div>
            </section>

            {groups.length === 0 ? (
              <p className="t-read mt-10">
                Nothing matches{query.trim() ? <> &ldquo;{query.trim()}&rdquo;</> : ''}. Try fewer words, or
                another filter.
              </p>
            ) : (
              groups.map((g) => (
                <section key={g.key}>
                  <h3 className="group-label">{g.label}</h3>
                  <div className="flex flex-col gap-1">
                    {g.talks.map((t) => (
                      <Item key={t.id} t={t} now={now} query={query} />
                    ))}
                  </div>
                </section>
              ))
            )}
          </>
        )}
      </div>
    </main>
  );
}

/** Something left open: pick it up where it was, or let it go. */
function OpenCard({ t, uid, now }: { t: Talk; uid: string; now: number }) {
  const router = useRouter();
  return (
    <div className="card open-card">
      <span className="open-tag text-[13.5px] font-semibold">Left open &middot; {agoOf(t.startedAt, now)}</span>
      <p className="t-read" style={{ color: 'var(--on-ink)', fontWeight: 650 }}>
        {t.open}
      </p>
      <p className="truncate text-[14px]" style={{ color: 'var(--on-ink-faint)' }}>
        From &ldquo;{nameOf(t)}&rdquo;
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <button type="button" className="pill-btn" onClick={() => router.push(startTalk({ about: 'again', again: t.id }))}>
          <Icon name="mic" size={16} />
          Pick it up
        </button>
        <button type="button" className="pill-btn" onClick={() => void patchTalk(uid, t.id, { open: null })}>
          <Icon name="check" size={16} />
          Done with it
        </button>
      </div>
    </div>
  );
}

/** Their words found, lit where the search hit them. */
function Lit({ text, query }: { text: string; query: string }) {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ''))
    .filter((w) => w.length >= 2);
  if (!words.length) return <>{text}</>;
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return (
    <>
      {text.split(re).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="hit">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

function Item({ t, now, query }: { t: Talk; now: number; query: string }) {
  return (
    <Link href={`/talks/${t.id}`} className="talk-item">
      <KindIcon kind={t.source} />
      <span className="min-w-0">
        <span className="talk-item-title block">
          <Lit text={nameOf(t)} query={query} />
        </span>
        {t.summary && (
          <span className="talk-item-gist">
            <Lit text={t.summary} query={query} />
          </span>
        )}
        <span className="talk-item-meta">
          <span>{agoOf(t.startedAt, now)}</span>
          <span>{lengthOf(t.seconds)}</span>
          <span>{KINDS[t.source].short}</span>
          {t.open && <span className="open-tag">Left open</span>}
        </span>
      </span>
    </Link>
  );
}
