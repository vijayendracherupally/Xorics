'use client';

/**
 * You - your profile, and your record.
 *
 * Everything we think we know, and where each of it came from. It is the only
 * durable thing in the product, so it is shown in full, with its receipts, and
 * every line has a way out.
 *
 * REBUILT 24 SEPTEMBER. His words: after a doubt or the introduction, "the
 * amount of information that we put in the profile page is kind of not really
 * professional... font or UI". Measured: 1,698px on a laptop for seven lines -
 * a three-column table with receipts in lower-case caps, every line set at a
 * different size by how sure we were, underlined NOT QUITE? and WRONG? on each
 * row, a band announcing SOMETHING WE NOTICED, and a paper band of what we do
 * not know. Now it reads like a profile:
 *
 *  - who you are at the top, then ABOUT YOU (what you told us) and WHAT WE'VE
 *    NOTICED (what we read, and what somebody you sat with thought) as two
 *    panels, each line one size, one weight;
 *  - HOW SURE IS NOW A METER, NOT A FONT SIZE. The rule stays - the claim is
 *    never bigger than the evidence, and confidence visibly decays - but it is
 *    four small segments beside the line instead of type that shrinks, which
 *    read as a page that could not decide on a size;
 *  - their own words are one press away (YOUR WORDS, 2), not printed under
 *    every line; rewrite and remove are two small icons, the same on every row;
 *  - what we do not know is one quiet panel, not a band across the screen.
 */

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import {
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
import { Icon } from '@/components/Icons';
import { Panel } from '@/components/ui';
import { useUser } from '@/lib/use-user';
import { initials } from '@/lib/initials';
import { quoteAdds } from '@/lib/intro';

export default function RecordPage() {
  const { user, loading } = useUser();
  const { ledger, ready } = useLedger(user?.id ?? null);
  const people = usePeople();
  const [now] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  /** The one line being rewritten, if any. Only ever one at a time. */
  const [fixing, setFixing] = useState<string | null>(null);

  const beliefs = useMemo(() => ordered(ledger, now), [ledger, now]);
  const told = beliefs.filter((b) => b.source === 'signup' || b.source === 'said');
  const noticed = beliefs.filter((b) => b.source === 'agreed' || b.source === 'partner');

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
        <div className="stagger px-5 pt-11 md:px-16">
          <p className="eyebrow">YOUR RECORD</p>
          <h1 className="screen-title max-w-[18ch]">Sign in to see what we have written down.</h1>
        </div>
        <div className="action-bar">
          <Link href="/#get-in" className="btn btn-primary">
            Sign in
          </Link>
        </div>
      </main>
    );
  }

  const line = (b: Belief) => (
    <Held
      key={b.id}
      belief={b}
      now={now}
      fixing={fixing === b.id}
      onFix={() => setFixing(b.id)}
      onFixed={(text) => (text === null ? setFixing(null) : fix(b.id, text))}
      onWrong={() => drop(b.id)}
    />
  );

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="screen-head">
        <div className="stagger flex min-w-0 items-center gap-5">
          <span className="avatar is-large" aria-hidden>
            {initials(user.username)}
          </span>
          <div className="min-w-0">
            <p className="eyebrow">
              YOU <b>ONLY YOU SEE THIS PAGE</b>
            </p>
            <h1 className="screen-title truncate" style={{ marginTop: 6 }}>
              {user.username}
            </h1>
            <p className="t-label mt-1" style={{ color: 'var(--on-ink-faint)' }}>
              {ledger.sessions === 0
                ? 'NEW HERE'
                : `${ledger.sessions} DOUBT${ledger.sessions === 1 ? '' : 'S'}${since(ledger.since)}`}
            </p>
          </div>
        </div>
        <div className="mt-6 flex shrink-0 flex-wrap gap-3 md:mt-0">
          {/* Every conversation with Xorics, kept (23 Oct): "accessible at any way". */}
          <Link href="/talks" className="btn btn-secondary">
            <Icon name="mic" size={18} />
            Conversations
          </Link>
          <Link href="/account" className="btn btn-secondary">
            Account
            <Icon name="arrow" size={18} />
          </Link>
        </div>
      </header>

      <Ask theory={worthAsking(ledger, now)} />

      {beliefs.length === 0 ? (
        <div className="px-5 pt-10 md:px-16">
          <Nothing />
        </div>
      ) : (
        <div className="grid flex-1 content-start gap-5 px-5 pt-10 md:px-16 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            <Panel
              title="WHAT WE’VE NOTICED"
              meta={<span style={{ color: 'var(--on-ink-faint)' }}>FADES ON ITS OWN</span>}
            >
              {noticed.length === 0 ? (
                <p className="panel-empty">
                  Nothing yet. As you bring doubts and sit in rooms, patterns in how you think show up here,
                  each with your own words behind it.
                </p>
              ) : (
                <ul className="rows">{noticed.map(line)}</ul>
              )}
            </Panel>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <Panel
              title="ABOUT YOU"
              meta={
                <Link href="/hello" className="btn-quiet" style={{ minHeight: 32 }}>
                  REDO
                  <Icon name="arrow" size={15} />
                </Link>
              }
            >
              {told.length === 0 ? (
                <div className="panel-empty">
                  <span>Four quick questions, so we can pair you with someone on the same path.</span>
                  <Link href="/hello" className="btn btn-secondary">
                    Introduce yourself
                  </Link>
                </div>
              ) : (
                <ul className="rows">{told.map(line)}</ul>
              )}
            </Panel>

            <KeptList people={people} now={now} />

            <Holes sessions={ledger.sessions} />
          </div>
        </div>
      )}

      {/* Deliberately NOT pinned - you should have to reach the end of your
          own record before you can erase it. And a secondary, not the accent:
          the accent is the way on, and erasing everything is not that. */}
      {beliefs.length > 0 && (
        <footer className="action-bar mt-12">
          <p className="action-note t-label" style={{ color: 'var(--on-ink-faint)' }}>
            DELETING YOUR RECORD CAN&rsquo;T BE UNDONE.
          </p>
          <button type="button" onClick={() => setConfirming((c) => !c)} className="btn btn-secondary">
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
              Yes, all of it, now
            </button>
          )}
        </footer>
      )}
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------ */

