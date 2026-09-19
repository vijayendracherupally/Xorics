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
 *
 * REWRITTEN 19 SEPTEMBER, EVENING - his words: "be more professional on home
 * page, the way you convey our message right now is very poor". What it did
 * wrong: a visitor could not tell what Xorics IS from the first screen (the
 * one concrete sentence was small print under a code joke), the second button
 * pointed at interview write-ups, the one section about trust was a list of
 * what we cannot do, and the footer said "YOU TALK FIRST, ALONE. THEN YOU
 * DECIDE.", which nobody outside this repository can parse. Now it runs the
 * way a product page does: what it is in one sentence, how it works, why it
 * works, what stays private, the questions people actually ask, then the way
 * in. Every claim on it is something the build does today.
 *
 * AND IT IS IN THE SERVER'S HTML. It used to render only once the browser knew
 * nobody was signed in, so anything that reads a page without running it -
 * ChatGPT, Claude, a link preview, a search engine's first pass - got an empty
 * page with one word on it. `pending` draws it while we do not know yet; a
 * script in the root layout hides it before paint for somebody with a stored
 * session, so they never see it flash on their way to Home.
 */

import Link from 'next/link';
import { AuthForm } from '@/components/AuthForm';
import { Mark } from '@/components/Mark';
import { Presence } from '@/components/Presence';
import { useWaiting } from '@/components/Waiting';
import { useCrowd } from '@/lib/crowd';
import { useUser } from '@/lib/use-user';

/** How many rooms are open: a number, or null for "we do not know yet". */
type CrowdCount = { count: number | null; live: boolean };

/**
 * The front door, signed out. Counts the lobby by watching it, never joining.
 *
 * `pending`: we do not know yet whether anybody is signed in - the server's
 * render, and the moment before the stored session is read. The page is drawn
 * (so it is in the HTML), but no lobby channel opens, because if they ARE
 * signed in the frame's own lobby is about to open on the same topic.
 */
export function SignedOutLanding({ pending = false }: { pending?: boolean }) {
  const crowd = useCrowd(!pending);
  return <Landing signedIn={false} crowd={crowd} guess={pending} />;
}

