'use client';

/**
 * The debrief.
 *
 * The one screen in the product that asks for something instead of offering
 * something. Since 12 September it asks for two things and NEITHER IS OPTIONAL
 * - his rule: "we got to take the feedback of each and every user ... it won't
 * even take 10 seconds or 20 seconds", and then, "the 20 sec, what they have
 * understood, the doubt is not optional".
 *
 *  1. THREE TAPS. How it went; whether the other person actually worked at it
 *     with you (private to us, never shown to anybody); whether you would sit
 *     with them again (only ever revealed as a keep, when both said yes).
 *  2. TWENTY SECONDS on what you understood - whenever the room actually
 *     happened and ran long enough to have been a session. A room that fell
 *     over after forty seconds has nothing in it to understand, and demanding
 *     twenty seconds on it would be the product insisting something occurred.
 *
 * `after.ts` decides which questions a room gets and what is still missing;
 * this screen only draws them. You can close it - the flow's close still works
 * - but the room stays owed: Home says so, Rooms will not let you in, and the
 * database will not take a new doubt (`nothing_owed()` in people.sql).
 *
 * WHY THE TWENTY SECONDS EXISTS. A room leaves nothing said inside it behind -
 * no recording, no transcript - which is the promise that makes people willing
 * to be bad at something out loud in front of a stranger. The cost is that half
 * an hour evaporates unless the person says one sentence about it. This is
 * where a session becomes something the record holds, the only place a
 * partner's read can enter, and the only moment the product knows enough to say
 * what would be worth doing tonight.
 *
 * THE HUMILITY RULE APPLIES HERE MOST OF ALL. Every line in the record panel
 * can be taken out, at the same weight as leaving it in, and taking one out
 * deletes it rather than arguing with it. The one thing the product ever
 * proposes sits on paper because it is the system speaking, and carries a
 * refusal that actually produces a different suggestion.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fitBeside, Stage, useSaying } from '@/components/Saying';
import { Icon } from '@/components/Icons';
import { Panel } from '@/components/ui';
import { Dock } from '@/components/Dock';
import { usePeople } from '@/components/People';
import { useAcross } from '@/lib/across';
import { NOT_YET, asked, missing, stillOpen, talkAbout, type Answers, type Engaged, type How } from '@/lib/after';
import { changes, howLong, type Change, type Step } from '@/lib/debrief';
import { latest as latestDoubt, post as postDoubt } from '@/lib/doubts';
import { holdOpen } from '@/lib/following';
import type { Notice } from '@/lib/reading';
import { forget as forgetBelief, note, ordered, weightOf, ACT_ABOVE } from '@/lib/ledger';
import { update, useLedger } from '@/lib/use-ledger';
import { later } from '@/lib/nudge';
import { useSat, forget as forgetSat, type Sat } from '@/lib/sat';
import { answer as answerSitting } from '@/lib/sittings';
import { useSpoken } from '@/lib/session';
import { named, wordCount } from '@/lib/reading';
import { useDebrief } from '@/lib/understand';
import { READING_OFF, useReadingOn } from '@/lib/answering';
import { useUser } from '@/lib/use-user';
import { consider } from '@/lib/use-checkin';

/** Past this the surface scrolls rather than pushing the paper band off the page. */
const SURFACE_MAX = 'min(34vh, 300px)';

export default function DebriefPage() {
  const { sat, ready } = useSat();
  const { owed, owedKnown } = usePeople();

  // Nothing is rendered until the browser has been asked. Showing "we have
  // nothing" for one frame tells somebody the last half hour is gone when it is
  // sitting in storage.
  if (!ready) return <main className="min-h-screen" />;

  // This tab's own copy first: it knows who left first. Otherwise the room the
  // database says is still owed - the tab was closed, the battery died, this is
  // a different device - which is the whole reason a sitting is written the
  // moment a call comes up.
  if (sat) return <Debrief key={sat.room} sat={sat} knowsWhoLeft />;
  if (owed) {
    return (
      <Debrief
        key={owed.room}
        sat={{
          room: owed.room,
          partner: owed.partner,
          seconds: owed.seconds,
          theyLeft: false,
          at: owed.began + owed.seconds * 1000,
          about: owed.about,
        }}
        knowsWhoLeft={false}
      />
    );
  }
  if (!owedKnown) return <main className="min-h-screen" />;
  return <NothingHappened />;
}

