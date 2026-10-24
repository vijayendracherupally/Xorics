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
 * 23 OCTOBER, EVENING - THE AI ERA. His words: "the homepage really sucks...
 * it looks like a 1980s page... never be static like other 1,000 websites".
 * Home opens on the orb in the middle of moving light, "Talk me through ..."
 * typing out what it can be talked through, a box to talk or type into, and
 * the ways in under it - the first of them what they left open. Then what
 * needs them; their conversations as cards to pick up; their week; a person;
 * write-ups and a room code. Cards follow the cursor with light; things
 * arrive one after another. See globals.css, "the AI era".
 *
 * 23 OCTOBER, NIGHT - TWO DOORS. His words after using it: "our first
 * priority is still talking to people... when I come to the home screen, I
 * just can't see the post a doubt, talk to a person... we gotta give priority
 * to both of these." The hero is now the choice, both sides the same size and
 * side by side on every screen: Xorics (talk now) and a person (post a doubt,
 * with how many rooms are open). The box to type into went with it - a box
 * that only ever spoke to one of the two was the imbalance in miniature.
 * Under them: your conversations, your week beside your people, write-ups.
 *
 * 24 OCTOBER - THE NOTEBOOK. His words: the look had become "AI slop" and Home
 * was "really very static... one straightforward PDF". He picked B from three
 * directions he could feel, dark by default. Home is a desk now: the date and
 * the greeting written up top with the name underlined by hand, the two of
 * you (the mark's dots, with eyes) watching the cursor, and the same two
 * doors drawn as cards taped down - Xorics hops when you reach for it, a
 * person peeks in when you reach for a person. Your conversations are index
 * cards, your week is the days you talked circled by hand, new write-ups are
 * sticky notes. Everything on it is real: no feature cards, no glow.
 *
 * 24 OCTOBER, EVENING - ONLY WHAT IS YOURS, RIGHT NOW (his pick). He asked
 * why two buttons opened the same screen, and whether each thing here had a
 * reason to be. Counted: 17 buttons and links, 9 of them a tab's own (Talk 4
 * ways, Rooms 3, Write-ups 3). The rule now: NOTHING ON HOME REPEATS A TAB.
 * It holds the greeting and the two of you, what is live with people (Now),
 * and what is waiting on you - each with a button no tab has. Moved, not
 * lost: conversations to the Chats tab, the room code to Rooms, the people
 * you kept to You. Gone: the doors, the starters, the week, the write-ups.
 *
 * It still routes. Away for a few days with things on the record means the
 * return screen is the one thing offered, so neither screen has to know about
 * the other.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DoubtCard } from '@/components/DoubtCard';
import { Icon } from '@/components/Icons';
import { Living } from '@/components/Living';
import { Scribble } from '@/components/Scribble';
import { startTalk } from '@/lib/talk-entry';
import { stillOpen as stillOpenTalks } from '@/lib/talk-list';
import { nameOf, useTalks, type Talk } from '@/lib/talks';
import { generateRoomCode } from '@/lib/room-code';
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
import { GAP_DAYS } from '@/app/return/page';

/** Days since anything was last written down, or null if nothing ever was. */
function daysAway(ledger: Ledger, now: number): number | null {
  const latest = ledger.beliefs.reduce((max, b) => Math.max(max, b.last), 0);
  if (!latest) return null;
  return Math.max(0, Math.floor((now - latest) / (24 * 60 * 60 * 1000)));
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
  const people = usePeople();
  const { owed } = people;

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

  // What is left to set up, as rows in one panel - never a card each.
  const todo: Todo[] = [
    ...(mustCheck(checks) && !owed
      ? [
          {
            href: '/verify?next=/home',
            title: 'Check your number and email',
            why: 'Nobody you meet ever sees them',
          },
        ]
      : []),
    ...(introduced === 'no' && later
      ? [
          {
            href: '/hello',
            title: 'Introduce yourself',
            why: 'Four quick questions, so it knows where you are',
          },
        ]
      : []),
    ...(recovery === 'no'
      ? [
          {
            href: '/recovery',
            title: 'Save a recovery code',
            why: 'Your way back in if you forget the password',
          },
        ]
      : []),
  ];

  // Conversations with Xorics that ended with something left hanging - the
  // two newest. All of them are on Chats; these are the ones waiting on you.
  const { talks } = useTalks(userId);
  const leftOpen = stillOpenTalks(talks).slice(0, 2);
  const forYou =
    Boolean(owed) ||
    returning ||
    Boolean(picked) ||
    (!owed && stillOpen.length > 0) ||
    leftOpen.length > 0 ||
    todo.length > 0 ||
    Boolean(nudge);

  return (
    <main className="nb-home flex min-h-screen shrink-0 flex-col pb-20">
      <Hero username={username} now={now}>
        <Now count={crowd.count} room={room} people={people} now={now} />
      </Hero>

      {/* What needs them, in order: a room owed an answer, the engine's
          offer, a doubt a room did not solve, what was left open with Xorics,
          set-up, a reminder. Each one's button does something no tab does. */}
      {forYou ? (
        <section className="nb-needs rise rise-3 [&>*]:max-w-none">
          {owed ? <Owed seconds={owed.seconds} /> : returning ? <Returning away={away ?? 0} /> : null}
          {picked && <PickedForYou picked={picked} onNotNow={() => dismiss(userId)} />}
          {!owed && stillOpen.map((o) => <StillOpen key={keyOf(o)} open={o} />)}
          {leftOpen.length > 0 && <LeftOpen talks={leftOpen} />}
          {todo.length > 0 && <SetUp todo={todo} />}
          {nudge && <Reminder what={nudge.what} because={nudge.because} onClear={() => clearNudge(userId)} />}
        </section>
      ) : (
        <p className="hand nb-clear rise rise-3">nothing&rsquo;s waiting on you.</p>
      )}
    </main>
  );
}

