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
 * It still routes. Away for a few days with things on the record means the
 * return screen is the one thing offered, so neither screen has to know about
 * the other.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Aurora } from '@/components/Aurora';
import { DoubtCard } from '@/components/DoubtCard';
import { Icon } from '@/components/Icons';
import { Living } from '@/components/Living';
import { Mark } from '@/components/Mark';
import { STARTERS } from '@/lib/live-talk';
import { startTalk, useTalkAvailable, type TalkStart } from '@/lib/talk-entry';
import { agoOf, lengthOf, rhythm, stillOpen as stillOpenTalks } from '@/lib/talk-list';
import { KindTag } from '@/components/TalkKind';
import { nameOf, useTalks, type Talk } from '@/lib/talks';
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

  const { talks } = useTalks(userId);
  const forYou =
    Boolean(owed) ||
    returning ||
    Boolean(room) ||
    Boolean(picked) ||
    (!owed && stillOpen.length > 0) ||
    todo.length > 0 ||
    Boolean(nudge);

  return (
    <main className="flex min-h-screen shrink-0 flex-col pb-16">
      <Hero
        username={username}
        now={now}
        talks={talks}
        count={crowd.count}
        room={room}
        owed={Boolean(owed)}
        onTalk={(s) => router.push(startTalk(s))}
      />

      <div className="home-body">
        {/* What needs them, before anything else: a room owed an answer, their
            room, the engine's offer, an open doubt, set-up, a reminder. */}
        {forYou && (
          <section className="rise rise-2 mx-auto flex w-full max-w-[720px] flex-col gap-4 [&>*]:max-w-none">
            {owed ? (
              <Owed seconds={owed.seconds} />
            ) : returning ? (
              <Returning away={away ?? 0} />
            ) : room ? (
              <YourRoom room={room} now={now} />
            ) : null}
            {picked && <PickedForYou picked={picked} onNotNow={() => dismiss(userId)} />}
            {!owed && stillOpen.map((o) => <StillOpen key={keyOf(o)} open={o} />)}
            {todo.length > 0 && <SetUp todo={todo} />}
            {nudge && <Reminder what={nudge.what} because={nudge.because} onClear={() => clearNudge(userId)} />}
          </section>
        )}

        {talks.length > 0 && <Recent talks={talks} now={now} />}

        <section className="home-pair rise rise-4">
          <Week talks={talks} now={now} />
          <Together people={people} onEnter={enter} onNew={() => enter(generateRoomCode())} />
        </section>

        <Latest />
      </div>
    </main>
  );
}

/** What time of day it is where they are, the way a person would say it. */
function greeting(now: number): string {
  const hour = new Date(now).getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Up late';
}

/** Their name the way a person writes it. */
function named(username: string): string {
  return username ? username.charAt(0).toUpperCase() + username.slice(1) : '';
}

/**
 * Who it can be talked through with, typed out one after another. Both of
 * them, by name: his words, 23 Oct night - "our first priority is still
 * talking to people... we gotta give priority to both of these."
 */
const WITH = ['with Xorics, right now.', 'with someone on your path.', 'till it clicks.'];

/**
 * The words after "Talk it through", typed and taken back like somebody
 * thinking of what to say. Drawn whole first (and on the server), so a still
 * screen - reduced motion - shows a full sentence, never half a word.
 */
function Typed({ phrases }: { phrases: string[] }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(phrases[0].length);
  const [back, setBack] = useState(false);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const word = phrases[i];
    const wait = !back ? (n < word.length ? 38 + Math.random() * 42 : 2600) : n > 0 ? 18 : 260;
    const t = setTimeout(() => {
      if (!back) {
        if (n < word.length) setN(n + 1);
        else setBack(true);
      } else if (n > 0) setN(n - 1);
      else {
        setBack(false);
        setI((i + 1) % phrases.length);
      }
    }, wait);
    return () => clearTimeout(t);
  }, [i, n, back, phrases]);
  return (
    <>
      <span className="typed">{phrases[i].slice(0, n)}</span>
      <span className="typed-caret" aria-hidden />
    </>
  );
}

/** Light that follows the cursor across a card (`.spot`). */
function followLight(e: React.PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
}

/**
 * THE HERO, AS TWO DOORS - 23 October, night. Earlier that evening Home opened
 * on Xorics alone (the orb, a box to talk into, ways to start), and a person
 * was a card two screens down. His words after using it: "when I come to the
 * home screen, I just can't see the post a doubt, talk to a person... the
 * first thing anyone sees is this one. I understand your intention, but I
 * think we gotta give priority to both of these."
 *
 * So the first thing on Home is the choice, and both sides of it are the same
 * size, side by side at every width - a phone too, the way Uber puts Ride and
 * Package next to each other: XORICS, any time (the orb; one press and it is
 * talking), and A PERSON (the mark - two in a room - with a light for every
 * room open now; one press to say the doubt and put it up). Each is one press
 * from Home, the same as before; neither is under the other.
 */
