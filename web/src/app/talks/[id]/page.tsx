'use client';

/**
 * One conversation with Xorics, read back (23 October): the note it is
 * remembered by, then every word both ways. "Carry on" opens a new
 * conversation that starts where this one got to. Delete takes it - words,
 * note and all - and Xorics no longer remembers it.
 *
 * 23 OCTOBER, EVENING - something to come back to, not a receipt. The title is
 * theirs to rename (a press on it); what was left open can be picked up or let
 * go; the whole thing copies out as text (their notes, a message to a friend);
 * every line carries its time in the conversation.
 *
 * 24 OCTOBER, LATER - THE CONVERSATION FIRST. His words: to see what was
 * actually said "I have to travel through the end of the website". It came
 * after a back link, a title, three big buttons and two cards. Now it reads
 * like the chat it was: a slim head (back, the title, copy and delete as
 * icons), the note and anything left open as two small notes at the top of
 * the thread, the thread, and Carry on talking pinned at the foot - where a
 * chat keeps the way to say the next thing.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Icon } from '@/components/Icons';
import { KindTag } from '@/components/TalkKind';
import { ScreenHead } from '@/components/ui';
import { worthKeeping } from '@/lib/live-talk';
import { startTalk } from '@/lib/talk-entry';
import { agoOf, asText, cleanTitle, lengthOf, stamp } from '@/lib/talk-list';
import { forgetTalk, getTalk, nameOf, noteTalk, patchTalk, type Talk } from '@/lib/talks';
import { useUser } from '@/lib/use-user';

export default function TalkRead() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useUser();
  const [talk, setTalk] = useState<Talk | null | undefined>(undefined);
  const [sure, setSure] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; at: number } | null>(null);
  const [now] = useState(() => Date.now());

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

  const say = (text: string) => setToast({ text, at: Date.now() });
  const rename = async () => {
    const t = cleanTitle(renaming ?? '');
    setRenaming(null);
    if (!t || t === talk.title) return;
    setTalk({ ...talk, title: t });
    await patchTalk(user.id, talk.id, { title: t });
    say('Renamed');
  };
  const letGo = async () => {
    setTalk({ ...talk, open: null });
    await patchTalk(user.id, talk.id, { open: null });
    say('Marked as done');
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText(talk, nameOf(talk)));
      say('Copied');
    } catch {
      say('Couldn’t copy here');
    }
  };
  const carryOn = () => router.push(startTalk({ about: 'again', again: talk.id }));

  return (
    <main className="flex min-h-screen shrink-0 flex-col items-center">
      <header className="read-top">
        <Link href="/talks" className="icon-btn" aria-label="All conversations" title="All conversations">
          <Icon name="back" size={20} />
        </Link>
        <div className="min-w-0 flex-1">
          {renaming !== null ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void rename();
              }}
            >
              <label htmlFor="title" className="sr-only">
                Rename this conversation
              </label>
              <input
                id="title"
                autoFocus
                className="title-edit read-title"
                value={renaming}
                maxLength={120}
                onChange={(e) => setRenaming(e.target.value)}
                onBlur={() => void rename()}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setRenaming(null);
                }}
              />
            </form>
          ) : (
            <h1 className="read-title">
              <button type="button" className="group text-left" onClick={() => setRenaming(nameOf(talk))} title="Rename it">
                {nameOf(talk)}
                <span className="ml-2 inline-block align-middle opacity-40 transition-opacity group-hover:opacity-100">
                  <Icon name="edit" size={16} />
                </span>
              </button>
            </h1>
          )}
          <p className="read-meta">
            <KindTag kind={talk.source} />
            <span>
              {agoOf(talk.startedAt, now)} &middot; {lengthOf(talk.seconds)}
            </span>
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={() => void copy()} aria-label="Copy it" title="Copy it">
          <Icon name="notes" size={19} />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-pressed={sure}
          onClick={async () => {
            if (!sure) {
              setSure(true);
              say('Press again to delete it for good');
              return;
            }
            await forgetTalk(user.id, talk.id);
            router.replace('/talks');
          }}
          aria-label={sure ? 'Delete it for good' : 'Delete'}
          title={sure ? 'Press again to delete it for good' : 'Delete'}
        >
          <Icon name="trash" size={19} />
        </button>
      </header>

      <div className="read-thread">
        <div className="read-notes">
          <div className="card on-paper read-gist">
            <p className="hand is-red">the gist</p>
            <p className="mt-1">{talk.summary ?? 'Writing a short note on it…'}</p>
          </div>
          {talk.open && (
            <div className="sticky read-open">
              <p className="hand">left open</p>
              <p className="sticky-title mt-1">{talk.open}</p>
              <button type="button" className="read-done" onClick={() => void letGo()}>
                <Icon name="check" size={15} />
                Done with it
              </button>
            </div>
          )}
        </div>
        {talk.lines.length ? (
          <div className="bubbles">
            {talk.lines.map((l, i) => (
              <div key={i} className={`bubble is-${l.who}`} style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
                {l.text}
                <time>
                  {l.who === 'you' ? 'You' : 'Xorics'} &middot; {stamp(l.at)}
                </time>
              </div>
            ))}
          </div>
        ) : (
          <p className="t-read">The words of this one are kept on the device it happened on.</p>
        )}
      </div>

      <footer className="action-bar is-pinned read-foot">
        <button type="button" className="btn btn-primary" onClick={carryOn}>
          <Icon name="mic" size={18} />
          {talk.open ? 'Pick it up where it was left' : 'Carry on talking'}
        </button>
      </footer>
      {toast && (
        <div key={toast.at} className="toast" role="status">
          {toast.text}
        </div>
      )}
    </main>
  );
}
