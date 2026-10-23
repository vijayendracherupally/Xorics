'use client';

/**
 * One conversation with Xorics, read back (23 October): the note it is
 * remembered by, then every word both ways. "Carry on" opens a new
 * conversation that starts where this one got to. Delete takes it - words,
 * note and all - and Xorics no longer remembers it.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Icon } from '@/components/Icons';
import { ScreenHead } from '@/components/ui';
import { worthKeeping } from '@/lib/live-talk';
import { startTalk } from '@/lib/talk-entry';
import { forgetTalk, getTalk, nameOf, noteTalk, whenOf, type Talk } from '@/lib/talks';
import { useUser } from '@/lib/use-user';

export default function TalkRead() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useUser();
  const [talk, setTalk] = useState<Talk | null | undefined>(undefined);
  const [sure, setSure] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    let on = true;
    void (async () => {
      const got = await getTalk(user.id, id);
      if (!on) return;
      setTalk(got);
      // Ended before its note came (a closed tab): written now, once.
      if (got && !got.summary && worthKeeping(got.lines)) {
        const noted = await noteTalk(user.id, got);
        if (on) setTalk(noted);
      }
    })();
    return () => {
      on = false;
    };
  }, [user, id]);

  if (!user || talk === undefined) return <main className="min-h-dvh" />;
  if (!talk) {
    return (
      <main className="flex min-h-dvh flex-col px-5 pt-10 md:px-16 md:pt-14">
        <ScreenHead eyebrow="YOUR CONVERSATIONS" title="That one isn’t here." sub="It may have been deleted, or kept on another device." />
        <Link href="/talks" className="btn btn-secondary mt-8 self-start">
          All conversations
        </Link>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <Link href="/talks" className="btn-quiet">
          <Icon name="back" size={18} />
          ALL CONVERSATIONS
        </Link>
      </header>
      <div className="px-5 pt-6 md:px-16 md:pt-10">
        <ScreenHead eyebrow={whenOf(talk)} title={nameOf(talk)} sub={talk.summary ?? 'Writing a short note on it…'} />
        {talk.open && (
          <p className="t-label mt-5" style={{ color: 'var(--accent)' }}>
            STILL OPEN · {talk.open.toUpperCase()}
          </p>
        )}
        <div className="actions mt-8">
          <button
            type="button"
            className="btn btn-primary act-accent"
            onClick={() => router.push(startTalk({ about: 'again', again: talk.id }))}
          >
            <Icon name="mic" size={18} />
            Carry on talking
          </button>
          {sure ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => {
                await forgetTalk(user.id, talk.id);
                router.replace('/talks');
              }}
            >
              <Icon name="trash" size={18} />
              Delete it for good
            </button>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={() => setSure(true)}>
              Delete
            </button>
          )}
        </div>
      </div>

      <section className="panel mx-5 mb-16 mt-10 max-w-[84ch] md:mx-16">
        <div className="panel-head">
          <span>WHAT WAS SAID</span>
          <span>{talk.lines.length} LINES</span>
        </div>
        <div className="panel-body convo">
          {talk.lines.map((l, i) => (
            <div key={i} className={`convo-line is-${l.who}`}>
              <span className="t-label">{l.who === 'you' ? 'YOU' : 'XORICS'}</span>
              <p className="t-read">{l.text}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
