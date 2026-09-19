'use client';

/**
 * The lobby.
 *
 * A posted doubt is an open room with one person in it, carrying that person's
 * own words. It closes one of two ways: somebody reads yours and walks in, or
 * the matcher pairs you underneath while you are still reading. Both run at
 * once, on purpose, so nobody has to depend on being chosen.
 *
 * ORDERED FOR THE PERSON READING IT, SINCE 13 SEPTEMBER, when the engine can
 * say (`rooms_for_me()` in engine.sql): the room they are likeliest to have a
 * good half hour in comes first - AND THE LONGEST-WAITING ROOM IS NEVER BELOW
 * SECOND, because visible rooms invite cherry-picking and the person who has
 * been here longest must not sink out of sight. With no engine to ask it is
 * longest wait first, and then it says so.
 *
 * NO TOPIC LABELS ANYWHERE. They are the banned tag picker coming back in
 * through the side door. A card's title is what the person asked, in their own
 * terms (`asks.ts`), never a category we put them in.
 *
 * A CARD IS A TITLE AND TWO LINES, SINCE 10 SEPTEMBER. It was the whole spoken
 * paragraph at lede size, so one person who had talked for a minute filled the
 * screen - "how could we even place the entire thing into one place". See
 * DoubtCard. And GO IN IS A BUTTON YOU CAN SEE: the whole row used to be the
 * button and its only label appeared on hover, which a phone does not have.
 *
 * THIS PAGE IS A VIEW. The lobby itself - presence, the matcher, the door -
 * lives in `components/Waiting.tsx`, in the root layout, so it outlives every
 * route but a room. This page reads what it holds and draws the list.
 */

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { DoubtCard } from '@/components/DoubtCard';
import { fitToShow, mostlyMash } from '@/lib/moderation';
import { Icon } from '@/components/Icons';
import { Mark } from '@/components/Mark';
import { useWaiting } from '@/components/Waiting';
import { usePeople } from '@/components/People';
import { stillOpenTo } from '@/lib/joining';
import { type WaitingPeer } from '@/lib/matching';
import { type Doubt } from '@/lib/doubts';
import { why as whySuspended } from '@/lib/standing';
import { mayAsk } from '@/lib/alarm';
import { useUser } from '@/lib/use-user';
import { mustCheck, useChecks } from '@/lib/checks';
import { isSupabaseConfigured } from '@/lib/supabase-client';
import { SoloPuzzle } from '@/components/Puzzle';

/** A row of the table, in the shape presence uses, so the two can be merged. */
function asPeer(d: Doubt): WaitingPeer {
  return {
    id: d.userId,
    said: d.said,
    asks: d.asks,
    brief: d.brief,
    notices: d.notices,
    joinedAt: d.openedAt,
    avoid: [],
  };
}

