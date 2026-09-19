'use client';

import { DENIED } from '@/lib/api';

/**
 * Who you are, here.
 *
 * Asked once, straight after an account is made - and of every account that
 * existed before this screen did, the next time they open Home. His rule, 12
 * September: "even at the sign up, we gotta ask him who exactly is the user to
 * this platform ... what is his goal, what he is doing, how is he tackling the
 * problems, what exactly does he want".
 *
 * THE SAME SURFACE AS SPEAK, NOT A FORM. Four prompts sit on the screen and one
 * answer is said however it comes out, because a form collects the tidy half of
 * what somebody knows. A model reads a few short lines out of it while they
 * talk; the prompts they have not touched yet stay lit, which is the whole of
 * the guidance the screen gives. Every line can be corrected or taken out
 * before anything is kept, and their own words are kept whole regardless.
 *
 * "LATER" IS ALLOWED ONCE. After that Home keeps asking until it is answered -
 * a quiet card, not a wall, but it does not go away.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fitBeside, MicNotes, Surface, useSaying } from '@/components/Saying';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import { INTRO_AT_LEAST, PROMPTS, type Line } from '@/lib/intro';
import { defer, deferred, saveIntro } from '@/lib/intros';
import { note } from '@/lib/ledger';
import { update } from '@/lib/use-ledger';
import { wordCount } from '@/lib/reading';
import { useIntro } from '@/lib/understand';
import { READING_OFF, useReadingOn } from '@/lib/answering';
import { useUser } from '@/lib/use-user';
import { getSupabase } from '@/lib/supabase-client';
import { seed } from '@/lib/matchmaker';

const SURFACE_MAX = 'min(34vh, 300px)';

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
  const intro = useIntro(text);
  const readingOn = useReadingOn();

  // Read once: whether "later" has already been spent on this device.
  const [spent] = useState(() => deferred(userId));
  /** Lines they took out, by the text we first wrote. Gone, not kept for the model. */
  const [removed, setRemoved] = useState<string[]>([]);
  /** Lines they rewrote: ours -> theirs. */
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [fixing, setFixing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const words = wordCount(text);
  const enough = words >= INTRO_AT_LEAST;
  const lines = intro.lines
    .filter((l) => !removed.includes(l.text))
    .map((l) => ({ ...l, ours: l.text, text: edits[l.text] ?? l.text }));

  const listen = useCallback(() => {
    speech.start();
    focus();
  }, [speech, focus]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || fixing) return;
      e.preventDefault();
      if (speech.listening) speech.stop();
      else listen();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [speech, listen, fixing]);

  /**
   * Kept in two places: whole in `introductions`, so the product knows who is
   * here; line by line on their record as `signup`, so every later reading has
   * it. What goes on the record is what they left standing, in the words they
   * left it in.
   */
  const save = useCallback(async () => {
    if (!enough || saving) return;
    setSaving(true);
    speech.stop();
    const kept: Line[] = lines.map((l) => ({
      text: l.text,
      ...(l.quote ? { quote: l.quote } : {}),
      ...(l.part ? { part: l.part } : {}),
    }));
    await saveIntro(userId, text, kept);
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
  }, [enough, saving, speech, lines, userId, text, router, intro.source, intro.start]);

  const later = useCallback(() => {
    defer(userId);
    speech.stop();
    router.push('/home');
  }, [userId, speech, router]);

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">YOUR CODING INTERVIEW PREP</p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          NOBODY YOU SIT WITH SEES THIS
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-12 px-5 pt-10 md:flex-row md:gap-14 md:px-16">
        <section className="min-w-0 flex-1">
          <h1 className="t-display max-w-[16ch]">Tell us about yourself.</h1>

          {/* The four things we ask. The ones not answered yet stay lit - that is
              all the guidance there is, and it is enough. */}
          <ul className="mt-6 flex flex-col gap-1.5">
            {PROMPTS.map((p) => {
              const done = intro.covered.includes(p.key);
              return (
                <li
                  key={p.key}
                  className="t-read"
                  style={{ color: done ? 'var(--on-ink-faint)' : 'var(--on-ink)' }}
                >
                  <span style={{ color: done ? 'var(--on-ink-faint)' : 'var(--accent)' }}>
                    {done ? '✓' : '—'}
                  </span>{' '}
                  {p.say}
                </li>
              );
            })}
          </ul>

          <div className="mt-9">
            <Surface
              saying={saying}
              label="Who you are"
              // An example in somebody's own voice, not an instruction: people
              // copy the shape of an example, so it carries the four answers -
              // and the story - without us asking anybody how good they are.
              placeholder={[
                'Like: “Amazon in December. Arrays and strings done, not DP yet. Last week a graph one beat me — I looked at the answer after half an hour.”',
                'Go on. What are you preparing for?',
              ]}
              maxHeight={SURFACE_MAX}
              type={fitBeside(text.length + speech.interim.length)}
            />
          </div>

          <MicNotes speech={speech} />
        </section>

        <aside
          className="w-full shrink-0 border-t pt-9 md:w-[452px] md:border-t-0 md:border-l md:pt-0 md:pl-10"
          style={{ borderColor: 'var(--ink-rule)' }}
        >
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            WHAT WE TOOK FROM THAT
            {intro.reading && (
              <>
                {'  '}
                <span className="breathe" style={{ color: 'var(--accent)' }}>
                  ●
                </span>
              </>
            )}
          </p>

          {!enough && (
            <p className="t-label mt-5" style={{ color: 'var(--on-ink-drop)' }}>
              nothing yet — this fills in while you talk
            </p>
          )}

          {enough && (intro.failed || (intro.settled && intro.source === 'none')) && (
            <div className="mt-5">
              <p className="t-label max-w-[52ch]" style={{ color: 'var(--accent)' }}>
                {intro.denied
                  ? `${DENIED[intro.denied]} YOUR WORDS ARE KEPT AS THEY ARE.`
                  : readingOn === false
                    ? `${READING_OFF} — YOUR WORDS ARE KEPT AS THEY ARE.`
                    : 'WE COULDN’T READ THAT INTO LINES — YOUR WORDS ARE KEPT AS THEY ARE.'}
              </p>
              {readingOn !== false && (
                <button type="button" onClick={intro.again} className="btn-quiet mt-1">
                  READ IT AGAIN
                </button>
              )}
            </div>
          )}

          <ul className="mt-5">
            {lines.map((l) => (
              <li key={l.ours} className="settle rule-top py-4">
                {fixing === l.ours ? (
                  <Fixing
                    line={l.text}
                    onDone={(next) => {
                      if (next !== null) setEdits((was) => ({ ...was, [l.ours]: next }));
                      setFixing(null);
                    }}
                  />
                ) : (
                  <>
                    <p style={{ fontSize: 'var(--fs-read)', lineHeight: 1.3, color: 'var(--on-ink)' }}>
                      {l.text}
                    </p>
                    {/* Quiet buttons, not underlined text: at 390px the text
                        links were 25px tall, under the 40px floor. */}
                    <div className="mt-1 flex gap-6">
                      <button
                        type="button"
                        onClick={() => setFixing(l.ours)}
                        className="btn-quiet"
                        style={{ color: 'var(--on-ink-label)' }}
                      >
                        NOT QUITE
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoved((was) => [...was, l.ours])}
                        className="btn-quiet"
                        style={{ color: 'var(--accent)' }}
                      >
                        TAKE IT OUT
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <div aria-hidden className="h-10 shrink-0" />
      <Dock
        listening={speech.listening}
        supported={speech.supported}
        onMic={speech.listening ? speech.stop : listen}
        said={words}
        left={
          spent ? null : (
            <button type="button" onClick={later} className="btn-quiet">
              LATER
            </button>
          )
        }
        right={
          <button
            type="button"
            onClick={() => void save()}
            disabled={!enough || saving}
            className={enough ? 'btn btn-primary act-accent' : 'btn btn-secondary'}
          >
            {enough ? (saving ? 'Saving' : 'That’s me') : 'Say more'}
            {enough && !saving && <Icon name="arrow" size={18} />}
          </button>
        }
      />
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
          fontSize: 'var(--fs-read)',
          color: 'var(--on-ink)',
          caretColor: 'var(--accent)',
          borderBottom: '1px solid var(--accent)',
        }}
      />
      <p className="t-label mt-2" style={{ color: 'var(--on-ink-faint)' }}>
        RETURN TO KEEP IT
      </p>
    </div>
  );
}
