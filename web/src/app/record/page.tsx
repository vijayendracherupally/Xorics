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
 * professional... font or UI". It became a profile: who you are at the top,
 * then ABOUT YOU and WHAT WE'VE NOTICED as panels, how sure as a meter rather
 * than a font size, your own words one press away.
 *
 * REBUILT AGAIN 23 OCTOBER, NIGHT, in the look the rest of the product took
 * that evening. His words: "you have put a lot of effort into home screen that
 * you forgot about the profile section. You just kept that same old fashioned
 * look." What was old was measurable: every heading a caps code label, every
 * receipt in caps, panels with hard edges, and nothing on the page about the
 * two things people now do here - talk to Xorics, and sit with a person. Now:
 *
 *  - you, in light: your initials in a ring, your name, and four plain facts
 *    about your time here - conversations, minutes talked, doubts brought,
 *    people kept. Counts of what you did, never a score of how good you are;
 *  - ABOUT YOU says that Xorics knows it when you talk (it does since the same
 *    night - live-talk.ts, "who they are"), so what you change here changes
 *    how it talks to you;
 *  - your conversations and your people beside the record, each one press
 *    from here;
 *  - every heading and receipt in sentence case, in the display face. The
 *    rules stay: the claim is never bigger than the evidence (a meter, not a
 *    font size), our guesses say they are guesses, and every line we wrote can
 *    be rewritten or taken off.
 */

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { Aurora } from '@/components/Aurora';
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
import { KindTag } from '@/components/TalkKind';
import { useUser } from '@/lib/use-user';
import { initials } from '@/lib/initials';
import { quoteAdds } from '@/lib/intro';
import { agoOf, lengthOf } from '@/lib/talk-list';
import { nameOf, useTalks, type Talk } from '@/lib/talks';

