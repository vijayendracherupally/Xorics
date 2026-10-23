'use client';

/**
 * The front page: what Xorics is, at `/`, for everybody.
 *
 * 19 SEPTEMBER, FOURTH PASS - he chose the headline and the example from three
 * of each (https://claude.ai/artifact/CLeDhP2cedUbVZCBxFXq3n):
 *
 * - "Talk it through till it clicks." What you do and what you get, in the
 *   words people already use; it stands alone in a search result, a link
 *   preview and the deck's cover.
 * - Never "coder", never one language. The example is the commonest doubt in
 *   DSA - "I know the code, I don't know why" - said the way people say it.
 * - Nothing is scripted inside the room. A conversation that ended in "...oh."
 *   after two questions was, in his words, a realization "out of nowhere" -
 *   and we never hear a room, so the page must not pretend to know what gets
 *   said in one. The example stops at the door.
 *
 * 19 SEPTEMBER, THIRD PASS - his words, and every one of them was right:
 *
 * - "Whenever I click the URL I need to get it." Signed in, `/` used to be
 *   Home and the pitch hid at /about behind Account. Now `/` is this page for
 *   everybody; Home lives at /home and the way in from here is Open Xorics.
 * - "Thinking alone cancels out is way too vague." The headline says the
 *   product's actual claim now - the thing you cannot see, somebody else asks
 *   first - and `a ^ a = 0` moved to where it explains itself: why the name.
 * - "The example is really ugly... not at all related to coding." A trip bill
 *   was the wrong kind of relatable. Every coder has had a contest solution
 *   with the right logic fail a hidden test on overflow. The example shows
 *   that, and the partner's one question that finds it.
 * - "The amount of intelligence we are building... represented in an
 *   unprofessional way." So the page shows what is built: the problem said
 *   back, matching on how you are stuck, the warm-up puzzle, worked answers,
 *   the record of how you think, the check the engine picks. Each tile draws
 *   a small piece of the real screen instead of describing it.
 *
 * IN THE SERVER'S HTML, so ChatGPT, Claude, link previews and search engines
 * read it (they do not run it). While the browser has not yet read who is
 * signed in, only the parts that differ - the way in, the sign-up form - are
 * hidden for somebody the root layout guessed is signed in, so nobody sees
 * SIGN IN flash to OPEN XORICS. One `Landing` element throughout, so nothing
 * re-animates when the answer lands.
 *
 * The live count: a stranger's page counts the lobby by watching it
 * (`useCrowd`); somebody signed in reads the lobby the frame already holds,
 * never a second channel on the same topic (see crowd.ts and Waiting.tsx).
 */

import Link from 'next/link';
import { Mark } from '@/components/Mark';
import { Presence } from '@/components/Presence';
import { Aurora } from '@/components/Aurora';
import { Living } from '@/components/Living';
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

