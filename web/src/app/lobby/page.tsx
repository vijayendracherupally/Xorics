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

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { generateRoomCode } from '@/lib/room-code';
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
import { Panel, ScreenHead } from '@/components/ui';
import { carryToTalk, TALK_ABOUT_IT, TALK_OFF, useTalkAvailable } from '@/lib/talk-entry';
import { Living } from '@/components/Living';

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

  if (!user) return <Gate reason="You need to be signed in to open a room." href="/signin" cta="Sign in" />;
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

  // His idea (22 October): when there is nobody to talk it through with, a
  // voice partner instead of something to read. Offered while their room is
  // up - it stays up, so a person still comes first - and first on the screen
  // when nobody else is here this minute.
  const talkNow = me ? (
    <TalkNow
      alone={open === 0}
      onTalk={() => {
        carryToTalk({ said: me.said, asks: me.asks ?? [], from: 'lobby' });
        router.push(TALK_ABOUT_IT);
      }}
    />
  ) : null;

  /*
   * LAID OUT 24 SEPTEMBER with the rest: a heading that says what this is,
   * the rooms down the left, and YOUR room - with its ways to take it down, and
   * something to do while you wait - in the column beside them, where it no
   * longer sits under every other room at the foot of the screen.
   */
  return (
    <main className="flex min-h-screen shrink-0 flex-col pb-10">
      <ScreenHead
        eyebrow={
          <>
            <i className={`live-dot${settled ? ' is-on' : ''}`} aria-hidden />
            ROOMS{' '}
            <b>
              {others.length === 0
                ? settled
                  ? 'NOTHING OPEN RIGHT NOW'
                  : 'LOOKING'
                : `${others.length} OPEN · ${open} HERE NOW`}
            </b>
          </>
        }
        title={others.length > 0 ? 'Pick one you could talk through.' : 'It’s quiet right now.'}
        sub={
          others.length > 0
            ? 'Each one is somebody’s doubt, in their words. Go in, and they get a few seconds to say yes.'
            : 'When somebody puts a doubt up, it shows here.'
        }
        right={
          <>
            {/* Only while it is true. Ordered for the reader, it says nothing: a
                list that explains its own order is the product narrating itself. */}
            {others.length > 1 && waiting.order === null ? (
              <span className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                LONGEST WAIT FIRST
              </span>
            ) : null}
            {/* Write-ups live here since 24 Oct (their tab became Chats): what
                people on the same path went through, in their own words. */}
            <Link href="/experiences" className="section-link">
              <Icon name="writeups" size={16} />
              Write-ups
            </Link>
          </>
        }
      />

      <div className="grid flex-1 content-start gap-6 px-5 pt-8 md:px-16 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4">
          {error && (
            <p className="t-label max-w-[74ch]" style={{ color: 'var(--accent)' }}>
              {error.toUpperCase()}
            </p>
          )}

          {/* His rule, 12 September: an answer about every room, before the
              next one. Until it is given they are only reading this list - not
              in it - and the one thing on screen that opens it back up is here. */}
          {owed && (
            <section className="card is-yours flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
              <div>
                <p className="eyebrow">YOUR LAST ROOM FIRST</p>
                <p className="t-read mt-1">Say how it went, and the rooms open back up for you.</p>
              </div>
              <Link href="/debrief" className="btn btn-primary act-accent shrink-0">
                Say how it went
                <Icon name="arrow" size={18} />
              </Link>
            </section>
          )}

          {/* His rule, 15 September: reading who is here needs an account;
              sitting with them needs the checks. Go in leads here too. */}
          {unchecked && !owed && (
            <section className="card flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
              <div>
                <p className="eyebrow">BEFORE YOU MEET ANYBODY</p>
                <p className="t-read mt-1 max-w-[48ch]">A checked number and email. Nobody you meet ever sees them.</p>
              </div>
              <Link href="/verify?next=/lobby" className="btn btn-primary act-accent shrink-0">
                Do the checks
                <Icon name="arrow" size={18} />
              </Link>
            </section>
          )}

          {/* Never which way it went. lobby.ts knows whether it was a no or
              nobody answering, and says neither - the same rule as a room ending. */}
          {turned && !error && (
            <p className="settle t-label" style={{ color: 'var(--accent)' }}>
              THAT ROOM DIDN&rsquo;T OPEN.
            </p>
          )}

          {open === 0 && !owed && talkNow}

          {others.length === 0 && !error && <Empty settled={settled} yoursUp={Boolean(me)} />}

          {others.length > 0 &&
            others.map((peer, i) => (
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

        <aside className="flex min-w-0 flex-col gap-5">
          <Mine
            me={me}
            failed={waiting.postFailed}
            onRetry={waiting.postAgain}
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
          {open > 0 && !owed && talkNow}
          {/* Waiting for somebody is not watching a list. */}
          <SoloPuzzle userId={mine} label={waiting.mine ? 'WHILE YOU WAIT' : 'WHILE IT’S QUIET'} />
          <PrivateRoom
            onEnter={(code) => {
              const clean = code.trim().toUpperCase();
              if (!clean) return;
              // Not even the back door skips the answer about the last room.
              router.push(owed ? '/debrief' : `/room/${encodeURIComponent(clean)}`);
            }}
          />
        </aside>
      </div>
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
      className={`settle card room-card p-5 md:p-6${here ? '' : ' is-away'}`}
      style={{ animationDelay: `${Math.min(order, 8) * 45}ms` }}
    >
      <div className="flex items-center justify-between gap-4">
        <p className="t-label flex items-center gap-2.5" style={{ color: here ? 'var(--accent)' : 'var(--on-ink-faint)' }}>
          <i className={`live-dot${here ? ' is-on' : ''}`} aria-hidden />
          {here ? 'HERE NOW' : 'AWAY RIGHT NOW'}
          <span style={{ color: 'var(--on-ink-faint)' }}>· UP {ago(peer.joinedAt, now)}</span>
        </p>
        {here && (
          <button type="button" onClick={onGoIn} className="btn btn-secondary shrink-0">
            Go in
            <Icon name="arrow" size={18} />
          </button>
        )}
      </div>
      <div className="mt-3">
        <DoubtCard asks={peer.asks} said={peer.said} brief={peer.brief} />
      </div>
    </article>
  );
}

/** Your own room, with the ways to take it down. */
function Mine({
  me,
  failed,
  onRetry,
  now,
  suspended,
  canOffer,
  onTellMe,
  onTakeDown,
  onSolved,
}: {
  me: WaitingPeer | null;
  /** The last post never reached the table. */
  failed: boolean;
  onRetry: () => void;
  now: number;
  /** Why they cannot post right now, or null. Their receipt, not a telling-off. */
  suspended: string | null;
  /** Whether a notification is worth offering - false once they have answered. */
  canOffer: boolean;
  onTellMe: () => void;
  onTakeDown: () => void;
  onSolved: () => void;
}) {
  if (suspended) {
    return (
      <Panel title={<span style={{ color: 'var(--accent)' }}>YOU CAN&rsquo;T POST RIGHT NOW</span>}>
        <p className="panel-body t-read">{suspended}</p>
      </Panel>
    );
  }

  if (!me && failed) {
    return (
      <Panel title={<span style={{ color: 'var(--accent)' }}>YOUR DOUBT DIDN&rsquo;T GO UP</span>}>
        <div className="panel-empty">
          <span>The connection dropped on the way. Your words are still here.</span>
          <button type="button" onClick={onRetry} className="btn btn-primary">
            Try again
          </button>
        </div>
      </Panel>
    );
  }

  if (!me) {
    return (
      <Panel title="YOUR ROOM">
        <div className="panel-empty">
          <span>You haven&rsquo;t put a doubt up. Say it out loud and yours goes here.</span>
          <Link href="/speak" className="btn btn-primary">
            <Icon name="mic" size={18} />
            Say what you&rsquo;re stuck on
          </Link>
        </div>
      </Panel>
    );
  }

  return (
    <section className="panel" style={{ borderColor: 'rgba(255, 74, 28, 0.4)' }}>
      <div className="panel-head">
        <span className="flex items-center gap-2.5" style={{ color: 'var(--accent)' }}>
          <i className="live-dot is-on" aria-hidden />
          YOUR ROOM
        </span>
        <span style={{ color: 'var(--on-ink-faint)' }}>UP {ago(me.joinedAt, now)}</span>
      </div>
      <div className="panel-body">
        <DoubtCard asks={me.asks} said={me.said} brief={me.brief} />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pb-5">
        <button type="button" onClick={onSolved} className="btn btn-secondary">
          <Icon name="check" size={18} />
          It&rsquo;s sorted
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
    </section>
  );
}

/**
 * The voice partner, offered while somebody waits. Paper, because it is the
 * system offering to speak. Shown with the reason when it is switched off,
 * never hidden (his 19 Sep rule).
 */
function TalkNow({ alone, onTalk }: { alone: boolean; onTalk: () => void }) {
  const available = useTalkAvailable();
  return (
    <section className="settle card on-paper flex flex-col gap-4 p-5 md:flex-row md:items-center md:p-6">
      <Living state="idle" size={120} />
      <div className="flex-1">
        <p className="eyebrow">{alone ? 'NOBODY FREE THIS MINUTE' : 'WHILE YOU WAIT'}</p>
        <p className="t-lede mt-2" style={{ fontWeight: 650 }}>
          Talk it through with Xorics, now.
        </p>
        <p className="t-read mt-1 max-w-[52ch]">
          Out loud, starting from your doubt - it waits while you think. Your room stays up.
        </p>
      </div>
      {available === false ? (
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          {TALK_OFF}
        </p>
      ) : (
        <button type="button" onClick={onTalk} className="btn btn-primary act-accent self-start md:self-center">
          <Icon name="mic" size={18} />
          Talk it through
        </button>
      )}
    </section>
  );
}

/**
 * A room with somebody you already know, by code - no lobby, no matching.
 * On Home until 24 October, where it was the one thing about rooms that was
 * not in Rooms.
 */
function PrivateRoom({ onEnter }: { onEnter: (code: string) => void }) {
  const [code, setCode] = useState('');
  return (
    <section className="card flex flex-col gap-3 p-5">
      <p className="eyebrow">WITH SOMEBODY YOU KNOW</p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onEnter(code);
        }}
      >
        <label htmlFor="code" className="sr-only">
          Room code
        </label>
        <input
          id="code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Have a room code?"
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          className="field min-w-0 flex-1"
        />
        <button type="submit" disabled={!code.trim()} className="btn btn-secondary">
          Join
        </button>
      </form>
      <button type="button" onClick={() => onEnter(generateRoomCode())} className="section-link self-start">
        <Icon name="plus" size={16} />
        Start a private room for a friend
      </button>
    </section>
  );
}

