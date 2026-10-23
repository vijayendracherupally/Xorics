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
      <div className="talks-wrap">
        <header className="rise pt-8 md:pt-12">
          <Link href="/talks" className="section-link">
            <Icon name="back" size={16} />
            All conversations
          </Link>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <KindTag kind={talk.source} />
            <span className="text-[14px] font-medium" style={{ color: 'var(--on-ink-faint)' }}>
              {agoOf(talk.startedAt, now)} &middot; {lengthOf(talk.seconds)}
            </span>
          </div>
          {renaming !== null ? (
            <form
              className="mt-3"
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
                className="title-edit screen-title"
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
            <h1 className="screen-title mt-3">
              <button
                type="button"
                className="group inline text-left"
                onClick={() => setRenaming(nameOf(talk))}
                title="Rename it"
              >
                {nameOf(talk)}
                <span className="ml-3 inline-block align-middle opacity-40 transition-opacity group-hover:opacity-100">
                  <Icon name="edit" size={20} />
                </span>
              </button>
            </h1>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" onClick={carryOn}>
              <Icon name="mic" size={18} />
              Carry on talking
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
              Copy it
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
        </header>

        <section className="mt-9 grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="card gist-card rise rise-1">
            <p className="text-[13.5px] font-semibold" style={{ color: 'var(--on-ink-label)' }}>
              The gist
            </p>
            <p className="t-read mt-2" style={{ color: 'var(--on-ink)' }}>
              {talk.summary ?? 'Writing a short note on it…'}
            </p>
          </div>
          {talk.open ? (
            <div className="card gist-card rise rise-2 flex flex-col gap-3" style={{ borderColor: 'rgb(255 74 28 / 0.35)' }}>
              <p className="open-tag text-[13.5px] font-semibold">Left open</p>
              <p className="t-read" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                {talk.open}
              </p>
              <div className="mt-auto flex flex-wrap gap-2">
                <button type="button" className="pill-btn" onClick={carryOn}>
                  <Icon name="mic" size={16} />
                  Pick it up
                </button>
                <button type="button" className="pill-btn" onClick={() => void letGo()}>
                  <Icon name="check" size={16} />
                  Done with it
                </button>
              </div>
            </div>
          ) : (
            <div className="card gist-card rise rise-2">
              <p className="text-[13.5px] font-semibold" style={{ color: 'var(--on-ink-label)' }}>
                Nothing left open
              </p>
              <p className="t-read mt-2">Want to make it stick? Carry on and explain it back in your own words.</p>
            </div>
          )}
        </section>

        <section className="rise rise-3 mt-10">
          <div className="section-head">
            <h2 className="section-title">What was said</h2>
            <span className="text-[14px] font-medium" style={{ color: 'var(--on-ink-faint)' }}>
              {talk.lines.length} {talk.lines.length === 1 ? 'line' : 'lines'}
            </span>
          </div>
          {talk.lines.length ? (
            <div className="bubbles pb-16">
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
            <p className="t-read pb-16">The words of this one are kept on the device it happened on.</p>
          )}
        </section>
      </div>
      {toast && (
        <div key={toast.at} className="toast" role="status">
          {toast.text}
        </div>
      )}
    </main>
  );
}