/** `/about`: the same page for whoever asks, signed in or not. */
export function About() {
  const { user, loading } = useUser();
  if (loading || !user) return <SignedOutLanding pending={loading} />;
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

function Landing({ signedIn, crowd, guess = false }: { signedIn: boolean; crowd: CrowdCount; guess?: boolean }) {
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
          {signedIn ? (
            <Link href="/" className="btn-quiet" style={{ color: 'var(--accent)' }}>
              OPEN XORICS
            </Link>
          ) : (
            <a href="#get-in" className="btn-quiet" style={{ color: 'var(--accent)' }}>
              SIGN IN
            </a>
          )}
        </nav>
      </header>

      {/* ---- what it is ---------------------------------------------------- */}
      <section className="grid items-center gap-14 px-5 pt-12 md:px-16 md:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
        <div>
          <p className="rise t-label" style={{ color: 'var(--accent)' }}>
            ONE-ON-ONE DOUBT ROOMS FOR CODERS
          </p>
          {/*
            THE NAME'S OWN STORY (his pick, 19 September). XOR is 1 only when
            two bits differ, and every DSA student has met a ^ a = 0: the same
            mind twice cancels out. The 0 is the accent. The sentence under it
            says what the product IS - the thing the first version left to
            small print.
          */}
          <h1 className="rise t-display mt-5" style={{ animationDelay: '40ms' }}>
            <span className="hero-xor" aria-label="a XOR a equals 0.">
              <span>a</span> <span className="hero-op">^</span> <span>a</span>{' '}
              <span className="hero-op">=</span> <span style={{ color: 'var(--accent)' }}>0</span>
            </span>
            <span className="t-head mt-3 block max-w-[20ch]">Thinking alone cancels out.</span>
          </h1>
          <p
            className="rise t-lede mt-6 max-w-[40ch]"
            style={{ animationDelay: '90ms', color: 'var(--on-ink-read)', lineHeight: 1.4 }}
          >
            Say your coding doubt out loud. Xorics turns it into a clear problem and puts you in a live
            voice room with someone who thinks differently.
          </p>
          <div className="rise actions mt-8" style={{ animationDelay: '140ms' }}>
            {signedIn ? (
              <Link href="/" className="btn btn-primary">
                Open Xorics
              </Link>
            ) : (
              <a href="#get-in" className="btn btn-primary">
                Get started
              </a>
            )}
            <a href="#how" className="btn btn-secondary">
              See how it works
            </a>
          </div>
          <p
            className="rise t-label mt-6 flex flex-wrap gap-x-6 gap-y-1"
            style={{ animationDelay: '180ms', color: 'var(--on-ink-label)' }}
          >
            <span>NO CAMERA</span>
            <span>NO REAL NAMES</span>
            <span>NEVER RECORDED</span>
          </p>
          {busy && (
            <p className="t-label mt-6 flex items-center gap-3 md:hidden" style={{ color: 'var(--on-ink-faint)' }}>
              <Presence count={crowd.count ?? 0} />
              <Crowd crowd={crowd} />
            </p>
          )}
        </div>
        <Example />
      </section>

      {/* ---- how it works -------------------------------------------------- */}
      <section id="how" className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          HOW IT WORKS
        </p>
        <h2 className="t-statement mt-3 max-w-[30ch] text-balance" style={{ fontWeight: 700 }}>
          Say it. We say it back. Talk it through.
        </h2>
        <div className="mt-10 grid gap-3 md:grid-cols-3">
          <Step
            n="01"
            title="Say it out loud"
            body="Explain your doubt the way you would to a friend: the problem, what you tried, where it breaks. Typing works too."
          />
          <Step
            n="02"
            title="We say it back"
            body="Your words become a clear problem statement. You check it and fix it before anybody else reads it."
          />
          <Step
            n="03"
            title="Talk it through, live"
            body="One person joins you by voice, with screen sharing, straight between your two browsers."
          />
        </div>
      </section>

      {/* ---- why it works: his two points, and his promise ----------------- */}
      <section className="landing-part mt-24 px-5 md:mt-32 md:px-16">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          WHY IT WORKS
        </p>
        <h2 className="t-statement mt-3" style={{ fontWeight: 700 }}>
          <span className="hero-xor-small">
            a ^ <span style={{ color: 'var(--accent)' }}>b</span> = 1
          </span>
        </h2>
        <p className="t-read mt-3 max-w-[52ch]">
          XOR is 1 only when the two inputs differ. Stuck problems work the same way.
        </p>
        <div className="mt-10 grid gap-3 md:grid-cols-3">
          <Why
            label="TOP-RATED AND STILL STUCK?"
            line="You don’t need someone better. You need someone different — the question you never asked, the edge case you skipped."
          />
          <Why
            label="THE MOST UNDERRATED MOVE IN CODING"
            line="Explaining. Sit with someone else’s doubt and watch the holes in your own light up."
          />
          <Why
            label="NO DOUBT LEFT HANGING"
            line="Room didn’t crack it? Put it back up for someone new, take a worked answer one step at a time, or see what to learn first."
          />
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
          <Private
            title="No real names"
            body="You pick a username. Nobody is asked for a name, a college or a face."
          />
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

      {/* Signed in there is nothing to sign up for. */}
      {signedIn ? (
        <section className="landing-part mt-24 px-5 md:mt-32 md:px-16">
          <h2 className="t-statement" style={{ fontWeight: 700 }}>
            Stuck on something right now?
          </h2>
          <div className="actions mt-6">
            <Link href="/speak" className="btn btn-primary">
              Say it out loud
            </Link>
          </div>
        </section>
      ) : (
        <div id="get-in" className="mt-24 md:mt-32" style={{ scrollMarginTop: 72 }}>
          <AuthForm />
        </div>
      )}

      <footer
        className={`${signedIn ? 'mt-24 ' : ''}flex flex-col gap-5 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-16`}
        style={{ borderTop: '1px solid var(--ink-rule)' }}
      >
        <Link href="/" className="brand" style={{ fontSize: 18 }} aria-label="Xorics, home">
          <Mark size={20} />
          <span>Xorics</span>
        </Link>
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          &copy; 2026 XORICS &nbsp;&middot;&nbsp; THINKING ALONE CANCELS OUT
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
 * the build does today. Plain text on purpose: search engines and assistants
 * lift these whole.
 */
const FAQ: [string, string][] = [
  [
    'What is Xorics?',
    'A place to talk a coding doubt through, live, with one other person. You say what you’re stuck on, we turn it into a clear problem, and someone on the same path joins you by voice, with screen sharing.',
  ],
  [
    'Who is it for?',
    'Anyone learning DSA and coding who would rather think out loud with someone than stay stuck alone — a contest problem, a concept that won’t click, or something in your own project.',
  ],
  [
    'Is the call recorded?',
    'No. Voice, screen and chat are encrypted from one browser to the other. We never hear any of it.',
  ],
  [
    'What if nobody is online?',
    'Your doubt stays up until you close it. Keep the tab open and we’ll let you know the moment someone comes in — with a puzzle to pass the time.',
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

/**
 * The product, shown rather than described, in three beats that match the
 * three steps under it: somebody says it, we say it back, the other person
 * asks the one thing they had not.
 *
 * AN EVERYDAY PROBLEM, NOT A STANDARD ONE (his ask, 19 September: "more
 * intuitive, everyone can relate to it, not the standard"). Every student has
 * split a trip on UPI. The greedy way really does lose: balances of +500,
 * -500, -400, -200, -300 and +900 take five transfers biggest-to-biggest and
 * four once the +500 and -500 settle each other - checked by brute force - and
 * "cancel each other out" is the hero's own a ^ a = 0.
 *
 * Marked AN EXAMPLE, because a made-up doubt presented as somebody's live one
 * would be exactly the lie the rest of this page refuses to tell. The words are
 * set at one weight: `weigh()` knows DSA vocabulary, and lighting everyday words
 * it would leave dark would show a meter the product does not have.
 *
 * It plays once and stays - the motion rule lets only waiting loop.
 */
const SAID =
  'So after our Goa trip, six of us paid for different things. I want to settle up in the fewest UPI transfers. I keep making whoever owes the most pay whoever’s owed the most, but my friend did it in one fewer. What am I missing?';

const SAID_BACK: [string, string][] = [
  ['PROBLEM', 'Six friends paid different amounts on a trip. Settle everyone up in as few transfers as possible.'],
  ['TRIED', 'Whoever owes the most pays whoever is owed the most, again and again.'],
  ['STUCK AT', 'A friend found a way with one transfer fewer.'],
];

const ASKED = 'What if two of you already cancel each other out?';

const WORD_STEP = 40;
const WORDS = SAID.split(/(\s+)/).map((part) => ({ part, gap: /^\s+$/.test(part) }));
const SAID_DONE = 220 + WORDS.filter((w) => !w.gap).length * WORD_STEP;

function Example() {
  let word = 0;
  return (
    <div className="hero-halo">
      <div className="card w-full max-w-[560px] p-6 md:p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            01&nbsp; SAID OUT LOUD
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
            02&nbsp; SAID BACK, FOR WHOEVER JOINS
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
              03&nbsp; IN THE ROOM, THEY ASK
            </p>
          </div>
          <p className="t-lede mt-3" style={{ fontWeight: 650, lineHeight: 1.3 }}>
            &ldquo;{ASKED}&rdquo;
          </p>
          <p className="t-label mt-2" style={{ color: 'var(--on-ink-label)' }}>
            ONE QUESTION. NOT THE ANSWER.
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
      <h3 className="t-lede mt-3" style={{ fontWeight: 600 }}>
        {title}
      </h3>
      <p className="t-read mt-2 max-w-[38ch]">{body}</p>
    </div>
  );
}

function Why({ label, line }: { label: string; line: string }) {
  return (
    <div className="card p-6 md:p-8">
      <h3 className="t-label" style={{ color: 'var(--accent)' }}>
        {label}
      </h3>
      <p className="t-lede mt-3 max-w-[34ch]" style={{ fontWeight: 600, lineHeight: 1.3 }}>
        {line}
      </p>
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
