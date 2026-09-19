'use client';

/**
 * Your record.
 *
 * Everything we think we know, and where each of it came from. It is the only
 * durable thing in the product and, as the foot of the screen says, the only
 * thing that decides who somebody is put with - so it is shown in full, with
 * its receipts, and every line has a way out.
 *
 * THE DECAY IS RENDERED, NOT DESCRIBED. A belief's weight sets its type size
 * and its colour, so a month-old guess seen once is physically small and faint
 * next to something said three times last week. Nobody has to be told how much
 * we are claiming; they can see it. This is the one place the design system's
 * "confidence visibly decaying" is literal rather than a figure of speech.
 *
 * AND WHAT WE DO NOT KNOW is not modesty, it is the same promise from the other
 * side. A record that only lists what it believes reads as complete. Naming the
 * holes is what stops it being mistaken for a verdict on somebody.
 */

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ACT_ABOVE,
  correct,
  correctable,
  forget,
  ordered,
  receipt,
  weightOf,
  type Belief,
  type Quote,
} from '@/lib/ledger';
import { update, useLedger, wipe } from '@/lib/use-ledger';
import { canShowEvidence, worthAsking } from '@/lib/assessment';
import { usePeople, type People } from '@/components/People';
import { useUser } from '@/lib/use-user';
import { initials } from '@/lib/initials';

