'use client';

/**
 * The front door.
 *
 * Signed out it is the pitch. Signed in it is Home - the first of the five tabs -
 * and since 10 September it is YOUR status rather than a menu.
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
import { AuthForm } from '@/components/AuthForm';
import { DoubtCard } from '@/components/DoubtCard';
import { Icon } from '@/components/Icons';
import { Mark } from '@/components/Mark';
import { Presence } from '@/components/Presence';
import { usePeople } from '@/components/People';
import { howLong } from '@/lib/debrief';
import { deferred, useIntroduced } from '@/lib/intros';
import { useRecoveryKept } from '@/lib/recovery';
import { mustCheck, useChecks } from '@/lib/checks';
import { useUser } from '@/lib/use-user';
import { isSupabaseConfigured } from '@/lib/supabase-client';
import { useCrowd } from '@/lib/crowd';
import { type Doubt } from '@/lib/doubts';
import { useWaiting } from '@/components/Waiting';
import { clear as clearNudge, useNudge } from '@/lib/nudge';
import { keyOf, sameWords, type Open } from '@/lib/follow';
import { useStillOpen } from '@/lib/following';
import { live, type Picked } from '@/lib/checkin';
import { consider, dismiss, useCheckin } from '@/lib/use-checkin';
import { type Ledger } from '@/lib/ledger';
import { useLedger } from '@/lib/use-ledger';
import { weigh, type Weight } from '@/lib/reading';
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

export default function HomePage() {
  const { user, loading } = useUser();

  if (loading) return <main className="min-h-screen" />;
  if (user) return <SignedIn userId={user.id} username={user.username} />;
  if (!isSupabaseConfigured) return <LocalDevNotice />;
  return <Landing />;
}

/* ---- signed out --------------------------------------------------------- */

