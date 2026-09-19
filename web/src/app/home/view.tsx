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
 * 14 SEPTEMBER, EVENING - "ALIVE, SAME IDENTITY". He called the product
 * standard and boring, and picked the direction. The landing now shows the
 * thing itself - a sentence being weighed as it is said, marked as an example
 * - instead of only describing it; Home greets you, draws who is here, and
 * puts the newest write-ups beside your status so it is never one sentence on
 * an empty screen.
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
import { usePeople } from '@/components/People';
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
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const { ledger, ready } = useLedger(userId);
  /**
   * The room and the count both come from the lobby the frame is holding - see
   * Waiting.tsx. Home used to open its own channel on the same topic, and with
   * the lobby now alive on every screen the two would tear each other down.
   * The count is everybody else: your own room is the card underneath it.
   */
  const waiting = useWaiting();
  const room = waiting.mine;
  const crowd = {
    count: waiting.settled ? waiting.peers.filter((p) => p.id !== userId).length : null,
    live: true,
  };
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
   * allowed once per device, and then this card stays until it is answered.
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
  // switch is on - a card asking for something nothing needs yet is noise.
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

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      {/* The name is the frame's now - top left on a phone, the sidebar on a
          laptop - so Home opens on you: a greeting, then who is here. */}
      <div className="px-5 pt-8 md:px-16 md:pt-16">
        <p className="settle t-label" style={{ color: 'var(--on-ink-faint)' }}>
          {greeting(now)}, {username.toUpperCase()}
        </p>
        {/* A QUESTION, NOT A HEADCOUNT. Home's headline used to be the count -
            "Nobody has a room open right now." in the largest type on the
            screen, which on most evenings of a young product is the first
            thing everybody reads. The count is still here and still the real
            one, as the line under it; the headline is what Home is for. */}
        <h1 className="t-display mt-3 max-w-[18ch]">
          {owed
            ? 'How did your last room go?'
            : returning
              ? 'Welcome back.'
              : room
                ? 'Your room is open.'
                : 'What are you stuck on?'}
        </h1>
        <p className="t-label mt-4 flex items-center gap-3" style={{ color: 'var(--on-ink-label)' }}>
          <Presence count={crowd.count} />
          <Crowd crowd={crowd} others={Boolean(room)} />
        </p>
      </div>

      <div className="mt-10 grid flex-1 content-start gap-12 px-5 md:mt-12 md:px-16 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-14">
        <div className="flex min-w-0 flex-col gap-4">
          {owed ? (
            <Owed seconds={owed.seconds} />
          ) : returning ? (
            <Returning away={away ?? 0} />
          ) : room ? (
            <YourRoom room={room} now={now} />
          ) : (
            <NoRoom />
          )}

          {picked && <PickedForYou picked={picked} onNotNow={() => dismiss(userId)} />}

          {!owed && stillOpen.map((o) => <StillOpen key={keyOf(o)} open={o} />)}

          {mustCheck(checks) && !owed && <ChecksCard />}

          {introduced === 'no' && later && <Introduce />}

          {recovery === 'no' && <WayBackIn />}

          {nudge && (
            <Reminder
              what={nudge.what}
              because={nudge.because}
              onClear={() => clearNudge(userId)}
            />
          )}
        </div>

        <Latest />
      </div>

      {/* Scaffolding from the Phase 0 connection test, kept because it is how
          two people who already know each other can test a call, and folded
          away because it is not what anybody is here for. */}
      <div className="mt-12 px-5 pb-6 md:px-16">
        <button
          type="button"
          onClick={() => setShowCode((s) => !s)}
          className="btn-quiet"
          style={{ color: 'var(--on-ink-faint)' }}
        >
          {showCode ? 'NEVER MIND' : 'JOIN BY ROOM CODE'}
        </button>
        {showCode && (
          <form
            className="mt-2 flex flex-wrap items-center gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              enter(code);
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
              className="bg-transparent outline-none"
              style={{
                borderBottom: '1px solid var(--ink-rule)',
                fontSize: 'var(--fs-read)',
                letterSpacing: '0.12em',
                paddingBottom: 4,
                width: '12ch',
              }}
            />
            <button type="submit" disabled={!code.trim()} className="btn-quiet" style={{ color: 'var(--accent)' }}>
              JOIN IT
            </button>
            <button type="button" onClick={() => enter(generateRoomCode())} className="btn-quiet">
              OR MAKE A NEW ONE
            </button>
          </form>
        )}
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
    <section className="min-w-0">
      <div className="flex items-center justify-between gap-4">
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          NEWEST WRITE-UPS
        </p>
        <Link href="/experiences" className="btn-quiet">
          ALL
          <Icon name="arrow" size={16} />
        </Link>
      </div>
      <div className="cards mt-2">
        {latest.map((w, i) => (
          <Link
            key={w.id}
            href={`/experiences/${w.id}`}
            className="settle card px-5 py-4"
            style={{ animationDelay: `${i * 45}ms` }}
          >
            <p className="t-lede" style={{ fontWeight: 600 }}>
              {w.company}
            </p>
            {summary(w).length > 0 && (
              <p className="t-label mt-0.5 truncate" style={{ color: 'var(--on-ink-label)' }}>
                {summary(w).join('  /  ')}
              </p>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Your room is up. The one thing Home most needs to say when it is true. */
function YourRoom({ room, now }: { room: Doubt; now: number }) {
  return (
    <section className="card is-yours max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        UP {upFor(room.openedAt, now)}
      </p>
      <div className="mt-3">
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

function NoRoom() {
  return (
    <section className="max-w-[64ch]">
      <div className="actions">
        {/* The headline already asks it; the button only has to start it. */}
        <Link href="/speak" className="btn btn-primary">
          <Icon name="mic" size={20} />
          Say it out loud
        </Link>
        <Link href="/lobby" className="btn btn-secondary">
          See the rooms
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
    <section className="settle card on-paper max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        PICKED FOR YOU
      </p>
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
    <section className="settle card is-yours max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        STILL OPEN
      </p>
      <div className="mt-3">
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
    <section className="card is-yours max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        YOUR LAST ROOM{seconds > 0 ? ` — ${howLong(seconds)}` : ''} &mdash; BEFORE THE NEXT ONE
      </p>
      <Link href="/debrief" className="btn btn-primary act-accent mt-5">
        Say how it went
        <Icon name="arrow" size={18} />
      </Link>
    </section>
  );
}

/** The checks, not done. A card here; a gate only at a room. */
function ChecksCard() {
  return (
    <section className="card max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        BEFORE YOU MEET ANYBODY
      </p>
      <p className="t-lede mt-3 max-w-[38ch]">
        Check your number and email &mdash; nobody you meet ever sees them.
      </p>
      <Link href="/verify?next=/home" className="btn btn-secondary mt-6">
        Do the checks
      </Link>
    </section>
  );
}

/** Who you are, still unanswered after "later". A card, not a wall. */
function Introduce() {
  return (
    <section className="card max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        FOR BETTER MATCHES
      </p>
      <p className="t-lede mt-3 max-w-[38ch]">Say what you&rsquo;re preparing for &mdash; thirty seconds, out loud.</p>
      <Link href="/hello" className="btn btn-secondary mt-6">
        Introduce yourself
      </Link>
    </section>
  );
}

/** No recovery code yet. A card, not a wall - the account works without one. */
function WayBackIn() {
  return (
    <section className="card max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        KEEP YOUR ACCOUNT SAFE
      </p>
      <p className="t-lede mt-3 max-w-[38ch]">
        Save a recovery code &mdash; it&rsquo;s how you get back in if you ever forget your password.
      </p>
      <Link href="/recovery" className="btn btn-secondary mt-6">
        Make a code
      </Link>
    </section>
  );
}

function Returning({ away }: { away: number }) {
  return (
    <section className="card is-yours max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        AWAY {away} DAYS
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
    <section className="card max-w-[64ch] p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        YOU ASKED TO BE REMINDED OF THIS
      </p>
      <p className="t-head mt-3 max-w-[24ch]" style={{ fontWeight: 700 }}>
        {what}
      </p>
      {because && (
        <p className="t-label mt-2 max-w-[74ch]" style={{ color: 'var(--on-ink-label)' }}>
          {because}
        </p>
      )}
      <button type="button" onClick={onClear} className="btn-quiet mt-1">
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
