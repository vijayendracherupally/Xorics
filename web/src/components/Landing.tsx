'use client';

/**
 * The front page: what Xorics is, at `/`, for everybody.
 *
 * 24 OCTOBER, LATER - REBUILT IN THE NOTEBOOK, AND CUT. His words after the
 * Notebook went live: Home was "really cool", but "the starting page is what
 * decides everything... really not so cool", "there is a lot of content into
 * it", and "whatever it is, we need to convey our message". It had nine
 * sections, six feature tiles, four privacy columns and a mono caption under
 * nearly everything - a standard landing page wearing the new paint.
 *
 * Now it says one thing per screen, the way Home does:
 *  1. Talk it through till it clicks - the two of you, watching.
 *  2. Two ways to talk it through - Xorics any time, or a person: the same
 *     two taped cards Home opens on, so the page and the product match.
 *  3. How it goes - the example he picked (19 Sep), as a sticky note, said
 *     back on an index card, then talked through. It still stops at the door:
 *     we never hear a room, so we never script one.
 *  4. Why it works - a ^ a = 0, a ^ b = 1, and the duck that asks back, as
 *     one idea (it was two sections).
 *  5. What else happens - six lines ticked off on one card (it was six
 *     tiles and four columns).
 *  6. Questions, then the way in.
 *
 * Kept from 19 September: the headline and the example (his picks), never
 * "coder" or one language, "never recorded" off the first screen, never a
 * promise about WHO the other person is.
 *
 * IN THE SERVER'S HTML, so ChatGPT, Claude, link previews and search engines
 * read it (they do not run it). While the browser has not yet read who is
 * signed in, only the parts that differ - the way in - are hidden for
 * somebody the root layout guessed is signed in (`.who`), so nobody sees LOG
 * IN flash to OPEN XORICS. Below the first screen, things arrive as they are
 * scrolled to (`.reveal`) - only once the script has run, so the HTML alone
 * still shows everything.
 *
 * The live count: a stranger's page counts the lobby by watching it
 * (`useCrowd`); somebody signed in reads the lobby the frame already holds,
 * never a second channel on the same topic (see crowd.ts and Waiting.tsx).
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Mark } from '@/components/Mark';
import { Living } from '@/components/Living';
import { Scribble } from '@/components/Scribble';
import { useWaiting } from '@/components/Waiting';
import { useCrowd } from '@/lib/crowd';
import { useUser } from '@/lib/use-user';

/** How many rooms are open: a number, or null for "we do not know yet". */
type CrowdCount = { count: number | null; live: boolean };

/** `/`, for whoever asks. */
export function FrontDoor() {
  const { user, loading } = useUser();
  const stranger = !loading && !user;
  // A stranger's page asks for the count itself; signed in, the frame does.
  const watched = useCrowd(stranger);
  const waiting = useWaiting();
  const crowd: CrowdCount = user ? { count: waiting.count, live: true } : watched;
  return <Landing signedIn={Boolean(user)} guess={loading} crowd={crowd} />;
}

/**
 * Below the first screen, each `.reveal` settles in as it scrolls into view,
 * and the lines drawn by hand inside it draw themselves then. Nothing is
 * hidden until this has run, so the server's HTML and a still screen show
 * everything.
 */
function useReveal() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || !('IntersectionObserver' in window)) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const items = [...el.querySelectorAll<HTMLElement>('.reveal')];
    // Data attributes, not classes: React re-renders the class names it owns
    // (a hover on the way in re-renders the page) and would wipe them.
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.seen = '';
          seen.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    // Anything already on screen is shown at once - never hidden, then shown.
    const fold = window.innerHeight;
    for (const item of items) {
      if (item.getBoundingClientRect().top < fold * 0.88) item.dataset.seen = '';
      else seen.observe(item);
    }
    // A second way to be seen, so nothing can stay hidden if the observer
    // never answers: plain positions, checked on scroll.
    const check = () => {
      const edge = window.innerHeight * 0.92;
      for (const item of items) if (!('seen' in item.dataset) && item.getBoundingClientRect().top < edge) item.dataset.seen = '';
    };
    window.addEventListener('scroll', check, { passive: true });
    el.dataset.reveal = 'on';
    return () => {
      seen.disconnect();
      window.removeEventListener('scroll', check);
    };
  }, []);
  return root;
}

