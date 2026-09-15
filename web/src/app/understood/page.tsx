'use client';

/**
 * Understood. The paper turn.
 *
 * The first screen where the system speaks, so the whole ground inverts: black
 * while you were talking, paper now that we are. A paper surface never
 * decorates anything - it means somebody else has the floor.
 *
 * WHAT IT SAYS, SINCE 10 SEPTEMBER: what you are asking first, then where it
 * seems to go wrong. The asks come first because they are what the lobby will
 * show as your room's title, and because they are the proof we heard ALL of it:
 * he ran several doubts together in one breath and the reading, which was only
 * ever allowed one wall, handed back one and dropped the rest. His question was
 * whether the model was too weak. It was not - two keys, both answering in two
 * to four seconds. Our own prompt had no place to put a second doubt.
 *
 * Every guess here still has a way to say no, the wall's at a button's size. What
 * went is the narration - a paragraph on why we match on walls, a band saying
 * you never picked a topic, a note under the button explaining what it does.
 * His words: "why are you being so detailist on every page".
 */

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icons';
import { fit } from '@/lib/fitting';
import { firstLine } from '@/lib/asks';
import { named, weigh, wordCount, type Notice, type Token, type Weight } from '@/lib/reading';
import { keep, useSpoken, type Spoken } from '@/lib/session';
import { useReading } from '@/lib/understand';
import { countSession, forgetText, note } from '@/lib/ledger';
import { update } from '@/lib/use-ledger';
import { useUser } from '@/lib/use-user';
import { useWaiting } from '@/components/Waiting';
import { mustCheck, useChecks } from '@/lib/checks';

/**
 * The words inside a wall that carry it, so the vermilion lands on the part
 * somebody would say aloud. Keyed by the exact strings `reading.ts` can produce;
 * a model names its own.
 */
const STRESS: Record<string, string> = {
  'reads like an explanation gap rather than a coding one': 'explanation gap',
  'reads like it goes wrong when somebody is listening': 'somebody is listening',
  'reads like it goes wrong before any code is written': 'before any code',
};

export default function UnderstoodPage() {
  const { spoken, ready } = useSpoken();

  // Nothing is rendered until the browser has actually been asked. Showing the
  // empty state for one frame tells somebody their words are gone when they are
  // sitting in storage.
  if (!ready) return <main className="on-paper min-h-screen" />;
  if (!spoken) return <Nothing />;
  return <Understood spoken={spoken} />;
}