export default function LobbyPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const waiting = useWaiting();
  const { peers, posted, settled, error, turned, myAvoid, standing, now, offered } = waiting;
  const { owed } = usePeople();
  const unchecked = mustCheck(useChecks(user?.id ?? null));

  if (loading) return <main className="min-h-screen" />;

  if (!user) return <Gate reason="You need to be signed in to open a room." href="/#get-in" cta="Sign in" />;
  if (!isSupabaseConfigured) {
    return <Gate reason="The lobby needs a Supabase project configured." href="/speak" cta="Back" />;
  }

  const mine = user.id;

  // THE TWO SOURCES, MERGED. The table carries every doubt still open; presence
  // carries whoever is here right now. Presence wins where they overlap - it is
  // fresher, and it is the only one carrying the person's refusal list. A room
  // somebody turned you away from is gone from this list, because you were told
  // it closed.
  const hereNow = new Set(peers.map((p) => p.id));
  const byId = new Map<string, WaitingPeer>();
  for (const d of posted) byId.set(d.userId, asPeer(d));
  if (waiting.mine && !byId.has(mine)) byId.set(mine, asPeer(waiting.mine));
  for (const p of peers) byId.set(p.id, p);

  // Longest wait first - and then, when the engine can say, in the order that
  // is best for this reader (`waiting.order`), which never puts the
  // longest-waiting room below second. A room the engine has not ranked yet
  // (it went up after the last ask) goes after the ranked ones, oldest first.
  const rank = new Map((waiting.order ?? []).map((id, i) => [id, i]));
  const unranked = rank.size;
  const others = [...byId.values()]
    .filter((p) => p.id !== mine && stillOpenTo(p, mine, myAvoid))
    // A room whose doubt is mostly abuse is not a room anybody is offered -
    // only a hand-made client can put one here (moderation.ts, fitToShow).
    // Nor one that is a hand across the keyboard - not harmful, and not a
    // room anybody can do anything with (moderation.ts, mostlyMash).
    .filter((p) => fitToShow(p.said) && (p.asks ?? []).every(fitToShow) && !mostlyMash(p.said))
    .sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1))
    .sort((a, b) => (rank.get(a.id) ?? unranked) - (rank.get(b.id) ?? unranked));
  // Your room is up if the table says so - not if this tab still holds a sentence.
  const me = waiting.mine ? (byId.get(mine) ?? asPeer(waiting.mine)) : null;
  const open = others.filter((p) => hereNow.has(p.id)).length;

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">
          <span className="breathe" style={{ color: 'var(--accent)' }}>
            ●
          </span>
          {'  '}
          {others.length === 0
            ? settled
              ? 'NOTHING OPEN RIGHT NOW'
              : 'LOOKING'
            : `${others.length} OPEN — ${open} HERE NOW`}
        </p>
        {/* Only while it is true. Ordered for the reader, it says nothing: a
            list that explains its own order is the product narrating itself. */}
        {others.length > 1 && waiting.order === null && (
          <p className="t-label text-right" style={{ color: 'var(--on-ink-faint)' }}>
            LONGEST WAIT FIRST
          </p>
        )}
      </header>

      <div className="flex-1 px-5 md:px-16">
        {error && (
          <p className="t-label mt-8 max-w-[74ch]" style={{ color: 'var(--accent)' }}>
            {error.toUpperCase()}
          </p>
        )}

        {/* His rule, 12 September: an answer about every room, before the
            next one. Until it is given they are only reading this list - not
            in it - and the one thing on screen that opens it back up is here. */}
        {owed && (
          <section className="rule-top mt-8 max-w-[64ch] pt-6">
            <p className="t-label" style={{ color: 'var(--accent)' }}>
              YOUR LAST ROOM FIRST
            </p>
            <Link href="/debrief" className="btn btn-primary act-accent mt-4">
              Say how it went
              <Icon name="arrow" size={18} />
            </Link>
          </section>
        )}

        {/* His rule, 15 September: reading who is here needs an account;
            sitting with them needs the checks. Go in leads here too. */}
        {unchecked && !owed && (
          <section className="rule-top mt-8 max-w-[64ch] pt-6">
            <p className="t-label" style={{ color: 'var(--accent)' }}>
              BEFORE YOU MEET ANYBODY
            </p>
            <p className="t-read mt-2 max-w-[48ch]">A checked number and email. Nobody you meet ever sees them.</p>
            <Link href="/verify?next=/lobby" className="btn btn-primary act-accent mt-4">
              Do the checks
              <Icon name="arrow" size={18} />
            </Link>
          </section>
        )}

        {/* Never which way it went. lobby.ts knows whether it was a no or
            nobody answering, and says neither - the same rule as a room ending. */}
        {turned && !error && (
          <p className="t-label mt-8" style={{ color: 'var(--accent)' }}>
            THAT ROOM DIDN&rsquo;T OPEN.
          </p>
        )}

        {others.length === 0 && !error && (
          <Empty settled={settled} userId={mine} puzzle={!waiting.mine} />
        )}

        {others.length > 0 && (
          <div className="cards mt-6">
            {others.map((peer, i) => (
              <Room
                key={peer.id}
                order={i}
                peer={peer}
                now={now}
                here={hereNow.has(peer.id) && !owed}
                onGoIn={() => waiting.goIn(peer.id)}
              />
            ))}
          </div>
        )}
      </div>

      <Mine
        userId={mine}
        me={me}
        now={now}
        suspended={whySuspended(standing, now)}
        canOffer={!offered && mayAsk()}
        onTellMe={waiting.tellMe}
        onTakeDown={() => {
          waiting.takeDown('withdrew');
          router.push('/speak');
        }}
        onSolved={() => {
          waiting.takeDown('solved');
          router.push('/home');
        }}
      />
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------ */

function Room({
  peer,
  now,
  here,
  order,
  onGoIn,
}: {
  peer: WaitingPeer;
  /** Its place in the list, for the settle-in stagger. */
  order: number;
  now: number;
  /**
   * Whether they are in the lobby right now. A doubt stays up until it is
   * solved, so most rooms at any hour belong to somebody who is not here - worth
   * showing, not worth knocking on.
   */
  here: boolean;
  onGoIn: () => void;
}) {
  return (
    // Keyed by person, so a room settles in once - when the list arrives, or
    // when somebody new puts one up while you are looking - and never again on
    // the lobby's own ticks.
    <article
      className="settle card flex flex-col gap-4 p-5 md:flex-row md:items-start md:gap-10 md:p-7"
      style={{ animationDelay: `${Math.min(order, 8) * 45}ms`, opacity: here ? undefined : 0.72 }}
    >
      <div className="min-w-0 flex-1">
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          {ago(peer.joinedAt, now)}
          {!here && '  /  NOT HERE NOW'}
        </p>
        <div className="mt-2">
          <DoubtCard asks={peer.asks} said={peer.said} brief={peer.brief} />
        </div>
      </div>
      {here && (
        <button type="button" onClick={onGoIn} className="btn btn-secondary shrink-0 self-start">
          Go in
          <Icon name="arrow" size={18} />
        </button>
      )}
    </article>
  );
}

