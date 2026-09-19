'use client';

/**
 * A worked answer, one rung at a time - or what to learn first.
 *
 * Reached from a doubt that is STILL OPEN (`?key=`, see /doubt and follow.ts),
 * or, for what to learn first, straight from the read-back before a room
 * (`?from=read`), where the doubt is the one this tab just said.
 *
 * THE LADDER (his pick, 18 September): a nudge, then the approach, then the
 * solution, each one press, so somebody can stop the moment it clicks. The
 * whole ladder comes in one call; the screen only reveals it. The point of this
 * product is people getting there themselves - an answer is where it goes when
 * a room could not get them there, and even then it hands over as little as
 * will do.
 *
 * WHAT TO LEARN FIRST (the reality check): only ever phrased about the
 * problem - what it builds on - and "nothing to go back for" is an answer it is
 * allowed to give.
 *
 * Paper throughout: the system speaking. No spinner: their own words settle
 * while it works (`Settling`). A refusal says what it is; a failure says it is
 * ours; neither is a remark about the person.
 */

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DoubtCard } from '@/components/DoubtCard';
import { Icon } from '@/components/Icons';
import { Settling } from '@/components/Settling';
import { byId, type Doubt } from '@/lib/doubts';
import { keyOf, type Open } from '@/lib/follow';
import { letGo, rememberLeans, useStillOpen } from '@/lib/following';
import { READING_OFF, useFirst, useLadder, useReadingOn, type Asked, type Asking } from '@/lib/answering';
import { nextRung, showing, type First, type Ladder, type Rung } from '@/lib/answer';
import { DENIED } from '@/lib/api';
import { useSpoken } from '@/lib/session';
import { useUser } from '@/lib/use-user';

const never = () => () => {};
const NONE: string[] = [];

function useQuery(): URLSearchParams {
  const search = useSyncExternalStore(never, () => window.location.search, () => '');
  return useMemo(() => new URLSearchParams(search), [search]);
}

export default function AnswerPage() {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <main className="on-paper min-h-screen" />;
  return <Answer userId={user.id} />;
}

function Answer({ userId }: { userId: string }) {
  const query = useQuery();
  const mode = query.get('mode') === 'first' ? 'first' : 'ladder';
  const fromRead = query.get('from') === 'read';
  // What the read-back already told them it builds on - so this names the same.
  const named = (query.get('on') ?? '')
    .split('|')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 3);
  const wanted = query.get('key');
  const list = useStillOpen(userId);
  const { spoken, ready } = useSpoken();

  // Before a room: the doubt this tab just said. After one: a doubt held open.
  if (fromRead) {
    if (!ready) return <main className="on-paper min-h-screen" />;
    if (!spoken?.text.trim()) return <Gone />;
    return (
      <Worked
        userId={userId}
        mode={mode}
        open={null}
        doubt={{ said: spoken.text, asks: spoken.asks ?? [] }}
        named={named}
      />
    );
  }

  if (list === null) return <main className="on-paper min-h-screen" />;
  const open = wanted ? list.find((o) => keyOf(o) === wanted) : list[0];
  if (!open) return <Gone />;
  return <FromOpen key={keyOf(open)} userId={userId} mode={mode} open={open} />;
}

/**
 * The whole of their words from the row, exactly as /doubt reads them - so the
 * question put to the model is the same one, and an answer /doubt already paid
 * for is found rather than bought again.
 */
function FromOpen({ userId, mode, open }: { userId: string; mode: 'ladder' | 'first'; open: Open }) {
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
  if (!known) return <main className="on-paper min-h-screen" />;
  const said = row?.doubt?.said || open.said;
  const asks = row?.doubt?.asks.length ? row.doubt.asks : open.asks;
  return <Worked userId={userId} mode={mode} open={open} doubt={{ said, asks }} />;
}

function Worked({
  userId,
  mode,
  open,
  doubt,
  named = NONE,
}: {
  userId: string;
  mode: 'ladder' | 'first';
  open: Open | null;
  doubt: { said: string; asks: string[] };
  named?: string[];
}) {
  const input: Asking = { doubt: doubt.said, after: open?.after ?? '', named };
  const ladder = useLadder(mode === 'ladder' ? input : null);
  const first = useFirst(mode === 'first' ? input : null);
  const asked: Asked<Ladder | First> = mode === 'ladder' ? ladder : first;
  const key = open ? keyOf(open) : null;

  // What the check found belongs with the open doubt, whichever screen asked.
  useEffect(() => {
    if (key && first.value) rememberLeans(userId, key, { on: first.value.on, gap: first.value.gap });
  }, [first.value, userId, key]);

  return (
    <main className="on-paper flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          {asked.waiting && <span className="breathe">●&nbsp;&nbsp;</span>}
          {mode === 'ladder' ? 'A WORKED ANSWER' : 'WHAT TO LEARN FIRST'}
        </p>
      </header>

      <div className="max-w-[76ch] px-5 pt-6 md:px-16 md:pt-10">
        {asked.waiting ? (
          <>
            <p className="t-label">WORKING THROUGH WHAT YOU ASKED</p>
            <Settling text={doubt.said} />
          </>
        ) : asked.failed ? (
          <Failed denied={asked.denied} onAgain={asked.again} />
        ) : (
          <>
            <DoubtCard asks={doubt.asks} said={doubt.said} paper />
            {mode === 'ladder' && ladder.value && <Climb ladder={ladder.value} />}
            {mode === 'first' && first.value && <Underneath first={first.value} />}
          </>
        )}
      </div>

      <div className="flex-1" />

      <Foot userId={userId} mode={mode} open={open} settled={Boolean(asked.value)} />
    </main>
  );
}

/* ---- the ladder ---------------------------------------------------------- */

