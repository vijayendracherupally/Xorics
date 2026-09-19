'use client';

import { DENIED } from '@/lib/api';
import { READING_OFF, useReadingOn } from '@/lib/answering';

/**
 * The ten minutes.
 *
 * Everywhere else the product reads what somebody chose to tell it. Here it
 * watches. That is the only first-hand evidence it can ever get, and it is also
 * the single most dangerous screen in the product - a machine narrating a person
 * to themselves, at length, with confidence, is exactly what this is built not
 * to be. Four things keep it honest and all four are visible on the screen.
 *
 * IT IS NEVER OFFERED WITHOUT EVIDENCE. The invite exists only when the record
 * already holds the same noticing from three separate occasions, and it puts
 * all three on the screen - the dates and their own sentences - before it asks
 * for anything at all. "You have hit the same wall three times" with nothing
 * under it is an assertion. With three of their own sentences under it, it is a
 * question somebody can answer.
 *
 * NOTHING IS SCORED. There is no mark, no percentage, no pass and no
 * leaderboard - there is nowhere in this product to put one. The clock runs so
 * the evidence can carry timestamps, not to hurry anybody, and the screen says
 * so where somebody will read it.
 *
 * WHAT WAS SEEN AND WHAT IT MIGHT MEAN ARE KEPT APART, VISIBLY. While they are
 * talking, the panel beside them is facts with times on them and says FACTS
 * ONLY in so many words. The interpretation happens once, at the end, as one
 * sentence, marked as a guess.
 *
 * SAYING NO DELETES THE THEORY. Not "we will weigh that" - the belief comes off
 * the record and we stop bringing it up. Every button says what it does.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { live, type Picked, type Wrap } from '@/lib/checkin';
import { complete, dismiss, useCheckin } from '@/lib/use-checkin';
import { fitBeside, MicNotes, Surface, useSaying } from '@/components/Saying';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import {
  PATTERN_TIMES,
  canShowEvidence,
  clock,
  holes,
  NOTHING_YET,
  pickProblem,
  settle,
  type Answer,
  type Marks,
  type Problem,
  type Seen,
} from '@/lib/assessment';
import { worthAsking } from '@/lib/assessment';
import { forget as forgetBelief, note, type Belief } from '@/lib/ledger';
import { update, useLedger } from '@/lib/use-ledger';
import { named } from '@/lib/reading';
import { useSpoken } from '@/lib/session';
import { useUser } from '@/lib/use-user';
import { askAbout, concludeAbout, stamp, wrapAbout, type Ending, type Verdict } from '@/lib/watching';

const never = () => () => {};

/** One query parameter, read without asking the page to suspend. */
function useQuery(name: string): string | null {
  const search = useSyncExternalStore(never, () => window.location.search, () => '');
  return useMemo(() => new URLSearchParams(search).get(name), [search, name]);
}

/** Past this the surface scrolls rather than pushing the panel off the page. */
const SURFACE_MAX = 'min(38vh, 340px)';

/**
 * How long the text must stop changing before we treat it as a turn.
 *
 * Long, on purpose. Somebody thinking out loud pauses constantly and a system
 * that jumped in at every gap would be the worst kind of company. Three and a
 * half seconds is roughly the point at which a pause has become a stop.
 */
const TURN_AFTER = 3_500;

/** Below this there is not enough new to be worth a turn. */
const TURN_MIN_CHARS = 14;

/**
 * How many turns may pass with nothing asked before we ask the next written
 * question ourselves.
 *
 * Two. Ten minutes is roughly ten turns and there are three or four questions
 * per problem, so this lands about where a person would put them. Interrupting
 * every pause would be the worst kind of company; never interrupting means the
 * one question that matters is never put.
 */
const ASK_EVERY = 2;

export default function AssessmentPage() {
  const { user, loading } = useUser();
  const { ledger, ready } = useLedger(user?.id ?? null);
  const { spoken } = useSpoken();
  const [now] = useState(() => Date.now());

  const theory = useMemo(() => worthAsking(ledger, now), [ledger, now]);

  // The seed is fixed for the visit, so the problem does not change under
  // somebody who is looking at it.
  const [seed] = useState(() => Date.now());
  const avoid = useMemo(() => named(spoken?.text ?? ''), [spoken]);
  const problem = useMemo(() => pickProblem(avoid, seed), [avoid, seed]);

  const [phase, setPhase] = useState<'invite' | 'talking' | 'done'>('invite');
  // An offer from the engine (checkin.ts) rather than a pattern on the record.
  const pickedId = useQuery('picked');

  if (loading || !ready) return <main className="min-h-screen" />;
  if (!user) return <SignedOut />;

  if (pickedId) return <PickedCheck userId={user.id} id={pickedId} sessions={ledger.sessions} />;

  if (phase === 'invite') {
    if (!theory || !canShowEvidence(theory)) return <NothingToAsk held={ledger.beliefs.length} />;
    return (
      <Invite
        theory={theory}
        onStart={() => setPhase('talking')}
        onDrop={() => {
          update(user.id, (l) => forgetBelief(l, theory.id));
        }}
      />
    );
  }

  return (
    <Watched
      problem={problem}
      theory={theory}
      userId={user.id}
      sessions={ledger.sessions}
      done={phase === 'done'}
      onDone={() => setPhase('done')}
    />
  );
}

/* ---- the invite --------------------------------------------------------- */

/**
 * What we noticed, and everything it is built on, before we ask for anything.
 *
 * The evidence panel is the whole reason this screen is allowed to exist. It is
 * three dates and three sentences the person actually said, and it is what turns
 * "we think there is a pattern" from a claim into something they can check line
 * by line and disagree with. Refusing it here, without doing anything at all,
 * is a first-class action and sits at the same weight as agreeing.
 */