function Empty({ settled, yoursUp }: { settled: boolean; yoursUp: boolean }) {
  if (!settled) {
    return (
      <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
        <span className="breathe">●</span>
        {'  '}LOOKING FOR WHO IS HERE
      </p>
    );
  }
  // Not one sentence on an empty screen: the mark, with the other person's dot
  // breathing - a room waiting for somebody, which is what this is.
  return (
    <div className="settle card flex flex-col items-start gap-5 p-6 md:flex-row md:items-center md:p-8">
      <span style={{ color: 'var(--on-ink)' }}>
        <Mark size={64} motion="wait" />
      </span>
      <div>
        <p className="t-lede" style={{ fontWeight: 650 }}>
          No rooms open this minute.
        </p>
        <p className="t-read mt-1" style={{ color: 'var(--on-ink-label)' }}>
          {yoursUp
            ? 'Yours is up. You’re first in line when somebody comes.'
            : 'Put yours up and you’re first in line when somebody comes.'}
        </p>
      </div>
    </div>
  );
}

function Gate({ reason, href, cta }: { reason: string; href: '/signin' | '/speak'; cta: string }) {
  return (
    <main className="flex min-h-screen flex-col justify-between">
      <div className="stagger px-5 pt-11 md:px-16">
        <p className="eyebrow">ROOMS</p>
        <h1 className="screen-title max-w-[18ch]">{reason}</h1>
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
  if (minutes < 60) return `${minutes} MIN`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} HR`;
  return `${Math.floor(hours / 24)} DAYS`;
}
