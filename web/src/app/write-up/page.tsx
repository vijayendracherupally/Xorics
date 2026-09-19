'use client';

/**
 * Writing up an interview.
 *
 * Spoken, like everything else here, and for a harder reason than usual. An
 * interview has real structure - rounds, a role, a package, an outcome - and
 * the lazy answer is a form with a dropdown for each. That form collects only
 * the tidy half of what somebody knows and gets abandoned in the middle, and
 * what it throws away is exactly the part anybody is reading for: that the
 * second question was a graph problem pretending to be a grid, and that it took
 * twenty minutes to spot.
 *
 * SO: NO FORM AND NO DROPDOWNS. They tell it like they would tell a friend, and
 * the structure forms beside them while they talk, correctable at any point.
 * What is still missing is named rather than demanded, and asked for at the END
 * rather than as an interruption.
 *
 * NOTHING IS PUBLISHED UNTIL THEY READ IT BACK AND AGREE. The same rule as
 * everywhere else in this product: the system proposes, the person disposes -
 * and here what is being proposed is a public document with their interview in
 * it, so the reading-back step is not a nicety.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fitBeside, MicNotes, Surface, useSaying } from '@/components/Saying';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import { useUser } from '@/lib/use-user';
import {
  BLANK,
  HOWS,
  OUTCOMES,
  enough,
  missing,
  readPackage,
  shortOf,
  type How,
  type Outcome,
  type Round,
  type Writeup,
} from '@/lib/writeup';
import { NOT_PUBLISHED, usePost, useWriteups } from '@/lib/writeups';
import {
  MARKED,
  cleanConcerns,
  concernLine,
  fieldsOf,
  liveConcerns,
  problemLine,
  problemsIn,
  type Concern,
} from '@/lib/moderation';
import { GIVE_UP_MS, TRIES } from '@/lib/understand';
import { READING_OFF, useReadingOn } from '@/lib/answering';
import { authHeaders, DENIED, Denied, refusalOf, type Refusal } from '@/lib/api';

/** Past this the surface scrolls rather than pushing the panel off the page. */
const SURFACE_MAX = 'min(40vh, 360px)';

/**
 * How long they must stop before the shape re-forms.
 *
 * Long. Somebody telling a story pauses constantly, the call takes a couple of
 * seconds, and a panel that rewrote itself every time they drew breath would be
 * the most distracting thing on the screen while they are trying to remember
 * round three.
 */
const FORM_AFTER = 5_000;

/** Below this there is not enough said for a shape to form. */
const FORM_MIN_CHARS = 40;