function Debrief({ sat, knowsWhoLeft }: { sat: Sat; knowsWhoLeft: boolean }) {
  const router = useRouter();
  const { user } = useUser();
  const people = usePeople();
  const { ledger } = useLedger(user?.id ?? null);
  const { spoken } = useSpoken();

  const saying = useSaying();
  const { text, speech, focus } = saying;

  const [answers, setAnswers] = useState<Answers>(NOT_YET);
  const [finishing, setFinishing] = useState(false);
  // The answer did not reach the table. They stay, and Done tries again.
  const [unsaved, setUnsaved] = useState(false);
  /** Suggestions they have told us are no use. We do not offer them again. */
  const [refused, setRefused] = useState<string[]>([]);
  /** Lines they have taken out of the record panel. Gone, not down-weighted. */
  const [removed, setRemoved] = useState<string[]>([]);

  /**
   * The clock is the moment the room ended, not the moment of this render.
   *
   * Deliberate: everything on this screen is about one session, so a `now` that
   * moves while somebody is talking would make the receipts drift under them and
   * would re-fire the read on every tick.
   */
  const now = sat.at;
  const doubt = spoken?.text ?? sat.about ?? '';
  const partner = Boolean(sat.partner);
  // Whether they came in with a doubt of their own. The room records what it
  // was about; somebody who walked into another person's room to help has
  // nothing there, and nothing to be asked about.
  const hasDoubt = Boolean(sat.about?.trim());
  const said = wordCount(text);
  const ask = asked(answers, sat.seconds, partner, hasDoubt);
  const talk = talkAbout(answers.how, ask.solved ? answers.solved : null);
  const lacking = missing(answers, said, sat.seconds, partner, hasDoubt);

  /**
   * The lines already on the record, sent so that the same observation coming
   * round again comes back in the SAME words and therefore strengthens what is
   * there instead of forking a near-duplicate. See DEBRIEF_SYSTEM in reader.ts -
   * without this the record never learns that anything is a pattern.
   */
  const held = useMemo(
    () =>
      ordered(ledger, now)
        .filter((b) => weightOf(b, now) >= ACT_ABOVE)
        .map((b) => b.text),
    [ledger, now],
  );

  const minutes = Math.round(sat.seconds / 60);
  const read = useDebrief({ doubt, said: text, minutes, held, refused });

  // What they were working on, in the words they used for it. Filed with any
  // quote that goes on the record so a sentence a fortnight old still has
  // something around it. Empty when they never named anything, which is fine -
  // we do not assign a subject to somebody's own words.
  const about = named(doubt)[0];

  /**
   * The one message the two of them send each other.
   *
   * Open for as long as this screen is, closed on the way out, nothing stored
   * either side of it. What we would send is shown below and does not go until
   * they say so; what arrives is theirs and goes on the record as theirs.
   */
  const across = useAcross(sat.room);
  const [notSending, setNotSending] = useState<string[]>([]);
  const mine = read.aboutThem.filter((n) => !notSending.includes(n.text));

  const live = read.notices.filter((n) => !removed.includes(n.text));
  const theirs = across.theirs.filter((n) => !removed.includes(n.text));
  const rows = changes(ledger, live, now, theirs).filter((c) => !removed.includes(c.text));
  const step = read.step && !refused.includes(read.step.what) ? read.step : null;

  const listen = useCallback(() => {
    speech.start();
    focus();
  }, [speech, focus]);

  // Speaking and editing share a keyboard, so the microphone toggle cannot be
  // the space bar. Escape is not a character anybody types into a sentence.
  useEffect(() => {
    if (!ask.speak) return;
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (speech.listening) speech.stop();
      else listen();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [speech, listen, ask.speak]);

  /**
   * Wrong means gone.
   *
   * A line that came from this session simply never gets written. One that was
   * already on the record comes off it now - not down-weighted, not kept for the
   * model. If somebody has to fight their own record, the record is not theirs.
   */
  const takeOut = useCallback(
    (change: Change) => {
      setRemoved((prev) => (prev.includes(change.text) ? prev : [...prev, change.text]));
      if (user) update(user.id, (l) => forgetBelief(l, change.id));
    },
    [user],
  );

  /**
   * Done.
   *
   * Pressing this is the person letting the panel stand, and that is the only
   * way any of it reaches the record - not what we read, but what they saw us
   * read and did not take out. `unchanged` rows are not written: a session that
   * proved nothing about a belief must not refresh its date, or every session
   * would quietly keep everything alive forever and nothing would ever fade.
   *
   * Then the answer about the room goes, once. If it is the second "yes", the
   * two of them have just kept each other, and the next screen is the thread
   * between them - the one place in the product they can agree a time.
   */
  const finish = useCallback(
    async (remind: boolean) => {
      if (lacking || finishing) return;
      setFinishing(true);
      // Words still being heard count: they are part of what was said.
      setUnsaved(false);
      const tail = await speech.finish();
      const spokeAll = tail ? `${text} ${tail}`.trim() : text;
      speech.stop();

      // The answer about the room first: if it does not land, nothing else is
      // written and they stay here to try again - moving on would leave the
      // room owed, and owing keeps them out of Rooms.
      const { pair, saved } = await answerSitting(sat.room, answers, partner);
      if (!saved) {
        setUnsaved(true);
        setFinishing(false);
        return;
      }

      if (user && ask.speak) {
        update(user.id, (l) =>
          rows
            .filter((c) => c.kind !== 'unchanged')
            .reduce(
              (acc, c) =>
                note(
                  acc,
                  {
                    text: c.text,
                    source: c.source,
                    confident: c.confident,
                    quote: c.quote ? { text: c.quote, at: now, about } : undefined,
                  },
                  now,
                ),
              l,
            ),
        );
        if (remind && step) later(user.id, { what: step.what, because: step.because, from: now });
      }

      // Solved is a moment the engine may want to build on (checkin.ts). Asked
      // within its limits and never waited for: an offer, if one comes, is a
      // card on Home.
      if (user && answers.solved === true) void consider(user.id, 'solved');
      people.settle();
      if (pair) people.refresh();

      // "Put my room back up", pressed in the room - honoured now that the
      // answer is in, unless they have just said it is solved. Straight to the
      // table rather than through the lobby's own post, which still believes an
      // answer is owed until it re-reads.
      const backUp = Boolean(sat.putBack && user && spoken?.text && !pair && answers.solved !== true);
      if (backUp && user && spoken?.text) {
        await postDoubt(user.id, spoken.text, spoken.notices ?? [], spoken.asks ?? [], null, spoken.brief ?? null);
      }

      // NO DOUBT LEFT HANGING (18 September). The room closed their doubt the
      // moment it opened; if it did not solve it, it is held now - on Home as
      // STILL OPEN - and the next screen is what happens to it. The row it came
      // from carries the whole of their words; the room's note of it is a
      // stand-in when it was never posted (a room by code).
      let next: string | null = null;
      if (user && !backUp && stillOpen(answers, hasDoubt)) {
        const row = await latestDoubt(user.id).catch(() => null);
        const key = holdOpen(user.id, {
          id: row?.id ?? null,
          said: row?.said || spoken?.text || sat.about || '',
          asks: row?.asks.length ? row.asks : (spoken?.asks ?? []),
          // Where they got to, so a worked answer starts there.
          after: ask.speak ? spokeAll : '',
        });
        next = `/doubt?key=${encodeURIComponent(key)}`;
      }

      forgetSat();
      router.push(next ?? (pair ? `/people/${pair}` : backUp ? '/lobby' : '/record'));
    },
    [
      lacking,
      finishing,
      speech,
      user,
      ask.speak,
      rows,
      now,
      about,
      step,
      sat,
      answers,
      partner,
      people,
      spoken,
      router,
      hasDoubt,
      text,
    ],
  );

  /*
   * REDRAWN 24 SEPTEMBER. His words: "even after the room... I seriously
   * couldn't feel that professional touch". It was a line of caps and three
   * rows of buttons floating on an empty screen. Now the first question IS the
   * heading, the others are cards you answer with one tap each, and the few
   * words after sit on the same stage as every other screen where somebody
   * talks, with what they change on your record in a panel beside it.
   */
  const where = [howLong(sat.seconds), about ? keyWords(doubt) : ''].filter(Boolean).join(' · ');

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="screen-head">
        <div className="stagger min-w-0">
          <p className="eyebrow">
            YOUR ROOM <b>{where}</b>
            {knowsWhoLeft && <b>{sat.theyLeft ? '· THEY LEFT FIRST' : '· YOU LEFT FIRST'}</b>}
          </p>
          <h1 className="screen-title">How did it go?</h1>
          <div className="choices mt-5" role="group" aria-label="How did it go">
            {HOW.map((o) => (
              <Choice
                key={o.value}
                on={answers.how === o.value}
                onPick={() => setAnswers((was) => ({ ...was, how: o.value }))}
              >
                {o.label}
              </Choice>
            ))}
          </div>
        </div>
        {/* The room was peer to peer and we never heard a word of it. This
            screen is not the room, and saying so is the difference between a
            promise kept and a promise fudged. */}
        <p className="t-label mt-4 md:mt-0 md:max-w-[26ch] md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          NOTHING SAID INSIDE THE ROOM EVER REACHED US
        </p>
      </header>

      <div className="px-5 pt-8 md:px-16">
        <Taps
          answers={answers}
          partner={partner}
          askEngaged={ask.engaged}
          askSolved={ask.solved}
          onChange={(next) => setAnswers((was) => ({ ...was, ...next }))}
        />
      </div>

      {ask.speak && (
        <div className="grid flex-1 content-start gap-5 px-5 pt-10 md:px-16 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-6">
          <section className="min-w-0">
            {/* Asked like a person would, and never about a role - see
                talkAbout in after.ts. It follows the taps above, so it
                changes as they answer. */}
            <p className="eyebrow">IN YOUR WORDS</p>
            <h2 className="t-head mt-2 max-w-[34ch]" style={{ fontWeight: 700 }}>
              {talk.lead}
            </h2>
            <p className="t-read mt-2 max-w-[60ch]" style={{ color: 'var(--on-ink-label)' }}>
              {talk.hint}
            </p>

            <div className="mt-6">
              <Stage
                saying={saying}
                label="HOW THE ROOM WENT"
                placeholder={[
                  'Press the microphone and say it however it comes out.',
                  'Go on. What actually happened in there?',
                ]}
                maxHeight={SURFACE_MAX}
                minHeight="min(18vh, 160px)"
                type={fitBeside(text.length + speech.interim.length)}
              />
            </div>
          </section>

          {/* On a phone your own words come first. Reading what we think it
              changed before you have said anything gets the order of the
              product backwards. */}
          <aside className="flex min-w-0 flex-col gap-5">
            <Record
              rows={rows}
              removed={removed}
              said={said}
              reading={read.reading}
              settled={read.settled}
              unread={read.settled && read.source === 'none'}
              onTakeOut={takeOut}
            />

            <Theirs
              mine={mine}
              sent={across.sent}
              got={across.theirs.length}
              onDrop={(text) => setNotSending((prev) => [...prev, text])}
              onSend={() => across.send(mine)}
            />
          </aside>
        </div>
      )}

      {ask.speak && (
        <Next
          step={step}
          waiting={said > 0 && !read.settled}
          onRefuse={() => {
            if (step) setRefused((prev) => [...prev, step.what]);
          }}
        />
      )}

      <div aria-hidden className="h-10 shrink-0" />

      {ask.speak ? (
        <Dock
          listening={speech.listening}
          supported={speech.supported}
          onMic={speech.listening ? speech.stop : listen}
          left={
            step && !lacking ? (
              <button type="button" onClick={() => void finish(true)} className="btn-quiet">
                REMIND ME TOMORROW
              </button>
            ) : null
          }
          right={<Done lacking={lacking} finishing={finishing} unsaved={unsaved} onDone={() => void finish(false)} />}
        />
      ) : (
        <div className="action-bar is-pinned">
          <Done lacking={lacking} finishing={finishing} unsaved={unsaved} onDone={() => void finish(false)} />
        </div>
      )}
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------ */

const HOW: { value: How; label: string }[] = [
  { value: 'helped', label: 'It helped' },
  { value: 'some', label: 'A bit' },
  { value: 'no', label: 'Not really' },
  { value: 'dropped', label: 'It never really started' },
];

const ENGAGED: { value: Engaged; label: string }[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'partly', label: 'Partly' },
  { value: 'no', label: 'Not really' },
];

/**
 * The rest of the questions, one tap each, as cards. The first one - how it
 * went - is the screen's heading.
 *
 * The one about the other person says who sees it - nobody but us, never as a
 * number, never to them. The last says the one thing that makes it safe to
 * answer honestly: a no is never passed on.
 */
function Taps({
  answers,
  partner,
  askEngaged,
  askSolved,
  onChange,
}: {
  answers: Answers;
  partner: boolean;
  askEngaged: boolean;
  askSolved: boolean;
  onChange: (next: Partial<Answers>) => void;
}) {
  const any = askSolved || askEngaged || partner;
  if (!any) return null;
  return (
    <div className="stagger grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {/* No doubt left hanging (18 September). A "not yet" is not a failure
          of anybody's: it keeps the doubt open, and the next screen is what
          happens to it. */}
      {askSolved && (
        <Question
          label="YOUR DOUBT"
          done={answers.solved !== null}
          note={answers.solved === false ? 'WE’LL KEEP IT OPEN FOR YOU' : 'SOLVED, OR STILL OPEN?'}
        >
          <Choice on={answers.solved === true} onPick={() => onChange({ solved: true })}>
            Solved
          </Choice>
          <Choice on={answers.solved === false} onPick={() => onChange({ solved: false })}>
            Not yet
          </Choice>
        </Question>
      )}

      {askEngaged && (
        <Question label="DID THEY WORK AT IT WITH YOU" done={answers.engaged !== null} note="ONLY WE SEE THIS, NEVER THEM">
          {ENGAGED.map((o) => (
            <Choice key={o.value} on={answers.engaged === o.value} onPick={() => onChange({ engaged: o.value })}>
              {o.label}
            </Choice>
          ))}
        </Question>
      )}

      {partner && (
        <Question label="SIT WITH THEM AGAIN" done={answers.again !== null} note="ONLY IF THEY SAY YES TOO. A NO IS NEVER PASSED ON">
          <Choice on={answers.again === true} onPick={() => onChange({ again: true })}>
            Yes
          </Choice>
          <Choice on={answers.again === false} onPick={() => onChange({ again: false })}>
            No
          </Choice>
        </Question>
      )}
    </div>
  );
}

