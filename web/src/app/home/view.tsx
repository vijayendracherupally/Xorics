'use client';

/**
 * Home - the first of the five tabs, at `/home`.
 *
 * Since 10 September it is YOUR status rather than a menu. Since 19 September
 * it has its own address: `/` is the front page for everybody, signed in or
 * not - his words: "whenever I click the URL, I need to get it... the rest
 * should be slash route anything". Every product he named keeps its pitch at
 * the bare domain with a way into the app on it (Open Xorics).
 *
 * WHAT IT USED TO BE, AND WHY IT CHANGED. Home was the hub: a live count and
 * then four blocks up to 175px tall pointing at the rest of the product, the
 * first of them starting 812px down a 900px screen. Every other screen had one
 * way out and it came here, so going anywhere meant coming back through this
 * page first. His words: "you need not go to home page again, it gotta be one
 * click away for everything". The tab bar is that now, which leaves Home free
 * to answer the question somebody opening it actually has - is my room up, has
 * anybody come, what did I say I would do - the way Instagram's first tab is
 * the one about you.
 *
 * THE NUMBER IS STILL THE POINT. Some hours it is nobody, and it says so, in
 * those words - because the alternative is a spinner over an empty lobby to
 * make it feel busier, which is the oldest lie in software.
 *
 * 24 SEPTEMBER - THE FRONT PAGE'S CRAFT, HERE TOO. His words: only the front
 * page felt professional. Home was a greeting, two buttons, a stack of
 * look-alike cards each with its own button, and JOIN BY ROOM CODE alone at the
 * foot of the screen. Now: one card that is the way in (tap it to talk), the
 * set-up still to do as rows in ONE panel instead of a card each, and the side
 * column holds what is worth a glance - the newest write-ups and the room code.
 *
 * 23 OCTOBER - XORICS AT THE HEART OF IT. His words: "why is there no voice
 * agent at homepage?... why are we not even highlighting" it, and it is not
 * only for doubts - "anything that they have done throughout the day... the
 * different coding problems they have done in different platforms". So the
 * first thing under the greeting is the mark, alive, to talk to: one press
 * and it is talking (no start screen), with four ways to begin if they want
 * one, and the conversations they have had under it. A person is still a
 * press away: Rooms, and "put it up for a person".
 *
 * It still routes. Away for a few days with things on the record means the
 * return screen is the one thing offered, so neither screen has to know about
 * the other.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Crowd } from '@/components/Landing';
import { DoubtCard } from '@/components/DoubtCard';
import { Icon } from '@/components/Icons';
import { Presence } from '@/components/Presence';
import { Living } from '@/components/Living';
import { STARTERS, type Intent } from '@/lib/live-talk';
import { startTalk, useTalkAvailable, TALK_OFF } from '@/lib/talk-entry';
import { nameOf, useTalks, whenOf } from '@/lib/talks';
import { usePeople } from '@/components/People';
import { Panel, ScreenHead } from '@/components/ui';
import { howLong } from '@/lib/debrief';
import { deferred, useIntroduced } from '@/lib/intros';
import { useRecoveryKept } from '@/lib/recovery';
import { mustCheck, useChecks } from '@/lib/checks';
import { useUser } from '@/lib/use-user';
import { isSupabaseConfigured } from '@/lib/supabase-client';
import { type Doubt } from '@/lib/doubts';
import { useWaiting } from '@/components/Waiting';
import { clear as clearNudge, useNudge } from '@/lib/nudge';
import { keyOf, sameWords, type Open } from '@/lib/follow';
import { useStillOpen } from '@/lib/following';
import { live, type Picked } from '@/lib/checkin';
import { consider, dismiss, useCheckin } from '@/lib/use-checkin';
import { type Ledger } from '@/lib/ledger';
import { useLedger } from '@/lib/use-ledger';
import { newestFirst, summary } from '@/lib/writeup';
import { useWriteups } from '@/lib/writeups';
import { GAP_DAYS } from '@/app/return/page';

/** Days since anything was last written down, or null if nothing ever was. */
function daysAway(ledger: Ledger, now: number): number | null {
  const latest = ledger.beliefs.reduce((max, b) => Math.max(max, b.last), 0);
  if (!latest) return null;
  return Math.max(0, Math.floor((now - latest) / (24 * 60 * 60 * 1000)));
}

