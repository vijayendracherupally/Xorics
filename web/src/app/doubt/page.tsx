'use client';

/**
 * A doubt a room did not solve, and what happens to it next.
 *
 * NO DOUBT LEFT HANGING - his promise, 18 September: "we either re-ask it or
 * give you an answer or give you a reality check, but somehow we will make sure
 * it is solved". The debrief sends somebody here when they say "not yet"; Home
 * sends them here from STILL OPEN. His picks, the same day: THE PERSON CHOOSES
 * (nothing is decided for them), the answer is a LADDER, what to learn first
 * shows ONLY WHEN A MODEL SEES A GAP, and the doubt stays on Home with one
 * reminder the next morning if they allow notifications. See `follow.ts`.
 *
 * Paper, because it is the system offering something. Nothing here is a verdict
 * about the person: an unsolved doubt is the product's open task, not theirs.
 *
 * WITH NO MODEL KEY (the live site, until he adds one) the answer is not
 * offered at all, and the reality check never finds anything to show - an
 * offer that can only fail is worse than no offer. Talking it through again
 * always works.
 */

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DoubtCard } from '@/components/DoubtCard';
import { Icon } from '@/components/Icons';
import { useWaiting } from '@/components/Waiting';
import { byId, type Doubt } from '@/lib/doubts';
import { keyOf, type Open } from '@/lib/follow';
import { letGo, rememberLeans, useStillOpen } from '@/lib/following';
import { consider } from '@/lib/use-checkin';
import { READING_OFF, useAnswersAvailable, useFirst } from '@/lib/answering';
import { canNotify, mayAsk } from '@/lib/alarm';
import { useUser } from '@/lib/use-user';

export default function DoubtPage() {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <main className="on-paper min-h-screen" />;
  return <Choose userId={user.id} />;
}

const never = () => () => {};

/** One query parameter, read without asking the page to suspend. */
function useQuery(name: string): string | null {
  const search = useSyncExternalStore(never, () => window.location.search, () => '');
  return useMemo(() => new URLSearchParams(search).get(name), [search, name]);
}

function Choose({ userId }: { userId: string }) {
  const list = useStillOpen(userId);
  const wanted = useQuery('key');

  if (list === null) return <main className="on-paper min-h-screen" />;
  const open = wanted ? list.find((o) => keyOf(o) === wanted) : list[0];
  if (!open) return <NothingOpen />;
  return <Choices key={keyOf(open)} userId={userId} open={open} />;
}

/** "Since yesterday", the way a person says it. */
function since(at: number, now: number): string {
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return 'SINCE TODAY';
  if (days === 1) return 'SINCE YESTERDAY';
  return `FOR ${days} DAYS`;
}

