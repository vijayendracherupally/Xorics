'use client';

/**
 * Your conversations with Xorics (23 October). His words: "why is the
 * conversation not kept? The entire point of the conversation is also to have
 * it... and check it out what exactly is happening." Every one is here,
 * newest first, each with the note it is remembered by. Only they can see it.
 * A flow: the close on a phone returns to the tab they came from.
 */

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icons';
import { Living } from '@/components/Living';
import { ScreenHead } from '@/components/ui';
import { STARTERS } from '@/lib/live-talk';
import { startTalk } from '@/lib/talk-entry';
import { nameOf, useTalks, whenOf, type Talk } from '@/lib/talks';
import { useUser } from '@/lib/use-user';

export default function TalksPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const { talks, ready, where } = useTalks(user?.id);

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);
  if (!user) return <main className="min-h-dvh" />;

  const talk = () => router.push(startTalk({ about: 'open' }));
  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <div className="px-5 pt-10 md:px-16 md:pt-14">
        <ScreenHead
          eyebrow={talks.length ? (
            <>
              YOUR CONVERSATIONS <b>{talks.length}</b>
            </>
          ) : (
            'YOUR CONVERSATIONS'
          )}
          title="Everything you’ve talked through."
          sub={where === 'device' ? 'Kept on this device. Only you can see them.' : 'Kept on your account. Only you can see them.'}
          right={
            <button type="button" className="btn btn-primary act-accent" onClick={talk}>
              <Icon name="mic" size={18} />
              Talk to Xorics
            </button>
          }
        />
      </div>

      <div className="mt-8 max-w-[84ch] px-5 pb-16 md:px-16">
        {!ready && talks.length === 0 ? (
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            <span className="breathe">●</span> LOOKING
          </p>
        ) : talks.length === 0 ? (
          <section className="card settle flex flex-col items-start gap-6 p-6 md:flex-row md:items-center md:p-8">
            <Living state="idle" size={96} />
            <div className="flex flex-col gap-4">
              <p className="t-lede" style={{ fontWeight: 650 }}>
                Nothing yet. Talk about anything - a problem you solved, one you&rsquo;re stuck on, how today went.
              </p>
              <div className="xo-starters">
                {STARTERS.map((s) => (
                  <button key={s.id} type="button" className="chip" onClick={() => router.push(startTalk({ about: s.id }))}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        ) : (
          <section className="panel settle">
            <div className="rows">
              {talks.map((t) => (
                <Row key={t.id} t={t} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

const ABOUT: Record<string, string> = {
  solved: 'A PROBLEM YOU SOLVED',
  stuck: 'STUCK ON SOMETHING',
  learn: 'WHAT TO LEARN NEXT',
  day: 'HOW THE DAY WENT',
  doubt: 'A DOUBT',
  again: 'CARRIED ON',
  open: '',
};

function Row({ t }: { t: Talk }) {
  return (
    <Link href={`/talks/${t.id}`} className="talk-row">
      <span className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
        {whenOf(t)}
        {ABOUT[t.source] ? ` · ${ABOUT[t.source]}` : ''}
      </span>
      <span className="t-lede" style={{ fontWeight: 600 }}>
        {nameOf(t)}
      </span>
      {t.summary && (
        <span className="t-read" style={{ color: 'var(--on-ink-read)' }}>
          {t.summary}
        </span>
      )}
      {t.open && (
        <span className="t-label" style={{ color: 'var(--accent)' }}>
          STILL OPEN · {t.open.toUpperCase()}
        </span>
      )}
    </Link>
  );
}
