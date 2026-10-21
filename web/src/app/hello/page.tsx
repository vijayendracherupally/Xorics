'use client';

/**
 * Who you are, here.
 *
 * Asked once, straight after an account is made - and of every account that
 * existed before this screen did, the next time they open Home. His rule, 12
 * September: "even at the sign up, we gotta ask him who exactly is the user to
 * this platform".
 *
 * REBUILT 24 SEPTEMBER AS A CONVERSATION. His words: "there has to be some
 * psychology in asking the way of question" - it opened on which companies,
 * which a first-year student cannot answer and which Xorics does not care
 * about - and "if I answer the questions in a jumbled manner, the model just
 * can't accept... there has to be semantic meaning, not the line by line".
 * Both were true of the screen, not the model: given everything at once, the
 * model placed a jumbled answer correctly (checked that day). What failed was
 * four prompts over one answer, ticked off by whatever a half-read had caught
 * so far, with a panel of half-readings beside it.
 *
 * So: one question at a time, easiest first (the order is argued in intro.ts),
 * each answered out loud or typed on the same stage as /speak, each skippable,
 * and every hint says a small answer counts. Nothing is read while they talk.
 * At the end ONE reading takes all four answers together, by meaning (the
 * prompt says so in capitals), and hands back a few lines on paper - the system
 * speaking - to fix or take out before anything is kept.
 *
 * "LATER" IS ALLOWED ONCE. After that Home keeps asking until it is answered -
 * a quiet card, not a wall, but it does not go away.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fitBeside, Stage, useSaying } from '@/components/Saying';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import { Settling } from '@/components/Settling';
import { Lit, Steps } from '@/components/ui';
import { DENIED } from '@/lib/api';
import { INTRO_AT_LEAST, PROMPTS, asked, joined, quoteAdds, type Line } from '@/lib/intro';
import { defer, deferred, saveIntro } from '@/lib/intros';
import { note } from '@/lib/ledger';
import { update } from '@/lib/use-ledger';
import { wordCount } from '@/lib/reading';
import { useWholeIntro } from '@/lib/understand';
import { READING_OFF, useReadingOn } from '@/lib/answering';
import { useChrome } from '@/lib/chrome';
import { useUser } from '@/lib/use-user';
import { getSupabase } from '@/lib/supabase-client';
import { seed } from '@/lib/matchmaker';

const SURFACE_MAX = 'min(30vh, 280px)';
/** The step after the last question: what we heard, on paper. */
const REVIEW = PROMPTS.length;

export default function HelloPage() {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <main className="min-h-screen" />;
  return <Hello userId={user.id} />;
}