function Landing() {
  const crowd = useCrowd();

  return (
    <main className="landing flex min-h-screen shrink-0 flex-col">
      {/*
        SIGN IN IS IN THE HEADER, WHERE THE ARTBOARD PUT IT - and since 14
        September the header is one row on a phone too. It used to stack, so
        SIGN IN sat on a line of its own under the name, which read as a stray
        link rather than the way in.
      */}
      <header className="site-top">
        <Link href="/" className="brand" aria-label="Xorics, home">
          <Mark size={26} motion="meet" />
          <span>Xorics</span>
        </Link>
        <div className="flex items-center gap-6">
          <span className="t-label hidden md:inline" style={{ color: 'var(--on-ink-faint)' }}>
            <Crowd crowd={crowd} />
          </span>
          <a href="#get-in" className="btn-quiet" style={{ color: 'var(--accent)' }}>
            SIGN IN
          </a>
        </div>
      </header>

      <section className="grid items-center gap-14 px-5 pt-12 md:px-16 md:pt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
        <div>
          {/*
            THE NAME'S OWN STORY, 19 SEPTEMBER. He asked for a line bold enough
            that people want to speak up, and turned down three plain ones ("use
            more interesting terms"). XOR is 1 only when two bits differ, and
            every DSA student has met a ^ a = 0 (the single-number trick): the
            same mind twice cancels out. His motto - one different thought is
            what cracks it - in the audience's own notation, and the only line
            no other product can say. The two a's are cream, the colour of "you"
            in the mark; the 0 is the accent.
          */}
          <h1 className="rise t-display">
            <span className="hero-xor" aria-label="a XOR a equals 0.">
              <span>a</span> <span className="hero-op">^</span> <span>a</span>{' '}
              <span className="hero-op">=</span> <span style={{ color: 'var(--accent)' }}>0</span>
            </span>
            <span className="t-head mt-3 block max-w-[20ch]">Thinking alone cancels out.</span>
          </h1>
          <p className="rise t-read mt-8 max-w-[50ch]" style={{ animationDelay: '90ms' }}>
            Same mind, same blind spots. Say your doubt out loud to someone on your path who thinks
            differently &mdash; live, voice and screen.
          </p>
          <p className="rise t-label mt-4" style={{ animationDelay: '140ms', color: 'var(--on-ink-label)' }}>
            <span className="hero-xor-small">
              a ^ <span style={{ color: 'var(--accent)' }}>b</span> = 1
            </span>
            {'  '}XOR IS 1 ONLY WHEN THE TWO DIFFER
          </p>
          <div className="rise actions mt-8" style={{ animationDelay: '180ms' }}>
            <a href="#get-in" className="btn btn-primary">
              Get in
            </a>
            <Link href="/experiences" className="btn btn-secondary">
              Read what companies asked
            </Link>
          </div>
          {crowd.live && crowd.count !== null && (
            <p className="t-label mt-8 flex items-center gap-3 md:hidden" style={{ color: 'var(--on-ink-faint)' }}>
              <Presence count={crowd.count} />
              <Crowd crowd={crowd} />
            </p>
          )}
        </div>
        <Heard />
      </section>

      {/* His two points, 19 September: the top-rated person with a hard doubt
          wants a different mind, not a better one; and explaining is the part
          people do not know is good for them - the reason to sit with somebody
          else's doubt at all. */}
      <section className="mt-20 grid gap-3 px-5 md:mt-28 md:grid-cols-2 md:px-16">
        <Why
          label="TOP RATED AND STILL STUCK?"
          line="You don’t need someone better. You need someone different — the question you never asked, the edge case you skipped."
        />
        <Why
          label="THE MOST UNDERRATED MOVE IN CODING"
          line="Explaining. Sit with someone else’s doubt and watch the holes in your own light up."
        />
      </section>

      <section className="mt-3 grid gap-3 px-5 md:grid-cols-3 md:px-16">
        <Step
          n="01"
          title="You say what you’re stuck on"
          body="Out loud, for as long as it takes. We say the problem back, so whoever sits with you gets it at once."
        />
        <Step
          n="02"
          title="One person, live"
          body="Either somebody hits the same wall and you are paired, or somebody reads yours and comes in."
        />
        <Step
          n="03"
          title="Voice, screen, half an hour"
          body="Browser to browser, encrypted the whole way. We never hear it, so there is nothing to record."
        />
      </section>

      {/* The half that makes the other half checkable. Anybody can list what a
          product does; this is the list somebody can hold us to. */}
      <section className="mt-24 px-5 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          SAID ON THE FRONT PAGE, NOT BURIED IN A POLICY
        </p>
        <h2 className="t-statement mt-3" style={{ fontWeight: 700 }}>
          And here is what we can&rsquo;t do.
        </h2>
        <div className="mt-8">
          <Cannot
            what="We can’t see what you do on LeetCode, or anywhere else."
            so="so we ask, instead of assuming you haven’t moved"
          />
          <Cannot
            what="We can’t hear your call, so we can’t police it."
            so="block and report work; promising moderation would be a lie"
          />
          <Cannot
            what="We can’t promise your problem gets solved."
            so="only that you hear how somebody else went at it"
          />
        </div>
      </section>

      <div id="get-in" className="mt-20" style={{ scrollMarginTop: 72 }}>
        <AuthForm />
      </div>

      <footer
        className="flex flex-col gap-5 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-16"
        style={{ borderTop: '1px solid var(--ink-rule)' }}
      >
        <Link href="/" className="brand" style={{ fontSize: 18 }} aria-label="Xorics, home">
          <Mark size={20} />
          <span>Xorics</span>
        </Link>
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          YOU TALK FIRST, ALONE. THEN YOU DECIDE.
        </p>
        <div className="flex flex-wrap gap-x-6">
          <Link href="/experiences" className="btn-quiet">
            WRITE-UPS
          </Link>
          <Link href="/privacy" className="btn-quiet">
            PRIVACY
          </Link>
        </div>
      </footer>
    </main>
  );
}

/**
 * The product, shown rather than described - on the page that has to explain
 * it to somebody who has never seen it. The words ARE the meter here the same
 * way they are on /speak: each one arrives into the weight `weigh()` gives it,
 * the same function, the same colours. It is marked AN EXAMPLE in the header
 * of the card, because a made-up sentence presented as somebody's live doubt
 * would be exactly the lie the rest of this page refuses to tell.
 *
 * It plays once and stays - the motion rule lets only waiting loop.
 */
