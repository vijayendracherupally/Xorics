'use client';

/**
 * Coming back.
 *
 * The one screen where the system leads with what it does not know. Somebody
 * has been away eleven days; in that time they might have walked straight
 * through the thing they were stuck on, or not opened an editor once, and from
 * here those look identical. So it asks instead of assuming, and it says that
 * is what it is doing.
 *
 * WHAT WE HELD, AND HOW SURE WE STILL ARE. The right-hand column is the ledger
 * with its decay drawn as eight segments. This is the payoff for storing
 * confidence as something computed rather than something written down: time
 * passing genuinely weakens what we claim, and somebody returning after a
 * fortnight can see their record has faded on its own rather than being told it
 * has. A belief that has fallen far enough is marked NEEDS CHECKING and is not
 * steering anything until they say.
 *
 * "NOTHING AT ALL" IS A REAL ANSWER. It is also the most useful one there is,
 * and the copy says so, because every product like this quietly punishes the
 * honest version of that answer and then wonders why nobody gives it.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import { LIVE_COLOR, WEIGHT_COLOR } from '@/components/Saying';
import { weigh } from '@/lib/reading';
import { ACT_ABOVE, note, ordered, receipt, weightOf, type Belief } from '@/lib/ledger';
import { update, useLedger } from '@/lib/use-ledger';
import { joinHeard } from '@/lib/heard';
import { DICTATION_CUT_AFTER_MS } from '@/lib/phrases';
import { useListen } from '@/lib/listen';
import { useUser } from '@/lib/use-user';

/** How many days away before this screen is worth showing at all. */
export const GAP_DAYS = 3;

export default function ReturnPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const { ledger, ready } = useLedger(user?.id ?? null);
  const [now] = useState(() => Date.now());

  const [said, setSaid] = useState('');
  const field = useRef<HTMLTextAreaElement | null>(null);

  const takePhrase = useCallback((phrase: string) => {
    setSaid((prev) => joinHeard(prev, phrase));
  }, []);
  const speech = useListen(takePhrase, { cutAfterMs: DICTATION_CUT_AFTER_MS });

  const beliefs = useMemo(() => ordered(ledger, now), [ledger, now]);
  const away = useMemo(() => daysSince(ledger, now), [ledger, now]);

  // Speaking and editing share a keyboard, so the microphone toggle cannot be
  // the space bar. Same key as everywhere else in the product.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (speech.listening) speech.stop();
      else {
        speech.start();
        field.current?.focus();
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [speech]);

  // One press: it waits for the last words, and a second press meanwhile
  // would write the same line twice.
  const moving = useRef(false);
  const onward = useCallback(async () => {
    if (moving.current) return;
    moving.current = true;
    const tail = await speech.finish();
    speech.stop();
    const text = `${said} ${tail}`.trim();
    // What somebody tells us they have done since is the firmest thing in the
    // record - they said it, unprompted, about themselves. It goes in as `said`
    // and it outranks anything we guessed.
    if (user && text) {
      update(user.id, (l) => note(l, { text, source: 'said', confident: true }, Date.now()));
    }
    router.push('/speak');
  }, [said, speech, user, router]);

  if (loading || !ready) return <main className="min-h-screen" />;
  if (!user) {
    router.replace('/home');
    return <main className="min-h-screen" />;
  }

  // The settled words weighed; the live ones after them, faint (Saying.tsx).
  const tokens = weigh(said);

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow">
          WELCOME BACK
          {'  /  '}
          <span style={{ color: 'var(--on-ink-faint)' }}>
            {away === null ? 'FIRST TIME HERE' : `LAST HERE ${away} DAY${away === 1 ? '' : 'S'} AGO`}
          </span>
        </p>
        <p className="t-label text-right" style={{ color: 'var(--on-ink-faint)' }}>
          NOTHING BELOW IS BEING USED TO DECIDE ANYTHING UNTIL YOU CONFIRM IT
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-12 px-5 pt-14 md:flex-row md:gap-16 md:px-16">
        <section className="min-w-0 flex-1">
          <h1 className="screen-title max-w-[16ch]">
            {away === null || away < 1
              ? 'I have no idea what you have done since.'
              : `${capitalise(spell(away))} day${away === 1 ? '' : 's'}. I have no idea what you have done since.`}
          </h1>

          <p className="t-read mt-6 max-w-[48ch]">
            You might have walked straight through the thing you were stuck on. You might not
            have opened an editor. Both look exactly the same from here, so I am asking rather
            than assuming.
          </p>

          <div className="mt-8 pt-6" style={{ borderTop: '1px solid var(--ink-rule)' }}>
            <p className="t-label" style={{ color: 'var(--accent)' }}>
              SO — WHAT HAS HAPPENED SINCE?
            </p>

            {/* The same trick as the intake surface: a transparent field over a
                mirror that renders the identical text, weighed. Both layers take
                one style object or the caret drifts off the letters. */}
            <div className="relative mt-4 max-w-[26ch]">
              <div aria-hidden style={SURFACE} className="speech-mirror">
                {said.length === 0 && speech.interim.length === 0 && (
                  <span style={{ color: 'var(--on-ink-drop)' }}>
                    {speech.listening ? 'Go on.' : 'Nothing at all is a real answer.'}
                  </span>
                )}
                {tokens.map((token, i) =>
                  token.gap ? (
                    <span key={i} style={{ color: WEIGHT_COLOR.drop }}>
                      {token.text}
                    </span>
                  ) : (
                    <span key={i} className="weigh" style={{ color: WEIGHT_COLOR[token.weight] }}>
                      {token.text}
                    </span>
                  ),
                )}
                {speech.interim && (
                  <span style={{ color: LIVE_COLOR }}>
                    {said && !/\s$/.test(said) ? ' ' : ''}
                    {speech.interim}
                  </span>
                )}
                {'​'}
              </div>
              <textarea
                ref={field}
                value={said}
                onChange={(e) => setSaid(e.target.value)}
                spellCheck={false}
                aria-label="What has happened since"
                className="speech-input absolute inset-0 h-full w-full resize-none overflow-hidden outline-none"
                style={SURFACE}
              />
            </div>

            <p className="t-label mt-5 max-w-[74ch]" style={{ color: 'var(--on-ink-label)' }}>
              &ldquo;NOTHING AT ALL&rdquo; IS A REAL ANSWER AND IT IS THE MOST USEFUL ONE WE GET
            </p>
          </div>
        </section>

        <aside className="w-full shrink-0 md:w-[520px]">
          <p className="t-label">WHAT WE HELD, AND HOW SURE WE STILL ARE</p>
          <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            CONFIDENCE FADES ON ITS OWN WHILE YOU ARE AWAY
          </p>

          <div className="mt-6">
            {beliefs.length === 0 ? (
              <p className="t-label" style={{ color: 'var(--on-ink-drop)' }}>
                nothing held yet — this fills as you use it
              </p>
            ) : (
              beliefs.map((belief) => <Held key={belief.id} belief={belief} now={now} />)
            )}
          </div>
        </aside>
      </div>

      {/*
        Pinned. This screen exists to get one answer out of somebody who has
        been away, and at 1440x900 with a few beliefs held it was 989px tall -
        so three pixels of BOTH answers were on screen and neither read as a
        button. It gets worse the more we are holding, because every belief adds
        a row above this. The microphone is the same dock as every other screen
        where somebody talks.
      */}
      <div aria-hidden className="h-12 shrink-0" />
      <Dock
        listening={speech.listening}
        supported={speech.supported}
        onMic={
          speech.listening
            ? speech.stop
            : () => {
                speech.start();
                field.current?.focus();
              }
        }
        right={
          <button
            type="button"
            onClick={onward}
            className={said.trim() ? 'btn btn-primary' : 'btn btn-secondary'}
          >
            {said.trim() ? 'On with it' : 'Carry on'}
            <Icon name="arrow" size={18} />
          </button>
        }
      />
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------ */