export default function WriteUpPage() {
  const router = useRouter();
  const { user } = useUser();
  const shelf = useWriteups();
  const post = usePost();

  const saying = useSaying();
  const { text, speech, focus } = saying;

  const [shape, setShape] = useState<Writeup>(BLANK);
  const [reading, setReading] = useState(false);
  const [formed, setFormed] = useState(false);
  /**
   * The read was tried and did not come back with a shape.
   *
   * Distinct from `!formed`, which is also true before anybody has said a word
   * - and telling those two apart is the whole point. "Nothing yet" is a true
   * thing to say to somebody who has not spoken and a false one to somebody who
   * has told us everything and is waiting on us.
   */
  const [failed, setFailed] = useState(false);
  const readingOn = useReadingOn();
  /** Why, when it was refused rather than lost - signed out, or today's reading used. */
  const [denied, setDenied] = useState<Refusal | null>(null);
  /** Bumped by `again()`, which is the only way a failed read is retried. */
  const [asked, setAsked] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** What the reading noticed that should not go on a public page. Proposals, never a gate. */
  const [concerns, setConcerns] = useState<Concern[]>([]);

  /** Fields the person has edited themselves. A read never overwrites these. */
  const touched = useRef<Set<keyof Writeup>>(new Set());

  /** How much of the text the current shape was formed from. */
  const formedFrom = useRef(0);
  const busy = useRef(false);

  /**
   * The same deadline and the same one silent retry as every other read.
   *
   * THIS SCREEN HAD NEITHER, and it was the worst place in the product not to
   * have them. `fetch` has no timeout of its own, so a request that never came
   * back left the dot breathing for ever; and the way on is gated on a shape
   * that ONLY this call ever produces, so a read that failed - a key out of
   * credit, a dropped request, no key configured at all - left somebody who had
   * just told us their whole interview unable to reach the screen where the
   * fields are, unable to publish, and reading "it fills in once you have said
   * enough for a shape". That is our network, phrased as a remark about how
   * well they told it. See `failed` below for the other half of the fix.
   */
  useEffect(() => {
    if (reviewing) return;
    if (text.length < FORM_MIN_CHARS || text.length === formedFrom.current) return;

    let dropped = false;

    const run = async () => {
      if (busy.current) return;
      busy.current = true;
      formedFrom.current = text.length;
      setReading(true);
      let why: Refusal | null = null;

      for (let attempt = 1; attempt <= TRIES && !dropped; attempt += 1) {
        const stop = new AbortController();
        const deadline = setTimeout(() => stop.abort(), GIVE_UP_MS);
        try {
          const r = await fetch('/api/writeup', {
            method: 'POST',
            headers: await authHeaders(),
            body: JSON.stringify({ said: text }),
            signal: stop.signal,
          });
          if (!r.ok) {
            const no = refusalOf(r.status);
            if (no) throw new Denied(no);
            throw new Error(String(r.status));
          }
          const data = (await r.json()) as Record<string, unknown>;
          // A reply that fell back to the word list has no shape in it. From
          // where somebody is sitting that is the same as no reply, so it is
          // told the same way rather than leaving the panel silently empty.
          if (data.source !== 'model') throw new Error('nothing formed');
          if (dropped) return;
          setFormed(true);
          setFailed(false);
          setDenied(null);
          // Anything they have corrected by hand wins. The panel is theirs the
          // moment they touch it, and a later read must not undo an edit.
          setShape((was) => merge(was, data, touched.current));
          setConcerns(cleanConcerns(data.concerns, text));
          busy.current = false;
          setReading(false);
          return;
        } catch (error) {
          // A refusal will not change on a second asking. Anything else is
          // transient far more often than not, so the first one is ours alone.
          if (error instanceof Denied) {
            why = error.why;
            break;
          }
        } finally {
          clearTimeout(deadline);
        }
      }

      busy.current = false;
      if (dropped) return;
      setReading(false);
      setFailed(true);
      setDenied(why);
    };

    const timer = setTimeout(() => void run(), FORM_AFTER);

    return () => {
      dropped = true;
      clearTimeout(timer);
    };
  }, [text, reviewing, asked]);

  /** Try the read again by hand. Offered wherever the failure is admitted. */
  const again = useCallback(() => {
    formedFrom.current = 0;
    setFailed(false);
    setAsked((n) => n + 1);
  }, []);

  const edit = useCallback((key: keyof Writeup, value: unknown) => {
    touched.current.add(key);
    setShape((was) => ({ ...was, [key]: value }) as Writeup);
  }, []);

  const listen = useCallback(() => {
    speech.start();
    focus();
  }, [speech, focus]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (speech.listening) speech.stop();
      else listen();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [speech, listen]);

  const publish = useCallback(async () => {
    setPublishing(true);
    setError(null);
    const result = await post(shape, user?.id ?? null);
    if (!result.ok) {
      setError(result.error);
      setPublishing(false);
      return;
    }
    router.push(`/experiences/${result.id}`);
  }, [post, shape, user, router]);

  const gaps = missing(shape);

  if (reviewing) {
    return (
      <ReadItBack
        shape={shape}
        gaps={gaps}
        concerns={concerns}
        local={shelf.kind === 'local'}
        publishing={publishing}
        error={error}
        onEdit={edit}
        onBack={() => setReviewing(false)}
        onPublish={publish}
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
          {'  '}
          {speech.listening ? 'LISTENING' : 'PAUSED'}
          {'  /  '}WRITING UP AN INTERVIEW
        </p>
      </header>

      {shelf.ready && shelf.kind === 'local' && (
        <p className="t-label mt-9 max-w-[88ch] px-5 md:px-16" style={{ color: 'var(--accent)' }}>
          {NOT_PUBLISHED}
        </p>
      )}

      <div className="flex flex-1 flex-col gap-12 px-5 pt-12 md:flex-row md:gap-14 md:px-16">
        <section className="min-w-0 flex-1">
          <h1 className="t-display max-w-[18ch]">Just tell it like you would tell a friend.</h1>

          <div className="mt-9">
            <Surface
              saying={saying}
              label="What happened in the interview"
              placeholder={[
                'Press the microphone and start with the company.',
                'Go on — which company, and what were the rounds?',
              ]}
              maxHeight={SURFACE_MAX}
              type={fitBeside(text.length + speech.interim.length)}
            />
          </div>

          <MicNotes speech={speech} />
        </section>

        <aside
          className="w-full shrink-0 border-t pt-9 md:w-[420px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
          style={{ borderColor: 'var(--ink-rule)' }}
        >
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            AS YOU TALK
            {reading && (
              <>
                {'  '}
                <span className="breathe" style={{ color: 'var(--accent)' }}>
                  ●
                </span>
              </>
            )}
          </p>

          {/*
            THREE DIFFERENT THINGS USED TO RENDER AS ONE. "Nothing yet — it
            fills in once you have said enough for a shape" is true before
            somebody speaks, and a remark about how well they told it after our
            own read has failed. Failing is ours to own, in the same words the
            intake uses for the same situation, with a way to try it again and
            the fields open in the meantime so nothing is blocked on us.
          */}
          {failed ? (
            <div className="mt-5">
              <p className="t-label max-w-[46ch]" style={{ color: 'var(--accent)' }}>
                {denied
                  ? DENIED[denied]
                  : readingOn === false
                    ? `${READING_OFF} — FILL IT IN BELOW.`
                    : 'THAT ONE IS ON US — NOTHING FORMED.'}
              </p>
              {/* Refused, a second try would only be refused again - and with
                  no reading at all, there is nothing to try. */}
              {!denied && readingOn !== false && (
                <button
                  type="button"
                  onClick={again}
                  className="t-label mt-1 cursor-pointer underline decoration-1 underline-offset-4"
                  style={{ color: 'var(--on-ink-label)' }}
                >
                  TRY IT AGAIN
                </button>
              )}
            </div>
          ) : !formed ? (
            <p className="t-label mt-5 max-w-[46ch]" style={{ color: 'var(--on-ink-drop)' }}>
              nothing yet
            </p>
          ) : null}

          {(formed || failed) && (
            <>
              <Formed label="COMPANY" value={shape.company} onChange={(v) => edit('company', v)} />
              <Formed label="WHEN" value={shape.happened} onChange={(v) => edit('happened', v)} />
              <Formed
                label="ROUNDS"
                value={shape.rounds.length ? `${shape.rounds.length}` : ''}
                readOnly
              />
              <Formed label="ROLE" value={shape.role} onChange={(v) => edit('role', v)} />
            </>
          )}

          {gaps.length > 0 && formed && (
            <p className="t-label mt-7 max-w-[46ch]" style={{ color: 'var(--on-ink-faint)' }}>
              STILL MISSING &mdash; {gaps.join(', ').toUpperCase()}
            </p>
          )}

          {/* The one line of the old "what gets published with it" list that
              somebody deciding whether to post actually needs. */}
          <p className="t-label rule-top mt-9 pt-6" style={{ color: 'var(--accent)' }}>
            NEVER YOUR NAME, NEVER YOUR COLLEGE
          </p>
        </aside>
      </div>

      {/*
        A DEAD WAY ON SAYS WHAT IT IS WAITING FOR, directly above itself. The
        button used to carry the whole sentence - "Say the company and you can
        read it back" - which does not fit beside a microphone on a phone, so
        the sentence moved up a line and the button keeps two words.
      */}
      <p className="t-label px-5 pb-4 pt-10 md:px-16" style={{ color: 'var(--on-ink-label)' }}>
        {enough(shape)
          ? ''
          : failed
            ? 'NOTHING FORMED — YOU CAN FILL IT IN YOURSELF.'
            : `SAY ${(shortOf(shape) ?? 'a little more').toUpperCase()} AND YOU CAN READ IT BACK.`}
      </p>

      {/*
        PINNED, because this is a speaking surface and the page grows while
        somebody talks. THE WAY ON OPENS WHEN THE READ FAILS: `enough(shape)` is
        only ever satisfied by the extraction, so a failed read used to leave
        somebody who had told us their whole interview in front of an inert
        button - our network telling them they had not spoken. The gate that has
        to hold is the one on PUBLISHING, and it still does.
      */}
      <Dock
        listening={speech.listening}
        supported={speech.supported}
        onMic={speech.listening ? speech.stop : listen}
        left={
          <Link href="/experiences" className="btn-quiet">
            NOT NOW
          </Link>
        }
        right={
          <button
            type="button"
            onClick={() => {
              speech.stop();
              setReviewing(true);
            }}
            disabled={!enough(shape) && !failed}
            className="btn btn-primary"
          >
            {failed && !enough(shape) ? 'Fill it in' : 'Read it back'}
            <Icon name="arrow" size={18} />
          </button>
        }
      />
    </main>
  );
}

/* ---- reading it back ---------------------------------------------------- */

/**
 * The last screen before it is public.
 *
 * Everything is editable here, including the things nobody said - this is where
 * the missing fields get asked for, at the end, rather than interrupting
 * somebody halfway through remembering round three. Publishing is a separate,
 * deliberate press.
 */
function ReadItBack({
  shape,
  gaps,
  concerns,
  local,
  publishing,
  error,
  onEdit,
  onBack,
  onPublish,
}: {
  shape: Writeup;
  gaps: string[];
  concerns: Concern[];
  local: boolean;
  publishing: boolean;
  error: string | null;
  onEdit: (key: keyof Writeup, value: unknown) => void;
  onBack: () => void;
  onPublish: () => void;
}) {
  const short = shortOf(shape);
  // THE FLOOR, field by field, with the word shown - his rule, 14 September:
  // anyone can read this, so it is checked before it goes up. The table
  // refuses exactly the same (moderation.sql); this is the screen saying why
  // before the database has to.
  const fields = fieldsOf(shape);
  const problems = problemsIn(fields);
  const wrong = (...keys: string[]) => {
    const p = problems.find((x) => keys.includes(x.key));
    return p ? problemLine(p) : undefined;
  };
  const marked = problems.length > 0;
  // What the reading noticed that a word list cannot: proposed, never a gate,
  // and gone once the words it quoted have been edited out.
  const noticed = liveConcerns(concerns, fields);

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <button type="button" onClick={onBack} className="btn-quiet">
          <Icon name="back" size={18} />
          SAY MORE
        </button>
      </header>

      {local && (
        <p className="t-label mt-9 max-w-[88ch] px-5 md:px-16" style={{ color: 'var(--accent)' }}>
          {NOT_PUBLISHED}
        </p>
      )}

      <div className="mt-12 px-5 md:px-16">
        <h1 className="t-display max-w-[16ch]">Read it back before anybody else does.</h1>
        {gaps.length > 0 && (
          <p className="t-read mt-6 max-w-[50ch]">
            You didn&rsquo;t say the {gaps.join(', ')}. None of it is required.
          </p>
        )}
        {noticed.length > 0 && (
          <ul className="mt-6 flex flex-col gap-2">
            {noticed.map((c) => (
              <li
                key={`${c.kind}-${c.quote}`}
                className="settle t-label max-w-[70ch]"
                style={{ color: 'var(--accent)' }}
              >
                {concernLine(c)}
                {c.kind !== 'off-topic' && <> &mdash; &ldquo;{c.quote}&rdquo;</>} &mdash; ANYONE CAN READ IT.
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-12 flex-1 px-5 md:px-16">
        <Line
          label="COMPANY"
          value={shape.company}
          onChange={(v) => onEdit('company', v)}
          problem={wrong('company')}
        />
        <Line
          label="WHEN"
          value={shape.happened}
          onChange={(v) => onEdit('happened', v)}
          problem={wrong('happened')}
        />
        <Line label="ROLE" value={shape.role} onChange={(v) => onEdit('role', v)} problem={wrong('role')} />
        <Line
          label="PACKAGE"
          value={shape.package}
          onChange={(v) => onEdit('package', v)}
          reading={readPackage}
          problem={wrong('package')}
        />
        <Choice
          label="HOW IT ENDED"
          options={OUTCOMES}
          value={shape.outcome}
          onChange={(v) => onEdit('outcome', v as Outcome | null)}
        />
        <Choice
          label="HOW YOU GOT IN FRONT OF THEM"
          options={HOWS}
          value={shape.how}
          onChange={(v) => onEdit('how', v as How | null)}
        />

        <div className="rule-top py-7">
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            THE ROUNDS &mdash; {shape.rounds.length} OF THEM
          </p>
          {/*
            EVERY PART OF A ROUND IS THEIRS TO CHANGE, AND NONE OF IT WAS.
            What a round was called and how long it ran were printed as a caps
            label built out of what the extraction happened to hear, with only
            the description editable underneath - so a round heard as "online"
            that was really a system design round could not be corrected, and a
            round it missed entirely could not be added at all. On the one
            screen in the product whose whole purpose is reading it back before
            it goes public, that is the wrong way round.
          */}
          {shape.rounds.map((round, i) => {
            const problem = wrong(`round-${i}-what`, `round-${i}-howLong`, `round-${i}-said`);
            const edit = (part: Partial<Round>) =>
              onEdit(
                'rounds',
                shape.rounds.map((r, j) => (j === i ? { ...r, ...part } : r)),
              );

            return (
              <div key={i} className="mt-6">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="t-label shrink-0" style={{ color: 'var(--accent)' }}>
                    ROUND {i + 1}
                  </span>
                  <input
                    value={round.what}
                    onChange={(e) => edit({ what: e.target.value })}
                    placeholder="what kind"
                    aria-label={`What kind of round number ${i + 1} was`}
                    className="rule-field min-w-0 flex-1 bg-transparent"
                    style={{
                      fontSize: 'var(--fs-read)',
                      color: 'var(--on-ink)',
                      borderBottom: '1px solid var(--ink-rule)',
                    }}
                  />
                  <input
                    value={round.howLong}
                    onChange={(e) => edit({ howLong: e.target.value })}
                    placeholder="how long"
                    aria-label={`How long round number ${i + 1} ran`}
                    className="rule-field w-[13ch] shrink-0 bg-transparent"
                    style={{
                      fontSize: 'var(--fs-read)',
                      color: 'var(--on-ink)',
                      borderBottom: '1px solid var(--ink-rule)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onEdit(
                        'rounds',
                        shape.rounds.filter((_, j) => j !== i),
                      )
                    }
                    className="t-label shrink-0 cursor-pointer underline decoration-1 underline-offset-4"
                    style={{ color: 'var(--on-ink-label)' }}
                  >
                    TAKE IT OUT
                  </button>
                </div>
                <textarea
                  value={round.said}
                  rows={3}
                  placeholder="what actually happened in it"
                  aria-label={`What happened in round number ${i + 1}`}
                  onChange={(e) => edit({ said: e.target.value })}
                  className="rule-field mt-2 w-full resize-none bg-transparent"
                  style={{
                    fontSize: 'var(--fs-read)',
                    lineHeight: 1.5,
                    color: 'var(--on-ink-read)',
                    borderBottom: '1px solid var(--ink-rule)'
                  }}
                />
                {problem && (
                  <p className="settle t-label mt-2 max-w-[70ch]" style={{ color: 'var(--accent)' }}>
                    {problem}
                  </p>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => onEdit('rounds', [...shape.rounds, { what: '', howLong: '', said: '' }])}
            className="t-label mt-6 cursor-pointer underline decoration-1 underline-offset-4"
            style={{ color: 'var(--accent)' }}
          >
            + ADD A ROUND
          </button>
        </div>

        <div className="rule-top py-7">
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            WHAT YOU WOULD TELL SOMEBODY ELSE
          </p>
          <textarea
            value={shape.advice}
            rows={2}
            placeholder="the one thing you wish somebody had told you"
            onChange={(e) => onEdit('advice', e.target.value)}
            className="mt-1 w-full resize-none bg-transparent outline-none"
            style={{
              fontSize: 'var(--fs-read)',
              lineHeight: 1.4,
              color: 'var(--on-ink)',
              borderBottom: '1px solid var(--ink-rule)'
            }}
          />
          {wrong('advice') && (
            <p className="settle t-label mt-2 max-w-[70ch]" style={{ color: 'var(--accent)' }}>
              {wrong('advice')}
            </p>
          )}
        </div>
      </div>

      {error && (
        <p className="t-label mt-6 px-5 md:px-16" style={{ color: 'var(--accent)' }}>
          {error}
        </p>
      )}

      {/*
        A DEAD BUTTON HAS TO SAY WHAT IT IS WAITING FOR. This was `disabled`
        at half opacity still reading "Put it up", so somebody who had filled in
        most of it and could not press the only button on the screen was told
        nothing - which reads as "you must fill in all of it", and that is what
        he reported. It is never all of it: `shortOf` names the one thing, and
        there are only ever two. Pinned, because this is the button that
        publishes and the screen is longer than any laptop.
      */}
      <footer className="action-bar is-pinned mt-12">
        <p className="action-note t-label max-w-[52ch]" style={{ color: 'var(--on-ink-faint)' }}>
          {short
            ? 'EVERYTHING ELSE CAN STAY EMPTY.'
            : marked
              ? 'ANYONE CAN READ IT — THE MARKED LINES CAN’T GO UP.'
              : local
                ? 'NOBODY ELSE CAN SEE IT UNTIL THE TABLE EXISTS'
                : 'ANYONE CAN READ IT. NEVER YOUR NAME.'}
        </p>
        <button type="button" onClick={onBack} className="btn btn-secondary">
          No, let me say more
        </button>
        <button
          type="button"
          onClick={onPublish}
          disabled={publishing || !enough(shape) || marked}
          className="btn btn-primary"
        >
          {publishing
            ? 'Putting it up…'
            : short
              ? `Add ${short} and this goes up`
              : marked
                ? MARKED
                : local
                ? 'Save it on this machine'
                : 'Put it up'}
        </button>
      </footer>
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------- */

function Formed({
  label,
  value,
  onChange,
  readOnly,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="rule-top mt-4 pt-4">
      <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
        {label}
      </p>
      {readOnly ? (
        <p className="mt-0.5" style={{ fontSize: 'var(--fs-read)', color: value ? 'var(--on-ink)' : 'var(--on-ink-drop)' }}>
          {value || 'not said yet'}
        </p>
      ) : (
        <input
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder="not said yet"
          className="mt-0.5 w-full bg-transparent outline-none"
          style={{ fontSize: 'var(--fs-read)', color: 'var(--on-ink)' }}
        />
      )}
    </div>
  );
}

function Line({
  label,
  value,
  onChange,
  hint,
  /**
   * A reading of what they typed, offered under the field.
   *
   * PROPOSED, NEVER APPLIED. Somebody types `12` meaning twelve lakh a year,
   * and expecting them to know to write `12 LPA` is the product asking the
   * person to adapt to it - his rule, and it should be the other way round.
   * But this is the most-exaggerated number in Indian placements, so a figure
   * we quietly rewrote would be the worst thing on the page. It shows what it
   * would say and waits to be pressed, like everything else here.
   */
  reading,
  /** Why this field cannot go up as it stands, with the word in it. */
  problem,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  reading?: (value: string) => string | null;
  problem?: string;
}) {
  const meant = reading?.(value) ?? null;

  return (
    <div className="rule-top flex flex-col gap-1 py-6 md:flex-row md:gap-10">
      <p className="t-label shrink-0 md:w-[240px]" style={{ color: 'var(--on-ink-faint)' }}>
        {label}
      </p>
      <div className="min-w-0 flex-1">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="you did not say"
          aria-label={label}
          className="rule-field w-full bg-transparent"
          style={{
            fontSize: 'var(--fs-lede)',
            letterSpacing: '-0.02em',
            color: 'var(--on-ink)',
            borderBottom: '1px solid var(--ink-rule)',
            paddingBottom: 4
          }}
        />

        {meant && (
          <button
            type="button"
            onClick={() => onChange(meant)}
            className="t-label mt-2 block cursor-pointer text-left"
            style={{ color: 'var(--accent)' }}
          >
            DID YOU MEAN{'  '}
            <span className="underline decoration-1 underline-offset-4">{meant.toUpperCase()}</span>
            ?{'  '}TAP TO USE IT
          </button>
        )}

        {problem && (
          <p className="settle t-label mt-2 max-w-[56ch]" style={{ color: 'var(--accent)' }}>
            {problem}
          </p>
        )}

        {hint && (
          <p className="t-label mt-2 max-w-[56ch]" style={{ color: 'var(--on-ink-faint)' }}>
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: T[];
  value: T | null;
  onChange: (value: T | null) => void;
  hint?: string;
}) {
  return (
    <div className="rule-top flex flex-col gap-1 py-6 md:flex-row md:gap-10">
      <p className="t-label shrink-0 md:w-[240px]" style={{ color: 'var(--on-ink-faint)' }}>
        {label}
      </p>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap gap-x-7 gap-y-2">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onChange(value === option ? null : option)}
              className="cursor-pointer"
              style={{
                fontSize: 'var(--fs-read)',
                minHeight: 44,
                letterSpacing: '-0.016em',
                color: value === option ? 'var(--accent)' : 'var(--on-ink-faint)',
                textDecoration: value === option ? 'underline' : 'none',
                textUnderlineOffset: 6
              }}
            >
              {option}
            </button>
          ))}
        </div>
        {hint && (
          <p className="t-label mt-2 max-w-[56ch]" style={{ color: 'var(--on-ink-faint)' }}>
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * A fresh read over whatever they have already corrected by hand.
 *
 * Their edit always wins. The panel becomes theirs the moment they touch it,
 * and a read that landed a second later must never quietly undo it.
 */
function merge(was: Writeup, data: Record<string, unknown>, touched: Set<keyof Writeup>): Writeup {
  const take = <K extends keyof Writeup>(key: K, value: Writeup[K]): Writeup[K] =>
    touched.has(key) ? was[key] : value;

  const rounds = Array.isArray(data.rounds)
    ? (data.rounds as { what?: string; howLong?: string; said?: string }[]).map((r) => ({
        what: String(r.what ?? ''),
        howLong: String(r.howLong ?? ''),
        said: String(r.said ?? ''),
      }))
    : was.rounds;

  const outcome = String(data.outcome ?? '');
  const how = String(data.how ?? '');

  return {
    ...was,
    company: take('company', String(data.company ?? '') || was.company),
    role: take('role', String(data.role ?? '') || was.role),
    package: take('package', String(data.package ?? '') || was.package),
    happened: take('happened', String(data.happened ?? '') || was.happened),
    advice: take('advice', String(data.advice ?? '') || was.advice),
    outcome: take(
      'outcome',
      (OUTCOMES as string[]).includes(outcome) ? (outcome as Outcome) : was.outcome,
    ),
    how: take('how', (HOWS as string[]).includes(how) ? (how as How) : was.how),
    rounds: take('rounds', rounds.length ? rounds : was.rounds),
  };
}