function Invite({
  theory,
  onStart,
  onDrop,
}: {
  theory: Belief;
  onStart: () => void;
  onDrop: () => void;
}) {
  const quotes = [...(theory.said ?? [])].reverse();

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">
          SOMETHING WE NOTICED
          {'  /  '}
          <span style={{ color: 'var(--accent)' }}>THIS IS NOT A TEST</span>
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          WE WILL NOT ASK AGAIN THIS WEEK
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-12 px-5 pt-12 md:flex-row md:gap-14 md:px-16">
        <section className="min-w-0 flex-1">
          {/*
            NOT "You have hit the same thing four times."
            That was a verdict at 76px, on the screen that exists precisely
            because we are not sure. The count is real and stays - what changes
            is that the sentence is about what we saw, not about who they are.
            Same fix `/understood` already made when the artboard asked for
            "You can write it. You can't say why it works."
          */}
          <h1 className="t-display max-w-[16ch]">
            The same thing has come up {word(theory.times)} times.
          </h1>
          <p className="t-read mt-8 max-w-[46ch]">
            {quotes.length} different {quotes.length === 1 ? 'occasion' : 'occasions'}, and each
            time the sentence it came out of was about the same thing.
          </p>
          <p className="t-read mt-6 max-w-[46ch]" style={{ color: 'var(--on-ink)' }}>
            {sentence(theory.text)}
          </p>

          <div className="mt-10 max-w-[52ch]">
            <p className="t-label">WHAT WE ARE ASKING FOR</p>
            <p
              className="mt-3 t-head"
              style={{ lineHeight: 1.14, letterSpacing: '-0.03em', fontWeight: 700 }}
            >
              Ten minutes. Talking, not typing.
            </p>
            <p className="t-read mt-4">
              One problem you have not seen. You think out loud, we ask a few things back. No code
              to run, no timer, and nothing that goes on a scoreboard &mdash; there is not one.
            </p>
          </div>

          <div className="mt-9 flex flex-col gap-5 md:flex-row md:gap-12">
            <p className="t-label max-w-[34ch]">
              IF WE ARE RIGHT
              <br />
              <span style={{ color: 'var(--on-ink-faint)' }}>
                every future match is chosen against the real thing, not the problem name
              </span>
            </p>
            <p className="t-label max-w-[34ch]">
              IF WE ARE WRONG
              <br />
              <span style={{ color: 'var(--on-ink-faint)' }}>
                we delete the theory and stop bringing it up
              </span>
            </p>
          </div>
        </section>

        {/* The evidence. Without this the headline is an assertion, and an
            assertion about somebody from a keyhole view of their week. */}
        <aside
          className="w-full shrink-0 border-t pt-9 md:w-[452px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
          style={{ borderColor: 'var(--ink-rule)' }}
        >
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            THE EVIDENCE, IN YOUR OWN WORDS
          </p>
          <ul className="mt-5 flex flex-col">
            {quotes.map((q) => (
              <li key={`${q.at}-${q.text}`} className="rule-top py-4">
                <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                  {day(q.at)}
                  {q.about && `  ·  ${q.about}`}
                </p>
                {/* The reading size. This is the evidence the headline rests
                    on, and it was set smaller than the headline's own claim. */}
                <p className="t-read mt-1.5" style={{ lineHeight: 1.4, color: 'var(--on-ink)' }}>
                  &ldquo;{q.text}&rdquo;
                </p>
              </li>
            ))}
          </ul>

          <p className="t-label mt-7 max-w-[54ch]" style={{ color: 'var(--on-ink-label)' }}>
            THAT MIGHT BE {word(quotes.length).toUpperCase()} COINCIDENCES ON{' '}
            {word(quotes.length).toUpperCase()} UNRELATED PROBLEMS.
          </p>
        </aside>
      </div>

      {/* Pinned. The invite is 905px, so all three answers - including both ways
          of saying no - were clipped at the bottom of a 1440x900 laptop. */}
      <footer className="action-bar is-pinned mt-12">
        <Link href="/record" className="btn-quiet action-note">
          NOT NOW
        </Link>

        {/* Saying we have it wrong, without doing anything, is a real answer and
            it deletes the theory outright. It was the faintest thing in this
            footer once - fainter than NOT NOW, which does nothing at all - and
            on the screen whose fourth rule is that saying no deletes the theory,
            the refusal is a real button at the same size as agreeing. */}
        <Link href="/record" onClick={onDrop} className="btn btn-secondary">
          You have this wrong &mdash; drop it
        </Link>

        <button type="button" onClick={onStart} className="btn btn-primary">
          Alright, let&rsquo;s find out
        </button>
      </footer>
    </main>
  );
}

/* ---- the ten minutes ---------------------------------------------------- */

