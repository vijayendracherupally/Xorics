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

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icons';
import { Settling } from '@/components/Settling';
import { firstLine } from '@/lib/asks';
import { named, wordCount, type Notice } from '@/lib/reading';
import { keep, useSpoken, type Spoken } from '@/lib/session';
import { useReading } from '@/lib/understand';
import { countSession, forgetText, note } from '@/lib/ledger';
import { update } from '@/lib/use-ledger';
import { useUser } from '@/lib/use-user';
import { useWaiting } from '@/components/Waiting';
import { mustCheck, useChecks } from '@/lib/checks';
import { briefHeld, briefKey, edited, stands, type Brief, type Part } from '@/lib/brief';
import { DOUBT_HELD } from '@/lib/moderation';
import { READING_OFF, useReadingOn } from '@/lib/answering';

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
  /** False only when no key is configured at all - the live site until they go in. */
  const readingOn = useReadingOn();
  /** They said they are fine with what it builds on. For this screen only. */
  const [fine, setFine] = useState(false);

  /** Asks they took out here. Not sent anywhere; they just do not go on the card. */
  const [gone, setGone] = useState<string[]>([]);

  /**
   * THE PROBLEM, AS THEIR PARTNER WILL READ IT (brief.ts, 19 September). Their
   * corrections are kept against the reading they corrected, so a fresh read
   * ("Read it again") starts clean instead of mixing two readings.
   */
  const [fixes, setFixes] = useState<{ for: string; brief: Brief | null } | null>(null);
  const [fixing, setFixing] = useState(false);
  const read = modelBrief(reading.source, reading.brief);
  const fixed = fixes !== null && fixes.for === briefKey(read);
  const brief = fixed ? fixes.brief : read;
  const fix = useCallback(
    (next: Brief | null) => setFixes({ for: briefKey(read), brief: next }),
    [read],
  );
  // What they wrote themselves goes to a stranger, so it passes the same
  // screens their doubt did on /speak.
  const held = brief && stands(brief) ? briefHeld(brief) : null;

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
    // Only a brief they let stand, and enough of one to be a problem.
    const going = brief && stands(brief) ? brief : null;
    keep({ ...spoken, notices: live, asks, brief: going ?? undefined });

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
    void waiting.post(spoken.text, live, asks, modelRead ? reading.file : null, going);
    router.push('/lobby');
  }, [spoken, live, asks, router, user, waiting, modelRead, reading.file, brief]);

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
              {read && (
                <ProblemBrief
                  brief={brief}
                  touched={fixed}
                  fixing={fixing}
                  held={held}
                  onFixing={setFixing}
                  onChange={fix}
                  onRestore={() => setFixes(null)}
                />
              )}
              {unread && readingOn === false ? (
                // Off, not failed: nothing was ever going to answer, so no
                // apology and no "read it again". The place stays visible.
                <div className="mt-12 pt-5" style={{ borderTop: '1px solid var(--paper-rule)' }}>
                  <p className="t-label" style={{ color: 'var(--accent)' }}>
                    {READING_OFF}
                  </p>
                  <p className="t-read mt-2 max-w-[52ch]" style={{ color: 'var(--on-paper-read)' }}>
                    When it is, your problem is said back here for you to check before anybody else
                    reads it.
                  </p>
                </div>
              ) : unread ? (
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
              {/* The reality check before a room (18 September): only when the
                  reading saw that something underneath is the real wall, and
                  said about the problem, never the person. */}
              {!unread && reading.leans?.gap && !fine && (
                <BuildsOn on={reading.leans.on} onFine={() => setFine(true)} />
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

      {/* Pinned since 19 September: the problem restated made this screen
          taller than one screen, and the way on is the point of it. */}
      <footer className="action-bar is-pinned mt-10">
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
        ) : held ? (
          // Their own edit carries something a stranger should not be handed.
          // The warning sits on the summary; the button says where to go.
          <button type="button" onClick={() => setFixing(true)} className="btn btn-primary">
            Fix the summary first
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

/** Only a model rebuilds a problem. The word list cannot, and never pretends to. */
function modelBrief(source: string, brief: Brief | null): Brief | null {
  return source === 'model' && brief ? brief : null;
}

/**
 * "Achha, so this is the problem." His words, 19 September: before anybody is
 * put in a room, say the problem back - so the person knows we understood it,
 * and so whoever sits with them "should really understand what exactly this
 * user is trying to say". Every part can be fixed in place, and the whole of it
 * can be left off; only what they let stand goes to anybody.
 */
function ProblemBrief({
  brief,
  touched,
  fixing,
  held,
  onFixing,
  onChange,
  onRestore,
}: {
  brief: Brief | null;
  /** They have changed it, or left it off. */
  touched: boolean;
  fixing: boolean;
  held: ReturnType<typeof briefHeld>;
  onFixing: (on: boolean) => void;
  onChange: (next: Brief | null) => void;
  onRestore: () => void;
}) {
  if (!brief) {
    return (
      <div className="mt-10 pt-5" style={{ borderTop: '1px solid var(--paper-rule)' }}>
        <p className="t-label" style={{ color: 'var(--on-paper-faint)' }}>
          PROBLEM SUMMARY LEFT OFF &mdash; YOUR PARTNER SEES YOUR WORDS
        </p>
        <button type="button" onClick={onRestore} className="btn-quiet">
          PUT IT BACK
        </button>
      </div>
    );
  }

  const set = (part: Part) => (text: string) => onChange(edited(brief, part, text));

  return (
    <div className="settle mt-10 max-w-[64ch] pt-5" style={{ borderTop: '1px solid var(--paper-rule)' }}>
      <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
        THE PROBLEM, AS YOUR PARTNER WILL READ IT
      </p>

      {fixing ? (
        <div className="mt-4 flex flex-col gap-5">
          <Field label="THE PROBLEM" value={brief.problem} onChange={set('problem')} autoFocus big />
          <Field label="TRIED" value={brief.tried} onChange={set('tried')} placeholder="What you already tried" />
          <Field label="STUCK AT" value={brief.stuck} onChange={set('stuck')} placeholder="Exactly where it breaks" />
        </div>
      ) : (
        <>
          <p className="t-read mt-3" style={{ color: 'var(--on-paper)', fontSize: 'var(--fs-lede)', lineHeight: 1.4 }}>
            {brief.problem}
          </p>
          <dl className="mt-5 flex flex-col gap-3">
            {brief.known && <Row label="LOOKS LIKE — A GUESS" text={brief.known} />}
            {brief.tried && <Row label="TRIED" text={brief.tried} />}
            {brief.stuck && <Row label="STUCK AT" text={brief.stuck} />}
          </dl>
          {/* What a partner would ask first, and they did not say. For them
              only - it never travels - and gone once they have edited. */}
          {!touched && brief.missing.length > 0 && (
            <p className="t-label mt-5" style={{ color: 'var(--accent)' }}>
              A PARTNER WILL WANT TO KNOW: {brief.missing.join(' · ').toUpperCase()}
            </p>
          )}
        </>
      )}

      {held && (
        <p className="t-label mt-4" style={{ color: 'var(--accent)' }}>
          {held === 'contact'
            ? DOUBT_HELD
            : held === 'mash'
              ? 'THAT DOESN’T READ AS WORDS YET.'
              : 'THAT WON’T GO TO A STRANGER. CHANGE THE WORDS.'}
        </p>
      )}

      <div className="actions mt-5">
        {fixing ? (
          <button type="button" onClick={() => onFixing(false)} className="btn btn-secondary">
            Done
          </button>
        ) : (
          <button type="button" onClick={() => onFixing(true)} className="btn btn-secondary">
            {!touched && brief.missing.length > 0 ? 'Add what’s missing' : 'Fix it'}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onFixing(false);
            onChange(null);
          }}
          className="btn-quiet"
        >
          LEAVE IT OFF
        </button>
      </div>
    </div>
  );
}

function Row({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex flex-col gap-0.5 md:flex-row md:gap-5">
      <dt className="t-label shrink-0 md:w-[13ch]" style={{ color: 'var(--on-paper-label)' }}>
        {label}
      </dt>
      <dd className="t-read" style={{ color: 'var(--on-paper-read)' }}>
        {text}
      </dd>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  autoFocus,
  big,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  big?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="t-label" style={{ color: 'var(--on-paper-label)' }}>
        {label}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        rows={Math.max(big ? 3 : 1, Math.ceil(value.length / 64))}
        className="rule-field t-read w-full resize-none bg-transparent pb-1.5 placeholder:text-[color:var(--on-paper-faint)]"
        style={{
          color: 'var(--on-paper)',
          caretColor: 'var(--accent)',
          borderBottom: '1px solid var(--accent)',
          lineHeight: 1.4,
        }}
      />
    </label>
  );
}

/**
 * What this doubt builds on, when the reading saw one of those as the real
 * wall. A proposal with a way to say no, like everything else on this screen:
 * "I'm fine with these" is as easy as the way in, and nothing is recorded
 * either way.
 */
function BuildsOn({ on, onFine }: { on: string[]; onFine: () => void }) {
  return (
    <div className="settle mt-12 pt-5" style={{ borderTop: '1px solid var(--paper-rule)' }}>
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        THIS ONE BUILDS ON
      </p>
      <p className="t-lede mt-2" style={{ fontWeight: 650 }}>
        {on.join(' · ')}
      </p>
      <p className="t-read mt-2 max-w-[52ch]">If any of these feels shaky, it may be worth starting there.</p>
      <div className="actions mt-5">
        <Link href={`/answer?mode=first&from=read&on=${encodeURIComponent(on.join('|'))}`} className="btn btn-secondary">
          What to learn first
        </Link>
        <button type="button" onClick={onFine} className="btn-quiet">
          I&rsquo;M FINE WITH THESE
        </button>
      </div>
    </div>
  );
}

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