function Hero({
  username,
  now,
  talks,
  count,
  room,
  owed,
  onTalk,
}: {
  username: string;
  now: number;
  talks: Talk[];
  count: number | null;
  room: Doubt | null;
  owed: boolean;
  onTalk: (s: TalkStart) => void;
}) {
  const available = useTalkAvailable();
  const open = stillOpenTalks(talks).slice(0, 2);
  return (
    <section className="home-hero">
      <Aurora />
      <p className="home-hello rise">
        {greeting(now)}
        {username ? `, ${named(username)}` : ''}
      </p>
      <h1 className="home-title rise rise-1">
        Talk it through <Typed phrases={WITH} />
      </h1>

      <div className="doors rise rise-2">
        <article className="door is-xo spot" onPointerMove={followLight}>
          <button
            type="button"
            className="door-face"
            onClick={() => onTalk({ about: 'open' })}
            aria-label="Talk to Xorics now"
            title="Talk to Xorics now"
          >
            <Living state="idle" size="var(--door-face)" />
          </button>
          <p className="door-kind">
            <i className="door-dot is-xo" aria-hidden />
            Xorics &middot; any time
          </p>
          <h2 className="door-title">Talk it through now</h2>
          <p className="door-line">It listens, asks one thing at a time, and explains when you want it to.</p>
          <div className="door-more">
            {open.map((t) => (
              <button key={t.id} type="button" className="chip is-open" onClick={() => onTalk({ about: 'again', again: t.id })}>
                Pick up: {short(t.open ?? '', 34)}
              </button>
            ))}
            {STARTERS.slice(0, open.length ? 2 : 4).map((s) => (
              <button key={s.id} type="button" className="chip" onClick={() => onTalk({ about: s.id })}>
                {s.label}
              </button>
            ))}
          </div>
          {available === false ? (
            <p className="door-off">Not switched on yet</p>
          ) : (
            <button type="button" className="btn btn-primary door-go" onClick={() => onTalk({ about: 'open' })}>
              <Icon name="mic" size={18} />
              Start talking
            </button>
          )}
        </article>

        <PersonDoor count={count} room={room} owed={owed} now={now} />
      </div>
    </section>
  );
}

/**
 * The other door: a person. The mark is the picture - brackets for the room,
 * your cream dot, their accent one breathing because nobody has come in yet -
 * and a small light round it for every room open right now: the real count,
 * never a decoration. Nobody here draws no lights; the words already say so.
 */
function PersonDoor({ count, room, owed, now }: { count: number | null; room: Doubt | null; owed: boolean; now: number }) {
  const n = count ?? 0;
  const go = owed
    ? { href: '/debrief', label: 'Your last room first' }
    : room
      ? { href: '/lobby', label: 'Go to your room' }
      : { href: '/speak', label: 'Post a doubt' };
  return (
    <article className="door is-person spot" onPointerMove={followLight}>
      <Link href={go.href} className="door-face" aria-label={go.label} title={go.label}>
        <span className="together" style={{ width: 'var(--door-face)', height: 'var(--door-face)' }} aria-hidden>
          <Mark size={40} motion="wait" />
          {Array.from({ length: Math.min(n, 8) }, (_, i) => {
            const a = (i / Math.min(n, 8)) * Math.PI * 2 - Math.PI / 2;
            return (
              <i
                key={i}
                className="together-seat"
                style={{
                  left: `${50 + Math.cos(a) * 56}%`,
                  top: `${50 + Math.sin(a) * 56}%`,
                  animationDelay: `${i * 300}ms`,
                }}
              />
            );
          })}
        </span>
      </Link>
      <p className="door-kind">
        <i className={`live-dot${n > 0 || room ? ' is-on' : ''}`} aria-hidden />
        {room
          ? `Your room · up ${upFor(room.openedAt, now).toLowerCase()}`
          : count === null
            ? 'People · live'
            : n === 0
              ? 'No rooms open now'
              : `${n} ${n === 1 ? 'room' : 'rooms'} open now`}
      </p>
      <h2 className="door-title">Talk to a person</h2>
      <p className="door-line">
        Post your doubt and someone on the same path walks in. Voice and screen, no camera, no real names.
      </p>
      <div className="door-more">
        <Link href="/lobby" className="chip">
          See who&rsquo;s here
        </Link>
        <Link href="/experiences" className="chip">
          Read write-ups
        </Link>
      </div>
      <Link href={go.href} className="btn btn-cream door-go">
        <Icon name="rooms" size={18} />
        {go.label}
      </Link>
    </article>
  );
}