function Understood({ spoken }: { spoken: Spoken }) {
  const router = useRouter();
  const { user } = useUser();
  const waiting = useWaiting();
  // Before the room goes up, the checks - his rule, 15 September. Their words
  // stay in this tab (`keep`), so they come back to exactly this screen.
  const unchecked = mustCheck(useChecks(user?.id ?? null));

  // No debounce: they pressed the button, so the read starts as the screen turns.
  const reading = useReading(spoken.text, spoken.takenOut, 0);

  /** Asks they took out here. Not sent anywhere; they just do not go on the card. */
  const [gone, setGone] = useState<string[]>([]);

  /**
   * NOTHING BUT A MODEL'S READING IS SHOWN HERE AS ONE. When every key refuses,
   * the route answers from the word list - eight fixed sentences - and this
   * screen used to set one of them as "where it seems to go wrong", with the
   * rest in the margin, exactly as if somebody had read them. Found 10
   * September with the free Gemini tier spent (20 reads a day) - which is very
   * likely what "the LLM is not capable of understanding" was: not the model,
   * a canned sentence standing in for it. It is the rejected eight-sentence
   * product back through the side door, and it would go onto their record.
   * So a word-list answer is treated as no reading at all, and said as ours.
   */
  const modelRead = reading.source === 'model';
  const unread =
    reading.settled && !reading.failed && !modelRead && wordCount(spoken.text) >= 4;

  const live = (modelRead ? reading.notices : []).filter((n) => !spoken.takenOut.includes(n.text));
  const wall = live.find((n) => n.wall) ?? null;
  const rest = live.filter((n) => n !== wall);
  const asks = reading.asks.filter((a) => !gone.includes(a));
  const pending = !reading.settled && !reading.failed;

  const takeOut = useCallback(
    (text: string) => {
      if (spoken.takenOut.includes(text)) return;
      keep({ ...spoken, takenOut: [...spoken.takenOut, text] });
      // Wrong means gone, not down-weighted.
      if (user) update(user.id, (l) => forgetText(l, text));
    },
    [spoken, user],
  );

  /**
   * Refusing the wall is the start of a correction: the line goes out of the
   * record and the microphone is waiting on the other side.
   */
  const sayAgain = useCallback(
    (instead?: string) => {
      if (instead && !spoken.takenOut.includes(instead)) {
        keep({ ...spoken, takenOut: [...spoken.takenOut, instead] });
        if (user) update(user.id, (l) => forgetText(l, instead));
      }
      router.push('/speak');
    },
    [spoken, router, user],
  );

  /**
   * Post it. The reading they let stand travels with the words - the asks as the
   * card's title - and pressing this is the only way anything reaches the record.
   */
  const post = useCallback(() => {
    keep({ ...spoken, notices: live, asks });

    if (user) {
      update(user.id, (l) => {
        const now = Date.now();
        const about = named(spoken.text)[0];
        const written = live.reduce(
          (acc, n) =>
            note(
              acc,
              {
                text: n.text,
                source: 'agreed',
                confident: n.confident,
                quote: n.quote ? { text: n.quote, at: now, about } : undefined,
              },
              now,
            ),
          l,
        );
        return countSession(written, now);
      });
    }

    // The room goes up HERE, on the press that says so. See Waiting.tsx. The
    // filing goes with it for the engine, silently, and only a model's.
    void waiting.post(spoken.text, live, asks, modelRead ? reading.file : null);
    router.push('/lobby');
  }, [spoken, live, asks, router, user, waiting, modelRead, reading.file]);

  return (
    // shrink-0 is load-bearing: the body is a column flex container with a
    // definite height, so a main that is only min-h-screen gets squeezed back
    // down to one screen and its content hangs out of the bottom.
    <main className="on-paper flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <Link href="/speak" className="btn-quiet">
          <Icon name="back" size={18} />
          CHANGE WHAT I SAID
        </Link>
      </header>

      <div className="flex flex-1 flex-col gap-12 px-5 pt-8 md:flex-row md:gap-14 md:px-16 md:pt-12">
        <section className="min-w-0 flex-1">
          {pending ? (
            <>
              <p className="t-label" style={{ color: 'var(--accent)' }}>
                <span className="breathe">●</span>
                {'  '}READING WHAT YOU SAID
              </p>
              <Settling text={spoken.text} />
            </>
          ) : reading.failed && reading.denied ? (
            <>
              {/* Refused, not lost - so not "on us". Signed out, the way on is
                  signing in; out of reading, it is tomorrow, and a button to
                  read it again would only be refused again. */}
              <p className="t-label" style={{ color: 'var(--accent)' }}>
                {reading.denied === 'signed-out' ? 'NOT SIGNED IN' : 'TODAY’S READING IS USED UP'}
              </p>
              <h1 className="t-display rise mt-6">
                {reading.denied === 'signed-out' ? 'Sign in and we’ll read it.' : 'It comes back tomorrow.'}
              </h1>
              {reading.denied === 'signed-out' && (
                <Link href="/#get-in" className="btn btn-primary mt-9">
                  Sign in
                </Link>
              )}
            </>
          ) : reading.failed ? (
            <>
              <p className="t-label" style={{ color: 'var(--accent)' }}>
                WE COULDN&rsquo;T GET IT READ
              </p>
              <h1 className="t-display rise mt-6">That one is on us.</h1>
              <button type="button" onClick={reading.again} className="btn btn-primary mt-9">
                Read it again
              </button>
            </>
          ) : (
            <>
              <Asks
                asks={asks}
                fallback={firstLine(spoken.text)}
                onDrop={(a) => setGone((g) => [...g, a])}
              />
              {unread ? (
                <div className="mt-12 pt-5" style={{ borderTop: '1px solid var(--paper-rule)' }}>
                  <p className="t-label" style={{ color: 'var(--accent)' }}>
                    WE COULDN&rsquo;T READ THIS PROPERLY &mdash; THAT&rsquo;S ON US
                  </p>
                  <button type="button" onClick={reading.again} className="btn btn-secondary mt-4">
                    Read it again
                  </button>
                </div>
              ) : (
                <Wall wall={wall} onSayAgain={sayAgain} />
              )}
            </>
          )}
        </section>

        {!pending && !reading.failed && (rest.length > 0 || spoken.takenOut.length > 0) && (
          <aside
            className="w-full shrink-0 border-t pt-8 md:w-[380px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
            style={{ borderColor: 'var(--paper-rule)' }}
          >
            <Took notices={rest} removed={spoken.takenOut} onTakeOut={takeOut} />
          </aside>
        )}
      </div>

      <footer className="action-bar mt-10">
        <button type="button" onClick={() => sayAgain()} className="btn btn-secondary">
          Let me say it again
        </button>
        {unchecked ? (
          <button
            type="button"
            onClick={() => router.push('/verify?next=/understood')}
            className="btn btn-primary"
          >
            Do the checks first
          </button>
        ) : (
          <button type="button" onClick={post} className="btn btn-primary">
            Put it in the lobby
          </button>
        )}
      </footer>
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------ */

/**
 * What they are asking - the room's title. Several doubts are several lines, and
 * any one of them can come off the card. With no reading at all it is the start
 * of what they said, which is what the lobby would show anyway.
 */
function Asks({
  asks,
  fallback,
  onDrop,
}: {
  asks: string[];
  fallback: string;
  onDrop: (ask: string) => void;
}) {
  const lines = asks.length ? asks : fallback ? [fallback] : [];
  if (lines.length === 0) return null;
  const many = asks.length > 1;

  return (
    <div>
      <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
        {many ? `YOU’RE ASKING ${asks.length} THINGS` : 'WHAT YOU’RE ASKING'}
      </p>
      <ol className="mt-4 flex flex-col gap-4">
        {lines.map((line, i) => (
          <li key={line} className="rise flex items-baseline gap-4">
            {many && (
              <span className="t-label shrink-0" style={{ color: 'var(--accent)' }}>
                {i + 1}
              </span>
            )}
            <span
              className="t-head min-w-0 flex-1"
              style={{ lineHeight: 1.15, letterSpacing: '-0.03em', fontWeight: 700 }}
            >
              {line}
            </span>
            {many && (
              <button
                type="button"
                onClick={() => onDrop(line)}
                className="btn-quiet shrink-0"
                aria-label={`Take out: ${line}`}
              >
                TAKE OUT
              </button>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Where it seems to go wrong. A guess about a person, so it says so, and the way
 * to refuse it is a button the size of the one that posts.
 */
function Wall({ wall, onSayAgain }: { wall: Notice | null; onSayAgain: (instead?: string) => void }) {
  if (!wall) return null;

  const line = sentence(wall.text);
  const stress = wall.stress ?? STRESS[wall.text] ?? carries(line);
  const [before, after] = stress ? splitOnce(line, stress) : [line, null];

  return (
    <div className="mt-12 max-w-[44ch] pt-5" style={{ borderTop: '1px solid var(--paper-rule)' }}>
      <p className="t-label" style={{ color: wall.confident ? 'var(--on-paper-label)' : 'var(--accent)' }}>
        {wall.confident ? 'WHERE IT SEEMS TO GO WRONG' : 'WHERE IT SEEMS TO GO WRONG — A GUESS'}
      </p>
      <p className="t-lede mt-3" style={{ lineHeight: 1.3, letterSpacing: '-0.02em' }}>
        {before}
        {stress && <span style={{ color: 'var(--accent)' }}>{stress}</span>}
        {after}
      </p>
      <button type="button" onClick={() => onSayAgain(wall.text)} className="btn btn-secondary mt-6">
        That&rsquo;s not it
      </button>
    </div>
  );
}

/** Everything else we picked up, and everything we have been told to drop. */
function Took({
  notices,
  removed,
  onTakeOut,
}: {
  notices: Notice[];
  removed: string[];
  onTakeOut: (text: string) => void;
}) {
  return (
    <div>
      {notices.length > 0 && (
        <>
          <p className="t-label" style={{ color: 'var(--on-paper)' }}>
            ALSO PICKED UP
          </p>
          <ul className="mt-4 flex flex-col gap-6">
            {notices.map((n) => (
              <li key={n.text} className="settle">
                <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
                  {n.text}
                </p>
                <button
                  type="button"
                  onClick={() => onTakeOut(n.text)}
                  className="t-label cursor-pointer underline decoration-1 underline-offset-4"
                  style={{ color: 'var(--accent)' }}
                >
                  take it out
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Struck through rather than vanishing: a correction that leaves no
          trace asks somebody to trust that it landed. */}
      {removed.length > 0 && (
        <div className={notices.length > 0 ? 'mt-10 pt-4' : ''} style={notices.length > 0 ? { borderTop: '1px solid var(--paper-rule)' } : undefined}>
          <p className="t-label" style={{ color: 'var(--on-paper-faint)' }}>
            TAKEN OUT
          </p>
          <ul className="mt-2">
            {removed.map((text) => (
              <li
                key={text}
                className="t-label"
                style={{
                  color: 'var(--on-paper-faint)',
                  textDecoration: 'line-through',
                  textDecorationColor: 'var(--accent)',
                }}
              >
                {text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/**
 * The wait, as their own words arriving into their weight - never "One moment."
 * The stagger is animation-delay per word, not a timer. Entered at the 30px rung
 * so a long transcript does not push the screen off a laptop.
 */
const SETTLE_ENTERS_AT = 341;
const SETTLE_ENTERS_AT_SM = 641;
const SETTLE_WINDOW_MS = 2400;
const SETTLE_STEP_MAX_MS = 46;

/** The weights, on paper. The dark-ground set lives in `Saying`. */
const PAPER_WEIGHT: Record<Weight, string> = {
  drop: 'var(--on-paper-faint)',
  soft: 'var(--on-paper-label)',
  kept: 'var(--on-paper)',
  key: 'var(--accent)',
};

function Settling({ text }: { text: string }) {
  const wide = fit(Math.max(text.length, SETTLE_ENTERS_AT));
  const narrow = fit(Math.max(text.length, SETTLE_ENTERS_AT_SM));

  const laid = useMemo(() => {
    const tokens = weigh(text);
    const words = tokens.reduce((n, token) => (token.gap ? n : n + 1), 0);
    const step = Math.min(SETTLE_STEP_MAX_MS, SETTLE_WINDOW_MS / Math.max(words, 1));

    // A plain loop: the accumulator is the whole point, and React's compiler
    // will not have a local reassigned inside a callback.
    const out: { token: Token; delay: number }[] = [];
    let word = 0;
    let last = 0;
    for (const token of tokens) {
      if (!token.gap) {
        last = word * step;
        word += 1;
      }
      out.push({ token, delay: last });
    }
    return out;
  }, [text]);

  return (
    <p
      className="settling-line mt-8"
      style={
        {
          maxWidth: wide.maxWidth,
          lineHeight: wide.lineHeight,
          '--settling-size': wide.fontSize,
          '--settling-tracking': wide.letterSpacing,
          '--settling-size-sm': narrow.fontSize,
          '--settling-tracking-sm': narrow.letterSpacing,
        } as React.CSSProperties
      }
    >
      {laid.map(({ token, delay }, i) => (
        <span
          key={i}
          className="settling"
          style={{ color: PAPER_WEIGHT[token.weight], animationDelay: `${delay}ms` }}
        >
          {token.text}
        </span>
      ))}
    </p>
  );
}

/** Arrived with nothing - a refreshed tab, a bookmark. Not an error. */
function Nothing() {
  return (
    <main className="on-paper flex min-h-screen shrink-0 flex-col justify-between gap-16">
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
          NOTHING TO READ BACK
        </p>
      </header>

      <div className="px-5 md:px-16">
        <h1 className="t-display rise max-w-[16ch]">We have not heard you yet.</h1>
      </div>

      <div className="action-bar">
        <Link href="/speak" className="btn btn-primary">
          Start talking
        </Link>
      </div>
    </main>
  );
}

/** A margin is read in glances; a statement is read as a sentence, so it gets one. */
function sentence(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  const capped = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.?!]$/.test(capped) ? capped : `${capped}.`;
}

/** Where the vermilion goes when nobody said: the two words after the hedge. */
function carries(line: string): string | undefined {
  const tail = line
    .replace(/^(reads|sounds|looks) like\s+/i, '')
    .replace(/^(a|an|the)\s+/i, '');
  if (tail === line) return undefined;

  const words = tail.split(/\s+/).filter(Boolean);
  if (words.length < 2) return undefined;
  return words.slice(0, 2).join(' ').replace(/[.]+$/, '');
}

/** First occurrence only, so a stressed word that repeats is not accented twice. */
function splitOnce(text: string, needle: string): [string, string | null] {
  const at = text.indexOf(needle);
  if (at < 0) return [text, null];
  return [text.slice(0, at), text.slice(at + needle.length)];
}