/**
 * One line of the record. One size and one weight for every line; how much we
 * would still claim is the meter beside it and how light the words are - never
 * how big.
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
  const [when] = receipt(belief, now).split('|');
  const [open, setOpen] = useState(false);
  // Only words that say more than the line already does - an intro line and
  // the sentence it came from are usually the same words twice.
  const quotes = (belief.said ?? []).filter((q) => quoteAdds(belief.text, q.text));
  const ours = belief.source === 'agreed' || belief.source === 'partner';
  const guess = !belief.confident && ours;

  return (
    <li className="px-5 py-4">
      {fixing ? (
        <Fixing belief={belief} onFixed={onFixed} />
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <p
              className="t-read weigh min-w-0"
              style={{ fontWeight: 600, lineHeight: 1.4, color: tone(weight) }}
            >
              {sentence(belief.text)}
            </p>
            {/*
              DELETING WAS THE ONLY ANSWER THIS SCREEN HAD, and it is the wrong
              one most of the time. A noticing is usually not wrong so much as
              beside the point, so the softer answer comes first, and the one
              that cannot be undone second.
            */}
            <div className="-mr-2 -mt-1.5 flex shrink-0">
              {correctable(belief) && (
                <button
                  type="button"
                  onClick={onFix}
                  className="icon-btn"
                  title="Not quite - rewrite it"
                  aria-label={`Rewrite: ${belief.text}`}
                >
                  <Icon name="edit" size={17} />
                </button>
              )}
              <button
                type="button"
                onClick={onWrong}
                className="icon-btn"
                title="Wrong - take it off"
                aria-label={`Take off: ${belief.text}`}
              >
                <Icon name="close" size={17} />
              </button>
            </div>
          </div>
          {belief.source !== 'signup' && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              {ours && <Strength weight={weight} />}
              <span className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                {source(belief)} · {when.toUpperCase()}
                {guess ? ' · A GUESS' : ''}
              </span>
            </div>
          )}
          {quotes.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                className="btn-quiet"
                style={{ minHeight: 34 }}
              >
                {open ? 'HIDE YOUR WORDS' : `YOUR WORDS · ${quotes.length}`}
              </button>
              {open && <Said quotes={quotes} />}
            </>
          )}
        </>
      )}
    </li>
  );
}

