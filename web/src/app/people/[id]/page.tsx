'use client';

/**
 * Two people who kept each other, and the thread between them.
 *
 * His rule, 12 September: when both want to sit together again they should be
 * able to, without either of them ever having to hand over personal details -
 * and "it's not necessary that when they are both online only they want to
 * meet, they can also meet at particular time". So this screen does both: SIT
 * NOW when the other person is here, and a thread for agreeing a time when
 * they are not.
 *
 * THE RULES OF THE THREAD (his "we have to form separate rules"), all in
 * `after.ts` and the ones that matter enforced again in the table:
 *  - it exists only because both said yes after the same room;
 *  - either can let the other go, and the thread goes with it;
 *  - no phone numbers, no email addresses, no handles - meet here instead;
 *  - abuse is screened the way a doubt is, and a slur does not go at all;
 *  - it is kept until one of you lets the other go, and the screen says so,
 *    because it is the one place in the product two people's words are kept.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Icon } from '@/components/Icons';
import { usePeople } from '@/components/People';
import { NOTE_MAX, sendable, whyNot } from '@/lib/after';
import { letGo, thread, write, type Kept, type Note } from '@/lib/kept';
import { REPORT_REASONS, reportUser } from '@/lib/safety';
import { useUser } from '@/lib/use-user';

export default function ThreadPage() {
  const params = useParams<{ id: string }>();
  const { user, loading } = useUser();
  const { kept, keptKnown, keptFailed, refresh } = usePeople();
  const k = kept.find((x) => x.id === params.id);

  if (loading || !keptKnown) return <main className="min-h-screen" />;
  // Our failed read is not a fact about them. "This thread isn't here any
  // more" after a dropped request would be the product telling somebody they
  // were let go when it simply could not look.
  if (keptFailed) return <DidNotLoad onAgain={refresh} />;
  if (!user || !k) return <Gone />;
  return <Thread key={k.id} userId={user.id} kept={k} />;
}

function DidNotLoad({ onAgain }: { onAgain: () => void }) {
  return (
    <main className="flex min-h-screen flex-col justify-between">
      <header className="page-head">
        <p className="eyebrow" style={{ color: 'var(--accent)' }}>
          COULD NOT LOAD
        </p>
      </header>
      <div className="px-5 md:px-16">
        <h1 className="screen-title max-w-[18ch]">That one is on us.</h1>
      </div>
      <div className="action-bar">
        <button type="button" onClick={onAgain} className="btn btn-primary">
          Try again
        </button>
      </div>
    </main>
  );
}

function Thread({ userId, kept }: { userId: string; kept: Kept }) {
  const router = useRouter();
  const people = usePeople();
  const { seen, announce } = people;
  const here = people.here.has(kept.id);

  const [history, setHistory] = useState<Note[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sentHere, setSentHere] = useState<Note[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [didNotGo, setDidNotGo] = useState(false);
  const [leaving, setLeaving] = useState<null | 'go' | 'report'>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    void thread(kept.id, userId).then((notes) => {
      if (!alive) return;
      if (notes === null) setFailed(true);
      else setHistory(notes);
    });
    return () => {
      alive = false;
    };
  }, [kept.id, userId]);

  // History, what arrived live, and what was written from here - once each.
  const notes = useMemo(() => {
    const byId = new Map<string, Note>();
    for (const n of [...(history ?? []), ...(people.live[kept.id] ?? []), ...sentHere]) byId.set(n.id, n);
    return [...byId.values()].sort((a, b) => a.at - b.at);
  }, [history, people.live, kept.id, sentHere]);

  // Read, on this device, as far as the newest thing on screen.
  useEffect(() => {
    seen(kept.id);
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [notes.length, kept.id, seen]);

  const verdict = sendable(draft);

  const send = useCallback(async () => {
    if (!verdict.ok || sending) return;
    setSending(true);
    setDidNotGo(false);
    const result = await write(kept.id, userId, draft);
    setSending(false);
    if (!result.ok) {
      setDidNotGo(true);
      return;
    }
    setSentHere((was) => [...was, result.note]);
    announce(kept.id, result.note);
    setDraft('');
  }, [verdict.ok, sending, kept.id, userId, draft, announce]);

  const goodbye = useCallback(async () => {
    await letGo(kept.id);
    people.refresh();
    router.push('/record');
  }, [kept.id, people, router]);

  const report = useCallback(
    async (reason: string) => {
      // report_user() blocks, and a block ends the keep - see people.sql.
      await reportUser(kept.other, reason, 'from a kept thread');
      await letGo(kept.id);
      people.refresh();
      router.push('/record');
    },
    [kept.id, kept.other, people, router],
  );

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow">
          <span className={here ? 'breathe' : ''} style={{ color: here ? 'var(--accent)' : 'var(--on-ink-drop)' }}>
            ●
          </span>
          {'  '}
          {here ? 'HERE NOW' : 'NOT HERE NOW'}
          {'  /  '}
          <span style={{ color: 'var(--on-ink-faint)' }}>SAT TOGETHER {day(kept.madeAt)}</span>
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          KEPT UNTIL ONE OF YOU LETS THE OTHER GO
        </p>
      </header>

      <div className="px-5 pt-8 md:px-16">
        {kept.theirs && (
          <div className="max-w-[60ch]">
            <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
              THEY CAME IN WITH
            </p>
            <p className="t-lede mt-1.5" style={{ color: 'var(--on-ink)' }}>
              {kept.theirs}
            </p>
          </div>
        )}

        <div className="actions mt-7">
          {people.owed ? (
            <Link href="/debrief" className="btn btn-secondary">
              Your last room first
            </Link>
          ) : here ? (
            <button type="button" onClick={() => people.knock(kept.id)} className="btn btn-primary act-accent">
              Sit now
              <Icon name="arrow" size={18} />
            </button>
          ) : null}
          <button type="button" onClick={() => setLeaving(leaving === 'go' ? null : 'go')} className="btn-quiet">
            LET THEM GO
          </button>
          <button
            type="button"
            onClick={() => setLeaving(leaving === 'report' ? null : 'report')}
            className="btn-quiet"
            style={{ color: 'var(--on-ink-faint)' }}
          >
            REPORT
          </button>
        </div>

        {leaving === 'go' && (
          <div className="rule-top mt-5 max-w-[60ch] pt-4">
            <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
              THE THREAD GOES TOO, FOR BOTH OF YOU.
            </p>
            <button type="button" onClick={() => void goodbye()} className="btn btn-secondary mt-3">
              Let them go
            </button>
          </div>
        )}

        {leaving === 'report' && (
          <div className="rule-top mt-5 max-w-[60ch] pt-4">
            <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
              WHY? THEY ARE LET GO, AND YOU ARE NEVER PUT TOGETHER AGAIN.
            </p>
            <div className="mt-2 flex flex-col items-start">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => void report(r)}
                  className="btn-quiet"
                  style={{ color: 'var(--accent)' }}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <section className="mt-10 flex-1 px-5 md:px-16" aria-label="Messages">
        {failed && (
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            THE THREAD DID NOT LOAD. THAT ONE IS ON US.
          </p>
        )}
        {history !== null && notes.length === 0 && (
          <p className="t-label" style={{ color: 'var(--on-ink-drop)' }}>
            nothing yet — say when you are free
          </p>
        )}
        <ul className="flex max-w-[70ch] flex-col gap-5">
          {notes.map((n) => (
            <li key={n.id}>
              <p className="t-label" style={{ color: n.mine ? 'var(--accent)' : 'var(--on-ink-faint)' }}>
                {n.mine ? 'YOU' : 'THEM'}
                {'  '}
                <span style={{ color: 'var(--on-ink-drop)' }}>{when(n.at)}</span>
              </p>
              <p
                className="mt-0.5 whitespace-pre-wrap break-words"
                style={{ fontSize: 'var(--fs-read)', lineHeight: 1.5, color: 'var(--on-ink-read)' }}
              >
                {n.text}
              </p>
            </li>
          ))}
        </ul>
        <div ref={endRef} />
      </section>

      <div aria-hidden className="h-8 shrink-0" />

      {/* The composer is the foot of the screen and it grows while it is used,
          so it is pinned - the same rule as every speaking surface. */}
      <div className="action-bar is-pinned">
        <div className="action-note min-w-0 flex-1">
          <label htmlFor="thread-note" className="sr-only">
            Message
          </label>
          <textarea
            id="thread-note"
            value={draft}
            maxLength={NOTE_MAX + 50}
            rows={2}
            onChange={(e) => {
              setDraft(e.target.value);
              setDidNotGo(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="When are you free?"
            spellCheck={false}
            className="rule-field w-full resize-none bg-transparent pb-1.5"
            style={{
              fontSize: 'var(--fs-read)',
              lineHeight: 1.5,
              color: 'var(--on-ink)',
              caretColor: 'var(--accent)',
              borderBottom: '1px solid var(--ink-rule)',
            }}
          />
          <p className="t-label mt-1.5" style={{ color: 'var(--accent)', minHeight: '1.4em' }}>
            {didNotGo
              ? 'IT DID NOT GO. TRY IT AGAIN.'
              : !verdict.ok
                ? whyNot(verdict.why)
                : verdict.warn
                  ? 'THAT MAY READ AS ABUSE TO THEM.'
                  : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void send()}
          disabled={!verdict.ok || sending}
          className={here && !people.owed ? 'btn btn-secondary' : 'btn btn-primary act-accent'}
        >
          {sending ? 'Sending' : 'Send'}
        </button>
      </div>
    </main>
  );
}

/** A keep that is not there any more - let go from the other side, or never ours. */
function Gone() {
  return (
    <main className="flex min-h-screen flex-col justify-between">
      <header className="page-head">
        <p className="eyebrow">NOT KEPT</p>
      </header>
      <div className="px-5 md:px-16">
        <h1 className="screen-title max-w-[18ch]">This thread isn&rsquo;t here any more.</h1>
      </div>
      <div className="action-bar">
        <Link href="/record" className="btn btn-primary">
          Back to you
        </Link>
      </div>
    </main>
  );
}

function day(at: number): string {
  if (!at) return '';
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
}

function when(at: number): string {
  if (!at) return '';
  const d = new Date(at);
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`.toUpperCase();
}
