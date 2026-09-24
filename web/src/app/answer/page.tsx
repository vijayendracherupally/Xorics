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
import { Steps } from '@/components/ui';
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

  // Laid out 24 September like the rest: the rungs of the ladder as numbered
  // panels you open one at a time, the doubt they answer in a panel beside.
  return (
    <main className="on-paper flex min-h-screen shrink-0 flex-col">
      <header className="screen-head">
        <div className="stagger min-w-0">
          <p className="eyebrow">
            {asked.waiting && <span className="breathe">●</span>}
            {mode === 'ladder' ? 'A WORKED ANSWER' : 'WHAT TO LEARN FIRST'}
          </p>
          <h1 className="screen-title">
            {mode === 'ladder' ? 'One rung at a time.' : 'What this one builds on.'}
          </h1>
          <p className="screen-sub">
            {mode === 'ladder'
              ? 'A nudge first, then the approach, then the solution. Stop the moment it clicks.'
              : 'The ideas underneath your doubt, and one small thing to try for each.'}
          </p>
        </div>
      </header>

      <div className="grid flex-1 content-start gap-6 px-5 pt-8 md:px-16 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="min-w-0">
          {asked.waiting ? (
            <>
              <p className="eyebrow">
                <span className="breathe">●</span> WORKING THROUGH WHAT YOU ASKED
              </p>
              <Settling text={doubt.said} />
            </>
          ) : asked.failed ? (
            <Failed denied={asked.denied} onAgain={asked.again} />
          ) : (
            <>
              {mode === 'ladder' && ladder.value && <Climb ladder={ladder.value} />}
              {mode === 'first' && first.value && <Underneath first={first.value} />}
            </>
          )}
        </div>

        <aside className="min-w-0">
          <section className="panel">
            <div className="panel-head">
              <span>YOUR DOUBT</span>
            </div>
            <div className="panel-body">
              <DoubtCard asks={doubt.asks} said={doubt.said} paper />
            </div>
          </section>
        </aside>
      </div>

      <Foot userId={userId} mode={mode} open={open} settled={Boolean(asked.value)} />
    </main>
  );
}

/* ---- the ladder ---------------------------------------------------------- */

const RUNGS: { rung: Rung; label: string; open: string }[] = [
  { rung: 'nudge', label: 'A NUDGE', open: '' },
  { rung: 'approach', label: 'THE APPROACH', open: 'Show the approach' },
  { rung: 'solution', label: 'THE SOLUTION', open: 'Show the full solution' },
];