function Question({
  label,
  note,
  done,
  children,
}: {
  label: string;
  note?: string;
  done: boolean;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="panel flex flex-col">
      <legend className="sr-only">{label}</legend>
      <div className="panel-head">
        <span>{label}</span>
        {done && (
          <span style={{ color: 'var(--accent)' }} aria-label="Answered">
            <Icon name="check" size={16} />
          </span>
        )}
      </div>
      <div className="panel-body flex flex-1 flex-col justify-between gap-4">
        <div className="choices">{children}</div>
        {note && (
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            {note}
          </p>
        )}
      </div>
    </fieldset>
  );
}

function Choice({
  on,
  onPick,
  children,
}: {
  on: boolean;
  onPick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" aria-pressed={on} onClick={onPick} className="btn btn-secondary choice">
      {children}
    </button>
  );
}

/**
 * The one way on, and while it is shut it says the one thing that opens it -
 * never a dead button with nothing on it. See `missing` in after.ts.
 */
function Done({
  lacking,
  finishing,
  unsaved,
  onDone,
}: {
  lacking: string | null;
  finishing: boolean;
  /** The last press did not save. */
  unsaved: boolean;
  onDone: () => void;
}) {
  return (
    <>
    {unsaved && !finishing && (
      <p className="settle t-label" style={{ color: 'var(--accent)' }}>
        THAT DIDN&rsquo;T SAVE. CHECK YOUR CONNECTION.
      </p>
    )}
    <button
      type="button"
      onClick={onDone}
      disabled={Boolean(lacking) || finishing}
      className={lacking ? 'btn btn-secondary' : 'btn btn-primary act-accent'}
    >
      {lacking ?? (finishing ? 'Saving' : unsaved ? 'Try again' : 'Done')}
      {!lacking && !finishing && <Icon name="check" size={18} />}
    </button>
    </>
  );
}

