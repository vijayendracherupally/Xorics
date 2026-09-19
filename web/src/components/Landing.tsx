'use client';

/**
 * The landing: what Xorics is, for somebody who has never seen it.
 *
 * Signed out it is the front door (`/`). Since 19 September it is also
 * `/about`, for everybody - his report: "once I entered the platform... only
 * the new and the first time users can see that. That shouldn't be the case."
 * Signed in, `/` is Home and always will be (the tabs' first place), so the
 * pitch lives at its own address and Account links to it, where every product
 * he named keeps its About.
 *
 * Signed in, the way in becomes the way back (Open Xorics) and the sign-up
 * form is not drawn. And the live count comes from the lobby the app already
 * holds, never from `useCrowd`: that opens its own channel on the lobby's
 * topic, and two owners of one topic tear each other down (see crowd.ts and
 * Waiting.tsx).
 */

import Link from 'next/link';
import { AuthForm } from '@/components/AuthForm';
import { Mark } from '@/components/Mark';
import { Presence } from '@/components/Presence';
import { useWaiting } from '@/components/Waiting';
import { useCrowd } from '@/lib/crowd';
import { weigh, type Weight } from '@/lib/reading';
import { useUser } from '@/lib/use-user';

/** How many rooms are open: a number, or null for "we do not know yet". */
type CrowdCount = { count: number | null; live: boolean };

/** The front door, signed out. Counts the lobby by watching it, never joining. */
export function SignedOutLanding() {
  const crowd = useCrowd();
  return <Landing signedIn={false} crowd={crowd} />;
}

/** `/about`: the same page for whoever asks, signed in or not. */
export function About() {
  const { user, loading } = useUser();
  if (loading) return <main className="min-h-screen" />;
  if (!user) return <SignedOutLanding />;
  return <SignedInLanding userId={user.id} />;
}

function SignedInLanding({ userId }: { userId: string }) {
  const waiting = useWaiting();
  // The lobby the frame already holds - watching on Home and Rooms, waiting
  // anywhere while their room is up, off otherwise (and then no number).
  const crowd: CrowdCount = {
    count: waiting.mode !== 'off' && waiting.settled ? waiting.peers.filter((p) => p.id !== userId).length : null,
    live: waiting.mode !== 'off',
  };
  return <Landing signedIn crowd={crowd} />;
}

function Landing({ signedIn, crowd }: { signedIn: boolean; crowd: CrowdCount }) {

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
          {signedIn ? (
            <Link href="/" className="btn-quiet" style={{ color: 'var(--accent)' }}>
              OPEN XORICS
            </Link>
          ) : (
            <a href="#get-in" className="btn-quiet" style={{ color: 'var(--accent)' }}>
              SIGN IN
            </a>
          )}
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
            {signedIn ? (
              <Link href="/" className="btn btn-primary">
                Open Xorics
              </Link>
            ) : (
              <a href="#get-in" className="btn btn-primary">
                Get in
              </a>
            )}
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

      {/* Signed in there is nothing to sign up for. */}
      {!signedIn && (
        <div id="get-in" className="mt-20" style={{ scrollMarginTop: 72 }}>
          <AuthForm />
        </div>
      )}

      <footer
        className={`${signedIn ? 'mt-20 ' : ''}flex flex-col gap-5 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-16`}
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

/**
 * The real number, or nothing at all.
 *
 * Null is not zero and must never render as it. "Nobody has a room open" is a
 * claim the product makes deliberately and stands behind; making it two seconds
 * early, before presence has converged, would be making it wrongly.
 */
export function Crowd({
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