function Hello({ userId }: { userId: string }) {
  const router = useRouter();
  const saying = useSaying();
  const { text, speech, focus } = saying;

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>(() => PROMPTS.map(() => ''));
  // Read once: whether "later" has already been spent on this device.
  const [spent] = useState(() => deferred(userId));

  const reviewing = step === REVIEW;
  // The system speaks on the review, so the frame turns to paper with it.
  useChrome({ paper: reviewing });

  const words = wordCount(text);
  const soFar = answers.map((a, i) => (i === step ? text : a));
  const total = wordCount(soFar.join(' '));
  const last = step === REVIEW - 1;

  /**
   * Move to another question, keeping this answer - including any words still
   * being heard, claimed now so they land here and not under the next one.
   * The microphone stays on across questions: it is one conversation.
   */
  // A press waits for the last words (up to a few seconds); a second press in
  // that time must not move twice or file the answer twice.
  const moving = useRef(false);
  const go = useCallback(
    async (to: number) => {
      if (moving.current) return;
      moving.current = true;
      const tail = await speech.finish().finally(() => {
        moving.current = false;
      });
      const mine = [text, tail].filter((s) => s.trim()).join(' ').trim();
      const next = answers.map((a, i) => (i === step ? mine : a));
      setAnswers(next);
      setStep(to);
      if (to === REVIEW) {
        speech.stop();
      } else {
        saying.set(next[to] ?? '');
        focus();
      }
    },
    [speech, text, answers, step, saying, focus],
  );

  const listen = useCallback(() => {
    speech.start();
    focus();
  }, [speech, focus]);

  const later = useCallback(() => {
    defer(userId);
    speech.stop();
    router.push('/home');
  }, [userId, speech, router]);

  // Escape starts and stops the microphone, as on every speaking screen.
  useEffect(() => {
    if (reviewing) return;
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (speech.listening) speech.stop();
      else listen();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [speech, listen, reviewing]);

  if (reviewing) {
    return (
      <Review
        userId={userId}
        answers={answers}
        onChange={() => {
          setStep(0);
          saying.set(answers[0] ?? '');
        }}
      />
    );
  }

  const q = PROMPTS[step];

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow">
          GETTING TO KNOW YOU <b>{step + 1} OF {PROMPTS.length}</b>
        </p>
        <div className="flex items-center gap-5 md:justify-end">
          <span className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            ONLY YOU SEE THIS
          </span>
          {!spent && (
            <button type="button" onClick={later} className="btn-quiet">
              LATER
            </button>
          )}
        </div>
      </header>

      <div className="px-5 pt-4 md:px-16">
        <Steps count={PROMPTS.length} at={step} />
      </div>

      <section className="flex-1 px-5 pt-10 md:px-16 md:pt-14">
        <div className="mx-auto w-full max-w-[880px]">
          {/* Keyed by the question, so each one arrives rather than being
              swapped in under somebody mid-sentence. */}
          <div key={step} className="stagger">
            <h1 className="screen-title max-w-[20ch]" style={{ marginTop: 0 }}>
              <Lit text={q.ask} lit={q.lit} />
            </h1>
            <p className="screen-sub">{q.hint}</p>
          </div>

          <div className="mt-8">
            <Stage
              saying={saying}
              label={`ANSWER ${step + 1}`}
              placeholder={[q.example, 'Go on, however it comes out.']}
              maxHeight={SURFACE_MAX}
              minHeight="min(20vh, 180px)"
              type={fitBeside(text.length + speech.interim.length)}
            />
          </div>
        </div>
      </section>

      <div aria-hidden className="h-10 shrink-0" />
      <Dock
        listening={speech.listening}
        supported={speech.supported}
        onMic={speech.listening ? speech.stop : listen}
        left={
          step > 0 ? (
            <button type="button" onClick={() => go(step - 1)} className="btn-quiet">
              <Icon name="back" size={16} />
              BACK
            </button>
          ) : null
        }
        right={
          last ? (
            total >= INTRO_AT_LEAST ? (
              <button type="button" onClick={() => go(REVIEW)} className="btn btn-primary act-accent">
                Read it back
                <Icon name="arrow" size={18} />
              </button>
            ) : (
              <button type="button" onClick={later} className="btn btn-secondary">
                Finish later
              </button>
            )
          ) : words > 0 ? (
            <button type="button" onClick={() => go(step + 1)} className="btn btn-primary act-accent">
              Next
              <Icon name="arrow" size={18} />
            </button>
          ) : (
            <button type="button" onClick={() => go(step + 1)} className="btn btn-secondary">
              Skip
            </button>
          )
        }
      />
    </main>
  );
}

/**
 * What we heard, on paper - the system speaking. A few lines, each one a thing
 * they said, each one theirs to rewrite or take out; their own words are kept
 * whole regardless.
 */