/** One held belief with its confidence drawn as eight segments. */
function Held({ belief, now }: { belief: Belief; now: number }) {
  const weight = weightOf(belief, now);
  const lit = Math.max(0, Math.min(8, Math.round(weight * 8)));
  const [, how] = receipt(belief, now).split('|');

  const needsChecking = weight < ACT_ABOVE && weight >= 0.2;
  const label =
    weight >= 0.62
      ? 'STILL LIKELY'
      : needsChecking
        ? 'NEEDS CHECKING'
        : weight >= 0.08
          ? 'STALE'
          : 'UNKNOWN';

  const colour = needsChecking
    ? 'var(--accent)'
    : weight >= 0.62
      ? 'var(--on-ink-read)'
      : 'var(--on-ink-faint)';

  return (
    <div
      className="py-4"
      style={{
        borderTop: '1px solid var(--ink-rule)',
        background: needsChecking ? 'var(--ink-raised)' : 'transparent',
        marginLeft: needsChecking ? -18 : 0,
        marginRight: needsChecking ? -18 : 0,
        paddingLeft: needsChecking ? 18 : 0,
        paddingRight: needsChecking ? 18 : 0,
      }}
    >
      <div className="flex items-baseline justify-between gap-4">
        <span
          style={{
            fontSize: 'var(--fs-read)',
            lineHeight: 1.25,
            letterSpacing: '-0.016em',
            maxWidth: '24ch',
            color: weight >= 0.4 ? 'var(--on-ink)' : 'var(--on-ink-label)',
          }}
        >
          {capitalise(belief.text)}
        </span>
        <span className="t-label shrink-0" style={{ color: colour }}>
          {label}
        </span>
      </div>

      <div className="mt-3 flex gap-[3px]">
        {Array.from({ length: 8 }, (_, i) => (
          <span
            key={i}
            className="h-1 flex-1"
            style={{
              background:
                i < lit ? (needsChecking ? 'var(--accent)' : 'var(--on-ink-label)') : '#2A2A2C',
            }}
          />
        ))}
      </div>

      <p className="t-label mt-2" style={{ color: 'var(--on-ink-label)' }}>
        {how}
        {needsChecking && ' — long enough for it to have stopped being true'}
      </p>
    </div>
  );
}

/* ---- small things ------------------------------------------------------- */

/** Both layers of the surface must take exactly this, or the caret drifts. */
const SURFACE: React.CSSProperties = {
  fontSize: 'var(--fs-head)',
  lineHeight: 1.4,
  letterSpacing: '-0.026em',
  minHeight: '4.2em',
};

function daysSince(ledger: { beliefs: { last: number }[] }, now: number): number | null {
  const latest = ledger.beliefs.reduce((max, b) => Math.max(max, b.last), 0);
  if (!latest) return null;
  return Math.max(0, Math.floor((now - latest) / (24 * 60 * 60 * 1000)));
}

const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];

/** Small numbers read better spelled out at display size. */
function spell(n: number): string {
  return n < WORDS.length ? WORDS[n] : String(n);
}

function capitalise(text: string): string {
  const t = text.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