/** Where a line came from, in a few words. */
function source(b: Belief): string {
  if (b.source === 'said') return b.times > 1 ? `YOU SAID IT ${b.times} TIMES` : 'YOU SAID IT';
  if (b.source === 'agreed') return b.times > 1 ? `NOTICED ${b.times} TIMES` : 'NOTICED ONCE';
  if (b.source === 'partner') return 'SOMEONE YOU SAT WITH';
  return 'FROM YOUR INTRO';
}

/** How much we would still claim, as four segments. Decay, drawn small. */
function Strength({ weight }: { weight: number }) {
  const lit = weight >= 0.75 ? 4 : weight >= 0.5 ? 3 : weight >= 0.3 ? 2 : 1;
  return (
    <span className="strength" role="img" aria-label={`How sure: ${lit} of 4`}>
      {[1, 2, 3, 4].map((i) => (
        <i key={i} className={i <= lit ? 'is-on' : ''} />
      ))}
    </span>
  );
}

/**
 * Rewriting one of our lines, in place.
 *
 * His rule, 9 September: whatever the person says should just stand, and
 * anything WE assumed should be correctable rather than only deletable. The
 * sentence they are arguing with turns into the field they argue in, in the
 * same place, so nothing moves under them.
 */
function Fixing({ belief, onFixed }: { belief: Belief; onFixed: (text: string | null) => void }) {
  /**
   * Prefilled with the line as the screen SET it, not as it is stored - the
   * stored text is a fragment and `sentence` caps and stops it, and handing
   * somebody the stored one turns their own line lower case under them.
   */
  const shown = sentence(belief.text);
  const [draft, setDraft] = useState(shown);
  const clean = draft.trim();
  const ready = clean.length > 0 && clean !== shown.trim();

  // A callback ref: React 19 fails the build on a ref written while rendering.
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
          // One sentence, so return means done. Shift+Return still breaks a line.
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (ready) onFixed(clean);
          }
        }}
        className="rule-field t-read w-full resize-none overflow-hidden bg-transparent pb-1.5 placeholder:text-[color:var(--on-ink-drop)]"
        style={{
          fontWeight: 600,
          lineHeight: 1.4,
          color: 'var(--on-ink)',
          caretColor: 'var(--accent)',
          borderBottom: '1px solid var(--accent)',
        }}
      />
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" disabled={!ready} onClick={() => onFixed(clean)} className="btn btn-primary">
          Save it
        </button>
        <button type="button" onClick={() => onFixed(null)} className="btn-quiet">
          CANCEL
        </button>
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          BECOMES YOUR LINE, DATED TODAY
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
    <Panel title="PEOPLE YOU KEPT">
      <div className="rows">
        {people.kept.map((k) => {
          const here = people.here.has(k.id);
          const fresh = people.unread.has(k.id);
          return (
            <Link key={k.id} href={`/people/${k.id}`} className="row-link">
              <span className="flex min-w-0 items-center gap-3">
                <span className="seat-dot shrink-0" style={{ width: 14, height: 14 }} aria-hidden />
                <span className="min-w-0">
                  <span className="t-read block truncate" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                    {k.theirs || 'Somebody you sat with'}
                  </span>
                  <span className="t-label block" style={{ color: here ? 'var(--accent)' : 'var(--on-ink-faint)' }}>
                    {here ? 'HERE NOW' : `SAT TOGETHER ${ago(k.madeAt, now)}`}
                    {fresh ? ' · NEW MESSAGE' : ''}
                  </span>
                </span>
              </span>
              <Icon name="arrow" size={18} className="shrink-0" />
            </Link>
          );
        })}
      </div>
    </Panel>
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
 * is the same bar the invite itself enforces. Nothing is the normal state and
 * stays comfortable.
 */