const EXAMPLE =
  'I get the recursion, but once the grid has obstacles I lose track of what the DP state even is, and I don’t know why.';

const HEARD_WEIGHT: Record<Weight, string> = {
  drop: 'var(--on-ink-drop)',
  soft: 'var(--on-ink-faint)',
  kept: 'var(--on-ink)',
  key: 'var(--accent)',
};

/** Weighed once at import - `weigh` is pure - with a stagger per word. */
const HEARD = (() => {
  let word = 0;
  return weigh(EXAMPLE).map((token) => ({
    token,
    delay: token.gap ? 0 : 260 + word++ * 75,
  }));
})();
const HEARD_DONE = 260 + HEARD.filter((h) => !h.token.gap).length * 75;

function Heard() {
  return (
    <div className="hero-halo">
      <div className="card w-full max-w-[540px] p-6 md:p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            <span className="breathe">●</span>
            {'  '}LISTENING
          </p>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            AN EXAMPLE
          </p>
        </div>

        <p className="mt-5" style={{ fontSize: 'var(--fs-lede)', lineHeight: 1.38, letterSpacing: '-0.02em' }}>
          {HEARD.map(({ token, delay }, i) =>
            token.gap ? (
              <span key={i}>{token.text}</span>
            ) : (
              <span
                key={i}
                className="settling"
                style={{ color: HEARD_WEIGHT[token.weight], animationDelay: `${delay}ms` }}
              >
                {token.text}
              </span>
            ),
          )}
        </p>

        <div className="settle rule-top mt-6 pt-5" style={{ animationDelay: `${HEARD_DONE + 250}ms` }}>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            WHAT WE HEARD YOU ASK
          </p>
          <p className="t-read mt-1" style={{ color: 'var(--on-ink)' }}>
            How to keep track of the DP state when the grid has obstacles
          </p>
        </div>

        <div
          className="settle mt-5 flex items-center gap-4"
          style={{ animationDelay: `${HEARD_DONE + 650}ms` }}
        >
          <Mark size={34} />
          <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
            THEN ONE PERSON, LIVE &mdash; VOICE, SCREEN, HALF AN HOUR
          </p>
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="card p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        {n}
      </p>
      <p className="t-lede mt-3" style={{ fontWeight: 600 }}>
        {title}
      </p>
      <p className="t-read mt-2 max-w-[38ch]">{body}</p>
    </div>
  );
}

function Why({ label, line }: { label: string; line: string }) {
  return (
    <div className="card p-6 md:p-8">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        {label}
      </p>
      <p className="t-lede mt-3 max-w-[34ch]" style={{ fontWeight: 600, lineHeight: 1.3 }}>
        {line}
      </p>
    </div>
  );
}

function Cannot({ what, so }: { what: string; so: string }) {
  return (
    <div className="rule-top py-5">
      <p className="t-lede">{what}</p>
      <p className="t-label mt-1.5" style={{ color: 'var(--on-ink-faint)' }}>
        {so}
      </p>
    </div>
  );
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
      <Link href="/verify?next=/" className="btn btn-secondary mt-6">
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

/**
 * The real number, or nothing at all.
 *
 * Null is not zero and must never render as it. "Nobody has a room open" is a
 * claim the product makes deliberately and stands behind; making it two seconds
 * early, before presence has converged, would be making it wrongly.
 */
function Crowd({
  crowd,
  others,
}: {
  crowd: ReturnType<typeof useCrowd>;
  /**
   * Their own room is up, so the count is of everybody ELSE. "No rooms open"
   * above a card saying yours has been up two hours would be two claims on one
   * screen that cannot both be true.
   */
  others?: boolean;
}) {
  // Not live, or not converged yet: say nothing rather than a number we lack.
  if (!crowd.live || crowd.count === null) return null;
  const n = crowd.count;
  const other = others ? 'OTHER ' : '';
  // "— AND WE SAY SO" used to follow the zero: the product narrating its own
  // honesty. Saying it plainly is the honesty.
  if (n === 0) return <>NO {other}ROOMS OPEN RIGHT NOW</>;
  return (
    <>
      {n} {other}
      {n === 1 ? 'ROOM' : 'ROOMS'} OPEN RIGHT NOW
    </>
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
