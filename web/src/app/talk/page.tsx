'use client';

/**
 * Talk it through - the voice partner (22 October).
 *
 * His idea: somebody who came to talk their doubt out should never be handed
 * something to read. So a voice partner that listens, asks one thing at a
 * time, waits while they think and never hands over the answer first. Talking
 * only. The design is VOICE-PARTNER.md; the rules are `lib/talk.ts`; the
 * conversation is `lib/talking.ts`.
 *
 * BLACK WHILE THEY TALK, PAPER WHILE IT TALKS - the product's one visual rule,
 * here turn by turn, because this is the one screen where the system really
 * does speak.
 *
 * A HIDDEN ADDRESS FOR NOW: linked from nowhere, signed in only, while he tries
 * it out loud. Nothing about it is kept.
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import { ScreenHead } from '@/components/ui';
import { useChrome } from '@/lib/chrome';
import { useTalk, type Phase } from '@/lib/talking';
import type { Rung } from '@/lib/talk';
import { useUser } from '@/lib/use-user';

export default function TalkPage() {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (!user) return <main className="min-h-dvh" />;
  return <Talking />;
}

type Outcome = 'solved' | 'not-yet' | null;

function Talking() {
  const t = useTalk();
  const [outcome, setOutcome] = useState<Outcome>(null);
  useChrome({ paper: t.phase === 'speaking' });

  if (t.phase === 'ready') {
    return (
      <Ready
        voice={t.voice}
        onVoice={t.setVoice}
        refused={t.refused}
        onStart={() => void t.start()}
      />
    );
  }
  if (t.phase === 'ended') return <Ended outcome={outcome} signedOut={t.refused === 'signed-out'} />;

  const done = (o: Outcome) => {
    setOutcome(o);
    t.end();
  };
  return <Conversation t={t} onDone={done} />;
}

/* ---- before it starts ---------------------------------------------------- */

function Ready({
  voice,
  onVoice,
  refused,
  onStart,
}: {
  voice: 'her' | 'him';
  onVoice: (v: 'her' | 'him') => void;
  refused: ReturnType<typeof useTalk>['refused'];
  onStart: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col">
      <div className="flex-1 px-5 pt-10 md:px-16 md:pt-14">
        <ScreenHead
          eyebrow="TALK IT THROUGH"
          title="Say your doubt out loud. It talks back."
          sub="An AI study partner. It asks one thing at a time, waits while you think, and won’t hand you the answer unless you ask for it."
        />
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <span className="t-label">VOICE</span>
          {(['her', 'him'] as const).map((v) => (
            <button
              key={v}
              type="button"
              className={`chip${voice === v ? ' is-accent' : ''}`}
              aria-pressed={voice === v}
              onClick={() => onVoice(v)}
            >
              {v === 'her' ? 'HERS' : 'HIS'}
            </button>
          ))}
        </div>
        <p className="t-label mt-6">EARPHONES HELP · WE NEVER KEEP YOUR VOICE</p>
        {refused === 'unavailable' && (
          <p className="t-read mt-6" style={{ color: 'var(--accent)' }}>
            The partner isn&rsquo;t switched on here yet.
          </p>
        )}
        {refused === 'signed-out' && (
          <p className="t-read mt-6" style={{ color: 'var(--accent)' }}>
            Sign in again to talk it through - or today&rsquo;s talking is used up.
          </p>
        )}
      </div>
      <footer className="action-bar">
        <Link href="/home" className="btn btn-secondary">
          Not now
        </Link>
        <button
          type="button"
          className="btn btn-primary act-accent"
          disabled={refused !== null}
          onClick={onStart}
        >
          Start talking
          <Icon name="mic" size={18} />
        </button>
      </footer>
    </main>
  );
}

/* ---- the conversation ---------------------------------------------------- */

const NUDGE_LABEL: Record<Rung, string | null> = {
  0: 'NUDGE',
  1: 'ANOTHER HINT',
  2: 'THE WHOLE IDEA',
  3: null,
};

function statusOf(phase: Phase, micOn: boolean, holding: boolean): string {
  if (phase === 'speaking') return 'SPEAKING';
  if (phase === 'thinking') return 'THINKING';
  if (!micOn) return 'MIC PAUSED';
  if (holding) return 'TAKING YOUR TIME';
  return 'LISTENING';
}