function Review({
  userId,
  answers,
  onChange,
}: {
  userId: string;
  answers: string[];
  onChange: () => void;
}) {
  const router = useRouter();
  const intro = useWholeIntro(answers, true);
  const readingOn = useReadingOn();

  /** Lines they took out, by the text we first wrote. Gone, not kept for the model. */
  const [removed, setRemoved] = useState<string[]>([]);
  /** Lines they rewrote: ours -> theirs. */
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [fixing, setFixing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const lines = intro.lines
    .filter((l) => !removed.includes(l.text))
    .map((l) => ({ ...l, ours: l.text, text: edits[l.text] ?? l.text }));

  const unread = intro.failed || (intro.settled && intro.source === 'none');

  /**
   * Kept in two places: whole in `introductions`, so the product knows who is
   * here; line by line on their record as `signup`, so every later reading has
   * it. What goes on the record is what they left standing, in the words they
   * left it in.
   */
  const save = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    const kept: Line[] = lines.map((l) => ({
      text: l.text,
      ...(l.quote ? { quote: l.quote } : {}),
      ...(l.part ? { part: l.part } : {}),
    }));
    await saveIntro(userId, asked(answers), kept);
    // Where the engine starts them - once, never shown, and only from a real
    // reading. Nothing read is the middle, knowing nothing, like everybody else.
    const supabase = getSupabase();
    if (supabase && intro.source === 'model') await seed(supabase, intro.start);
    const now = Date.now();
    update(userId, (ledger) =>
      kept.reduce(
        (acc, l) =>
          note(
            acc,
            {
              text: l.text,
              source: 'signup',
              confident: true,
              quote: l.quote ? { text: l.quote, at: now } : undefined,
            },
            now,
          ),
        ledger,
      ),
    );
    router.push('/home');
  }, [saving, lines, userId, answers, intro.source, intro.start, router]);

  return (
    <main className="on-paper flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow">
          GETTING TO KNOW YOU <b>DONE</b>
        </p>
        <p className="t-label md:text-right">ONLY YOU SEE THIS</p>
      </header>
      <div className="px-5 pt-4 md:px-16">
        <Steps count={PROMPTS.length} at={PROMPTS.length} label="All four answered" />
      </div>

      <section className="flex-1 px-5 pt-10 md:px-16 md:pt-14">
        <div className="mx-auto w-full max-w-[880px]">
          {intro.reading ? (
            <>
              <p className="eyebrow">
                <span className="breathe">●</span> READING WHAT YOU SAID
              </p>
              <Settling text={joined(answers)} />
            </>
          ) : unread ? (
            <div className="stagger">
              <p className="eyebrow">YOUR WORDS ARE KEPT AS THEY ARE</p>
              <h1 className="screen-title max-w-[22ch]">
                {intro.denied
                  ? 'We couldn’t read that just now.'
                  : readingOn === false
                    ? 'Saved as you said it.'
                    : 'We couldn’t read that into lines.'}
              </h1>
              <p className="screen-sub">
                {intro.denied
                  ? DENIED[intro.denied]
                  : readingOn === false
                    ? `${READING_OFF}. When it is, a few lines about you come back here to check.`
                    : 'That one is on us. Try again, or keep your words as they are.'}
              </p>
              {readingOn !== false && !intro.denied && (
                <button type="button" onClick={intro.again} className="btn btn-secondary mt-6">
                  Read it again
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="stagger">
                <p className="eyebrow">WHAT WE TOOK FROM THAT</p>
                <h1 className="screen-title">Here&rsquo;s what we heard.</h1>
                <p className="screen-sub">
                  Fix anything that&rsquo;s off, or take it out. It helps us pair you with someone on the
                  same path.
                </p>
              </div>

              {lines.length > 0 ? (
                <ul className="panel rows stagger mt-9">
                  {lines.map((l) => (
                    <li key={l.ours} className="px-5 py-4 md:px-6">
                      {fixing === l.ours ? (
                        <Fixing
                          line={l.text}
                          onDone={(next) => {
                            if (next !== null) setEdits((was) => ({ ...was, [l.ours]: next }));
                            setFixing(null);
                          }}
                        />
                      ) : (
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="t-lede" style={{ fontWeight: 600, lineHeight: 1.3 }}>
                              {l.text}
                            </p>
                            {quoteAdds(l.text, l.quote) && (
                              <p className="t-read mt-1.5" style={{ color: 'var(--on-paper-label)' }}>
                                &ldquo;{l.quote}&rdquo;
                              </p>
                            )}
                          </div>
                          <div className="-mr-2 flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => setFixing(l.ours)}
                              className="icon-btn"
                              title="Not quite - rewrite it"
                              aria-label={`Rewrite: ${l.text}`}
                            >
                              <Icon name="edit" size={18} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRemoved((was) => [...was, l.ours])}
                              className="icon-btn"
                              title="Take it out"
                              aria-label={`Take out: ${l.text}`}
                            >
                              <Icon name="close" size={18} />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="panel mt-9">
                  <p className="panel-empty">
                    {removed.length > 0
                      ? 'All of it taken out. Your own words are still kept as you said them.'
                      : 'Nothing we could pull out as a line. Your own words are kept as you said them.'}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <footer className="action-bar is-pinned mt-12">
        <button type="button" onClick={onChange} className="btn btn-secondary">
          <Icon name="back" size={18} />
          Change my answers
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || intro.reading}
          className="btn btn-primary act-accent"
        >
          {saving ? 'Saving' : 'That’s me'}
          {!saving && <Icon name="check" size={18} />}
        </button>
      </footer>
    </main>
  );
}

/**
 * One line, rewritten in place. Return keeps it, and so does tapping away -
 * a phone keyboard's own button is not always Return, and an edit lost to a tap
 * elsewhere is the product throwing away somebody's correction. Escape, and
 * only Escape, leaves it as it was.
 */
function Fixing({ line, onDone }: { line: string; onDone: (next: string | null) => void }) {
  const [draft, setDraft] = useState(line);
  const clean = draft.trim();
  // Answered once. Escape unmounts the field, and some browsers fire a blur on
  // the way out - which must not quietly keep what Escape just threw away.
  const settled = useRef(false);
  const finish = (next: string | null) => {
    if (settled.current) return;
    settled.current = true;
    onDone(next);
  };
  const kept = clean && clean !== line ? clean : null;
  return (
    <div>
      <input
        autoFocus
        value={draft}
        maxLength={140}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => finish(kept)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') finish(null);
          if (e.key === 'Enter') {
            e.preventDefault();
            finish(kept);
          }
        }}
        aria-label="What this line should say"
        className="rule-field w-full bg-transparent pb-1.5"
        style={{
          fontSize: 'var(--fs-lede)',
          fontWeight: 600,
          color: 'var(--on-paper)',
          caretColor: 'var(--accent)',
          borderBottom: '1px solid var(--accent)',
        }}
      />
      <p className="t-label mt-2">RETURN TO KEEP IT &nbsp;·&nbsp; ESC TO LEAVE IT</p>
    </div>
  );
}