function short(s: string, n: number): string {
  const t = s.replace(/[.\s]+$/, '');
  return t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`;
}

/** The conversations they had, as cards to open or carry on. */
function Recent({ talks, now }: { talks: Talk[]; now: number }) {
  return (
    <section className="rise rise-3">
      <div className="section-head">
        <h2 className="section-title">Pick up where you left off</h2>
        <Link href="/talks" className="section-link">
          All {talks.length}
          <Icon name="arrow" size={16} />
        </Link>
      </div>
      <div className="convo-cards">
        {talks.slice(0, 6).map((t) => (
          <Link key={t.id} href={`/talks/${t.id}`} className="card spot convo-card" onPointerMove={followLight}>
            <KindTag kind={t.source} />
            <span className="convo-card-title">{nameOf(t)}</span>
            {t.summary && <span className="convo-card-gist">{t.summary}</span>}
            <span className="convo-card-foot">
              <span>
                {agoOf(t.startedAt, now)} &middot; {lengthOf(t.seconds)}
              </span>
              {t.open && <span className="open-tag">Still open</span>}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/**
 * Their week, as it was: the days they talked and for how long. A fact about
 * their own week - never a score, never a streak to lose.
 */
function Week({ talks, now }: { talks: Talk[]; now: number }) {
  const r = rhythm(talks, now);
  const most = Math.max(10, ...r.days.map((d) => d.minutes));
  return (
    <section className="card spot week" onPointerMove={followLight}>
      <div className="section-head" style={{ marginBottom: 0 }}>
        <h2 className="section-title">Your week</h2>
        <Link href="/talks" className="section-link">
          Conversations
          <Icon name="arrow" size={16} />
        </Link>
      </div>
      <div className="week-bars">
        {r.days.map((d, i) => (
          <div
            key={d.day}
            className={`week-bar${d.count ? ' has' : ''}${d.today ? ' is-today' : ''}`}
            title={
              d.count ? `${d.count} conversation${d.count === 1 ? '' : 's'}, ${d.minutes} min` : 'Nothing that day'
            }
          >
            <b
              style={{
                ['--h' as string]: `${Math.max(6, (d.minutes / most) * 92)}px`,
                animationDelay: `${i * 60}ms`,
              }}
            />
            {d.today ? 'Today' : d.label}
          </div>
        ))}
      </div>
      {r.count > 0 ? (
        <div className="week-stats">
          <span className="stat">
            <b>{r.count}</b>
            <span>{r.count === 1 ? 'conversation' : 'conversations'}</span>
          </span>
          <span className="stat">
            <b>{r.minutes}</b>
            <span>minutes talked</span>
          </span>
          <span className="stat">
            <b>{r.daysTalked}</b>
            <span>{r.daysTalked === 1 ? 'day' : 'days'} this week</span>
          </span>
        </div>
      ) : (
        <p className="t-read">Your week starts with one conversation. Tell it what you did today.</p>
      )}
    </section>
  );
}

/**
 * The people side of your week: the people you kept (both said yes after a
 * room), who of them is here now, and a room for a friend by its code - the
 * one way two people who already know each other sit together.
 */
function Together({
  people,
  onEnter,
  onNew,
}: {
  people: ReturnType<typeof usePeople>;
  onEnter: (code: string) => void;
  onNew: () => void;
}) {
  const [code, setCode] = useState('');
  const kept = people.kept.slice(0, 3);
  return (
    <section className="card spot people-card" onPointerMove={followLight}>
      <div className="section-head" style={{ marginBottom: 0 }}>
        <h2 className="section-title">Your people</h2>
        <Link href="/lobby" className="section-link">
          Rooms
          <Icon name="arrow" size={16} />
        </Link>
      </div>
      {kept.length > 0 ? (
        <div className="rows -mx-1">
          {kept.map((k) => {
            const here = people.here.has(k.id);
            return (
              <Link key={k.id} href={`/people/${k.id}`} className="person-row">
                <span className={`person-dot${here ? ' is-here' : ''}`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold" style={{ color: 'var(--on-ink)' }}>
                    {k.theirs || 'Somebody you sat with'}
                  </span>
                  <span className="block text-[13.5px]" style={{ color: here ? 'var(--accent-lit)' : 'var(--on-ink-faint)' }}>
                    {here ? 'Here now' : 'Kept after a room'}
                    {people.unread.has(k.id) ? ' · new message' : ''}
                  </span>
                </span>
                <Icon name="arrow" size={16} className="shrink-0" />
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="t-read" style={{ color: 'var(--on-ink-label)' }}>
          Sat with someone who really got it? Both say yes after the room, and you&rsquo;ll find each other here.
        </p>
      )}
      <form
        className="mt-auto flex gap-2"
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
      <button type="button" onClick={onNew} className="section-link self-start">
        <Icon name="plus" size={16} />
        Start a private room for a friend
      </button>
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
    <section>
      <div className="section-head">
        <h2 className="section-title">New write-ups</h2>
        <Link href="/experiences" className="section-link">
          All write-ups
          <Icon name="arrow" size={16} />
        </Link>
      </div>
      <div className="convo-cards">
        {latest.map((w) => (
          <Link
            key={w.id}
            href={`/experiences/${w.id}`}
            className="card spot convo-card is-short"
            onPointerMove={followLight}
          >
            <span className="kind">
              <i style={{ background: 'var(--on-ink-read)' }} />
              Write-up
            </span>
            <span className="convo-card-title">{w.company}</span>
            {summary(w).length > 0 && <span className="convo-card-gist">{summary(w).join(' · ')}</span>}
          </Link>
        ))}
      </div>
    </section>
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