function Climb({ ladder }: { ladder: Ladder }) {
  const [reached, setReached] = useState<Rung>('nudge');
  const next = nextRung(reached);

  return (
    <div className="mt-10 flex flex-col gap-10">
      <section className="settle">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          A NUDGE
        </p>
        <p className="t-head mt-3 max-w-[34ch]" style={{ fontWeight: 650 }}>
          {ladder.nudge}
        </p>
      </section>

      {showing('approach', reached) && (
        <section className="settle">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            THE APPROACH
          </p>
          <ol className="mt-3 flex flex-col gap-3">
            {ladder.approach.map((step, i) => (
              <li key={i} className="t-read flex gap-4" style={{ color: 'var(--on-paper)' }}>
                <span className="t-label shrink-0 pt-0.5">{String(i + 1).padStart(2, '0')}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {showing('solution', reached) && (
        <section className="settle">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            THE SOLUTION
          </p>
          <p className="t-read mt-3 max-w-[64ch]" style={{ color: 'var(--on-paper)' }}>
            {ladder.solution.explain}
          </p>
          <pre className="puzzle-code mt-5" aria-label={`${ladder.solution.language} code`}>
            {ladder.solution.code}
          </pre>
          {ladder.solution.cost && (
            <p className="t-label mt-3">{ladder.solution.cost.toUpperCase()}</p>
          )}
        </section>
      )}

      {next && (
        <button type="button" onClick={() => setReached(next)} className="btn btn-secondary self-start">
          {next === 'approach' ? 'Show the approach' : 'Show the full solution'}
        </button>
      )}
    </div>
  );
}

/* ---- what to learn first -------------------------------------------------- */

function Underneath({ first }: { first: First }) {
  if (!first.gap) {
    return (
      <div className="settle mt-10">
        <h1 className="t-display max-w-[18ch]">Nothing to go back for.</h1>
        <p className="t-read mt-5 max-w-[52ch]">
          Nothing underneath this looks like the part in the way. The doubt itself is the thing to work on.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-10">
      <h1 className="t-display max-w-[18ch]">It builds on {first.on.length === 1 ? 'this' : 'these'}.</h1>
      <div className="mt-8 flex flex-col">
        {first.steps.map((s, i) => (
          <section key={s.topic} className="settle rule-top py-6" style={{ animationDelay: `${i * 60}ms` }}>
            <p className="t-head" style={{ fontWeight: 700 }}>
              {s.topic}
            </p>
            {s.why && <p className="t-read mt-2 max-w-[64ch]">{s.why}</p>}
            <p className="t-read mt-3 max-w-[64ch]" style={{ color: 'var(--on-paper)' }}>
              {s.idea}
            </p>
            {s.tryThis && (
              <p className="t-label mt-4" style={{ color: 'var(--accent)' }}>
                TRY FIRST: {s.tryThis.toUpperCase()}
              </p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

/* ---- states and the foot -------------------------------------------------- */

function Failed({ denied, onAgain }: { denied: Asked<Ladder>['denied']; onAgain: () => void }) {
  const on = useReadingOn();
  // No key at all: off, not failed - no apology, no "try again".
  if (on === false) {
    return (
      <>
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          {READING_OFF}
        </p>
        <h1 className="t-display mt-6">Worked answers come on with it.</h1>
      </>
    );
  }
  if (denied) {
    return (
      <>
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          {DENIED[denied]}
        </p>
        {denied === 'signed-out' && (
          <Link href="/#get-in" className="btn btn-primary mt-8">
            Sign in
          </Link>
        )}
      </>
    );
  }
  return (
    <>
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        WE COULDN&rsquo;T WORK THIS ONE OUT
      </p>
      <h1 className="t-display mt-6">That one is on us.</h1>
      <button type="button" onClick={onAgain} className="btn btn-primary mt-9">
        Try again
      </button>
    </>
  );
}

function Foot({
  userId,
  mode,
  open,
  settled,
}: {
  userId: string;
  mode: 'ladder' | 'first';
  open: Open | null;
  settled: boolean;
}) {
  const router = useRouter();
  const key = open ? keyOf(open) : null;

  // The ladder climbed and it clicked: the doubt is done. Learning what it
  // builds on first is not done - it stays open, and on Home, until it is.
  const solved = useCallback(() => {
    if (key) letGo(userId, key);
    router.push('/home');
  }, [key, userId, router]);
  const later = useCallback(() => router.push('/home'), [router]);

  // Before a room: back to what they said, to put it up or say it again.
  if (!open) {
    return (
      <footer className="action-bar mt-12">
        <Link href="/understood" className="btn btn-secondary">
          Back to what I said
        </Link>
      </footer>
    );
  }

  const choices = `/doubt?key=${encodeURIComponent(key ?? '')}`;
  return (
    <footer className="action-bar mt-12">
      <Link href={choices} className="btn-quiet action-note">
        <Icon name="back" size={18} />
        OTHER WAYS
      </Link>
      {mode === 'first' && settled && (
        <Link href={`/answer?key=${encodeURIComponent(key ?? '')}`} className="btn btn-secondary">
          Show me a worked answer
        </Link>
      )}
      {settled && (
        <button
          type="button"
          onClick={mode === 'ladder' ? solved : later}
          className="btn btn-primary act-accent"
        >
          {mode === 'ladder' ? 'That solved it' : 'I’ll start there'}
        </button>
      )}
    </footer>
  );
}

/** A bookmark to a doubt that has since been solved or let go. Not an error. */
function Gone() {
  return (
    <main className="on-paper flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">NOTHING STILL OPEN</p>
      </header>
      <div className="px-5 pt-6 md:px-16 md:pt-10">
        <h1 className="t-display max-w-[16ch]">That doubt is closed.</h1>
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