function Choices({ userId, open }: { userId: string; open: Open }) {
  const router = useRouter();
  const waiting = useWaiting();
  const key = keyOf(open);
  const [now] = useState(() => Date.now());

  /**
   * The whole of their words. What rides on the account is a card's worth; the
   * row has the rest, and their owner can always read it. Asked once, and
   * nothing is asked of a model until it is known, so the check and the answer
   * are asked about the same words - and a second screen finds them kept.
   */
  const [row, setRow] = useState<{ for: string; doubt: Doubt | null } | null>(null);
  useEffect(() => {
    if (!open.id) return;
    let live = true;
    void byId(open.id)
      .catch(() => null)
      .then((d) => {
        if (live) setRow({ for: open.id ?? '', doubt: d });
      });
    return () => {
      live = false;
    };
  }, [open.id]);
  const known = !open.id || row?.for === open.id;
  const said = (open.id && row?.for === open.id && row.doubt?.said) || open.said;
  const asks = row?.doubt?.asks.length ? row.doubt.asks : open.asks;

  // The reality check - asked once per doubt, only when a model is there to
  // ask, and only once the words are known. What it found is kept on the
  // account, so another device does not ask again.
  const available = useAnswersAvailable();
  const first = useFirst(available && known && open.leans === null ? { doubt: said, after: open.after } : null);
  useEffect(() => {
    if (first.value) rememberLeans(userId, key, { on: first.value.on, gap: first.value.gap });
  }, [first.value, userId, key]);
  const leans = open.leans ?? (first.value ? { on: first.value.on, gap: first.value.gap } : null);

  const [going, setGoing] = useState(false);
  const backUp = useCallback(async () => {
    if (going) return;
    setGoing(true);
    // Still held until it is solved: if the next room does not solve it either,
    // it comes back here. Home shows it as your room while it is up.
    await waiting.post(said, row?.doubt?.notices ?? [], asks, null, row?.doubt?.brief ?? null);
    router.push('/lobby');
  }, [going, waiting, said, row, asks, router]);

  const close = useCallback(() => {
    letGo(userId, key);
    router.push('/home');
  }, [userId, key, router]);

  // Solved is a moment the engine may want to build on (checkin.ts): it is
  // asked, within its limits, and an offer appears on Home if one comes.
  const solved = useCallback(() => {
    void consider(userId, 'solved');
    close();
  }, [userId, close]);

  // Asked on a real press, never on arrival. The answer is re-read on the
  // render the press causes: permission is an environment fact that only
  // changes when somebody answers the browser's box.
  const [, setAnswered] = useState(0);
  const remind = useCallback(() => {
    if (typeof Notification === 'undefined') return;
    void Notification.requestPermission().finally(() => setAnswered((n) => n + 1));
  }, []);
  const reminding = canNotify();

  return (
    <main className="on-paper flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          STILL OPEN &middot; {since(open.at, now)}
        </p>
      </header>

      <div className="max-w-[76ch] px-5 pt-6 md:px-16 md:pt-10">
        <DoubtCard asks={asks} said={said} paper />
        <h1 className="t-display mt-10 max-w-[16ch]">What would help next?</h1>
      </div>

      <div className="mt-8 flex max-w-[76ch] flex-col px-5 md:px-16">
        <Option
          title="Talk it through with someone else"
          line="It goes back up in the rooms. Somebody new may see it differently."
          onPick={() => void backUp()}
          busy={going}
        />
        {/* Shown whether or not the reading is on (19 September): with no key
            it says so instead of vanishing. */}
        <Option
          title="Show me a worked answer"
          line="A nudge first, then the approach, then the solution. Stop when it clicks."
          href={`/answer?key=${encodeURIComponent(key)}`}
          off={available === false}
        />
        {leans?.gap && (
          <Option
            title="What to learn first"
            line={`It builds on ${leans.on.join(', ')}.`}
            href={`/answer?key=${encodeURIComponent(key)}&mode=first`}
          />
        )}
      </div>

      <div className="flex-1" />

      <footer className="action-bar mt-12">
        <button type="button" onClick={close} className="btn-quiet action-note">
          LET IT GO
        </button>
        {reminding ? (
          <p className="t-label action-note">WE&rsquo;LL REMIND YOU TOMORROW MORNING</p>
        ) : mayAsk() ? (
          <button type="button" onClick={remind} className="btn-quiet action-note">
            REMIND ME TOMORROW
          </button>
        ) : null}
        <button type="button" onClick={solved} className="btn btn-secondary">
          It&rsquo;s solved
        </button>
      </footer>
    </main>
  );
}

function Option({
  title,
  line,
  href,
  onPick,
  busy,
  off,
}: {
  title: string;
  line: string;
  href?: string;
  onPick?: () => void;
  busy?: boolean;
  /** The reading it needs is not switched on: on screen, not pressable. */
  off?: boolean;
}) {
  const inner = (
    <>
      <span className="min-w-0">
        <span className="t-lede block" style={{ fontWeight: 650 }}>
          {title}
        </span>
        <span className="t-read mt-1 block">{line}</span>
      </span>
      <Icon name="arrow" size={22} />
    </>
  );
  const className = 'settle rule-top flex w-full items-center justify-between gap-6 py-5 text-left';
  if (off) {
    return (
      <div className={className} aria-disabled="true">
        <span className="min-w-0" style={{ opacity: 0.55 }}>
          <span className="t-lede block" style={{ fontWeight: 650 }}>
            {title}
          </span>
          <span className="t-read mt-1 block">{line}</span>
        </span>
        <span className="t-label shrink-0 text-right" style={{ color: 'var(--accent)', maxWidth: '16ch' }}>
          {READING_OFF}
        </span>
      </div>
    );
  }
  if (href) {
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onPick} disabled={busy} className={className}>
      {inner}
    </button>
  );
}

function NothingOpen() {
  return (
    <main className="on-paper flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">NOTHING STILL OPEN</p>
      </header>
      <div className="px-5 pt-6 md:px-16 md:pt-10">
        <h1 className="t-display max-w-[16ch]">No doubt is waiting on you.</h1>
      </div>
      <div className="flex-1" />
      <footer className="action-bar">
        <Link href="/home" className="btn btn-primary">
          Home
        </Link>
      </footer>
    </main>
  );
}