function Climb({ ladder }: { ladder: Ladder }) {
  const [reached, setReached] = useState<Rung>('nudge');
  const next = nextRung(reached);
  const at = RUNGS.findIndex((r) => r.rung === reached);

  return (
    <div className="flex flex-col gap-4">
      <Steps count={RUNGS.length} at={at} label={`Rung ${at + 1} of ${RUNGS.length}`} />

      {RUNGS.map((r, i) => {
        const shown = r.rung === 'nudge' || showing(r.rung, reached);
        return (
          <section key={r.rung} className={`panel${shown ? ' settle' : ''}`} style={shown ? undefined : { opacity: 0.7 }}>
            <div className="panel-head">
              <span className="flex items-center gap-3">
                <span style={{ color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>
                {r.label}
              </span>
              {!shown && <span style={{ color: 'var(--on-paper-faint)' }}>WHEN YOU WANT IT</span>}
            </div>
            <div className="panel-body md:px-6 md:py-6">
              {!shown ? (
                next === r.rung ? (
                  <button type="button" onClick={() => setReached(r.rung)} className="btn btn-secondary">
                    {r.open}
                    <Icon name="arrow" size={18} />
                  </button>
                ) : (
                  <p className="t-read">Opens after the one above.</p>
                )
              ) : r.rung === 'nudge' ? (
                <p className="t-head max-w-[36ch]" style={{ fontWeight: 650 }}>
                  {ladder.nudge}
                </p>
              ) : r.rung === 'approach' ? (
                <ol className="flex flex-col gap-3">
                  {ladder.approach.map((step, j) => (
                    <li key={j} className="t-read flex gap-4" style={{ color: 'var(--on-paper)' }}>
                      <span className="t-label shrink-0 pt-0.5">{String(j + 1).padStart(2, '0')}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <>
                  <p className="t-read max-w-[64ch]" style={{ color: 'var(--on-paper)' }}>
                    {ladder.solution.explain}
                  </p>
                  <pre className="puzzle-code mt-5" aria-label={`${ladder.solution.language} code`}>
                    {ladder.solution.code}
                  </pre>
                  {ladder.solution.cost && <p className="t-label mt-3">{ladder.solution.cost.toUpperCase()}</p>}
                </>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/* ---- what to learn first -------------------------------------------------- */

function Underneath({ first }: { first: First }) {
  if (!first.gap) {
    return (
      <section className="panel settle">
        <div className="panel-head">
          <span>NOTHING TO GO BACK FOR</span>
        </div>
        <p className="panel-body t-read">
          Nothing underneath this looks like the part in the way. The doubt itself is the thing to work on.
        </p>
      </section>
    );
  }
  return (
    <div className="stagger flex flex-col gap-4">
      {first.steps.map((s, i) => (
        <section key={s.topic} className="panel">
          <div className="panel-head">
            <span className="flex items-center gap-3">
              <span style={{ color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>
              {s.topic.toUpperCase()}
            </span>
          </div>
          <div className="panel-body md:px-6">
            {s.why && <p className="t-read max-w-[64ch]">{s.why}</p>}
            <p className="t-lede mt-2 max-w-[56ch]" style={{ color: 'var(--on-paper)', fontWeight: 600 }}>
              {s.idea}
            </p>
            {s.tryThis && (
              <p className="t-label mt-4" style={{ color: 'var(--accent)' }}>
                TRY FIRST: {s.tryThis.toUpperCase()}
              </p>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---- states and the foot -------------------------------------------------- */

function Failed({ denied, onAgain }: { denied: Asked<Ladder>['denied']; onAgain: () => void }) {
  const on = useReadingOn();
  // No key at all: off, not failed - no apology, no "try again".
  if (on === false) {
    return (
      <section className="panel">
        <div className="panel-head">
          <span style={{ color: 'var(--accent)' }}>{READING_OFF}</span>
        </div>
        <p className="panel-body t-lede" style={{ fontWeight: 600 }}>
          Worked answers come on with it.
        </p>
      </section>
    );
  }
  if (denied) {
    return (
      <section className="panel">
        <div className="panel-body">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            {DENIED[denied]}
          </p>
          {denied === 'signed-out' && (
            <Link href="/#get-in" className="btn btn-primary mt-5">
              Sign in
            </Link>
          )}
        </div>
      </section>
    );
  }
  return (
    <section className="panel">
      <div className="panel-body">
        <p className="eyebrow">WE COULDN&rsquo;T WORK THIS ONE OUT</p>
        <p className="t-lede mt-2" style={{ fontWeight: 650 }}>
          That one is on us.
        </p>
        <button type="button" onClick={onAgain} className="btn btn-primary mt-5">
          Try again
        </button>
      </div>
    </section>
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
          <Icon name="back" size={18} />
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
        <button type="button" onClick={mode === 'ladder' ? solved : later} className="btn btn-primary act-accent">
          {mode === 'ladder' ? 'That solved it' : 'I’ll start there'}
          <Icon name="check" size={18} />
        </button>
      )}
    </footer>
  );
}

/** A bookmark to a doubt that has since been solved or let go. Not an error. */
function Gone() {
  return (
    <main className="on-paper flex min-h-screen shrink-0 flex-col">
      <div className="stagger px-5 pt-11 md:px-16">
        <p className="eyebrow">NOTHING STILL OPEN</p>
        <h1 className="screen-title max-w-[16ch]">That doubt is closed.</h1>
      </div>
      <div className="flex-1" />
      <footer className="action-bar">
        <Link href="/home" className="btn btn-primary">
          Home
          <Icon name="arrow" size={18} />
        </Link>
      </footer>
    </main>
  );
}