function Conversation({ t, onDone }: { t: ReturnType<typeof useTalk>; onDone: (o: Outcome) => void }) {
  const speaking = t.phase === 'speaking';
  const micOn = t.listen.listening;
  const lastIt = [...t.turns].reverse().find((x) => x.who === 'it')?.text ?? '';
  const caption = speaking ? t.line : lastIt;
  const earlier = t.turns.slice(0, Math.max(0, t.turns.length - 2)).slice(-6);
  const nudgeLabel = t.talk.stage === 'working' ? NUDGE_LABEL[t.talk.rung] : null;
  const closing = t.talk.stage === 'closing' && t.phase === 'listening';
  const blocked = t.listen.blocked === 'denied' || t.listen.blocked === 'no-mic';

  const placeholder = blocked
    ? 'The microphone is blocked here. Type below - or, if you came from an app, open this in Chrome or Safari.'
    : !micOn
      ? 'Mic paused. Tap it to carry on.'
      : t.phase === 'listening'
        ? 'Go on. I’m listening.'
        : '';

  return (
    <main className={`flex min-h-screen flex-col${speaking ? ' on-paper' : ''}`}>
      <header className="page-head">
        <p className="eyebrow">TALK IT THROUGH</p>
        <div className="flex items-center gap-4">
          <span className="chip">
            <i className={`live-dot${micOn || t.phase !== 'listening' ? ' is-on' : ''}`} aria-hidden />
            {statusOf(t.phase, micOn, t.holding)}
          </span>
          <button type="button" className="btn-quiet" onClick={() => onDone(null)}>
            END
          </button>
        </div>
      </header>

      <section className="flex flex-1 flex-col px-5 pt-6 md:px-16 md:pt-10">
        <div className="mx-auto flex w-full max-w-[64ch] flex-1 flex-col">
          {/* Not on a phone: there, what it is saying now has to be the first
              thing on screen, and six earlier lines pushed it under the fold. */}
          {earlier.length > 0 && (
            <ol className="mb-8 hidden flex-col gap-2 md:flex" aria-label="Earlier">
              {earlier.map((x, i) => (
                <li key={i} className="t-read" style={{ color: speaking ? 'var(--on-paper-faint)' : 'var(--on-ink-faint)' }}>
                  <span className="t-label mr-2">{x.who === 'it' ? 'PARTNER' : 'YOU'}</span>
                  {x.text}
                </li>
              ))}
            </ol>
          )}

          {caption && (
            <div className="settle" key={caption}>
              <p className="t-label">PARTNER</p>
              <p className="t-lede mt-2" style={{ fontWeight: 600, lineHeight: 1.35 }}>
                {caption}
              </p>
            </div>
          )}

          {!speaking && (
            <div className="mt-10">
              <p className="t-label">YOU</p>
              <p
                className="t-speech mt-2"
                style={{ color: t.heard ? 'var(--on-ink)' : 'var(--on-ink-faint)', minHeight: '2.5em' }}
                aria-live="polite"
              >
                {t.heard || placeholder}
                {t.hearing && <span style={{ color: 'var(--on-ink-faint)' }}> …</span>}
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {nudgeLabel && t.phase === 'listening' && (
              <button type="button" className="btn-quiet" onClick={t.nudge}>
                {nudgeLabel}
              </button>
            )}
          </div>

          {closing && (
            <div className="actions mt-8">
              <button type="button" className="btn btn-secondary" onClick={() => onDone('not-yet')}>
                Not yet
              </button>
              <button type="button" className="btn btn-primary act-accent" onClick={() => onDone('solved')}>
                Solved
                <Icon name="check" size={18} />
              </button>
            </div>
          )}
        </div>
      </section>

      <Typing onType={t.type} disabled={t.phase === 'thinking'} paper={speaking} />

      <div aria-hidden className="h-6 shrink-0" />
      <Dock
        listening={micOn}
        supported={!blocked}
        onMic={micOn ? t.listen.stop : t.listen.start}
        left={
          <button
            type="button"
            className="btn-quiet"
            aria-pressed={t.holding}
            disabled={t.phase !== 'listening'}
            onClick={t.hold}
          >
            I&rsquo;M THINKING
          </button>
        }
        right={
          <button
            type="button"
            className="btn btn-primary"
            disabled={t.phase !== 'listening' || (!t.heard && !t.hearing)}
            onClick={t.yourTurn}
          >
            Your turn
            <Icon name="arrow" size={18} />
          </button>
        }
      />
    </main>
  );
}

/** Typed instead of said - a library, a roommate asleep. A route, not a repair. */
function Typing({ onType, disabled, paper }: { onType: (s: string) => void; disabled: boolean; paper: boolean }) {
  const [text, setText] = useState('');
  const field = useRef<HTMLInputElement>(null);
  return (
    <form
      className="mx-auto w-full max-w-[64ch] px-5 md:px-0"
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled || !text.trim()) return;
        onType(text);
        setText('');
        field.current?.blur();
      }}
    >
      <input
        ref={field}
        className="field w-full"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Or type it here, and press Enter"
        aria-label="Type instead"
        style={paper ? { visibility: 'hidden' } : undefined}
      />
    </form>
  );
}

/* ---- after ---------------------------------------------------------------- */

function Ended({ outcome, signedOut }: { outcome: Outcome; signedOut: boolean }) {
  const title = signedOut
    ? 'Sign in again to keep talking.'
    : outcome === 'solved'
      ? 'That one’s yours now.'
      : outcome === 'not-yet'
        ? 'Not yet. Bring it back any time.'
        : 'Stopped here.';
  return (
    <main className="flex min-h-screen flex-col">
      <div className="flex-1 px-5 pt-10 md:px-16 md:pt-14">
        <ScreenHead eyebrow="TALK IT THROUGH" title={title} sub="Nothing from this conversation is kept." />
      </div>
      <footer className="action-bar">
        <Link href="/home" className="btn btn-secondary">
          Home
        </Link>
        <button type="button" className="btn btn-primary act-accent" onClick={() => window.location.reload()}>
          Talk another one through
          <Icon name="mic" size={18} />
        </button>
      </footer>
    </main>
  );
}