/** What time of day it is where they are, the way a person would say it. */
function greeting(now: number): string {
  const hour = new Date(now).getHours();
  if (hour >= 5 && hour < 12) return 'Morning';
  if (hour >= 12 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 22) return 'Evening';
  return 'Up late';
}

/** Today, written the way you'd write it at the top of a page. */
function dated(now: number): string {
  return new Date(now).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase();
}

/** Their name the way a person writes it. */
function named(username: string): string {
  return username ? username.charAt(0).toUpperCase() + username.slice(1) : '';
}

/**
 * THE HERO: THE DATE, YOU, AND WHAT IS GOING ON.
 *
 * 23 October, night - his words: "when I come to the home screen, I just
 * can't see the post a doubt, talk to a person... we gotta give priority to
 * both of these." That became two equal doors, Xorics and a person.
 *
 * 24 October, evening - his words: "why are there two separate routes? Even
 * if I click on start talking, it redirects to the same route. If I click on
 * the talk, it redirects to the same thing", and the four starters ("A problem
 * I solved"...) each needed "a thoughtful process behind it" - they all opened
 * the same screen with a different first line. Counted: Home had 17 buttons
 * and links, 9 of them a tab's own. He chose (one question, two options) a
 * Home that holds only what is his right now. So the doors went; people keep
 * the top of Home as what is LIVE - the rooms open this minute, your room and
 * how long it has been up, which of your people are here, who wrote to you -
 * and Talk is the button in the middle of the frame, never repeated here.
 */
function Hero({ username, now, children }: { username: string; now: number; children: React.ReactNode }) {
  return (
    <section className="nb-hero">
      <div className="min-w-0">
        <p className="hand is-red is-tilt">{dated(now)}</p>
        <h1 className="nb-hello">
          <span className="drop">{greeting(now)}</span>
          {username ? (
            <>
              <span className="drop">,</span>{' '}
              <span className="scribbled">
                <span className="drop" style={{ animationDelay: '110ms' }}>
                  {named(username)}.
                </span>
                <Scribble />
              </span>
            </>
          ) : (
            <span className="drop">.</span>
          )}
        </h1>
        <div className="nb-ask">
          <span className="nb-pair-small">
            <Living state="idle" size="100%" />
          </span>
          <p className="hand is-tilt" style={{ color: 'var(--on-ink)' }}>
            what are we cracking today?
          </p>
        </div>
        {children}
      </div>
      <div className="nb-pair">
        <Living state="idle" size="100%" labels />
      </div>
    </section>
  );
}

/**
 * What is going on right now, with people - real, live, and each one a press
 * to the place it is about: your room (a sticky note with how long it has
 * been up), the rooms open this minute, the people you kept who are here, and
 * anybody you kept who wrote to you. Nothing drawn to look busy: no rooms
 * open says so.
 */