/**
 * What this session does to the record, shown BEFORE any of it is written.
 *
 * The order is deliberate: what today produced, then what today did not touch.
 * A panel that only ever grew would be a product quietly convincing itself it
 * understands somebody, and the second half is the honest half.
 */
function Record({
  rows,
  removed,
  said,
  reading,
  settled,
  unread,
  onTakeOut,
}: {
  rows: Change[];
  removed: string[];
  said: number;
  reading: boolean;
  settled: boolean;
  /** Nothing read it. There is no word list that could - see understand.ts. */
  unread: boolean;
  onTakeOut: (change: Change) => void;
}) {
  const on = useReadingOn();
  return (
    <Panel
      title="WHAT THIS CHANGES ON YOUR RECORD"
      meta={reading ? <i className="live-dot is-on" aria-label="Reading" /> : null}
    >
      {said === 0 && (
        <p className="panel-empty">Fills in while you talk. Nothing is written until you press Done.</p>
      )}

      {unread && (
        <p className="panel-empty" style={{ color: 'var(--accent)' }}>
          {on === false ? `${READING_OFF}.` : 'We couldn’t read that back.'}
        </p>
      )}

      {rows.length > 0 && (
        <ul className="rows">
          {rows.map((row) => (
            <li key={row.id} className="settle px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <p
                  className="t-read"
                  style={{
                    lineHeight: 1.35,
                    fontWeight: 600,
                    color: row.kind === 'unchanged' ? 'var(--on-ink-label)' : 'var(--on-ink)',
                  }}
                >
                  {row.text}
                </p>
                <span className={`chip shrink-0${row.kind === 'new' ? ' is-accent' : ''}`}>
                  {row.kind === 'new' ? 'NEW' : row.kind === 'stronger' ? 'STRONGER' : 'SAME'}
                </span>
              </div>
              <p className="t-read mt-1" style={{ color: 'var(--on-ink-label)', lineHeight: 1.4 }}>
                {row.because}
              </p>
              {/* The way to say no, in the same place on every row. This panel is
                  the product saying what it thinks about somebody; a record with
                  no way out of it is not theirs. */}
              <button type="button" onClick={() => onTakeOut(row)} className="btn-quiet" style={{ minHeight: 34 }}>
                {row.kind === 'new' ? 'DON’T WRITE THAT DOWN' : 'TAKE IT OFF MY RECORD'}
              </button>
            </li>
          ))}
        </ul>
      )}

      {settled && !unread && rows.length === 0 && said > 0 && <p className="panel-empty">Nothing changes.</p>}

      {/* Kept on screen struck through rather than vanishing. A correction that
          leaves no trace asks somebody to trust that it landed. */}
      {removed.length > 0 && (
        <div className="px-5 py-4" style={{ borderTop: '1px solid var(--ink-card-edge)' }}>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            TAKEN BACK OUT
          </p>
          <ul className="mt-1">
            {removed.map((text) => (
              <li
                key={text}
                className="t-read"
                style={{
                  color: 'var(--on-ink-faint)',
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
    </Panel>
  );
}

/**
 * The one thing one person says to the other.
 *
 * An outside read of yourself is the single thing this product can produce that
 * nothing else can - you cannot hear how you sound explaining something you half
 * understand, and somebody who sat through it can. It is also the one place
 * where one person's words land on another person's record, which is why the
 * person who said it sees it here BEFORE it goes and can drop any line.
 *
 * It is best-effort and the copy says so plainly. It reaches them only if they
 * are still on their own debrief. Nothing is queued and nothing is stored.
 * NOTE this is not the answer to "did they actually work at it with you": that
 * one IS kept, privately, and is never shown to them or anybody - see after.ts.
 * This is what you choose to tell them, and they can delete it.
 */
function Theirs({
  mine,
  sent,
  got,
  onDrop,
  onSend,
}: {
  mine: Notice[];
  sent: boolean;
  /** How many of theirs arrived. They are already in the record panel above. */
  got: number;
  onDrop: (text: string) => void;
  onSend: () => void;
}) {
  if (mine.length === 0 && got === 0) return null;

  return (
    <Panel title={sent ? 'WHAT WENT TO THEM' : 'WHAT YOU SAID ABOUT THEM'} meta={got > 0 ? <span style={{ color: 'var(--accent)' }}>THEY SENT YOU ONE</span> : null}>
      {mine.length > 0 && (
        <>
          <ul className="rows">
            {mine.map((n) => (
              <li key={n.text} className="settle flex items-start justify-between gap-3 py-3 pl-5 pr-3">
                <p className="t-read" style={{ color: 'var(--on-ink)', lineHeight: 1.4 }}>
                  {n.text}
                </p>
                {!sent && (
                  <button
                    type="button"
                    onClick={() => onDrop(n.text)}
                    className="icon-btn shrink-0"
                    title="Don't send that"
                    aria-label={`Don't send: ${n.text}`}
                  >
                    <Icon name="close" size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="px-5 py-4" style={{ borderTop: '1px solid var(--ink-card-edge)' }}>
            {sent ? (
              <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                GONE, IF THEY WERE STILL THERE.
              </p>
            ) : (
              <>
                <button type="button" onClick={onSend} className="btn btn-secondary">
                  Send that to them
                </button>
                <p className="t-label mt-2" style={{ color: 'var(--on-ink-faint)' }}>
                  ONLY REACHES THEM IF THEY&rsquo;RE STILL ON THIS SCREEN.
                </p>
              </>
            )}
          </div>
        </>
      )}
      {/* This line has to stay true as the screen changes. What is actually
          true is worth more than what is most reassuring. */}
      {mine.length === 0 && (
        <p className="panel-empty">What they noticed is in the panel above. It isn&rsquo;t a score, and you can take it out.</p>
      )}
    </Panel>
  );
}

/**
 * The one thing this product ever proposes.
 *
 * On paper, because paper means the system is the one speaking, and this is the
 * only moment on this screen where it is. It is allowed to propose here for one
 * reason: it is proposing from something that happened twenty seconds ago
 * rather than from a syllabus. And the refusal is real - it goes back and asks
 * for a different one rather than closing a panel.
 */
function Next({
  step,
  waiting,
  onRefuse,
}: {
  step: Step | null;
  waiting: boolean;
  onRefuse: () => void;
}) {
  if (waiting) {
    return (
      <div className="px-5 pt-8 md:px-16">
        <div className="panel on-paper px-5 py-5 md:px-7">
          <p className="eyebrow">
            <span className="breathe">●</span> READING WHAT YOU SAID
          </p>
        </div>
      </div>
    );
  }

  if (!step) return null;

  const [before, after] = step.stress ? splitOnce(step.because, step.stress) : [step.because, null];

  return (
    <div className="px-5 pt-8 md:px-16">
      <section className="panel on-paper settle grid gap-6 px-5 py-6 md:grid-cols-2 md:gap-10 md:px-7 md:py-7">
        <div>
          <p className="eyebrow">DO THIS NEXT, WHILE IT&rsquo;S WARM</p>
          <p className="rise t-head mt-3 max-w-[20ch]" style={{ fontWeight: 700 }}>
            {opening(step.what)}
          </p>
        </div>
        <div>
          <p className="t-read max-w-[52ch]">
            {before}
            {step.stress && <span style={{ color: 'var(--on-paper)', fontWeight: 600 }}>{step.stress}</span>}
            {after}
          </p>
          <p className="t-label mt-3">A GUESS AT WHAT WOULD BE WORTH AN HOUR.</p>
          <button type="button" onClick={onRefuse} className="btn-quiet mt-1" style={{ color: 'var(--accent)' }}>
            NO USE, SUGGEST SOMETHING ELSE
          </button>
        </div>
      </section>
    </div>
  );
}

/**
 * Arrived here without a room behind them - a bookmark, a refreshed tab after
 * finishing, a link. Not an error, so it does not read as one.
 */
function NothingHappened() {
  const router = useRouter();
  return (
    <main className="flex min-h-screen shrink-0 flex-col justify-between gap-16">
      <div className="stagger px-5 pt-11 md:px-16">
        <p className="eyebrow">NO ROOM BEHIND THIS</p>
        <h1 className="screen-title max-w-[18ch]">There&rsquo;s nothing here to ask you about.</h1>
        <p className="screen-sub">This screen is for the minutes after you&rsquo;ve sat with somebody.</p>
      </div>

      <div className="action-bar">
        <button type="button" onClick={() => router.push('/speak')} className="btn btn-primary">
          <Icon name="mic" size={18} />
          Say what you&rsquo;re stuck on
        </button>
      </div>
    </main>
  );
}

/* ---- helpers ----------------------------------------------------------- */

/**
 * What the room was about, in their own words.
 *
 * NOT a topic label, and it must never become one - it is only ever a phrase
 * they said themselves, it is only ever on their own screen, and when they did
 * not name anything the header simply does not carry that segment rather than
 * reaching for a category. Two at most: a header is read in a glance.
 */
function keyWords(doubt: string): string {
  return named(doubt).slice(0, 2).join(', ').toUpperCase();
}

/**
 * The margin writes fragments; a thing set at forty-four points is read as a
 * heading and has to start like one. Only the first letter - "iterative DP" and
 * "TLE" keep whatever case the person's own vocabulary gave them.
 */
function opening(text: string): string {
  const trimmed = text.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : trimmed;
}

/** First occurrence only, so a stressed word that repeats is not accented twice. */
function splitOnce(text: string, needle: string): [string, string | null] {
  const at = text.indexOf(needle);
  if (at < 0) return [text, null];
  return [text.slice(0, at), text.slice(at + needle.length)];
}