function Landing({ signedIn, crowd, guess }: { signedIn: boolean; crowd: CrowdCount; guess: boolean }) {
  // On a page for strangers the count shows only when there is somebody to
  // count. Home, signed in, still says "no rooms open" in those words.
  const busy = crowd.live && crowd.count !== null && crowd.count > 0;

  return (
    <main className={`landing flex min-h-screen shrink-0 flex-col${guess ? ' landing-guess' : ''}`}>
      <header className="site-top">
        <Link href="/" className="brand" aria-label="Xorics, home">
          <Mark size={26} motion="meet" />
          <span>Xorics</span>
        </Link>
        <nav className="flex items-center gap-6" aria-label="On this page">
          {/* A wrapper, because `.btn-quiet` is unlayered and its own display
              beats a `hidden` utility on the link itself. */}
          <span className="hidden items-center gap-6 lg:flex">
            <a href="#how" className="btn-quiet">
              HOW IT WORKS
            </a>
            <a href="#inside" className="btn-quiet">
              FEATURES
            </a>
            <a href="#faq" className="btn-quiet">
              FAQ
            </a>
            <Link href="/experiences" className="btn-quiet">
              WRITE-UPS
            </Link>
          </span>
          {busy && (
            <span className="t-label hidden items-center gap-3 md:inline-flex" style={{ color: 'var(--on-ink-faint)' }}>
              <Presence count={crowd.count ?? 0} />
              <Crowd crowd={crowd} />
            </span>
          )}
          <span className="who">
            {signedIn ? (
              <Link href="/home" className="btn-quiet" style={{ color: 'var(--accent)' }}>
                OPEN XORICS
              </Link>
            ) : (
              <Link href="/signin?mode=login" className="btn-quiet" style={{ color: 'var(--accent)' }}>
                LOG IN
              </Link>
            )}
          </span>
        </nav>
      </header>

      {/* ---- what it is ---------------------------------------------------- */}
      <section className="relative grid items-center gap-14 px-5 pt-12 md:px-16 md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
        {/* 23 Oct, evening: "we are in this AI era" - light that moves behind
            the first screen, and Xorics itself, alive, above the headline. */}
        <Aurora />
        <div className="relative z-[1]">
          <Link
            href={signedIn ? '/talk' : '/signin'}
            className="living-door rise mb-7 w-fit"
            aria-label={signedIn ? 'Talk to Xorics' : 'Get started'}
          >
            <Living state="idle" size="clamp(92px, 11vw, 128px)" />
          </Link>
          <p className="rise t-label" style={{ color: 'var(--accent)' }}>
            YOUR CODING DOUBTS, OUT LOUD
          </p>
          {/* What you do and what you get. The click is yours; we only get you
              to the room (the example beside it stops at the door). */}
          <h1
            className="rise t-display mt-5 max-w-[16ch] text-balance"
            style={{ animationDelay: '40ms', lineHeight: 1.02, fontSize: 'calc(var(--fs-display) * 1.3)', letterSpacing: '-0.045em' }}
          >
            Talk it through till it <span style={{ color: 'var(--accent)' }}>clicks.</span>
          </h1>
          <p
            className="rise t-lede mt-6 max-w-[42ch]"
            style={{ animationDelay: '90ms', color: 'var(--on-ink-read)', lineHeight: 1.4 }}
          >
            Say it the way you&rsquo;d tell a friend. Messy is fine. Xorics works out exactly what you mean and
            talks it through with you, out loud, any time &mdash; and when a second mind would help, someone on the same
            path is a room away.
          </p>
          <div className="rise actions who mt-8" style={{ animationDelay: '140ms' }}>
            {signedIn ? (
              <Link href="/home" className="btn btn-primary">
                Open Xorics
              </Link>
            ) : (
              <Link href="/signin" className="btn btn-primary">
                Get started
              </Link>
            )}
            <a href="#how" className="btn btn-secondary">
              See how it works
            </a>
          </div>
          {/* What the room is, at a glance. NOT "never recorded" here (his
              call, 19 Sep): true, but on the first screen it starts the
              second thought - then who is watching? - before the first one
              has landed. It is said where people look for it: PRIVATE BY
              DESIGN and the questions. */}
          <p
            className="rise t-label mt-6 flex flex-wrap gap-x-6 gap-y-1"
            style={{ animationDelay: '180ms', color: 'var(--on-ink-label)' }}
          >
            <span>VOICE AND SCREEN</span>
            <span>NO CAMERA</span>
            <span>NO REAL NAMES</span>
          </p>
          {busy && (
            <p className="t-label mt-6 flex items-center gap-3 md:hidden" style={{ color: 'var(--on-ink-faint)' }}>
              <Presence count={crowd.count ?? 0} />
              <Crowd crowd={crowd} />
            </p>
          )}
        </div>
        <div className="relative z-[1]">
          <Example />
        </div>
      </section>

      {/* ---- Xorics, there to talk to (23 October) -------------------------
          His words: "why are we not even highlighting" it - and it is not only
          for doubts. Right under the first screen: when nobody is free, you
          are still not thinking alone. */}
      <section id="xorics" className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <div className="card xo-hero">
          <Living state="idle" size="clamp(112px, 18vw, 188px)" />
          <div className="relative min-w-0">
            <p className="t-label" style={{ color: 'var(--accent)' }}>
              NOBODY FREE? TALK TO XORICS
            </p>
            <h2 className="t-statement mt-3 max-w-[24ch] text-balance" style={{ fontWeight: 700 }}>
              A voice that talks it through with you, any time.
            </h2>
            <p className="t-read mt-4 max-w-[54ch]" style={{ color: 'var(--on-ink-read)' }}>
              A problem you cracked, one that&rsquo;s stuck, a rough contest, what to learn next. Talk the way
              you would to a friend: it answers out loud, waits while you think, and remembers what you talked
              about. It&rsquo;s an AI, and it says so.
            </p>
            <p className="t-label mt-5 flex flex-wrap gap-x-6 gap-y-1" style={{ color: 'var(--on-ink-label)' }}>
              <span>OUT LOUD</span>
              <span>WAITS WHILE YOU THINK</span>
              <span>EVERY CONVERSATION KEPT FOR YOU</span>
            </p>
          </div>
        </div>
      </section>

      {/* ---- how it works -------------------------------------------------- */}
      <section id="how" className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          HOW IT WORKS
        </p>
        <h2 className="t-statement mt-3 max-w-[30ch] text-balance" style={{ fontWeight: 700 }}>
          Say it. We say it back. Talk it through.
        </h2>
        <ol className="mt-10 grid gap-3 md:grid-cols-3">
          <Step
            n="01"
            title="Say it out loud"
            body="The way it is in your head, half-formed is fine: the problem, what you tried, where it breaks. Typing works too."
          />
          <Step
            n="02"
            title="Check what we heard"
            body="It comes back as a clear problem statement. Fix anything before anybody else reads it."
          />
          <Step
            n="03"
            title="Talk it through, live"
            body="Someone joins you by voice, with screen sharing, straight between your two browsers."
          />
        </ol>
      </section>

      {/* ---- what is built ------------------------------------------------- */}
      <section id="inside" className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          FEATURES
        </p>
        <h2 className="t-statement mt-3 max-w-[30ch] text-balance" style={{ fontWeight: 700 }}>
          A lot happens while you just talk.
        </h2>
        <div className="mt-10 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <Feature
            title="It hears the problem, not just the words"
            body="However it comes out, you get it back as a problem statement, and the first thing a partner will ask that you didn't say."
          >
            <SaidBackMini />
          </Feature>
          <Feature
            title="Matched on how you're stuck"
            body="No tags, no levels to pick. The engine reads how you're stuck and looks for someone who'll see it differently. New here? It looks for someone steady."
          >
            <MatchMini />
          </Feature>
          <Feature
            title="A minute to warm up"
            body="Every room opens on one short puzzle, the same on both screens. Lock in, see where you split, then watch the code run line by line."
          >
            <PuzzleMini />
          </Feature>
          <Feature
            title="No doubt left hanging"
            body="Room didn't crack it? Put it back up for someone new, climb a worked answer one rung at a time, or see what to learn first."
          >
            <LadderMini />
          </Feature>
          <Feature
            title="It learns how you think"
            body="After a room, say how it went. A private record of patterns in your thinking builds up, each backed by your own words, and yours to correct or delete."
          >
            <RecordMini />
          </Feature>
          <Feature
            title="A check that finds you"
            body="Now and then the engine picks a fresh problem close to what you've been stuck on, talks it through with you, and shows the idea underneath."
          >
            <PickedMini />
          </Feature>
        </div>
      </section>

      {/* ---- why it works: his rubber duck (19 September) -------------------
          Every programmer knows the trick: explain it to a rubber duck and the
          gap in your LOGIC shows itself. What a duck cannot do is ask back -
          and the gaps in your ASSUMPTIONS only show up to a question you would
          never have asked yourself. */}
      <section className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          WHY IT WORKS
        </p>
        <h2 className="t-statement mt-3 max-w-[30ch] text-balance" style={{ fontWeight: 700 }}>
          Rubber duck debugging, with a duck that asks back.
        </h2>
        <div className="mt-10 grid gap-3 md:grid-cols-2">
          <div className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center md:p-8">
            <Duck />
            <div>
              <h3 className="t-label" style={{ color: 'var(--on-ink-label)' }}>
                THE RUBBER DUCK
              </h3>
              <p className="t-lede mt-2 max-w-[32ch]" style={{ fontWeight: 600, lineHeight: 1.3 }}>
                Say it out loud, step by step, and the gap in your logic often shows itself. Every room
                starts there.
              </p>
            </div>
          </div>
          <div
            className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center md:p-8"
            style={{ borderColor: 'rgba(255, 74, 28, 0.4)' }}
          >
            <Duck asks />
            <div>
              <h3 className="t-label" style={{ color: 'var(--accent)' }}>
                THE DUCK THAT ASKS BACK
              </h3>
              <p className="t-lede mt-2 max-w-[32ch]" style={{ fontWeight: 600, lineHeight: 1.3 }}>
                A duck can&rsquo;t ask you anything. A person who sees it differently can ask what you&rsquo;d
                never think to ask yourself.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---- the name: his a ^ a = 0, where it explains itself -------------- */}
      <section className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          WHY XORICS
        </p>
        <h2 className="t-statement mt-3 max-w-[30ch] text-balance" style={{ fontWeight: 700 }}>
          Named after the one operator that rewards difference.
        </h2>
        <div className="mt-10 grid gap-3 md:grid-cols-2">
          <div className="card p-6 md:p-8">
            <p className="hero-xor" aria-label="a XOR a equals 0.">
              a <span className="hero-op">^</span> a <span className="hero-op">=</span>{' '}
              <span style={{ color: 'var(--on-ink-faint)' }}>0</span>
            </p>
            <p className="t-lede mt-6 max-w-[30ch]" style={{ fontWeight: 600, lineHeight: 1.3 }}>
              The same mind twice. Same assumptions, same blind spots. It cancels out.
            </p>
          </div>
          <div className="card p-6 md:p-8" style={{ borderColor: 'rgba(255, 74, 28, 0.4)' }}>
            <p className="hero-xor" aria-label="a XOR b equals 1.">
              a <span className="hero-op">^</span> <span style={{ color: 'var(--accent)' }}>b</span>{' '}
              <span className="hero-op">=</span> <span style={{ color: 'var(--accent)' }}>1</span>
            </p>
            <p className="t-lede mt-6 max-w-[30ch]" style={{ fontWeight: 600, lineHeight: 1.3 }}>
              Two minds that differ. That&rsquo;s where the answer turns up.
            </p>
          </div>
        </div>
      </section>

      {/* ---- what stays private -------------------------------------------- */}
      <section className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          PRIVATE BY DESIGN
        </p>
        <h2 className="t-statement mt-3 max-w-[30ch] text-balance" style={{ fontWeight: 700 }}>
          Your room stays between the two of you.
        </h2>
        <div className="mt-10 grid gap-x-10 md:grid-cols-2 lg:grid-cols-4">
          <Private
            title="Never recorded"
            body="Voice, screen and chat are encrypted from one browser to the other. We never hear them, so there is nothing to record."
          />
          <Private title="No real names" body="You pick a username. Nobody is asked for a name, a college or a face." />
          <Private
            title="In your control"
            body="A shared screen stays hidden until you choose to see it. Silence, block or report at any moment."
          />
          <Private
            title="Leave any time"
            body="Close your doubt whenever you like. Delete your account, and everything with it, from your settings."
          />
        </div>
        <p className="t-label mt-8">
          <Link href="/privacy" className="btn-quiet" style={{ color: 'var(--accent)' }}>
            READ WHAT WE KEEP &rarr;
          </Link>
        </p>
      </section>

      {/* ---- questions: also what search engines and assistants quote ------- */}
      <section id="faq" className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          QUESTIONS
        </p>
        <h2 className="t-statement mt-3" style={{ fontWeight: 700 }}>
          Before you start
        </h2>
        <div className="mt-8 max-w-[860px]">
          {FAQ.map(([q, a]) => (
            <details key={q} className="faq rule-top">
              <summary>
                <span className="t-lede" style={{ fontWeight: 600 }}>
                  {q}
                </span>
                <span className="faq-plus" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="t-read max-w-[62ch] pb-6">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---- the way in ---------------------------------------------------- */}
      <section className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <h2 className="t-statement max-w-[24ch] text-balance" style={{ fontWeight: 700 }}>
          Bring the bug that ate your evening.
        </h2>
        <div className="actions who mt-6">
          {signedIn ? (
            <Link href="/talk" className="btn btn-primary">
              Talk it through now
            </Link>
          ) : (
            <Link href="/signin" className="btn btn-primary">
              Get started - it&rsquo;s free
            </Link>
          )}
        </div>
      </section>

      <footer
        className="mt-24 flex flex-col gap-5 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-16"
        style={{ borderTop: '1px solid var(--ink-rule)' }}
      >
        <Link href="/" className="brand" style={{ fontSize: 18 }} aria-label="Xorics, home">
          <Mark size={20} />
          <span>Xorics</span>
        </Link>
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          &copy; 2026 XORICS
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
 * The questions a stranger asks before trying it - each answer is something
 * the build does. Plain text on purpose: search engines and assistants lift
 * these whole.
 */
const FAQ: [string, string][] = [
  [
    'What is Xorics?',
    'A place to talk a doubt through, live, with one other person. You say what you’re stuck on, Xorics turns it into a clear problem, and another person joins you by voice, with screen sharing.',
  ],
  [
    'Who is it for?',
    'Anyone learning DSA and programming, in any language, who would rather think out loud with someone than stay stuck alone: a concept that won’t click, a problem you can’t find a way into, or a bug in your own project.',
  ],
  [
    'Do I need to be good at DSA?',
    'No. Nobody is asked for a rating or a rank, and nobody sees one. Pairing looks at how you’re stuck, never at a score, and tries to give someone new a steady partner.',
  ],
  [
    'Is this just rubber duck debugging?',
    'It starts that way: saying it out loud is the oldest trick there is, and every room begins with you explaining. The difference is the duck. Here it’s a person who can ask the question you didn’t.',
  ],
  [
    'Is the call recorded?',
    'No. Voice, screen and chat are encrypted from one browser to the other. We never hear any of it.',
  ],
  [
    'What if nobody is online?',
    'Your doubt stays up until you close it. Keep the tab open and we’ll let you know the moment someone comes in, with a puzzle to pass the time.',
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
 * code, I don't know why it works." Here, the slow and fast pointers that find
 * a loop in a linked list - said the way people say it (no language, no
 * problem-statement voice), then said back the way Xorics does, naming the
 * technique they never named. It is also the kind of doubt a fourth written
 * explanation does not fix, which is the point of a person.
 *
 * The third beat stops at the door, on purpose (his calls, 19 Sep): whoever
 * you are paired with sees the problem before you say hello, which is true
 * every time. Never WHO they are - "someone who knows linked lists" promised
 * an expert for every doubt, and with a handful of people online we cannot.
 * And what is said in a room is theirs; we never hear it, so we never script
 * it.
 *
 * Marked AN EXAMPLE, because a made-up doubt presented as somebody's live one
 * would be exactly the lie the rest of this page refuses to tell. The words
 * settle in one weight: `weigh()` knows too little of this vocabulary to light
 * it well, and a meter we do not have is not one to show.
 */
const SAID =
  'Okay so, the slow and fast pointer thing, for finding a loop in a linked list. I know the code, I’ve literally written it like ten times. But why do they have to meet? Why can’t the fast one just keep jumping over the slow one forever? Every explanation just says they meet and moves on.';

const SAID_BACK: [string, React.ReactNode][] = [
  [
    'PROBLEM',
    'In a linked list with a loop, one pointer moves a step at a time and the other two. Why must they end up on the same node?',
  ],
  ['TRIED', 'Writing it (it works), and explanations that say they meet but not why.'],
  ['STUCK AT', 'Why the fast one can never jump over the slow one.'],
  ['LOOKS LIKE', <strong key="known">Floyd&rsquo;s cycle detection</strong>],
];

const WORD_STEP = 36;
const WORDS = SAID.split(/(\s+)/).map((part) => ({ part, gap: /^\s+$/.test(part) }));
const SAID_DONE = 220 + WORDS.filter((w) => !w.gap).length * WORD_STEP;

function Example() {
  let word = 0;
  return (
    <div className="hero-halo">
      <div className="card w-full max-w-[560px] p-6 md:p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            01&nbsp; YOU SAY IT
          </p>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            AN EXAMPLE
          </p>
        </div>
        <p className="t-read mt-3" style={{ color: 'var(--on-ink)' }}>
          &ldquo;
          {WORDS.map(({ part, gap }, i) =>
            gap ? (
              <span key={i}>{part}</span>
            ) : (
              <span key={i} className="settling" style={{ animationDelay: `${220 + word++ * WORD_STEP}ms` }}>
                {part}
              </span>
            ),
          )}
          &rdquo;
        </p>

        <div className="settle rule-top mt-6 pt-5" style={{ animationDelay: `${SAID_DONE + 200}ms` }}>
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            02&nbsp; WE SAY IT BACK
          </p>
          <dl className="example-brief mt-3">
            {SAID_BACK.map(([label, line]) => (
              <div key={label} className="contents">
                <dt className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                  {label}
                </dt>
                <dd className="t-read" style={{ color: 'var(--on-ink-read)' }}>
                  {line}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="settle rule-top mt-6 pt-5" style={{ animationDelay: `${SAID_DONE + 900}ms` }}>
          <div className="flex items-center gap-3">
            <Mark size={22} />
            <p className="t-label" style={{ color: 'var(--accent)' }}>
              03&nbsp; BEFORE YOU SAY HELLO
            </p>
          </div>
          <p className="t-lede mt-3" style={{ fontWeight: 650, lineHeight: 1.3 }}>
            Whoever you&rsquo;re paired with sees this first.
          </p>
          <p className="t-read mt-2" style={{ color: 'var(--on-ink-read)' }}>
            So nobody starts from zero. Then it&rsquo;s the two of you, voice and screen, talking it through.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---- the pieces ------------------------------------------------------------ */

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <li className="card list-none p-6 md:p-7">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        {n}
      </p>
      <h3 className="t-lede mt-3" style={{ fontWeight: 600 }}>
        {title}
      </h3>
      <p className="t-read mt-2 max-w-[38ch]">{body}</p>
    </li>
  );
}

function Feature({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="card flex flex-col p-5 md:p-6">
      {/* A small piece of the real screen, not an illustration of an idea. */}
      <div aria-hidden="true">{children}</div>
      <h3 className="t-lede mt-5" style={{ fontWeight: 600, lineHeight: 1.25 }}>
        {title}
      </h3>
      <p className="t-read mt-2">{body}</p>
    </div>
  );
}

function Private({ title, body }: { title: string; body: string }) {
  return (
    <div className="rule-top py-6">
      <h3 className="t-lede" style={{ fontWeight: 600 }}>
        {title}
      </h3>
      <p className="t-read mt-2 max-w-[40ch]">{body}</p>
    </div>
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
      width={88}
      height={78}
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

/* ---- each feature, drawn the way the product draws it -----------------------
 * Paper where the system is speaking (the said-back problem, the engine's
 * pick), ink where it is you and the other person - the design's one rule. */

/** The read-back's own words: the problem, and what a partner will want to know. */
function SaidBackMini() {
  return (
    <div className="mini on-paper">
      <p className="mini-label">THE PROBLEM, AS YOUR PARTNER WILL READ IT</p>
      <p className="mini-line">Merge overlapping time slots into as few blocks as possible.</p>
      <p className="mini-label mt-3">A PARTNER WILL WANT TO KNOW</p>
      <p className="mini-line" style={{ color: 'var(--accent)' }}>
        Whether the slots come sorted, and if touching ones count as overlapping
      </p>
    </div>
  );
}

/** Two dots, the mark's two people: same kind of problem, a different way of being stuck. */
function MatchMini() {
  return (
    <div className="mini">
      <div className="mini-match">
        <span className="mini-who">
          <i className="mini-dot" style={{ background: 'var(--on-ink)' }} />
          YOU
        </span>
        <span className="mini-wire" />
        <span className="mini-who">
          THEM
          <i className="mini-dot" style={{ background: 'var(--accent)' }} />
        </span>
      </div>
      <p className="mini-label mt-4 text-center">SAME KIND OF PROBLEM</p>
      <p className="mini-label text-center" style={{ color: 'var(--accent)' }}>
        A DIFFERENT WAY OF BEING STUCK
      </p>
    </div>
  );
}

/** The room's first minute: you on B, them on A. */
function PuzzleMini() {
  const options: [string, string, 'you' | 'them' | null][] = [
    ['A', 'It prints 6', 'them'],
    ['B', 'It prints 5', 'you'],
    ['C', 'It never stops', null],
  ];
  return (
    <div className="mini">
      <p className="mini-label">CODE &middot; LOOPS &nbsp;&nbsp; B VS A</p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {options.map(([letter, text, who]) => (
          <li key={letter} className="mini-option">
            <span style={{ color: 'var(--on-ink-faint)' }}>{letter}</span>
            <span className="min-w-0 flex-1">{text}</span>
            {who && (
              <i
                className="mini-dot"
                style={{ background: who === 'you' ? 'var(--on-ink)' : 'var(--accent)' }}
                title={who === 'you' ? 'you' : 'them'}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The worked answer's three rungs, the first one taken. */
function LadderMini() {
  const rungs = ['A nudge', 'The approach', 'The full solution'];
  return (
    <div className="mini">
      <p className="mini-label">A WORKED ANSWER</p>
      <ol className="mt-2 flex flex-col gap-1.5">
        {rungs.map((rung, i) => (
          <li
            key={rung}
            className="mini-option"
            style={i === 0 ? { borderColor: 'rgba(255, 74, 28, 0.5)', color: 'var(--on-ink)' } : undefined}
          >
            <span style={{ color: i === 0 ? 'var(--accent)' : 'var(--on-ink-faint)' }}>{i + 1}</span>
            <span className="min-w-0 flex-1" style={i === 0 ? undefined : { color: 'var(--on-ink-faint)' }}>
              {rung}
            </span>
          </li>
        ))}
      </ol>
      <p className="mini-label mt-2">THE NEXT RUNG ONLY WHEN YOU ASK</p>
    </div>
  );
}

/** One line of the record: a guess, and the person's own words under it. */
function RecordMini() {
  return (
    <div className="mini">
      <p className="mini-label">YOUR RECORD &middot; ONLY YOU SEE IT</p>
      <p className="mini-line mt-2" style={{ color: 'var(--on-ink)' }}>
        Starts typing before the approach is settled
      </p>
      <p className="mini-quote mt-2">&ldquo;I just started coding and figured I&rsquo;d fix it later&rdquo;</p>
      <p className="mini-label mt-2">A GUESS &middot; 3 TIMES, IN YOUR WORDS &middot; CHANGE IT</p>
    </div>
  );
}

/** The engine's pick, as Home draws it - the system speaking, so paper. */
function PickedMini() {
  return (
    <div className="mini on-paper">
      <p className="mini-label" style={{ color: 'var(--accent)' }}>
        PICKED FOR YOU
      </p>
      <p className="mini-line mt-2">Close to the one you solved on Tuesday, with a twist.</p>
      <p className="mini-line mt-1" style={{ fontWeight: 700 }}>
        The shortest stretch that reaches a target
      </p>
      <p className="mini-label mt-2">OUT LOUD, NO CODE, NO MARKS</p>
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