export default function RecordPage() {
  const { user, loading } = useUser();
  const { ledger, ready } = useLedger(user?.id ?? null);
  const people = usePeople();
  const [now] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  /** The one line being rewritten, if any. Only ever one at a time. */
  const [fixing, setFixing] = useState<string | null>(null);

  const beliefs = useMemo(() => ordered(ledger, now), [ledger, now]);

  const drop = useCallback(
    (id: string) => {
      if (!user) return;
      update(user.id, (l) => forget(l, id));
      setConfirming(false);
      setFixing(null);
    },
    [user],
  );

  /**
   * Their sentence in place of ours.
   *
   * Dated at the moment they press it rather than at `now`, which was fixed
   * when the screen opened - a record can be left open for an hour and the one
   * thing it must not do is put the wrong day on something somebody said.
   */
  const fix = useCallback(
    (id: string, text: string) => {
      if (!user) return;
      update(user.id, (l) => correct(l, id, text, Date.now()));
      setFixing(null);
    },
    [user],
  );

  if (loading || !ready) return <main className="min-h-screen" />;
  if (!user) {
    return (
      <main className="flex min-h-screen flex-col justify-between">
        <p className="t-label px-5 pt-11 md:px-16">XORICS &nbsp;/&nbsp; YOUR RECORD</p>
        <div className="px-5 md:px-16">
          <h1 className="t-display max-w-[18ch]">Sign in to see what we have written down.</h1>
        </div>
        <div className="action-bar">
          <Link href="/#get-in" className="btn btn-primary">
            Sign in
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      {/*
        A PROFILE, NOT A FORM - 14 September, night. His words: You "became
        congested". Measured for an account with nothing on its record: 1,310px
        on a laptop, 1,843px on a phone - a heading about the record, a line of
        caps about it, an empty state, the paper band of what we do not know,
        "Delete all of it" for a record with nothing in it, then an account
        section with its own delete. Now: who you are at the top, the way every
        profile he named opens; the record, and its band and its delete, only
        when there is a record; and the account's settings on /account, one
        press from here.
      */}
      <header className="page-head is-row is-profile">
        <div className="flex min-w-0 items-center gap-4">
          <span className="avatar" aria-hidden>
            {initials(user.username)}
          </span>
          <div className="min-w-0">
            <p className="t-lede truncate" style={{ fontWeight: 700 }}>
              {user.username}
            </p>
            <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
              {ledger.sessions === 0
                ? 'NEW HERE'
                : `${ledger.sessions} SESSION${ledger.sessions === 1 ? '' : 'S'}${since(ledger.since)}`}
            </p>
          </div>
        </div>
        <Link href="/account" className="btn btn-secondary shrink-0">
          Account
        </Link>
      </header>

      <KeptList people={people} now={now} />

      <Ask theory={worthAsking(ledger, now)} />

      <div className="mt-10 flex-1 px-5 md:mt-12 md:px-16">
        {beliefs.length === 0 ? (
          <Nothing />
        ) : (
          <>
            <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
              YOUR RECORD{'  /  '}ONLY YOU CAN SEE IT{'  /  '}IT FADES ON ITS OWN
            </p>
            <h1 className="t-statement mt-2 mb-8 max-w-[34ch]" style={{ fontWeight: 700 }}>
              What we think we know, and where each line came from.
            </h1>
            <Line
              left={<span style={{ color: 'var(--on-ink-faint)' }}>WHEN, AND FROM WHAT</span>}
              right={null}
            >
              <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                WHAT WE THINK
              </p>
            </Line>
            {beliefs.map((belief) => (
              <Held
                key={belief.id}
                belief={belief}
                now={now}
                fixing={fixing === belief.id}
                onFix={() => setFixing(belief.id)}
                onFixed={(text) => (text === null ? setFixing(null) : fix(belief.id, text))}
                onWrong={() => drop(belief.id)}
              />
            ))}
          </>
        )}
      </div>

      {/* What we do not know, and the way to erase what we do - both only
          once there is something written down. Before that, the band argued
          with a record that did not exist, and the delete deleted nothing. */}
      {beliefs.length > 0 && <Holes sessions={ledger.sessions} />}

      {/* Deliberately NOT pinned - you should have to reach the end of your
          own record before you can erase it. And a secondary, not the accent:
          the accent is the way on, and erasing everything is not that. */}
      {beliefs.length > 0 && (
      <footer className="action-bar">
        {/* It used to say this record is the only thing that decides who you
            are put with. Since the engine (13 Sep) that is not true - hidden
            numbers from rooms decide it too, and /privacy says so - so the
            line says what is true about this button instead. */}
        <p className="action-note t-label" style={{ color: 'var(--on-ink-label)' }}>
          DELETING IT CAN&rsquo;T BE UNDONE.
        </p>
        <button
          type="button"
          onClick={() => setConfirming((c) => !c)}
          className="btn btn-secondary"
        >
          {confirming ? 'No, keep it' : 'Delete all of it'}
        </button>
        {confirming && (
          <button
            type="button"
            onClick={() => {
              wipe(user.id);
              setConfirming(false);
            }}
            className="btn btn-primary"
          >
            Yes &mdash; all of it, now
          </button>
        )}
      </footer>
      )}
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------ */


function Line({
  left,
  right,
  children,
  className,
  style,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`grid items-baseline gap-x-10 gap-y-2 md:grid-cols-[250px_1fr_110px] ${className ?? ''}`}
      style={style}
    >
      <div className="t-label md:text-right">{left}</div>
      <div className="min-w-0">{children}</div>
      <div className="t-label md:text-right">{right}</div>
    </div>
  );
}

/**
 * One thing we think, sized and coloured by how much we would still claim.
 *
 * The numbers are the point: 36px and full white at the top, 23px and nearly
 * background at the bottom. Somebody scanning this can see what we are actually
 * standing behind without reading a word about confidence.
 */
function Held({
  belief,
  now,
  fixing,
  onFix,
  onFixed,
  onWrong,
}: {
  belief: Belief;
  now: number;
  fixing: boolean;
  onFix: () => void;
  /** Their sentence, or null for walking away without changing anything. */
  onFixed: (text: string | null) => void;
  onWrong: () => void;
}) {
  const weight = weightOf(belief, now);
  const [when, how] = receipt(belief, now).split('|');
  const acts = weight >= ACT_ABOVE;

  return (
    <Line
      className="py-5"
      style={{ borderTop: '1px solid var(--ink-rule)' }}
      left={
        <>
          <span style={{ color: acts ? 'var(--on-ink-read)' : 'var(--on-ink-faint)' }}>
            {when.toUpperCase()}
          </span>
          <br />
          <span style={{ color: acts ? 'var(--on-ink-label)' : 'var(--on-ink-drop)' }}>{how}</span>
        </>
      }
      right={
        fixing ? null : (
          <span className="flex flex-col items-start gap-1 md:items-end">
            {/*
              DELETING WAS THE ONLY ANSWER THIS SCREEN HAD, and it is the wrong
              one most of the time. A noticing is usually not wrong so much as
              beside the point, and somebody whose only option is to erase it
              either erases something half true or lets something half wrong
              stand. So the softer answer comes first, and the one that cannot
              be undone comes second.
            */}
            {correctable(belief) && (
              <button
                type="button"
                onClick={onFix}
                className="t-label cursor-pointer underline decoration-1 underline-offset-4"
                style={{ color: 'var(--on-ink-label)' }}
              >
                NOT QUITE?
              </button>
            )}
            <button
              type="button"
              onClick={onWrong}
              className="t-label cursor-pointer underline decoration-1 underline-offset-4"
              style={{ color: 'var(--on-ink-label)' }}
            >
              WRONG?
            </button>
          </span>
        )
      }
    >
      {fixing ? (
        <Fixing belief={belief} weight={weight} onFixed={onFixed} />
      ) : (
        <p
          className="weigh"
          style={{
            fontSize: size(weight),
            lineHeight: 1.16,
            letterSpacing: '-0.028em',
            color: tone(weight)
          }}
        >
          {sentence(belief.text)}
        </p>
      )}

      <Said quotes={belief.said} />
    </Line>
  );
}

/**
 * Rewriting one of our lines, in place.
 *
 * His rule, 9 September: whatever the person says should just stand, and
 * anything WE assumed should be correctable rather than only deletable.
 *
 * IT IS THE SAME LINE, NOT A DIALOG. The sentence somebody is arguing with
 * turns into the field they argue in - same size, same tracking, same place on
 * the screen - so nothing moves under them and there is no second surface to
 * find their way back from. The only things that change are the ink going full
 * strength, because it is theirs now, and the accent rule under it.
 *
 * AND IT IS NOT A COPY OF `Saying`. That surface is a transparent field over a
 * weighed mirror, and it exists because a phrase can land in the middle of
 * somebody's sentence while they are fixing another part of it. Nothing lands
 * here - there is no microphone on this screen - and weighing the words would
 * be the product performing a reading on somebody's correction of a reading.
 * A plain field is the honest shape for this, and one that carries no rule
 * cannot grow a second, subtly different copy of one.
 */
function Fixing({
  belief,
  weight,
  onFixed,
}: {
  belief: Belief;
  weight: number;
  onFixed: (text: string | null) => void;
}) {
  /**
   * Prefilled with the line as the screen SET it, not as it is stored.
   *
   * The margin writes fragments and `sentence` caps and stops them, so the
   * stored text and the rendered text are not the same characters. Handing
   * somebody the stored one turns their own line lower case under them at the
   * moment they click it, which reads as a glitch. So the field opens with
   * exactly what they were looking at, and that is also the line SAVE IT is
   * measured against - retyping the sentence they were shown is not an edit.
   */
  const shown = sentence(belief.text);
  const [draft, setDraft] = useState(shown);
  const clean = draft.trim();
  const ready = clean.length > 0 && clean !== shown.trim();

  /**
   * Focus and height, after the commit rather than during it.
   *
   * A callback ref, because React 19 fails the build on a ref written while
   * rendering. The caret goes to the end and nothing is selected: they are
   * editing our sentence, not being handed a blank one, and a select-all would
   * make the first keystroke delete it.
   */
  const enter = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    grow(el);
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  return (
    <div>
      <textarea
        ref={enter}
        value={draft}
        rows={1}
        spellCheck={false}
        aria-label="What this should have said"
        placeholder="What it should have said"
        onChange={(e) => {
          setDraft(e.target.value);
          grow(e.currentTarget);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onFixed(null);
          // One sentence, so return means done. Shift+Return still breaks a
          // line for anybody who wants two.
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (ready) onFixed(clean);
          }
        }}
        className="rule-field w-full resize-none overflow-hidden bg-transparent pb-1.5 placeholder:text-[color:var(--on-ink-drop)]"
        style={{
          fontSize: size(weight),
          lineHeight: 1.16,
          letterSpacing: '-0.028em',
          color: 'var(--on-ink)',
          caretColor: 'var(--accent)',
          borderBottom: '1px solid var(--accent)',
        }}
      />

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="button"
          disabled={!ready}
          onClick={() => onFixed(clean)}
          className="btn btn-primary"
        >
          Save it
        </button>
        <button type="button" onClick={() => onFixed(null)} className="btn-quiet">
          CANCEL
        </button>
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          THIS BECOMES YOUR LINE, DATED TODAY.
        </p>
      </div>
    </div>
  );
}

/** As tall as what is in it, so a long correction is not typed through a slot. */
function grow(el: HTMLTextAreaElement) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

/**
 * People you kept - both of you said yes after the same room.
 *
 * On You because they are yours, the way every product he named puts the
 * people you follow under the profile. Only what each of you came into that
 * room with, never a name: that is all either of you ever showed the other.
 */
function KeptList({ people, now }: { people: People; now: number }) {
  if (people.kept.length === 0) return null;

  return (
    <div className="mt-12 px-5 md:px-16">
      <p className="t-label" style={{ color: 'var(--on-ink)' }}>
        PEOPLE YOU KEPT
      </p>
      <ul className="mt-3 max-w-[80ch]">
        {people.kept.map((k) => {
          const here = people.here.has(k.id);
          const fresh = people.unread.has(k.id);
          return (
            <li key={k.id}>
              <Link
                href={`/people/${k.id}`}
                className="rule-top flex items-baseline justify-between gap-6 py-4"
              >
                <span className="min-w-0">
                  <span className="t-label block" style={{ color: here ? 'var(--accent)' : 'var(--on-ink-faint)' }}>
                    {here ? 'HERE NOW' : `SAT TOGETHER ${ago(k.madeAt, now)}`}
                  </span>
                  <span className="t-read mt-1 block" style={{ color: 'var(--on-ink)' }}>
                    {k.theirs || 'Somebody you sat with'}
                  </span>
                </span>
                <span className="t-label shrink-0" style={{ color: 'var(--accent)' }}>
                  {fresh ? 'NEW' : ''}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ago(at: number, now: number): string {
  const days = Math.floor(Math.max(0, now - at) / (24 * 60 * 60 * 1000));
  if (days === 0) return 'TODAY';
  if (days === 1) return 'YESTERDAY';
  return day(at);
}

/**
 * The one line we would like to put to somebody directly.
 *
 * It appears only when the same noticing has come up on three separate
 * occasions AND we still have their own words for at least two of them, which
 * is the same bar the invite itself enforces - offering an assessment we cannot
 * show the evidence for would be the record asking to be believed on the one
 * screen whose whole job is showing its working.
 *
 * Nothing is the normal state and stays comfortable. A record that finds a
 * reason to test somebody every week has stopped needing a reason.
 */
function Ask({ theory }: { theory: Belief | null }) {
  if (!theory || !canShowEvidence(theory)) return null;

  return (
    <Link
      href="/assessment"
      className="mt-12 block px-5 py-7 md:px-16"
      style={{ background: 'var(--ink-raised)', borderTop: '1px solid var(--ink-rule)' }}
    >
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        SOMETHING WE NOTICED &mdash; AND THIS IS NOT A TEST
      </p>
      <p
        className="mt-2 max-w-[30ch] t-head"
        style={{ lineHeight: 1.12, letterSpacing: '-0.03em', fontWeight: 700 }}
      >
        The same thing has come up {theory.times} times.
      </p>
      <p className="t-label mt-2 max-w-[76ch]" style={{ color: 'var(--on-ink-label)' }}>
        TEN MINUTES OF TALKING WOULD TELL US WHETHER WE HAVE IT RIGHT.
      </p>
    </Link>
  );
}

/**
 * The line above, in their own words, on the days they said it.
 *
 * This is the record showing its working. Everything else on this screen asks
 * to be believed - "we noticed it three times and you let it stand" is a claim
 * about our own book-keeping. Their sentence back, with the date, is the thing
 * that lets somebody say "no, that day I meant something else" and press WRONG?
 * with a reason rather than a feeling.
 *
 * Every one of these was checked against the transcript it came out of and
 * dropped if it was not literally in there, so nothing here is a paraphrase.
 * Records written before this existed simply have none, and a belief with no
 * words is still a belief with its source.
 */
function Said({ quotes }: { quotes?: Quote[] }) {
  if (!quotes || quotes.length === 0) return null;

  return (
    <ul className="mt-4 flex flex-col gap-2.5">
      {[...quotes].reverse().map((q) => (
        <li key={`${q.at}-${q.text}`} className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="t-label shrink-0" style={{ color: 'var(--on-ink-faint)' }}>
            {day(q.at)}
            {q.about && ` · ${q.about}`}
          </span>
          {/*
            THEIR WORDS ARE SET AT THE READING SIZE, NOT UNDER IT.
            These were 15px in the dim label grey, directly beneath our own
            noticing at up to 36px in the brightest ink - our opinion more than
            twice the size of the evidence for it. The receipt is the half
            somebody can argue with, and it was the half that was hard to read.
            21px is the reading size; there is no size between it and a label.
          */}
          <span
            className="t-read min-w-0"
            style={{ lineHeight: 1.45, color: 'var(--on-ink-read)' }}
          >
            &ldquo;{q.text}&rdquo;
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The day something was said, short, the way somebody would write it down. */
function day(at: number): string {
  return new Date(at)
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    .toUpperCase();
}

/**
 * What we do not know, on paper, because it is the system speaking.
 *
 * Two of these are permanent facts about what this product can see, and stay
 * true however long somebody uses it. The third is arithmetic and will change.
 */
function Holes({ sessions }: { sessions: number }) {
  const holes = [
    {
      text: 'Whether you can write the code you can now explain.',
      why: 'we have never watched you type',
    },
    {
      text: 'Anything you have done anywhere else.',
      why:
        sessions === 0
          ? 'nothing here yet, against months of your prep'
          : `${sessions} session${sessions === 1 ? '' : 's'} here, against months of your prep`,
    },
    {
      text: 'Whether any of this has made you better.',
      why: 'too few sessions to say, and we will not pretend',
    },
  ];

  return (
    <div className="on-paper mt-14 px-5 py-7 md:px-16">
      <div className="flex flex-col gap-8 md:flex-row md:gap-14">
        <p className="t-label shrink-0 md:w-[250px] md:text-right" style={{ color: 'var(--accent)' }}>
          AND WHAT WE
          <br />
          DO NOT KNOW
        </p>
        <div className="grid flex-1 gap-x-10 gap-y-7 md:grid-cols-3">
          {holes.map((hole) => (
            <div key={hole.text} style={{ borderTop: '1px solid var(--on-paper)' }} className="pt-3">
              <p
                style={{
                  fontSize: 'var(--fs-read)',
                  lineHeight: 1.35,
                  letterSpacing: '-0.012em',
                  fontWeight: 500,
                  maxWidth: '28ch'
                }}
              >
                {hole.text}
              </p>
              <p className="t-label mt-2">{hole.why}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** An empty record: one card, one line, one way on. The paragraph that was here explained the mechanism. */
function Nothing() {
  return (
    <div className="card max-w-[60ch] p-6 md:p-8">
      <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
        YOUR RECORD
      </p>
      <p className="t-statement t-head mt-2">Nothing on it yet.</p>
      <p className="t-read mt-3">It fills in as you say what you&rsquo;re stuck on. Only you can see it.</p>
      <Link href="/speak" className="btn btn-primary mt-6">
        Say what you&rsquo;re stuck on
      </Link>
    </div>
  );
}

/* ---- how the decay is drawn -------------------------------------------- */

/**
 * Head size at full confidence, down to the reading size at nothing - three
 * rungs of the one scale, so the decay reads on a phone as well as a laptop.
 * These were 36, 29 and 23px, three numbers that existed nowhere else.
 */
function size(weight: number): string {
  if (weight >= 0.75) return 'var(--fs-head)';
  if (weight >= 0.5) return 'var(--fs-lede)';
  return 'var(--fs-read)';
}

/** Fading toward the background, never all the way into it. */
function tone(weight: number): string {
  if (weight >= 0.75) return 'var(--on-ink)';
  if (weight >= 0.5) return 'var(--on-ink-read)';
  if (weight >= 0.3) return 'var(--on-ink-label)';
  return 'var(--on-ink-faint)';
}

/** The margin writes fragments; a line of a record is read as a sentence. */
function sentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  const capped = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.?!]$/.test(capped) ? capped : `${capped}.`;
}

function since(at: number): string {
  if (!at) return '';
  const days = Math.floor((Date.now() - at) / (24 * 60 * 60 * 1000));
  if (days <= 0) return ', STARTING TODAY';
  if (days === 1) return ', SINCE YESTERDAY';
  return `, OVER ${days} DAYS`;
}