function Watched({
  problem,
  theory,
  picked = null,
  userId,
  sessions,
  done,
  onDone,
}: {
  problem: Problem;
  theory: Belief | null;
  /** Set for a problem the engine wrote: it ends on what they learned, not a guess. */
  picked?: Picked | null;
  userId: string;
  sessions: number;
  done: boolean;
  onDone: () => void;
}) {
  const saying = useSaying();
  const { text, speech, focus } = saying;

  const [began] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(0);
  const [turns, setTurns] = useState<{ mine: boolean; text: string }[]>([]);
  const [seen, setSeen] = useState<Seen[]>([]);
  const [marks, setMarks] = useState<Marks>(NOTHING_YET);
  const [asked, setAsked] = useState<string[]>([]);
  const [lastAsk, setLastAsk] = useState('');
  const [worthSaying, setWorthSaying] = useState('');
  const [watching, setWatching] = useState(true);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [concluding, setConcluding] = useState(false);
  const written = useMemo(
    () => (picked ? { statement: picked.statement, crux: picked.crux, ask: picked.ask } : undefined),
    [picked],
  );

  /** How much of the text has already gone off as a turn. */
  const sentUpTo = useRef(0);
  /** Guards against two turns in flight at once, which would double-count. */
  const busy = useRef(false);
  /**
   * Turns since anything was asked, starting past the threshold so the first
   * question lands as soon as they have said something.
   *
   * The questions written for each problem are a FLOOR, not a fallback. Told
   * that silence is the default, the model is right to keep quiet almost always
   * - and the consequence, watched for real, was that the one question the whole
   * exercise turns on ("what does the number you are storing actually mean?")
   * never got asked at all. So it gets asked in order when nothing better has
   * come up, which is also what makes STILL TO ASK an honest promise rather than
   * a list of things that might happen. It is why the ten minutes still works
   * with no model at all.
   */
  const sinceAsk = useRef(ASK_EVERY);

  const still = problem.ask.filter((a) => !asked.includes(a));

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setSeconds(Math.round((Date.now() - began) / 1000)), 1000);
    return () => clearInterval(id);
  }, [began, done]);

  /**
   * A turn happens when somebody stops, not when they pause.
   *
   * Everything asked of the model is captured here rather than read when the
   * answer lands, so a reply always belongs to the turn it was asked about even
   * if they have carried on talking in the meantime.
   */
  useEffect(() => {
    if (done) return;
    const fresh = text.slice(sentUpTo.current).trim();
    if (fresh.length < TURN_MIN_CHARS) return;

    const timer = setTimeout(() => {
      if (busy.current) return;
      busy.current = true;
      sentUpTo.current = text.length;

      const at = Math.round((Date.now() - began) / 1000);
      // The turn is built here, not inside the state updater. React runs
      // updaters twice in development to catch impure ones, and a fetch inside
      // one is exactly what that check is for - it fired two turns for every
      // pause, which double-counted everything the panel showed.
      const all = [...turns, { mine: false, text: fresh }];
      setTurns(all);

      void askAbout({
        problem: problem.id,
        picked: written,
        ask: problem.ask.filter((a) => !asked.includes(a)),
        turns: all,
        marks,
        at,
      })
        .then((turn) => {
          setWatching(turn.watched);
          if (turn.seen.length) setSeen((s) => [...s, ...stamp(turn.seen, at)]);
          setMarks((m) => settle(m, turn.marks));
          setWorthSaying(turn.now);

          // Whatever it wanted to ask, or the next one written for this problem
          // once enough has gone by without anything being put to them.
          sinceAsk.current += 1;
          const ours = problem.ask.find((a) => !asked.includes(a)) ?? '';
          const question = turn.ask || (sinceAsk.current >= ASK_EVERY ? ours : '');
          if (!question) return;

          sinceAsk.current = 0;
          setLastAsk(question);
          setAsked((a) => (a.includes(question) ? a : [...a, question]));
          setTurns((t) => [...t, { mine: true, text: question }]);
        })
        .finally(() => {
          busy.current = false;
        });
    }, TURN_AFTER);

    return () => clearTimeout(timer);
    // `turns` is here so a turn is built on the real conversation. It changing
    // re-runs this, which is harmless: `fresh` is empty by then and it returns.
  }, [text, done, began, problem, written, asked, marks, turns]);

  const listen = useCallback(() => {
    speech.start();
    focus();
  }, [speech, focus]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (speech.listening) speech.stop();
      else listen();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [speech, listen]);

  /**
   * Ask what the ten minutes meant.
   *
   * Split out from `finish` so the result screen can ask AGAIN. A conclude that
   * fell over used to be the end of it: the screen said "we watched, and we
   * still do not know", which is a real answer to give somebody but not the
   * true one when the request never came back, and there was no way to try.
   */
  const conclude = useCallback(
    (all: { mine: boolean; text: string }[]) => {
      setConcluding(true);
      void concludeAbout({
        problem: problem.id,
        theory: theory?.text ?? '',
        seen,
        turns: all,
        clockOf: clock,
      })
        .then(setVerdict)
        .finally(() => setConcluding(false));
    },
    [problem, theory, seen],
  );

  /** Everything said, including whatever had not been sent when they stopped. */
  const everything = useCallback(() => {
    // Stopping must not throw away the last thing somebody said, which is
    // often the most useful thing.
    const tail = text.slice(sentUpTo.current).trim();
    return tail ? [...turns, { mine: false, text: tail }] : turns;
  }, [text, turns]);

  /** How a picked check ends: what they did well, and what to take away. */
  const wrapUp = useCallback(
    (all: { mine: boolean; text: string }[]) => {
      if (!written) return;
      setConcluding(true);
      void wrapAbout({ picked: written, seen, turns: all, clockOf: clock })
        .then(setEnding)
        .finally(() => setConcluding(false));
    },
    [written, seen],
  );

  const finish = useCallback(() => {
    speech.stop();
    onDone();
    if (picked) wrapUp(everything());
    else conclude(everything());
  }, [speech, onDone, picked, wrapUp, conclude, everything]);

  if (done && picked) {
    return (
      <PickedResult
        picked={picked}
        seconds={seconds}
        ending={ending}
        thinking={concluding}
        onAgain={() => wrapUp(everything())}
        userId={userId}
      />
    );
  }

  if (done) {
    return (
      <Result
        problem={problem}
        theory={theory}
        seen={seen}
        seconds={seconds}
        sessions={sessions}
        verdict={verdict}
        thinking={concluding}
        onAgain={() => conclude(everything())}
        userId={userId}
      />
    );
  }

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">
          <span
            className={speech.listening ? 'breathe' : ''}
            style={{ color: speech.listening ? 'var(--accent)' : 'var(--on-ink-drop)' }}
          >
            ●
          </span>
          {'  '}TALKING IT THROUGH{'  /  '}
          {clock(seconds)}
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          NO SCORE{'  /  '}STOP WHENEVER YOU LIKE{'  /  '}NOTHING IS RECORDED
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-12 px-5 pt-11 md:flex-row md:gap-14 md:px-16">
        <section className="min-w-0 flex-1">
          <p className="t-label">THE PROBLEM</p>
          <p className="t-read mt-3 max-w-[52ch]" style={{ color: 'var(--on-ink)' }}>
            {problem.statement}
          </p>

          {lastAsk && (
            <div className="settle mt-9">
              <p className="t-label" style={{ color: 'var(--accent)' }}>
                WE JUST ASKED
              </p>
              <p
                className="mt-2 max-w-[38ch] t-lede"
                style={{ lineHeight: 1.24, letterSpacing: '-0.024em' }}
              >
                {lastAsk}
              </p>
            </div>
          )}

          <div className="mt-9">
            <Surface
              saying={saying}
              label="Thinking out loud"
              placeholder={[
                'Press the microphone and start talking through it.',
                'Go on. Say whatever is going through your head.',
              ]}
              maxHeight={SURFACE_MAX}
              type={fitBeside(text.length + speech.interim.length)}
            />
          </div>

          <MicNotes speech={speech} />

          <p className="t-label mt-8 max-w-[66ch]" style={{ color: 'var(--on-ink-label)' }}>
            THINKING OUT LOUD COUNTS, ESPECIALLY THE FALSE STARTS.
          </p>
        </section>

        <aside
          className="w-full shrink-0 border-t pt-9 md:w-[452px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
          style={{ borderColor: 'var(--ink-rule)' }}
        >
          <Notebook marks={marks} watching={watching} said={turns.length > 0} />

          {/* Not for a problem written for them: those questions lead to the
              idea, and reading them ahead would do the thinking for them. */}
          {!picked && still.length > 0 && (
            <div className="mt-9">
              <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                STILL TO ASK
              </p>
              <ul className="mt-2 flex flex-col gap-1">
                {still.slice(0, 3).map((q) => (
                  <li key={q} className="t-label" style={{ color: 'var(--on-ink-drop)' }}>
                    {q}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {worthSaying && (
        <div className="on-paper settle mt-12 px-5 py-7 md:px-16">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            ONE THING WORTH SAYING NOW
          </p>
          <p
            className="mt-2 max-w-[30ch] t-head"
            style={{ lineHeight: 1.12, letterSpacing: '-0.03em', fontWeight: 700 }}
          >
            {worthSaying}
          </p>
        </div>
      )}

      <div aria-hidden className="h-10 shrink-0" />
      <Dock
        listening={speech.listening}
        supported={speech.supported}
        onMic={speech.listening ? speech.stop : listen}
        left={
          <Link href={picked ? '/home' : '/record'} className="btn-quiet">
            {picked ? 'STOP HERE' : 'KEEP NONE OF IT'}
          </Link>
        }
        right={
          <button type="button" onClick={finish} disabled={turns.length === 0} className="btn btn-primary">
            {picked ? 'That’s my answer' : 'What did you see?'}
            <Icon name="arrow" size={18} />
          </button>
        }
      />
    </main>
  );
}

/**
 * The notebook, while it is happening.
 *
 * Five slots, the same five every time, because a list that changes shape as it
 * goes is a machine improvising at somebody. It says FACTS ONLY out loud, and it
 * says when it is not watching at all - a panel that looked like it was taking
 * notes and was not would be the single most dishonest thing in the product.
 */
function Notebook({
  marks,
  watching,
  said,
}: {
  marks: Marks;
  watching: boolean;
  said: boolean;
}) {
  const rows: [string, string][] = [
    ['Time before the first idea', marks.firstIdea === null ? '—' : `${marks.firstIdea}s`],
    ['Reached for', marks.reached ? marks.reached.toUpperCase() : '—'],
    ['Named what it stores', marks.named === null ? 'NOT YET' : `YES, ${clock(marks.named)}`],
    ['Caught an error unprompted', marks.caught === null ? 'NO' : `YES, ${clock(marks.caught)}`],
    [
      'Asked to be told the answer',
      marks.askedForAnswer === null ? 'NO' : `YES, ${clock(marks.askedForAnswer)}`,
    ],
  ];

  return (
    <div>
      <p className="t-label" style={{ color: 'var(--on-ink)' }}>
        WHAT WE ARE WRITING DOWN
      </p>
      <p className="t-label mt-2 max-w-[52ch]" style={{ color: 'var(--on-ink-faint)' }}>
        FACTS ONLY. THE JUDGEMENT COMES AT THE END, ONCE.
      </p>

      {said && !watching && (
        <p className="t-label mt-4 max-w-[52ch]" style={{ color: 'var(--accent)' }}>
          NOTHING IS READING THIS RIGHT NOW.
        </p>
      )}

      <div className="mt-5">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="rule-top flex items-baseline justify-between gap-6 py-3.5"
          >
            <span style={{ fontSize: 'var(--fs-read)', lineHeight: 1.3, color: 'var(--on-ink-read)' }}>
              {label}
            </span>
            <span
              className="t-label shrink-0"
              style={{ color: value === '—' || value === 'NOT YET' || value === 'NO' ? 'var(--on-ink-drop)' : 'var(--accent)' }}
            >
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---- what came of it ---------------------------------------------------- */

/**
 * The result: everything that was seen on one side, one guess on the other.
 *
 * The two columns are the whole design of this screen. The left is facts with
 * times and says so; the right is one sentence and says it is a guess. Somebody
 * can check every step of the right against the left, which is the only reason
 * the product is allowed to say anything at all here.
 */
function Result({
  problem,
  theory,
  seen,
  seconds,
  sessions,
  verdict,
  thinking,
  onAgain,
  userId,
}: {
  problem: Problem;
  theory: Belief | null;
  seen: Seen[];
  seconds: number;
  sessions: number;
  verdict: Verdict | null;
  thinking: boolean;
  /** Ask again after a conclude that never came back. */
  onAgain: () => void;
  userId: string;
}) {
  const readingOn = useReadingOn();
  const [answered, setAnswered] = useState<Answer | null>(null);
  const [at] = useState(() => Date.now());

  const answer = useCallback(
    (which: Answer) => {
      setAnswered(which);
      update(userId, (l) => {
        // No means gone. The theory this was arranged to test comes off the
        // record and is not brought up again, which is what the invite promised.
        if (which === 'no') return theory ? forgetBelief(l, theory.id) : l;
        if (!verdict?.guess) return l;

        const written = note(
          l,
          {
            text: verdict.guess,
            source: 'agreed',
            // Ten minutes of watching is the best evidence this product can
            // get and it is still ten minutes. It goes on as a guess.
            confident: false,
            quote: verdict.quote
              ? { text: verdict.quote, at, about: problem.name }
              : undefined,
          },
          at,
        );
        // Partly means the older line was not right either. The better-evidenced
        // sentence replaces it rather than sitting next to it.
        return which === 'partly' && theory ? forgetBelief(written, theory.id) : written;
      });
    },
    [userId, theory, verdict, at, problem],
  );

  const [before, after] = verdict?.stress
    ? splitOnce(verdict.guess, verdict.stress)
    : [verdict?.guess ?? '', null];

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">
          {clock(seconds)}
          {'  /  '}
          {problem.name.toUpperCase()}
          {'  /  '}
          <span style={{ color: 'var(--on-ink-faint)' }}>NOTHING RECORDED</span>
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          {sessions <= 1
            ? 'FIRST TIME WE HAVE WATCHED YOU DIRECTLY'
            : 'THE ONLY TIME WE SEE ANY OF THIS FIRST HAND'}
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-12 px-5 pt-12 md:flex-row md:gap-14 md:px-16">
        <section className="min-w-0 flex-1">
          <h1 className="t-display">What we actually saw.</h1>
          <p className="t-label mt-4 max-w-[62ch]" style={{ color: 'var(--on-ink-label)' }}>
            NO INTERPRETATION IN THIS COLUMN.
          </p>

          {seen.length === 0 ? (
            <p className="t-read mt-9 max-w-[46ch]">
              Nothing got written down. Either the reading was unreachable while you were talking,
              or there was not enough said for anything to be worth noting &mdash; and in both
              cases there is nothing here to build a conclusion on, so we are not going to build
              one.
            </p>
          ) : (
            <ul className="mt-8 flex flex-col">
              {seen.map((s, i) => (
                <li key={`${s.at}-${i}`} className="rule-top flex gap-6 py-4 md:gap-9">
                  <span
                    className="t-label shrink-0"
                    style={{ color: 'var(--on-ink-faint)', minWidth: '4ch' }}
                  >
                    {clock(s.at)}
                  </span>
                  <span style={{ fontSize: 'var(--fs-read)', lineHeight: 1.45, color: 'var(--on-ink-read)' }}>
                    {s.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside
          className="w-full shrink-0 border-t pt-9 md:w-[500px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
          style={{ borderColor: 'var(--ink-rule)' }}
        >
          {thinking ? (
            <>
              {/*
                "One moment." USED TO SIT HERE at head size, and it is the same
                sentence `/understood` was carrying before it was cut: the
                product buying time with a word, set large, on the screen whose
                whole argument is that a claim is never bigger than its
                evidence. What somebody is anxious about in these seconds is
                whether the ten minutes counted for anything, so the answer is
                what it is going back through - which is a fact, and is already
                listed beside it.
              */}
              <p className="t-label" style={{ color: 'var(--accent)' }}>
                <span className="breathe">●</span>
                {'  '}GOING BACK THROUGH IT
              </p>
              <p className="t-label mt-3" style={{ color: 'var(--on-ink-faint)' }}>
                {seen.length > 0
                  ? `${seen.length} THING${seen.length === 1 ? '' : 'S'}, OVER ${clock(seconds)}`
                  : `OVER ${clock(seconds)}`}
              </p>
            </>
          ) : verdict?.failed ? (
            <>
              {/*
                OUR REQUEST, NOT THEIR TEN MINUTES. The branch below is an
                honest answer when something read this and reached nothing, and
                a lie when the call never came back - so the two are told apart
                and this one is ours to own, in the same words the intake uses.
              */}
              <p className="t-label" style={{ color: 'var(--accent)' }}>
                {verdict.denied ? DENIED[verdict.denied] : readingOn === false ? READING_OFF : 'THAT ONE IS ON US'}
              </p>
              <p className="t-statement mt-4 max-w-[24ch] t-head">
                We did not get back through it.
              </p>
              <p className="t-read mt-6 max-w-[44ch]">
                Nothing has gone on your record, and none of what we saw is lost.
              </p>
              <button type="button" onClick={onAgain} className="btn btn-secondary mt-8">
                Go through it again
              </button>
            </>
          ) : !verdict?.guess ? (
            <>
              <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
                AND WHAT WE MAKE OF IT
              </p>
              <p className="t-statement mt-4 max-w-[24ch] t-head">
                We watched, and we still do not know.
              </p>
              <p className="t-read mt-6 max-w-[44ch]">
                That is a real answer and it is the one we have. Nothing goes on your record from
                this, and the thing we came in thinking is still only what we came in thinking.
              </p>
              <Link href="/record" className="btn btn-secondary mt-8">
                Back to my record
              </Link>
            </>
          ) : answered ? (
            <Answered which={answered} theory={theory} />
          ) : (
            <>
              <p className="t-label" style={{ color: 'var(--accent)' }}>
                ONE THING WE THINK THIS MEANS &mdash; AND IT IS A GUESS
              </p>
              <h2 className="rise t-head mt-4" style={{ fontWeight: 700 }}>
                {before}
                {verdict.stress && <span style={{ color: 'var(--accent)' }}>{verdict.stress}</span>}
                {after}
              </h2>
              <p className="t-read mt-6 max-w-[46ch]">{verdict.because}</p>
              <p className="t-label mt-6 max-w-[54ch]" style={{ color: 'var(--on-ink-faint)' }}>
                BUILT FROM THESE {clock(seconds)} AND{' '}
                {theory ? `${theory.times} EARLIER OCCASIONS` : 'NOTHING ELSE'}. NOTHING ELSE.
              </p>

              {/* Three real answers, and every one of them says what it does.
                  A refusal that does not visibly change anything is decoration. */}
              <div className="mt-9 flex flex-col gap-4">
                <Choice
                  label="Yes, that’s it"
                  sub="GOES ON YOUR RECORD AS A GUESS. YOU CAN DELETE IT THERE AT ANY POINT."
                  primary
                  onClick={() => answer('yes')}
                />
                <Choice
                  label="Partly"
                  sub="THAT GOES ON, AND THE OLDER GUESS IT REPLACES COMES OFF."
                  onClick={() => answer('partly')}
                />
                <Choice
                  label="No, that is not it"
                  sub="NOTHING GOES ON, AND THE THEORY WE WERE TESTING IS DELETED."
                  onClick={() => answer('no')}
                />
              </div>
            </>
          )}
        </aside>
      </div>

      <Holes sessions={sessions} />
    </main>
  );
}

function Choice({
  label,
  sub,
  primary,
  onClick,
}: {
  label: string;
  sub: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer px-5 py-4 text-left"
      style={{
        background: primary ? 'var(--accent)' : 'var(--ink-raised)',
        color: primary ? 'var(--on-accent)' : 'var(--on-ink)'
      }}
    >
      <span className="t-act block" style={{ fontWeight: primary ? 700 : 600 }}>
        {label}
      </span>
      <span
        className="t-label mt-1 block"
        style={{ color: primary ? 'var(--accent-quiet)' : 'var(--on-ink-faint)' }}
      >
        {sub}
      </span>
    </button>
  );
}

function Answered({ which, theory }: { which: Answer; theory: Belief | null }) {
  return (
    <div className="settle">
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        {which === 'no' ? 'DELETED' : 'ON YOUR RECORD'}
      </p>
      <p className="t-statement mt-4 max-w-[26ch] t-head">
        {which === 'yes'
          ? 'Right. That is what we will look for people against.'
          : which === 'partly'
            ? 'Noted, and the older one is gone.'
            : 'Gone, and we will not bring it up again.'}
      </p>
      <p className="t-read mt-6 max-w-[44ch]">
        {which === 'no'
          ? theory
            ? 'The theory we came in with has come off your record entirely. Being wrong about somebody is the one failure that matters here, so it is deleted rather than kept quietly and weighted down.'
            : 'Nothing has gone on your record.'
          : 'We will stop matching you on problem names and start looking for people who get stuck in the same place. You can delete it on your record at any point, and it fades on its own if nothing else points at it.'}
      </p>
      <Link href="/record" className="btn btn-secondary mt-8">
        See my record
      </Link>
    </div>
  );
}

/**
 * What ten minutes cannot tell anybody.
 *
 * On paper, because it is the system speaking, and at a size somebody will
 * actually read. A screen that lists what it now believes and stops reads as
 * complete, and this one is emphatically not.
 */
function Holes({ sessions }: { sessions: number }) {
  return (
    <div className="on-paper mt-12 px-5 py-8 md:px-16">
      <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
        AND WHAT THIS DOES NOT TELL US
      </p>
      <div className="mt-5 flex flex-col gap-5 md:flex-row md:gap-12">
        {holes(sessions).map((h) => (
          <div key={h.text} className="flex-1">
            <p style={{ fontSize: 'var(--fs-read)', lineHeight: 1.35, letterSpacing: '-0.012em', fontWeight: 500 }}>
              {h.text}
            </p>
            <p className="t-label mt-1.5" style={{ color: 'var(--on-paper-label)' }}>
              {h.why}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---- a check the engine picked (19 September) --------------------------- */

/**
 * The same ten minutes, for a problem the engine wrote for this person
 * (checkin.ts). His rules for it: the timing is the engine's, the problem is
 * personal, and they must come away having LEARNED something - so it starts
 * with why this one, not with evidence, and it ends on what they did well and
 * the idea underneath, not on a guess to be tested.
 */
function PickedCheck({ userId, id, sessions }: { userId: string; id: string; sessions: number }) {
  const router = useRouter();
  const checkin = useCheckin(userId);
  const [now] = useState(() => Date.now());
  const [phase, setPhase] = useState<'intro' | 'talking' | 'done'>('intro');
  // Held once started, so finishing - which takes the offer off the store -
  // never pulls the problem out from under the ending.
  const [held, setHeld] = useState<Picked | null>(null);

  if (checkin === null) return <main className="min-h-screen" />;
  const offer = live(checkin, now);
  const picked = held ?? (offer && offer.id === id ? offer : null);
  if (!picked) return <NoLongerOffered />;

  if (phase === 'intro') {
    return (
      <PickedIntro
        picked={picked}
        onStart={() => {
          setHeld(picked);
          setPhase('talking');
        }}
        onNotNow={() => {
          dismiss(userId);
          router.push('/home');
        }}
      />
    );
  }

  return (
    <Watched
      problem={{ id: picked.id, name: picked.name, statement: picked.statement, crux: picked.crux, ask: picked.ask }}
      theory={null}
      picked={picked}
      userId={userId}
      sessions={sessions}
      done={phase === 'done'}
      onDone={() => {
        // The quiet days start the moment they finish, whatever the ending says.
        complete(userId, picked.idea);
        setPhase('done');
      }}
    />
  );
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function PickedIntro({
  picked,
  onStart,
  onNotNow,
}: {
  picked: Picked;
  onStart: () => void;
  onNotNow: () => void;
}) {
  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">
          PICKED FOR YOU{'  /  '}
          <span style={{ color: 'var(--accent)' }}>NOT A TEST</span>
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          NO CODE{'  /  '}NO MARKS{'  /  '}STOP WHENEVER YOU LIKE
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-12 px-5 pt-12 md:flex-row md:gap-14 md:px-16">
        <section className="min-w-0 flex-1">
          {picked.hook && <p className="t-read max-w-[46ch]">{picked.hook}</p>}
          <h1 className="t-display mt-4 max-w-[16ch]">{capital(picked.name)}.</h1>
          <p className="t-label mt-10">THE PROBLEM</p>
          <p className="t-lede mt-3 max-w-[40ch]" style={{ color: 'var(--on-ink)', lineHeight: 1.35 }}>
            {picked.statement}
          </p>
        </section>

        <aside
          className="w-full shrink-0 border-t pt-9 md:w-[452px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
          style={{ borderColor: 'var(--ink-rule)' }}
        >
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            HOW IT GOES
          </p>
          <ol className="mt-5 flex flex-col">
            {[
              ['Talk it through, out loud.', 'False starts count. Thinking aloud is the point.'],
              ['A few questions come back.', 'Only when they help you think, never to mark you.'],
              ['You leave with the idea.', 'What you did well, one thing to try, and how this one is usually cracked.'],
            ].map(([head, sub], i) => (
              <li key={head} className="rule-top flex gap-5 py-4">
                <span className="t-label shrink-0" style={{ color: 'var(--accent)' }}>
                  0{i + 1}
                </span>
                <span>
                  <span className="block" style={{ fontSize: 'var(--fs-read)', fontWeight: 600, color: 'var(--on-ink)' }}>
                    {head}
                  </span>
                  <span className="t-label mt-1 block" style={{ color: 'var(--on-ink-label)' }}>
                    {sub}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </div>

      <footer className="action-bar is-pinned mt-12">
        <button type="button" onClick={onNotNow} className="btn-quiet action-note">
          NOT NOW
        </button>
        <button type="button" onClick={onStart} className="btn btn-primary">
          Let&rsquo;s go
          <Icon name="arrow" size={18} />
        </button>
      </footer>
    </main>
  );
}

/**
 * How a picked check ends. What they did well, with their own words under it;
 * one thing to try next; then, on paper because the system is teaching, the
 * idea underneath and how this one is usually cracked - a step at a time, so
 * somebody can stop the moment it clicks. And one line for their record, only
 * if they keep it.
 */
function PickedResult({
  picked,
  seconds,
  ending,
  thinking,
  onAgain,
  userId,
}: {
  picked: Picked;
  seconds: number;
  ending: Ending | null;
  thinking: boolean;
  onAgain: () => void;
  userId: string;
}) {
  const readingOn = useReadingOn();
  const wrap = ending?.wrap ?? null;

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">
          {clock(seconds)}
          {'  /  '}
          {picked.name.toUpperCase()}
        </p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          NOTHING YOU SAID WAS RECORDED
        </p>
      </header>

      {thinking || !ending ? (
        <div className="px-5 pt-12 md:px-16">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            <span className="breathe">●</span>
            {'  '}GOING BACK THROUGH IT
          </p>
          <p className="t-label mt-3" style={{ color: 'var(--on-ink-faint)' }}>
            {clock(seconds)} OF YOU THINKING OUT LOUD
          </p>
        </div>
      ) : !wrap ? (
        <div className="px-5 pt-12 md:px-16">
          <p className="t-label" style={{ color: 'var(--accent)' }}>
            {ending.denied ? DENIED[ending.denied] : readingOn === false ? READING_OFF : 'THAT ONE IS ON US'}
          </p>
          <p className="t-head mt-4 max-w-[24ch]">We did not get back through it.</p>
          <p className="t-read mt-6 max-w-[44ch]">None of what you said is lost.</p>
          <button type="button" onClick={onAgain} className="btn btn-secondary mt-8">
            Go through it again
          </button>
        </div>
      ) : (
        <Learned wrap={wrap} userId={userId} picked={picked} />
      )}

      <div className="action-bar mt-auto pt-12">
        <Link href="/home" className="btn btn-primary">
          Back home
        </Link>
      </div>
    </main>
  );
}

function Learned({ wrap, userId, picked }: { wrap: Wrap; userId: string; picked: Picked }) {
  const [shown, setShown] = useState(1);
  const [kept, setKept] = useState<'yes' | 'no' | null>(null);
  const [at] = useState(() => Date.now());

  const keep = (which: 'yes' | 'no') => {
    setKept(which);
    if (which === 'no' || !wrap.note) return;
    const quote = wrap.well.find((w) => w.quote)?.quote;
    update(userId, (l) =>
      note(
        l,
        {
          text: wrap.note,
          source: 'agreed',
          // A few minutes of one problem: a guess, like everything we notice.
          confident: false,
          quote: quote ? { text: quote, at, about: picked.name } : undefined,
        },
        at,
      ),
    );
  };

  return (
    <>
      <div className="flex flex-col gap-12 px-5 pt-12 md:flex-row md:gap-14 md:px-16">
        <section className="min-w-0 flex-1">
          <h1 className="t-display rise">What you did well.</h1>
          {wrap.well.length === 0 ? (
            <p className="t-read mt-8 max-w-[46ch]">
              Not much was said this time, so there is nothing to point at. The idea is below either way.
            </p>
          ) : (
            <ul className="mt-8 flex flex-col">
              {wrap.well.map((w, i) => (
                <li key={w.text} className="settle rule-top py-5" style={{ animationDelay: `${i * 90}ms` }}>
                  <p className="t-lede" style={{ color: 'var(--on-ink)', lineHeight: 1.3 }}>
                    {sentence(w.text)}
                  </p>
                  {w.quote && (
                    <p className="t-read mt-2" style={{ color: 'var(--on-ink-label)' }}>
                      &ldquo;{w.quote}&rdquo;
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside
          className="w-full shrink-0 border-t pt-9 md:w-[452px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
          style={{ borderColor: 'var(--ink-rule)' }}
        >
          {wrap.next && (
            <>
              <p className="t-label" style={{ color: 'var(--accent)' }}>
                ONE THING TO TRY NEXT TIME
              </p>
              <p className="t-lede mt-3" style={{ color: 'var(--on-ink)', lineHeight: 1.3 }}>
                {sentence(wrap.next)}
              </p>
            </>
          )}

          {wrap.note && (
            <div className={wrap.next ? 'mt-10' : ''}>
              <p className="t-label" style={{ color: 'var(--on-ink-label)' }}>
                FOR YOUR RECORD, IF YOU AGREE &mdash; A GUESS
              </p>
              <p className="t-read mt-3" style={{ color: 'var(--on-ink)' }}>
                {sentence(wrap.note)}
              </p>
              {kept ? (
                <p className="t-label mt-4" style={{ color: 'var(--accent)' }}>
                  {kept === 'yes' ? 'ON YOUR RECORD. YOU CAN DELETE IT THERE.' : 'LEFT OFF.'}
                </p>
              ) : (
                <div className="actions mt-5">
                  <button type="button" onClick={() => keep('no')} className="btn-quiet">
                    LEAVE IT OFF
                  </button>
                  <button type="button" onClick={() => keep('yes')} className="btn btn-secondary">
                    Keep it
                  </button>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      <section className="on-paper mt-12 px-5 py-10 md:px-16">
        <p className="t-label">THE IDEA UNDERNEATH</p>
        <h2 className="t-head mt-3" style={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
          {wrap.idea.name}
        </h2>
        <p className="t-read mt-4 max-w-[62ch]">{wrap.idea.explain}</p>

        <p className="t-label mt-10">HOW THIS ONE IS USUALLY CRACKED</p>
        <ol className="mt-4 flex max-w-[62ch] flex-col">
          {wrap.steps.slice(0, shown).map((s, i) => (
            <li key={s} className="settle rule-top flex gap-5 py-4">
              <span className="t-label shrink-0" style={{ color: 'var(--accent)' }}>
                {i + 1}
              </span>
              <span className="t-read" style={{ color: 'var(--on-paper)' }}>
                {s}
              </span>
            </li>
          ))}
        </ol>
        {shown < wrap.steps.length && (
          <div className="actions mt-4">
            <button type="button" onClick={() => setShown(wrap.steps.length)} className="btn-quiet">
              SHOW ALL
            </button>
            <button type="button" onClick={() => setShown((n) => n + 1)} className="btn btn-secondary">
              Next step
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function NoLongerOffered() {
  return (
    <main className="flex min-h-screen shrink-0 flex-col justify-between gap-16">
      <header className="page-head">
        <p className="t-label">PICKED FOR YOU</p>
      </header>
      <div className="px-5 md:px-16">
        <h1 className="t-display max-w-[18ch]">This one is not waiting any more.</h1>
        <p className="t-read mt-8 max-w-[48ch]">
          It was set aside, or it has already been talked through. Another comes along when the moment is right.
        </p>
      </div>
      <div className="action-bar">
        <Link href="/home" className="btn btn-primary">
          Back home
        </Link>
      </div>
    </main>
  );
}

/* ---- the states where there is nothing to do ---------------------------- */

function NothingToAsk({ held }: { held: number }) {
  return (
    <main className="flex min-h-screen shrink-0 flex-col justify-between gap-16">
      <header className="page-head">
        <p className="t-label">NOTHING TO PUT TO YOU</p>
      </header>

      <div className="px-5 md:px-16">
        <h1 className="t-display max-w-[18ch]">There is nothing we are sure enough to ask about.</h1>
        <p className="t-read mt-8 max-w-[48ch]">
          {held === 0
            ? 'Your record is empty, so there is no pattern to test. Say what you are stuck on a few times and one may show up.'
            : `We only ask when the same thing has come up on ${PATTERN_TIMES} separate occasions and we still have your own words for each of them. Nothing on your record is there yet, and asking on less than that would be us fishing.`}
        </p>
      </div>

      <div className="action-bar">
        <Link href="/record" className="btn btn-secondary">
          Back to my record
        </Link>
        <Link href="/speak" className="btn btn-primary">
          Say what you&rsquo;re stuck on
        </Link>
      </div>
    </main>
  );
}

function SignedOut() {
  return (
    <main className="flex min-h-screen flex-col justify-between">
      <p className="t-label px-5 pt-11 md:px-16">XORICS &nbsp;/&nbsp; TEN MINUTES</p>
      <div className="px-5 md:px-16">
        <h1 className="t-display max-w-[18ch]">Sign in first &mdash; this one is about your record.</h1>
      </div>
      <div className="action-bar">
        <Link href="/home" className="btn btn-primary">
          Sign in
        </Link>
      </div>
    </main>
  );
}

/* ---- helpers ------------------------------------------------------------ */

function word(n: number): string {
  return ['no', 'one', 'two', 'three', 'four', 'five', 'six'][n] ?? String(n);
}

function day(at: number): string {
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
}

function sentence(text: string): string {
  const t = text.trim();
  if (!t) return t;
  const capped = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.?!]$/.test(capped) ? capped : `${capped}.`;
}

function splitOnce(text: string, needle: string): [string, string | null] {
  const at = text.indexOf(needle);
  if (at < 0) return [text, null];
  return [text.slice(0, at), text.slice(at + needle.length)];
}