/** Short, unambiguous codes: no 0/O or 1/I to confuse anyone reading them out. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(length = 6): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export function HomeView() {
  const { user, loading } = useUser();
  const router = useRouter();
  const out = !loading && !user && isSupabaseConfigured;

  // Signed out, Home is nobody's: the front page is where the way in is.
  useEffect(() => {
    if (out) router.replace('/');
  }, [out, router]);

  if (user) return <SignedIn userId={user.id} username={user.username} />;
  if (!loading && !isSupabaseConfigured) return <LocalDevNotice />;
  return <main className="min-h-screen" />;
}

/* ---- signed in: Home ---------------------------------------------------- */

function SignedIn({ userId, username }: { userId: string; username: string }) {
  const router = useRouter();
  const { ledger, ready } = useLedger(userId);
  /**
   * The room and the count both come from the frame - see Waiting.tsx, which
   * asks the database how many rooms have somebody here. The count is
   * everybody else: your own room is the card underneath it.
   */
  const waiting = useWaiting();
  const room = waiting.mine;
  const crowd = { count: waiting.count, live: true };
  // Read once at mount. Calling Date.now() during render is impure under the
  // React 19 rules and fails the build.
  const [now] = useState(() => Date.now());
  const nudge = useNudge(userId, now);

  /**
   * NO DOUBT LEFT HANGING (18 September). A doubt a room did not solve stays
   * here until they say it is solved or let it go - see follow.ts. One that is
   * back up in the lobby is shown as their room instead, never twice.
   */
  const stillOpen = (useStillOpen(userId) ?? []).filter(
    (o) => !room || (o.id !== room.id && !sameWords(o.said, room.said)),
  );

  const away = ready ? daysAway(ledger, now) : null;
  const returning = away !== null && away >= GAP_DAYS && ledger.beliefs.length > 0;

  /**
   * THE ROOM YOU STILL OWE AN ANSWER ABOUT comes before everything else here.
   * His rule, 12 September: feedback after every room is not optional. Home
   * is the screen about you, so it is where somebody who closed the tab on
   * their debrief finds it again - and the only one-press way back to it.
   */
  const { owed } = usePeople();

  /**
   * WHO YOU ARE, asked once. A new account goes straight to it; so does every
   * account made before it existed, the next time Home opens. "Later" is
   * allowed once per device, and then this stays until it is answered.
   * Nothing routes while the answer is unknown, or while the table is not
   * there to keep it - see `useIntroduced`.
   */
  const introduced = useIntroduced(userId);
  const [later] = useState(() => deferred(userId));
  useEffect(() => {
    if (introduced === 'no' && !later) router.replace('/hello');
  }, [introduced, later, router]);

  // No email is ever asked for, so without a recovery code a forgotten
  // password is the end of the account. Asked for on Home until it is made;
  // never while the database cannot keep one ('absent').
  const recovery = useRecoveryKept(userId);

  // His rule, 15 September: the checks before meeting anybody. Only while the
  // switch is on - a row asking for something nothing needs yet is noise.
  const checks = useChecks(userId);

  /**
   * A SPOKEN CHECK, WHEN THE ENGINE THINKS THE MOMENT IS RIGHT (19 September,
   * checkin.ts). Opening Home is one of the two moments it is asked - within
   * limits code keeps, at most once a day - and an offer, if one comes, is a
   * paper card here. Never while an answer about a room is owed.
   */
  const checkin = useCheckin(userId);
  const picked = checkin && !owed ? live(checkin, now) : null;
  useEffect(() => {
    if (ready && !owed) void consider(userId, 'home');
  }, [userId, ready, owed]);

  const enter = (roomCode: string) => {
    const clean = roomCode.trim().toUpperCase();
    if (!clean) return;
    // Not even the back door skips the answer about the last room.
    if (owed) {
      router.push('/debrief');
      return;
    }
    router.push(`/room/${encodeURIComponent(clean)}`);
  };

  // What is left to set up, as rows in one panel - never a card each.
  const todo: Todo[] = [
    ...(mustCheck(checks) && !owed
      ? [{ href: '/verify?next=/home', title: 'Check your number and email', why: 'NOBODY YOU MEET EVER SEES THEM' }]
      : []),
    ...(introduced === 'no' && later
      ? [{ href: '/hello', title: 'Introduce yourself', why: 'FOUR QUICK QUESTIONS, FOR BETTER MATCHES' }]
      : []),
    ...(recovery === 'no'
      ? [{ href: '/recovery', title: 'Save a recovery code', why: 'YOUR WAY BACK IN IF YOU FORGET THE PASSWORD' }]
      : []),
  ];

  return (
    <main className="flex min-h-screen shrink-0 flex-col pb-10">
      {/* A QUESTION, NOT A HEADCOUNT. The count is still here and still the
          real one, as the line under it; the headline is what Home is for. */}
      <ScreenHead
        eyebrow={
          <>
            {greeting(now)}, {username.toUpperCase()}
          </>
        }
        title={
          owed
            ? 'How did your last room go?'
            : returning
              ? 'Welcome back.'
              : room
                ? 'Your room is open.'
                : 'What’s on your mind?'
        }
        sub={
          <span className="t-label flex items-center gap-3" style={{ color: 'var(--on-ink-label)' }}>
            <Presence count={crowd.count} />
            <Crowd crowd={crowd} others={Boolean(room)} />
          </span>
        }
      />

      <div className="mt-10 grid flex-1 content-start gap-10 px-5 md:mt-12 md:px-16 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-12">
        <div className="stagger flex min-w-0 flex-col gap-4">
          {owed ? (
            <Owed seconds={owed.seconds} />
          ) : (
            <>
              <TalkToXorics onTalk={(about) => router.push(startTalk({ about }))} />
              <Conversations userId={userId} />
              {returning ? <Returning away={away ?? 0} /> : room ? <YourRoom room={room} now={now} /> : <Compose />}
            </>
          )}

          {picked && <PickedForYou picked={picked} onNotNow={() => dismiss(userId)} />}

          {!owed && stillOpen.map((o) => <StillOpen key={keyOf(o)} open={o} />)}

          {todo.length > 0 && <SetUp todo={todo} />}

          {nudge && (
            <Reminder what={nudge.what} because={nudge.because} onClear={() => clearNudge(userId)} />
          )}
        </div>

        <aside className="stagger flex min-w-0 flex-col gap-4">
          <Latest />
          <ByCode onEnter={enter} onNew={() => enter(generateRoomCode())} />
        </aside>
      </div>
    </main>
  );
}