function Now({
  count,
  room,
  people,
  now,
}: {
  count: number | null;
  room: Doubt | null;
  people: ReturnType<typeof usePeople>;
  now: number;
}) {
  const n = count ?? 0;
  const here = people.kept.filter((k) => people.here.has(k.id));
  const wrote = people.kept.filter((k) => people.unread.has(k.id) && !people.here.has(k.id));
  const name = (k: { theirs?: string | null }) => k.theirs || 'Somebody you kept';
  return (
    <div className="nb-now rise rise-1">
      <p className="hand">right now</p>
      <div className="nb-now-row">
        {room && (
          <Link href="/lobby" className="sticky nb-now-room">
            <span className="sticky-title">{short(room.asks[0] ?? room.said, 70)}</span>
            <span className="sticky-foot">Your room &middot; up {upFor(room.openedAt, now).toLowerCase()}</span>
          </Link>
        )}
        <Link href="/lobby" className="chip nb-now-chip">
          <i className={`live-dot${count !== null && n > 0 ? ' is-on' : ''}`} aria-hidden />
          {count === null
            ? 'Looking who’s here'
            : n === 0
              ? 'No rooms open this minute'
              : `${n} ${n === 1 ? 'room' : 'rooms'} open now`}
        </Link>
        {here.map((k) => (
          <Link key={k.id} href={`/people/${k.id}`} className="chip nb-now-chip">
            <span className="person-dot is-here" aria-hidden />
            {name(k)} is here
            {people.unread.has(k.id) ? ' · wrote to you' : ''}
          </Link>
        ))}
        {wrote.map((k) => (
          <Link key={k.id} href={`/people/${k.id}`} className="chip nb-now-chip">
            <span className="person-dot" aria-hidden />
            {name(k)} wrote to you
          </Link>
        ))}
      </div>
    </div>
  );
}

function short(s: string, n: number): string {
  const t = s.replace(/[.\s]+$/, '');
  return t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`;
}

/**
 * What was left open with Xorics - the newest two. Picking one up is a new
 * conversation that starts where that one stopped, which no tab does; the
 * rest of them, and every conversation, are on Chats.
 */
function LeftOpen({ talks }: { talks: Talk[] }) {
  const router = useRouter();
  return (
    <section className="card overflow-clip">
      <p className="px-5 pt-4 text-[13.5px] font-semibold" style={{ color: 'var(--on-ink-label)' }}>
        Left open with Xorics
      </p>
      <div className="rows">
        {talks.map((t) => (
          <button
            key={t.id}
            type="button"
            className="row-link w-full text-left"
            onClick={() => router.push(startTalk({ about: 'again', again: t.id }))}
          >
            <span className="min-w-0">
              <span className="t-read block" style={{ color: 'var(--on-ink)', fontWeight: 650 }}>
                {short(t.open ?? nameOf(t), 90)}
              </span>
              <span className="block text-[14px]" style={{ color: 'var(--on-ink-faint)' }}>
                From &ldquo;{short(nameOf(t), 48)}&rdquo; &middot; pick it up
              </span>
            </span>
            <Icon name="mic" size={18} className="shrink-0" />
          </button>
        ))}
      </div>
    </section>
  );
}

type Todo = { href: string; title: string; why: string };

/** What is left to set up - one panel, a row each, the whole row the press. */
function SetUp({ todo }: { todo: Todo[] }) {
  return (
    <section className="card overflow-clip">
      <p className="px-5 pt-4 text-[13.5px] font-semibold" style={{ color: 'var(--on-ink-label)' }}>
        {todo.length === 1 ? 'One thing left to set up' : `${todo.length} things left to set up`}
      </p>
      <div className="rows">
        {todo.map((t) => (
          <Link key={t.href} href={t.href} className="row-link">
            <span className="min-w-0">
              <span className="t-read block" style={{ color: 'var(--on-ink)', fontWeight: 650 }}>
                {t.title}
              </span>
              <span className="block text-[14px]" style={{ color: 'var(--on-ink-faint)' }}>
                {t.why}
              </span>
            </span>
            <Icon name="arrow" size={18} className="shrink-0" />
          </Link>
        ))}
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
  const router = useRouter();
  // Straight to Xorics with the problem (24 Oct) - never the older watched
  // page, with its microphone and box to type in, and no screen in between.
  const think = () => {
    const { id, name, hook, statement, crux, idea, ask } = picked;
    router.push(startTalk({ about: 'open', picked: { id, name, hook, statement, crux, idea, ask } }));
  };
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
        <button type="button" onClick={think} className="btn btn-primary">
          <Icon name="mic" size={18} />
          Think it through with Xorics
        </button>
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
function Reminder({ what, because, onClear }: { what: string; because: string; onClear: () => void }) {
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
          No Supabase project is configured, so there is nothing to sign in to. Rooms still work over the local
          signaling server.
        </p>
      </div>
      <div className="action-bar">
        <button type="button" onClick={() => router.push(`/room/${generateRoomCode()}`)} className="btn btn-primary">
          Start a room anyway
        </button>
      </div>
    </main>
  );
}