export default function RecordPage() {
  const { user, loading } = useUser();
  const { ledger, ready } = useLedger(user?.id ?? null);
  const { talks } = useTalks(user?.id ?? null);
  const people = usePeople();
  const [now] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  /** The one line being rewritten, if any. Only ever one at a time. */
  const [fixing, setFixing] = useState<string | null>(null);

  const beliefs = useMemo(() => ordered(ledger, now), [ledger, now]);
  const told = beliefs.filter((b) => b.source === 'signup' || b.source === 'said');
  const noticed = beliefs.filter((b) => b.source === 'agreed' || b.source === 'partner');
  const minutes = Math.round(talks.reduce((n, t) => n + (t.seconds || 0), 0) / 60);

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
          <Link href="/signin" className="btn btn-primary">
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
    <main className="profile flex min-h-screen shrink-0 flex-col pb-16">
      <section className="profile-hero">
        <Aurora />
        <div className="profile-id rise">
          <span className="profile-avatar" aria-hidden>
            <span>{initials(user.username)}</span>
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="profile-name">{user.username}</h1>
            <p className="profile-sub">
              Only you can see this page{ledger.since ? ` · here ${since(ledger.since, now)}` : ''}
            </p>
          </div>
          <Link href="/account" className="pill-btn profile-account" aria-label="Account and settings">
            <Icon name="you" size={16} />
            <span>Account</span>
          </Link>
        </div>

        <div className="profile-stats rise rise-1">
          <Fact n={talks.length} one="conversation" many="conversations" href="/talks" />
          <Fact n={minutes} one="minute talked" many="minutes talked" href="/talks" />
          <Fact n={ledger.sessions} one="doubt brought" many="doubts brought" href="/lobby" />
          <Fact n={people.kept.length} one="person kept" many="people kept" href="/lobby" />
        </div>
      </section>

      <div className="profile-body">
        <Ask theory={worthAsking(ledger, now)} />

        <div className="profile-cols">
          <div className="flex min-w-0 flex-col gap-5">
            <section className="card profile-card rise rise-2">
              <div className="section-head">
                <h2 className="section-title">About you</h2>
                <Link href="/hello" className="section-link">
                  {told.length ? 'Redo' : 'Introduce yourself'}
                  <Icon name="arrow" size={16} />
                </Link>
              </div>
              <p className="profile-note">
                <i className="door-dot" aria-hidden />
                Xorics knows this when you talk to it, so it can talk to you as you. Change a line and it changes.
              </p>
              {told.length === 0 ? (
                <div className="profile-empty">
                  <p>Four quick questions: where you are, what you&rsquo;re learning, the last problem that made you stop, and what you want to get better at.</p>
                  <Link href="/hello" className="btn btn-secondary">
                    Introduce yourself
                  </Link>
                </div>
              ) : (
                <ul className="lines">{told.map(line)}</ul>
              )}
            </section>

            <section className="card profile-card rise rise-3">
              <div className="section-head">
                <h2 className="section-title">What we&rsquo;ve noticed</h2>
                <span className="section-meta">Fades on its own</span>
              </div>
              {noticed.length === 0 ? (
                <p className="profile-empty">
                  Nothing yet. As you bring doubts and sit in rooms, patterns in how you think show up here, each
                  with your own words behind it.
                </p>
              ) : (
                <ul className="lines">{noticed.map(line)}</ul>
              )}
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <Conversations talks={talks} now={now} />
            <KeptList people={people} now={now} />
            <Holes sessions={ledger.sessions} />
          </div>
        </div>

        {/* Deliberately NOT pinned - you should have to reach the end of your
            own record before you can erase it. And a secondary, not the accent:
            the accent is the way on, and erasing everything is not that. */}
        {beliefs.length > 0 && (
          <section className="profile-erase">
            <div className="min-w-0">
              <p className="font-semibold" style={{ color: 'var(--on-ink)' }}>
                Delete your record
              </p>
              <p className="text-[14px]" style={{ color: 'var(--on-ink-faint)' }}>
                Everything on this page that we noticed or you told us. It can&rsquo;t be undone.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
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
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------ */

/** One plain fact about their time here: a count of what they did, never a score. */
function Fact({ n, one, many, href }: { n: number; one: string; many: string; href: string }) {
  return (
    <Link href={href} className="profile-fact">
      <b>{n}</b>
      <span>{n === 1 ? one : many}</span>
    </Link>
  );
}

/** Their conversations with Xorics, the three newest, one press to all of them. */
function Conversations({ talks, now }: { talks: Talk[]; now: number }) {
  return (
    <section className="card profile-card rise rise-2">
      <div className="section-head">
        <h2 className="section-title">Conversations</h2>
        <Link href="/talks" className="section-link">
          {talks.length ? `All ${talks.length}` : 'Open'}
          <Icon name="arrow" size={16} />
        </Link>
      </div>
      {talks.length === 0 ? (
        <div className="profile-empty">
          <p>Everything you talk through with Xorics is kept here, with a short note on each.</p>
          <Link href="/talk" className="btn btn-secondary">
            <Icon name="mic" size={18} />
            Start talking
          </Link>
        </div>
      ) : (
        <div className="flex flex-col">
          {talks.slice(0, 3).map((t) => (
            <Link key={t.id} href={`/talks/${t.id}`} className="person-row">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold" style={{ color: 'var(--on-ink)' }}>
                  {nameOf(t)}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]" style={{ color: 'var(--on-ink-faint)' }}>
                  <KindTag kind={t.source} />
                  {agoOf(t.startedAt, now)} · {lengthOf(t.seconds)}
                </span>
              </span>
              <Icon name="arrow" size={16} className="shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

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
    <li className="line">
      {fixing ? (
        <Fixing belief={belief} onFixed={onFixed} />
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <p className="line-text" style={{ color: tone(weight) }}>
              {sentence(belief.text)}
            </p>
            {/*
              DELETING WAS THE ONLY ANSWER THIS SCREEN HAD, and it is the wrong
              one most of the time. A noticing is usually not wrong so much as
              beside the point, so the softer answer comes first, and the one
              that cannot be undone second.
            */}
            <div className="line-tools">
              {correctable(belief) && (
                <button
                  type="button"
                  onClick={onFix}
                  className="icon-btn"
                  title="Not quite - rewrite it"
                  aria-label={`Rewrite: ${belief.text}`}
                >
                  <Icon name="edit" size={16} />
                </button>
              )}
              <button
                type="button"
                onClick={onWrong}
                className="icon-btn"
                title="Wrong - take it off"
                aria-label={`Take off: ${belief.text}`}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          </div>
          {belief.source !== 'signup' && (
            <div className="line-meta">
              {ours && <Strength weight={weight} />}
              <span>
                {source(belief)} · {when}
                {guess ? ' · a guess' : ''}
              </span>
            </div>
          )}
          {quotes.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                className="section-link mt-2"
              >
                {open ? 'Hide your words' : `Your words · ${quotes.length}`}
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
  if (b.source === 'said') return b.times > 1 ? `You said it ${b.times} times` : 'You said it';
  if (b.source === 'agreed') return b.times > 1 ? `Noticed ${b.times} times` : 'Noticed once';
  if (b.source === 'partner') return 'Someone you sat with';
  return 'From your intro';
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
        className="rule-field line-text w-full resize-none overflow-hidden bg-transparent pb-1.5 placeholder:text-[color:var(--on-ink-drop)]"
        style={{
          color: 'var(--on-ink)',
          caretColor: 'var(--accent)',
          borderBottom: '1px solid var(--accent)',
        }}
      />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" disabled={!ready} onClick={() => onFixed(clean)} className="btn btn-primary">
          Save it
        </button>
        <button type="button" onClick={() => onFixed(null)} className="pill-btn">
          Cancel
        </button>
        <p className="text-[13.5px]" style={{ color: 'var(--on-ink-faint)' }}>
          Becomes your line, dated today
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
  return (
    <section className="card profile-card rise rise-3">
      <div className="section-head">
        <h2 className="section-title">People you kept</h2>
        <Link href="/lobby" className="section-link">
          Rooms
          <Icon name="arrow" size={16} />
        </Link>
      </div>
      {people.kept.length === 0 ? (
        <div className="profile-empty">
          <p>Sat with someone who really got it? Both say yes after the room, and you&rsquo;ll find each other here.</p>
          <Link href="/speak" className="btn btn-secondary">
            <Icon name="rooms" size={18} />
            Talk to a person
          </Link>
        </div>
      ) : (
        <div className="flex flex-col">
          {people.kept.map((k) => {
            const here = people.here.has(k.id);
            const fresh = people.unread.has(k.id);
            return (
              <Link key={k.id} href={`/people/${k.id}`} className="person-row">
                <span className={`person-dot${here ? ' is-here' : ''}`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold" style={{ color: 'var(--on-ink)' }}>
                    {k.theirs || 'Somebody you sat with'}
                  </span>
                  <span className="block text-[13.5px]" style={{ color: here ? 'var(--accent-lit)' : 'var(--on-ink-faint)' }}>
                    {here ? 'Here now' : `Sat together ${ago(k.madeAt, now)}`}
                    {fresh ? ' · new message' : ''}
                  </span>
                </span>
                <Icon name="arrow" size={16} className="shrink-0" />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ago(at: number, now: number): string {
  const days = Math.floor(Math.max(0, now - at) / (24 * 60 * 60 * 1000));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return `on ${day(at)}`;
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
    <Link href="/assessment" className="card spot is-yours rise rise-1 block px-5 py-5 md:px-7">
      <span className="flex items-center justify-between gap-5">
        <span className="min-w-0">
          <span className="door-kind">
            <i className="door-dot" aria-hidden />
            Something we noticed · not a test
          </span>
          <span className="mt-2 block text-[19px] font-semibold leading-snug" style={{ color: 'var(--on-ink)' }}>
            The same thing has come up {theory.times} times. Ten minutes of talking would tell us if we&rsquo;ve got
            it right.
          </span>
        </span>
        <Icon name="arrow" size={22} className="shrink-0" />
      </span>
    </Link>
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
    <ul className="settle mt-2 flex flex-col gap-2 pl-3" style={{ borderLeft: '2px solid rgb(255 74 28 / 0.4)' }}>
      {[...quotes].reverse().map((q) => (
        <li key={`${q.at}-${q.text}`}>
          <p className="text-[15.5px] leading-relaxed" style={{ color: 'var(--on-ink-read)' }}>
            &ldquo;{q.text}&rdquo;
          </p>
          <p className="text-[13px]" style={{ color: 'var(--on-ink-faint)' }}>
            {day(q.at)}
            {q.about && ` · ${q.about}`}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** The day something was said, short, the way somebody would write it down. */
function day(at: number): string {
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/**
 * What we do not know - the same promise from the other side. A record that
 * only lists what it believes reads as complete; naming the holes is what stops
 * it being mistaken for a verdict. One quiet card.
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
    <section className="card profile-card is-quiet rise rise-4">
      <div className="section-head">
        <h2 className="section-title">What we don&rsquo;t know</h2>
      </div>
      <ul className="flex flex-col gap-3">
        {holes.map((hole) => (
          <li key={hole} className="text-[15px] leading-relaxed" style={{ color: 'var(--on-ink-label)' }}>
            {hole}
          </li>
        ))}
      </ul>
    </section>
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

/** How long they have been here, the way a person says it. */
function since(at: number, now: number): string {
  const days = Math.floor((now - at) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'since today';
  if (days === 1) return 'since yesterday';
  return `for ${days} days`;
}