function Ask({ theory }: { theory: Belief | null }) {
  if (!theory || !canShowEvidence(theory)) return null;

  return (
    <div className="px-5 pt-8 md:px-16">
      <Link href="/assessment" className="card is-yours px-5 py-5 md:px-7">
        <span className="flex items-center justify-between gap-5">
          <span className="min-w-0">
            <span className="eyebrow">
              SOMETHING WE NOTICED <b>NOT A TEST</b>
            </span>
            <span className="t-lede mt-1.5 block" style={{ fontWeight: 650, color: 'var(--on-ink)' }}>
              The same thing has come up {theory.times} times. Ten minutes of talking would tell us if
              we&rsquo;ve got it right.
            </span>
          </span>
          <Icon name="arrow" size={22} className="shrink-0" />
        </span>
      </Link>
    </div>
  );
}

/**
 * The line above, in their own words, on the days they said it - the record
 * showing its working. Every one was checked against the transcript it came
 * out of and dropped if it was not literally in there, so nothing here is a
 * paraphrase.
 */
function Said({ quotes }: { quotes: Quote[] }) {
  return (
    <ul className="settle mt-1 flex flex-col gap-2 pl-3" style={{ borderLeft: '2px solid var(--ink-edge)' }}>
      {[...quotes].reverse().map((q) => (
        <li key={`${q.at}-${q.text}`}>
          <p className="t-read" style={{ lineHeight: 1.45, color: 'var(--on-ink-read)' }}>
            &ldquo;{q.text}&rdquo;
          </p>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            {day(q.at)}
            {q.about && ` · ${q.about.toUpperCase()}`}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** The day something was said, short, the way somebody would write it down. */
function day(at: number): string {
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
}

/**
 * What we do not know - the same promise from the other side. A record that
 * only lists what it believes reads as complete; naming the holes is what stops
 * it being mistaken for a verdict. One quiet panel now, not a band.
 */
function Holes({ sessions }: { sessions: number }) {
  const holes = [
    'Whether you can write the code you can now explain. We’ve never watched you type.',
    sessions === 0
      ? 'Anything you’ve done anywhere else. Nothing here yet, against months of your own work.'
      : `Anything you’ve done anywhere else. ${sessions} doubt${sessions === 1 ? '' : 's'} here, against months of your own work.`,
    'Whether any of this has made you better. Too soon to say, and we won’t pretend.',
  ];

  return (
    <Panel title="WHAT WE DON’T KNOW">
      <ul className="rows">
        {holes.map((hole) => (
          <li key={hole} className="t-read px-5 py-3" style={{ color: 'var(--on-ink-label)', lineHeight: 1.45 }}>
            {hole}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** An empty record: one card, one line, one way on. */
function Nothing() {
  return (
    <div className="card max-w-[64ch] p-6 md:p-8">
      <p className="eyebrow">YOUR RECORD</p>
      <p className="t-head mt-2" style={{ fontWeight: 700 }}>
        Nothing on it yet.
      </p>
      <p className="t-read mt-3">
        It fills in as you say what you&rsquo;re stuck on and sit in rooms. Only you can see it.
      </p>
      <div className="actions mt-6">
        <Link href="/speak" className="btn btn-primary">
          <Icon name="mic" size={18} />
          Say what you&rsquo;re stuck on
        </Link>
        <Link href="/hello" className="btn btn-secondary">
          Introduce yourself
        </Link>
      </div>
    </div>
  );
}

/* ---- how the decay is drawn -------------------------------------------- */

/** Fading toward the background, never all the way into it. */
function tone(weight: number): string {
  if (weight >= 0.5) return 'var(--on-ink)';
  if (weight >= 0.3) return 'var(--on-ink-read)';
  return 'var(--on-ink-label)';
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
  if (days <= 0) return ' · SINCE TODAY';
  if (days === 1) return ' · SINCE YESTERDAY';
  return ` · OVER ${days} DAYS`;
}