function Landing({ signedIn, crowd, guess }: { signedIn: boolean; crowd: CrowdCount; guess: boolean }) {
  // On a page for strangers the count shows only when there is somebody to
  // count. Home, signed in, still says "no rooms open" in those words.
  const busy = crowd.live && crowd.count !== null && crowd.count > 0;
  const root = useReveal();
  const [lean, setLean] = useState<'xo' | 'people' | null>(null);
  const begin = signedIn ? '/home' : '/signin';
  const talk = signedIn ? '/talk' : '/signin';
  const post = signedIn ? '/speak' : '/signin';

  return (
    <main ref={root} className={`landing front flex min-h-screen shrink-0 flex-col${guess ? ' landing-guess' : ''}`}>
      <header className="site-top">
        <Link href="/" className="brand" aria-label="Xorics">
          <Mark size={26} motion="meet" />
          <span>Xorics</span>
        </Link>
        <nav className="front-nav" aria-label="On this page">
          <span className="front-nav-links">
            <a href="#how">How it works</a>
            <a href="#why">Why it works</a>
            <a href="#faq">Questions</a>
            <Link href="/experiences">Write-ups</Link>
          </span>
          <span className="who flex items-center gap-4">
            {signedIn ? (
              <Link href="/home" className="btn btn-primary front-top-go">
                Open Xorics
              </Link>
            ) : (
              <>
                <Link href="/signin?mode=login" className="front-login">
                  Log in
                </Link>
                <Link href="/signin" className="btn btn-primary front-top-go">
                  Get started
                </Link>
              </>
            )}
          </span>
        </nav>
      </header>

      {/* ---- 1. what it is ----------------------------------------------- */}
      <section className="front-hero">
        <div className="min-w-0">
          <p className="hand is-red is-tilt">your coding doubts, out loud</p>
          <h1 className="front-title">
            <span className="drop">Talk</span> <span className="drop" style={{ animationDelay: '50ms' }}>it</span>{' '}
            <span className="drop" style={{ animationDelay: '100ms' }}>through</span>{' '}
            <span className="drop" style={{ animationDelay: '150ms' }}>till</span>{' '}
            <span className="drop" style={{ animationDelay: '200ms' }}>it</span>{' '}
            <span className="scribbled">
              <span className="drop accent" style={{ animationDelay: '260ms' }}>
                clicks.
              </span>
              <Scribble variant={1} delay={700} />
            </span>
          </h1>
          <p className="front-lede rise" style={{ animationDelay: '320ms' }}>
            Stuck on a coding doubt? Say it the messy way. Talk it through out loud with Xorics, any time, or with
            someone on the same path.
          </p>
          <div className="rise actions who mt-9" style={{ animationDelay: '380ms' }}>
            <Link
              href={begin}
              className="btn btn-primary"
              onPointerEnter={() => setLean('xo')}
              onPointerLeave={() => setLean(null)}
            >
              {signedIn ? 'Open Xorics' : 'Get started, free'}
            </Link>
            <a href="#how" className="btn btn-secondary">
              See how it goes
            </a>
          </div>
          <p className="hand front-aside rise" style={{ animationDelay: '440ms' }}>
            voice and screen &middot; no camera &middot; no real names
          </p>
        </div>
        <div className="front-pair">
          <Living state="idle" size="100%" labels lean={lean} />
          {busy && crowd.count !== null && (
            <Link href={signedIn ? '/lobby' : '/signin'} className="sticky front-live">
              <span className="sticky-title">
                {crowd.count} {crowd.count === 1 ? 'room' : 'rooms'} open right now
              </span>
              <span className="sticky-foot">people waiting to talk</span>
            </Link>
          )}
        </div>
      </section>

      {/* ---- 2. two ways - the same two doors Home opens on ------------------ */}
      <section className="front-part">
        <div className="reveal">
          <p className="hand is-red is-tilt">two ways to talk it through</p>
          <h2 className="front-h2">Xorics right now, or someone on your path.</h2>
        </div>
        <div className="nb-doors front-doors">
          <article className="nb-door is-xo reveal">
            <span className="tape" aria-hidden />
            <p className="hand">any time, day or night</p>
            <h3 className="nb-door-title">Talk it through with Xorics</h3>
            <p className="nb-door-line">
              It listens, asks one thing at a time, waits while you think, and explains when you ask. It remembers what
              you talked about. It&rsquo;s an AI, and it says so.
            </p>
            <Link href={talk} className="btn btn-paper nb-door-go who">
              Talk to Xorics
            </Link>
          </article>
          <article className="nb-door is-person reveal">
            <span className="tape" aria-hidden />
            <p className="hand">someone on your path</p>
            <h3 className="nb-door-title">Talk to a person</h3>
            <p className="nb-door-line">
              Put your doubt up and someone joins you by voice, with screen sharing, straight between your two browsers.
              No camera, no real names.
            </p>
            <Link href={post} className="btn btn-cream nb-door-go who">
              Post a doubt
            </Link>
          </article>
        </div>
      </section>

      {/* ---- 3. how it goes: his example, start to the door ------------------ */}
      <section id="how" className="front-part landing-part">
        <div className="reveal">
          <p className="hand is-red is-tilt">how it goes</p>
          <h2 className="front-h2">Say it. We say it back. Talk it through.</h2>
        </div>
        <div className="front-strip">
          <div className="sticky front-said reveal">
            <p className="hand">1. you say it</p>
            <p className="mt-2">&ldquo;{SAID}&rdquo;</p>
            <p className="sticky-foot mt-3">an example</p>
          </div>
          <Arrow />
          <div className="card on-paper front-back reveal">
            <p className="hand is-red">2. we say it back</p>
            <dl className="example-brief mt-3">
              {SAID_BACK.map(([label, line]) => (
                <div key={label} className="contents">
                  <dt className="t-label">{label}</dt>
                  <dd>{line}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Arrow />
          <div className="card front-then reveal">
            <p className="hand is-red">3. talk it through</p>
            <Living state="idle" size={150} follow={false} />
            <p className="front-then-line">
              With Xorics right now, or with whoever joins you. They see the problem first, so nobody starts from zero.
            </p>
          </div>
        </div>
      </section>

      {/* ---- 4. why it works: the name, and his duck ------------------------- */}
      <section id="why" className="front-part landing-part">
        <div className="reveal">
          <p className="hand is-red is-tilt">why it works</p>
          <h2 className="front-h2">Rubber duck debugging, with a duck that asks back.</h2>
        </div>
        <div className="front-why">
          <div className="card front-xor reveal">
            <p className="hero-xor" aria-label="a XOR a equals 0.">
              a <span className="hero-op">^</span> a <span className="hero-op">=</span>{' '}
              <span style={{ color: 'var(--on-ink-faint)' }}>0</span>
            </p>
            <p className="hand">the same mind twice cancels out</p>
            <div className="front-duck">
              <Duck />
              <p>Say it out loud, step by step, and the gap in your logic often shows itself.</p>
            </div>
          </div>
          <div className="card is-yours front-xor reveal">
            <p className="hero-xor" aria-label="a XOR b equals 1.">
              a <span className="hero-op">^</span> <span style={{ color: 'var(--accent)' }}>b</span>{' '}
              <span className="hero-op">=</span> <span style={{ color: 'var(--accent)' }}>1</span>
            </p>
            <p className="hand is-red">two minds that differ: it clicks</p>
            <div className="front-duck">
              <Duck asks />
              <p>Another mind asks what you&rsquo;d never think to ask yourself. That&rsquo;s the name: XOR.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---- 5. what else happens: ticked off on one card -------------------- */}
      <section className="front-part">
        <div className="reveal">
          <p className="hand is-red is-tilt">and while you talk</p>
          <h2 className="front-h2">A lot happens while you just talk.</h2>
        </div>
        <ul className="card on-paper front-ticks reveal">
          {TICKS.map(([lead, rest]) => (
            <li key={lead}>
              <Tick />
              <span>
                <b>{lead}</b> {rest}
              </span>
            </li>
          ))}
          <li className="front-ticks-foot">
            <Link href="/privacy" className="section-link">
              Read what we keep
              <span aria-hidden>&rarr;</span>
            </Link>
          </li>
        </ul>
      </section>

      {/* ---- 6. questions: also what search engines and assistants quote ----- */}
      <section id="faq" className="front-part landing-part front-faq">
        <div className="reveal">
          <p className="hand is-red is-tilt">questions</p>
          <h2 className="front-h2">Before you start</h2>
        </div>
        <div className="reveal">
          {FAQ.map(([q, a]) => (
            <details key={q} className="faq rule-top">
              <summary>
                <span className="front-q">{q}</span>
                <span className="faq-plus" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="t-read max-w-[62ch] pb-6">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---- the way in ------------------------------------------------------ */}
      <section className="front-part front-end reveal">
        <Living state="idle" size={190} labels lean={lean} />
        <h2 className="front-h2 mt-6">
          Bring the bug that{' '}
          <span className="scribbled">
            ate your evening.
            <Scribble variant={2} />
          </span>
        </h2>
        <div className="actions who mt-9 justify-center">
          <Link
            href={signedIn ? '/talk' : '/signin'}
            className="btn btn-primary"
            onPointerEnter={() => setLean('xo')}
            onPointerLeave={() => setLean(null)}
          >
            {signedIn ? 'Talk it through now' : 'Get started, free'}
          </Link>
        </div>
      </section>

      <footer className="front-foot">
        <Link href="/" className="brand" style={{ fontSize: 18 }} aria-label="Xorics">
          <Mark size={20} />
          <span>Xorics</span>
        </Link>
        <p className="hand">talk it through till it clicks</p>
        <div className="flex flex-wrap gap-x-6">
          <Link href="/experiences" className="section-link">
            Write-ups
          </Link>
          <Link href="/privacy" className="section-link">
            Privacy
          </Link>
          <span className="section-link" style={{ color: 'var(--on-ink-faint)' }}>
            &copy; 2026 Xorics
          </span>
        </div>
      </footer>
    </main>
  );
}

/**
 * What else happens, one line each - everything that used to be six tiles and
 * four columns. Each is something the build does.
 */
const TICKS: [string, string][] = [
  ['It says your problem back,', 'clearly, before anybody else reads it. Fix anything that’s off.'],
  ['Matched on how you’re stuck.', 'No tags, no levels to pick, no rating anybody sees.'],
  ['A one-minute puzzle', 'opens every room, the same on both screens. Then your doubt.'],
  ['No doubt left hanging.', 'Put it back up, or climb a worked answer a step at a time.'],
  ['Every conversation kept,', 'so Xorics remembers where you left off. Only you see them.'],
  ['Never recorded.', 'Voice and screen go straight between the two browsers. Leave any time.'],
];

/**
 * The questions a stranger asks before trying it - each answer is something
 * the build does. Plain text on purpose: search engines and assistants lift
 * these whole.
 */
const FAQ: [string, string][] = [
  [
    'What is Xorics?',
    'A place to talk a coding doubt through out loud. Say what you’re stuck on, the messy way, and it comes back as a clear problem. Then talk it through with Xorics, an AI that talks with you any time, or live with another person by voice, with screen sharing.',
  ],
  [
    'Who is it for?',
    'Anyone learning DSA and programming, in any language, who would rather think out loud than stay stuck alone: a concept that won’t click, a problem you can’t find a way into, or a bug in your own project.',
  ],
  [
    'Do I need to be good at DSA?',
    'No. Nobody is asked for a rating or a rank, and nobody sees one. Pairing looks at how you’re stuck, never at a score, and tries to give someone new a steady partner.',
  ],
  [
    'Is this just rubber duck debugging?',
    'It starts that way: saying it out loud is the oldest trick there is. The difference is the duck. Here it asks back - Xorics, or a person who sees it differently.',
  ],
  [
    'Is the call recorded?',
    'No. Voice, screen and chat with another person are encrypted from one browser to the other. We never hear any of it.',
  ],
  [
    'What if nobody is online?',
    'Talk it through with Xorics right away. Your doubt can also stay up for a person until you close it; keep the tab open and we’ll let you know the moment someone comes in.',
  ],
  [
    'What if the room doesn’t solve it?',
    'Put it back up for someone new, take a worked answer one step at a time, or see what to learn first. No doubt gets left hanging.',
  ],
  [
    'Why the name?',
    'XOR. a ^ a = 0: the same mind twice cancels out. a ^ b = 1: two that differ light up. Every room is built on that.',
  ],
];

/* ---- the example ------------------------------------------------------------
 *
 * The commonest doubt in DSA, from the first month to the last: "I know the
 * code, I don't know why it works." The slow and fast pointers that find a
 * loop in a linked list - said the way people say it, then said back the way
 * Xorics does, naming the technique they never named. His pick, 19 Sep.
 *
 * It stops at the door, on purpose: whoever you are paired with sees the
 * problem first, which is true every time; never WHO they are, and never what
 * is said once you are talking. Marked AN EXAMPLE: a made-up doubt shown as
 * somebody's live one would be exactly the lie the rest of this page refuses.
 */
const SAID =
  'Okay so, the slow and fast pointer thing, for finding a loop in a linked list. I know the code, I’ve literally written it like ten times. But why do they have to meet? Why can’t the fast one just keep jumping over the slow one forever?';

const SAID_BACK: [string, React.ReactNode][] = [
  [
    'PROBLEM',
    'In a linked list with a loop, one pointer moves a step at a time and the other two. Why must they end up on the same node?',
  ],
  ['STUCK AT', 'Why the fast one can never jump over the slow one.'],
  ['LOOKS LIKE', <strong key="known">Floyd&rsquo;s cycle detection</strong>],
];

/* ---- drawn by hand ---------------------------------------------------------- */

/** An arrow from one beat to the next: across on a laptop, down on a phone. */
function Arrow() {
  return (
    <svg className="front-arrow reveal" viewBox="0 0 70 46" aria-hidden focusable={false}>
      <path d="M4 22 C 22 10, 42 12, 60 22 M48 12 L61 23 L47 32" pathLength={100} />
    </svg>
  );
}

/** A tick, drawn as somebody would. */
function Tick() {
  return (
    <svg className="front-tick" viewBox="0 0 28 24" aria-hidden focusable={false}>
      <path d="M3 13 C 6 15, 8 18, 10 21 C 14 13, 19 7, 26 3" pathLength={100} />
    </svg>
  );
}

/**
 * A rubber duck, drawn in the mark's line: cream body, accent beak. The one
 * that `asks` has a question mark rising off its beak - the whole difference.
 */
function Duck({ asks = false }: { asks?: boolean }) {
  return (
    <svg
      viewBox="0 0 72 64"
      width={80}
      height={71}
      className="shrink-0"
      aria-hidden="true"
      fill="none"
      stroke="var(--on-ink)"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* body, tail up on the left */}
      <path d="M30 31 C22 33 13 31 7 25 C6 36 9 46 19 52 C27 57 44 57 52 51 C58 46 58 37 52 33 C49 31 46 30 43 30" />
      {/* head */}
      <circle cx="37" cy="20" r="10.5" />
      {/* eye */}
      <circle cx="40" cy="17" r="1.8" fill="var(--on-ink)" stroke="none" />
      {/* wing */}
      <path d="M21 41 C27 46 36 46 41 39" />
      {/* beak */}
      <path d="M47 19 L56 21.5 L47 25" stroke="var(--accent)" />
      {asks && (
        <text
          x="60"
          y="14"
          fill="var(--accent)"
          stroke="none"
          fontSize="17"
          fontWeight="700"
          fontFamily="var(--font-jetbrains), ui-monospace, monospace"
        >
          ?
        </text>
      )}
    </svg>
  );
}