/** Your own room, on the accent rule, with the ways to take it down. */
function Mine({
  userId,
  me,
  now,
  suspended,
  canOffer,
  onTellMe,
  onTakeDown,
  onSolved,
}: {
  userId: string;
  me: WaitingPeer | null;
  now: number;
  /** Why they cannot post right now, or null. Their receipt, not a telling-off. */
  suspended: string | null;
  /** Whether a notification is worth offering - false once they have answered. */
  canOffer: boolean;
  onTellMe: () => void;
  onTakeDown: () => void;
  onSolved: () => void;
}) {
  const shell = (children: React.ReactNode) => (
    <section className="mt-12 px-5 py-8 md:px-16" style={{ borderTop: '1px solid var(--ink-rule)' }}>
      {children}
    </section>
  );

  if (suspended) {
    return shell(
      <>
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          YOU CAN&rsquo;T POST RIGHT NOW
        </p>
        <p className="t-read mt-3 max-w-[52ch]">{suspended}</p>
      </>,
    );
  }

  if (!me) {
    return shell(
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
          YOU HAVEN&rsquo;T POSTED A DOUBT
        </p>
        <Link href="/speak" className="btn btn-primary">
          <Icon name="mic" size={20} />
          Say what you&rsquo;re stuck on
        </Link>
      </div>,
    );
  }

  return shell(
    <>
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        YOURS &mdash; {ago(me.joinedAt, now)}
      </p>
      <div className="mt-3 pl-5" style={{ borderLeft: '2px solid var(--accent)' }}>
        <DoubtCard asks={me.asks} said={me.said} brief={me.brief} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" onClick={onSolved} className="btn btn-secondary">
          I have this sorted
        </button>
        <button type="button" onClick={onTakeDown} className="btn-quiet">
          TAKE IT DOWN
        </button>
        {canOffer && (
          <button type="button" onClick={onTellMe} className="btn-quiet">
            NOTIFY ME
          </button>
        )}
      </div>
      {/* Waiting for somebody is not watching a list. */}
      <div className="mt-10">
        <SoloPuzzle userId={userId} label="WHILE YOU WAIT" />
      </div>
    </>,
  );
}

function Empty({
  settled,
  userId,
  puzzle,
}: {
  settled: boolean;
  userId: string;
  /** False when their own room is up: that section carries one already. */
  puzzle: boolean;
}) {
  if (!settled) {
    return (
      <p className="t-label mt-10" style={{ color: 'var(--on-ink-faint)' }}>
        <span className="breathe">●</span>
        {'  '}LOOKING FOR WHO IS HERE
      </p>
    );
  }
  // Not one sentence on an empty screen: the mark, with the other person's dot
  // breathing - a room waiting for somebody, which is what this is.
  return (
    <div className="settle mt-14 flex flex-col items-start gap-7">
      <Mark size={72} motion="wait" />
      {/* The header already says NOTHING OPEN RIGHT NOW; this says it once
          more only in a warmer voice, not the same words twice. */}
      <p className="t-statement t-head max-w-[22ch]">It&rsquo;s quiet right now.</p>
      {puzzle && <SoloPuzzle userId={userId} label="WHILE IT’S QUIET" />}
    </div>
  );
}

function Gate({ reason, href, cta }: { reason: string; href: '/#get-in' | '/speak'; cta: string }) {
  return (
    <main className="flex min-h-screen flex-col justify-between">
      <p className="t-label px-5 pt-11 md:px-16">XORICS</p>
      <div className="px-5 md:px-16">
        <h1 className="t-display max-w-[18ch]">{reason}</h1>
      </div>
      <div className="action-bar">
        <Link href={href} className="btn btn-primary">
          {cta}
        </Link>
      </div>
    </main>
  );
}

/**
 * How long ago, the way somebody would say it. A room stays up until it is
 * closed, so "1,440 MINUTES" was a thing an earlier version could print.
 */
function ago(joinedAt: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - joinedAt) / 60_000);
  if (minutes < 1) return 'JUST NOW';
  if (minutes < 60) return `${minutes} MIN AGO`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} HR AGO`;
  return `${Math.floor(hours / 24)} DAYS AGO`;
}