/** What time of day it is where they are, the way a person would say it. */
function greeting(now: number): string {
  const hour = new Date(now).getHours();
  if (hour >= 5 && hour < 12) return 'GOOD MORNING';
  if (hour >= 12 && hour < 17) return 'GOOD AFTERNOON';
  if (hour >= 17 && hour < 22) return 'GOOD EVENING';
  return 'UP LATE';
}

/**
 * Xorics, there to talk to: the mark, alive, and the press that starts it
 * talking - no screen in between. Four ways to begin, for whoever wants one;
 * the mark itself just opens the conversation.
 */
function TalkToXorics({ onTalk }: { onTalk: (about: Intent) => void }) {
  const available = useTalkAvailable();
  return (
    <section className="card xo-hero max-w-[72ch]">
      <button type="button" className="living-door justify-self-start" onClick={() => onTalk('open')} aria-label="Talk to Xorics">
        <Living state="idle" size="clamp(108px, 18vw, 156px)" />
      </button>
      <div className="relative flex min-w-0 flex-col gap-4">
        <div>
          <p className="eyebrow">XORICS &middot; ANY TIME</p>
          <p className="t-head mt-2" style={{ fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.08 }}>
            Talk it through, out loud.
          </p>
          <p className="t-read mt-2" style={{ color: 'var(--on-ink-read)' }}>
            A problem you cracked, one that&rsquo;s stuck, a rough contest, what to learn next. It waits while you
            think, and it remembers.
          </p>
        </div>
        {available === false ? (
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            {TALK_OFF}
          </p>
        ) : (
          <>
            <div className="xo-starters">
              {STARTERS.map((s) => (
                <button key={s.id} type="button" className="chip" onClick={() => onTalk(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary act-accent self-start" onClick={() => onTalk('open')}>
              <Icon name="mic" size={18} />
              Start talking
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/** The latest conversations with Xorics, kept - every one a press from here. */
function Conversations({ userId }: { userId: string }) {
  const { talks } = useTalks(userId);
  if (!talks.length) return null;
  return (
    <Panel
      title="YOUR CONVERSATIONS"
      className="max-w-[72ch]"
      meta={
        <Link href="/talks" className="btn-quiet" style={{ minHeight: 32 }}>
          ALL {talks.length}
          <Icon name="arrow" size={16} />
        </Link>
      }
    >
      <div className="rows">
        {talks.slice(0, 3).map((t) => (
          <Link key={t.id} href={`/talks/${t.id}`} className="row-link">
            <span className="min-w-0">
              <span className="t-read block truncate" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                {nameOf(t)}
              </span>
              <span className="t-label block truncate" style={{ color: 'var(--on-ink-faint)' }}>
                {t.summary ?? whenOf(t)}
              </span>
            </span>
            <Icon name="arrow" size={18} className="shrink-0" />
          </Link>
        ))}
      </div>
    </Panel>
  );
}

/**
 * Or a person: say the doubt, and it goes up in Rooms. Second since 23
 * October - Xorics is first, a person is the other mind when one is free.
 */
function Compose() {
  return (
    <div className="flex flex-col gap-3">
      <Link href="/speak" className="card compose max-w-[72ch]">
        <span className="compose-mic" aria-hidden>
          <Icon name="rooms" size={26} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="t-lede block" style={{ fontWeight: 650, color: 'var(--on-ink)' }}>
            Rather talk to a person?
          </span>
          <span className="t-label mt-1 block" style={{ color: 'var(--on-ink-label)' }}>
            SAY YOUR DOUBT. IT GOES UP IN ROOMS.
          </span>
        </span>
        <Icon name="arrow" size={22} className="hidden shrink-0 sm:block" />
      </Link>
    </div>
  );
}

type Todo = { href: string; title: string; why: string };

/** What is left to set up - one panel, a row each, the whole row the press. */
function SetUp({ todo }: { todo: Todo[] }) {
  return (
    <Panel
      title={todo.length === 1 ? 'ONE THING LEFT TO SET UP' : `${todo.length} THINGS LEFT TO SET UP`}
      className="max-w-[72ch]"
    >
      <div className="rows">
        {todo.map((t) => (
          <Link key={t.href} href={t.href} className="row-link">
            <span className="min-w-0">
              <span className="t-read block" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                {t.title}
              </span>
              <span className="t-label block" style={{ color: 'var(--on-ink-faint)' }}>
                {t.why}
              </span>
            </span>
            <Icon name="arrow" size={18} className="shrink-0" />
          </Link>
        ))}
      </div>
    </Panel>
  );
}

/**
 * The newest write-ups, beside your status. Something real to read while a
 * room is up and nobody has come - the one public thing in the product, one
 * press from the screen everybody opens first. Nothing if there are none, or
 * if they could not be fetched: Write-ups says which, this does not need to.
 */
function Latest() {
  const shelf = useWriteups();
  const latest = useMemo(() => newestFirst(shelf.all).slice(0, 3), [shelf.all]);
  if (!shelf.ready || shelf.failed || latest.length === 0) return null;
  return (
    <Panel
      title="NEWEST WRITE-UPS"
      meta={
        <Link href="/experiences" className="btn-quiet" style={{ minHeight: 32 }}>
          ALL
          <Icon name="arrow" size={16} />
        </Link>
      }
    >
      <div className="rows">
        {latest.map((w) => (
          <Link key={w.id} href={`/experiences/${w.id}`} className="row-link">
            <span className="min-w-0">
              <span className="t-read block truncate" style={{ color: 'var(--on-ink)', fontWeight: 650 }}>
                {w.company}
              </span>
              {summary(w).length > 0 && (
                <span className="t-label block truncate" style={{ color: 'var(--on-ink-faint)' }}>
                  {summary(w).join(' · ').toUpperCase()}
                </span>
              )}
            </span>
            <Icon name="arrow" size={18} className="shrink-0" />
          </Link>
        ))}
      </div>
    </Panel>
  );
}

/**
 * A room by its code - how two people who already know each other sit
 * together. It used to be JOIN BY ROOM CODE alone at the foot of the screen;
 * it is a small panel in the side column now, where it can be found and
 * cannot be mistaken for the main thing.
 */
function ByCode({ onEnter, onNew }: { onEnter: (code: string) => void; onNew: () => void }) {
  const [code, setCode] = useState('');
  return (
    <Panel title="HAVE A ROOM CODE?">
      <form
        className="panel-body flex gap-2"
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
          placeholder="ROOM CODE"
          autoComplete="off"
          spellCheck={false}
          maxLength={12}
          className="field is-code min-w-0 flex-1"
        />
        <button type="submit" disabled={!code.trim()} className="btn btn-secondary">
          Join
        </button>
      </form>
      <div className="px-5 pb-4">
        <button type="button" onClick={onNew} className="btn-quiet">
          <Icon name="plus" size={16} />
          START A PRIVATE ROOM
        </button>
      </div>
    </Panel>
  );
}

/** Your room is up. The one thing Home most needs to say when it is true. */
function YourRoom({ room, now }: { room: Doubt; now: number }) {
  return (
    <section className="card is-yours max-w-[72ch] p-6 md:p-7">
      <p className="eyebrow">
        <span className="live-dot is-on" aria-hidden />
        YOUR ROOM <b>UP {upFor(room.openedAt, now)}</b>
      </p>
      <div className="mt-4">
        <DoubtCard asks={room.asks} said={room.said} brief={room.brief} />
      </div>
      <div className="actions mt-6">
        <Link href="/lobby" className="btn btn-primary">
          Go to the rooms
          <Icon name="arrow" size={18} />
        </Link>
        <Link href="/speak" className="btn btn-secondary">
          Say it differently
        </Link>
      </div>
    </section>
  );
}

/**
 * The engine's offer: one problem, written for them, to talk through out loud.
 * On paper, because it is the system speaking. The technique it teaches is not
 * named here - finding it is the point - only why this one, for them.
 */
function PickedForYou({ picked, onNotNow }: { picked: Picked; onNotNow: () => void }) {
  return (
    <section className="settle card on-paper max-w-[72ch] p-6 md:p-7">
      <p className="eyebrow">PICKED FOR YOU</p>
      {picked.hook && (
        <p className="t-read mt-3" style={{ color: 'var(--on-paper-read)' }}>
          {picked.hook}
        </p>
      )}
      <p className="t-head mt-3" style={{ fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
        {picked.name.charAt(0).toUpperCase() + picked.name.slice(1)}
      </p>
      <p className="t-label mt-3">OUT LOUD, NO CODE, NO MARKS. YOU LEAVE WITH THE IDEA.</p>
      <div className="actions mt-6">
        <button type="button" onClick={onNotNow} className="btn-quiet">
          NOT NOW
        </button>
        <Link href={`/assessment?picked=${encodeURIComponent(picked.id)}`} className="btn btn-primary">
          Think it through
          <Icon name="arrow" size={18} />
        </Link>
      </div>
    </section>
  );
}

/**
 * A doubt a room did not solve, held until it is (18 September, follow.ts). One
 * press to what happens next: talk it through again, a worked answer, or what
 * to learn first.
 */
function StillOpen({ open }: { open: Open }) {
  return (
    <section className="settle card is-yours max-w-[72ch] p-6 md:p-7">
      <p className="eyebrow">STILL OPEN</p>
      <div className="mt-4">
        <DoubtCard asks={open.asks} said={open.said} />
      </div>
      <Link href={`/doubt?key=${encodeURIComponent(keyOf(open))}`} className="btn btn-secondary mt-6">
        Pick it up
        <Icon name="arrow" size={18} />
      </Link>
    </section>
  );
}

/** A room you sat in and have not answered about. Nothing else is offered until it is. */
function Owed({ seconds }: { seconds: number }) {
  return (
    <section className="card is-yours max-w-[72ch] p-6 md:p-7">
      <p className="eyebrow">
        YOUR LAST ROOM <b>{seconds > 0 ? howLong(seconds) : ''}</b>
      </p>
      <p className="t-lede mt-3 max-w-[40ch]" style={{ color: 'var(--on-ink-read)' }}>
        Three taps and a few words, then the next one is yours.
      </p>
      <Link href="/debrief" className="btn btn-primary act-accent mt-6">
        Say how it went
        <Icon name="arrow" size={18} />
      </Link>
    </section>
  );
}

function Returning({ away }: { away: number }) {
  return (
    <section className="card is-yours max-w-[72ch] p-6 md:p-7">
      <p className="eyebrow">
        AWAY <b>{away} DAYS</b>
      </p>
      <p className="t-lede mt-3 max-w-[36ch]">We&rsquo;ll ask what changed before assuming anything.</p>
      <Link href="/return" className="btn btn-primary mt-6">
        Pick up where you left off
        <Icon name="arrow" size={18} />
      </Link>
    </section>
  );
}

/**
 * The one thing we said we would remind them of. Here because Home is the
 * screen about them - see nudge.ts. One, and nothing counted.
 */
function Reminder({
  what,
  because,
  onClear,
}: {
  what: string;
  because: string;
  onClear: () => void;
}) {
  return (
    <section className="card max-w-[72ch] p-6 md:p-7">
      <p className="eyebrow">YOU ASKED TO BE REMINDED OF THIS</p>
      <p className="t-head mt-3 max-w-[24ch]" style={{ fontWeight: 700 }}>
        {what}
      </p>
      {because && (
        <p className="t-read mt-2 max-w-[60ch]" style={{ color: 'var(--on-ink-label)' }}>
          {because}
        </p>
      )}
      <button type="button" onClick={onClear} className="btn-quiet mt-2">
        <Icon name="check" size={16} />
        DONE WITH THIS
      </button>
    </section>
  );
}

/** How long a room has been up, the way somebody would say it. */
function upFor(openedAt: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - openedAt) / 60_000);
  if (minutes < 1) return 'JUST NOW';
  if (minutes < 60) return `${minutes} MIN`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} HOUR${hours === 1 ? '' : 'S'}`;
  return `${Math.floor(hours / 24)} DAYS`;
}

/** Shown when running locally with no Supabase project configured. */
function LocalDevNotice() {
  const router = useRouter();
  return (
    <main className="flex min-h-screen flex-col justify-between">
      <p className="t-label px-5 pt-11 md:px-16">XORICS &nbsp;/&nbsp; LOCAL DEVELOPMENT</p>
      <div className="px-5 md:px-16">
        <h1 className="t-display max-w-[18ch]">Accounts are switched off.</h1>
        <p className="t-read mt-8 max-w-[48ch]">
          No Supabase project is configured, so there is nothing to sign in to. Rooms still work
          over the local signaling server.
        </p>
      </div>
      <div className="action-bar">
        <button
          type="button"
          onClick={() => router.push(`/room/${generateRoomCode()}`)}
          className="btn btn-primary"
        >
          Start a room anyway
        </button>
      </div>
    </main>
  );
}
