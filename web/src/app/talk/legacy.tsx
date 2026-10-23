'use client';

/**
 * THE OLDER PARTNER, KEPT AS THE FALLBACK (23 October). The live voice
 * (`page.tsx`, `lib/live-talking.ts`) is what people talk to; this is what
 * they get when the live voice cannot be reached - its free allowance spent,
 * or the service down - so nobody who pressed Talk is left with nothing. It
 * starts by itself: the press that brought them here was the Start.
 *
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
 * WHERE IT IS OFFERED (22 October, his report that it was nowhere): Rooms,
 * while somebody's room is up and nobody has come yet, and `/doubt`, when a
 * room did not solve it. Both hand over the doubt they already said
 * (`talk-entry.ts`), so it starts by saying it back. Their room stays up
 * meanwhile - a person still comes first - and when somebody knocks, the door
 * opens over this screen and the partner goes quiet. Nothing about it is kept.
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Dock } from '@/components/Dock';
import { DoubtCard } from '@/components/DoubtCard';
import { Icon } from '@/components/Icons';
import { ScreenHead } from '@/components/ui';
import { useWaiting } from '@/components/Waiting';
import { useChrome } from '@/lib/chrome';
import { letGo } from '@/lib/following';
import { useTalk, type Phase } from '@/lib/talking';
import { summarise, type TurnLog } from '@/lib/talk';
import { dropCarried, readCarried, type Carried } from '@/lib/talk-entry';
import { consider } from '@/lib/use-checkin';

type Outcome = 'solved' | 'not-yet' | null;

export function LegacyTalk({ userId, onAgain }: { userId: string; onAgain: () => void }) {
  const t = useTalk();
  const waiting = useWaiting();
  const [outcome, setOutcome] = useState<Outcome>(null);
  // Mounted only in the browser (the page waits for the session), so reading
  // this tab's storage here never differs from a server render.
  const [carried] = useState<Carried | null>(() => readCarried());
  // The turn-by-turn timing on the last screen, for whoever is tuning it:
  // /talk?debug once, and it stays on in this browser.
  const [debug] = useState(() => debugOn());
  useChrome({ paper: t.phase === 'speaking' });

  // Somebody is at their room: a person comes first.
  const { pause } = t;
  useEffect(() => {
    if (waiting.atDoor) pause();
  }, [waiting.atDoor, pause]);

  // No Start button to press: they already pressed Talk.
  const { start } = t;
  const begun = useRef(false);
  useEffect(() => {
    if (begun.current || t.phase !== 'ready' || t.refused) return;
    begun.current = true;
    dropCarried();
    void start(carried?.said);
  }, [t.phase, t.refused, start, carried]);

  if (t.phase === 'ready' && t.refused) {
    return (
      <Ready
        voice={t.voice}
        onVoice={t.setVoice}
        refused={t.refused}
        carried={carried}
        onStart={() => {
          // Taken: a later visit to this screen starts fresh.
          dropCarried();
          void t.start(carried?.said);
        }}
      />
    );
  }
  if (t.phase === 'ended') {
    return (
      <Ended
        outcome={outcome}
        signedOut={t.refused === 'signed-out'}
        roomUp={Boolean(waiting.mine)}
        from={carried?.from ?? null}
        log={debug ? t.log : null}
        onAgain={() => {
          dropCarried();
          onAgain();
        }}
      />
    );
  }

  const done = (o: Outcome) => {
    setOutcome(o);
    // Solved here is solved everywhere: the room comes down, or the doubt
    // they were holding is let go - exactly what those screens' own buttons do.
    if (o === 'solved' && carried?.from === 'lobby' && waiting.mine) waiting.takeDown('solved');
    if (o === 'solved' && carried?.from === 'doubt' && carried.key) {
      letGo(userId, carried.key);
      void consider(userId, 'solved');
    }
    dropCarried();
    t.end();
  };
  return <Conversation t={t} onDone={done} />;
}

/* ---- before it starts ---------------------------------------------------- */

function Ready({
  voice,
  onVoice,
  refused,
  carried,
  onStart,
}: {
  voice: 'her' | 'him';
  onVoice: (v: 'her' | 'him') => void;
  refused: ReturnType<typeof useTalk>['refused'];
  carried: Carried | null;
  onStart: () => void;
}) {
  const back = carried?.from === 'lobby' ? '/lobby' : carried?.from === 'doubt' ? '/doubt' : '/home';
  return (
    <main className="flex min-h-screen flex-col">
      <div className="flex-1 px-5 pt-10 md:px-16 md:pt-14">
        <ScreenHead
          eyebrow="TALK IT THROUGH"
          title={carried ? 'Talk it through out loud, now.' : 'Say your doubt out loud. It talks back.'}
          sub={
            carried
              ? 'An AI study partner. It starts from your doubt, so you won’t say it twice, and it waits till you’re done before it speaks. Work it out together, take a hint, or just ask it to explain.'
              : 'An AI study partner. Talk to it like you’d talk to a friend - it waits till you’re done before it speaks. Work it out together, take a hint, or just ask it to explain.'
          }
        />
        {carried && (
          <section className="panel mt-8 max-w-[64ch]">
            <div className="panel-head">
              <span>YOUR DOUBT</span>
              {carried.from === 'lobby' && <span style={{ color: 'var(--on-ink-faint)' }}>STAYS UP IN ROOMS</span>}
            </div>
            <div className="panel-body">
              <DoubtCard asks={carried.asks} said={carried.said} />
            </div>
          </section>
        )}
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
      {/* Pinned: with their doubt on screen, a phone put Start under the fold. */}
      <footer className="action-bar is-pinned">
        <Link href={back} className="btn btn-secondary" onClick={dropCarried}>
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
  // Once it knows the doubt, either way of asking for help is one press away.
  const helping = t.stage !== 'opening' && t.phase === 'listening';
  const closing = t.stage === 'closing' && t.phase === 'listening';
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
            {helping && (
              <>
                <button type="button" className="btn-quiet" onClick={t.hint}>
                  A HINT
                </button>
                {t.way !== 'explain' && (
                  <button type="button" className="btn-quiet" onClick={t.explain}>
                    JUST EXPLAIN IT
                  </button>
                )}
              </>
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
        onMic={t.mic}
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

function Ended({
  outcome,
  signedOut,
  roomUp,
  from,
  log,
  onAgain,
}: {
  outcome: Outcome;
  signedOut: boolean;
  /** Their doubt is still up in Rooms - not solved here, so a person may yet come. */
  roomUp: boolean;
  from: Carried['from'] | null;
  /** The timing of every turn, shown only with debug on. */
  log: TurnLog[] | null;
  onAgain: () => void;
}) {
  const title = signedOut
    ? 'Sign in again to keep talking.'
    : outcome === 'solved'
      ? 'That one’s yours now.'
      : outcome === 'not-yet'
        ? 'Not yet. Bring it back any time.'
        : 'Stopped here.';
  const where = roomUp
    ? 'Your doubt is still up in Rooms. '
    : from === 'doubt' && outcome !== 'solved'
      ? 'Your doubt stays open on Home. '
      : '';
  return (
    <main className="flex min-h-screen flex-col">
      <div className="flex-1 px-5 pt-10 md:px-16 md:pt-14">
        <ScreenHead eyebrow="TALK IT THROUGH" title={title} sub={`${where}Nothing from this conversation is kept.`} />
        {log && log.length > 0 && <Timing log={log} />}
      </div>
      <footer className="action-bar">
        <Link href="/home" className="btn btn-secondary">
          Home
        </Link>
        {roomUp ? (
          <Link href="/lobby" className="btn btn-primary act-accent">
            Back to Rooms
            <Icon name="arrow" size={18} />
          </Link>
        ) : (
          // A fresh start: the doubt this one came with is done with.
          <button type="button" className="btn btn-primary act-accent" onClick={onAgain}>
            Talk another one through
            <Icon name="mic" size={18} />
          </button>
        )}
      </footer>
    </main>
  );
}

/* ---- the timing, for whoever is tuning it -------------------------------- */

const DEBUG_KEY = 'honest-room.talk.debug';

function debugOn(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has('debug')) localStorage.setItem(DEBUG_KEY, '1');
    return localStorage.getItem(DEBUG_KEY) === '1';
  } catch {
    return false;
  }
}

const secs = (ms: number | null) => (ms === null ? '-' : `${(ms / 1000).toFixed(1)}s`);

/** Every turn's numbers - never a word - and a way to copy them out. */
function Timing({ log }: { log: TurnLog[] }) {
  const [copied, setCopied] = useState(false);
  const s = summarise(log);
  return (
    <section className="panel mt-8 max-w-[64ch]">
      <div className="panel-head">
        <span>TIMING</span>
        <button
          type="button"
          className="btn-quiet"
          onClick={() => {
            void navigator.clipboard
              .writeText(JSON.stringify({ summary: s, turns: log }))
              .then(() => setCopied(true))
              .catch(() => {});
          }}
        >
          {copied ? 'COPIED' : 'COPY'}
        </button>
      </div>
      <div className="panel-body">
        <p className="t-label">
          {s.turns} TURNS · CUT IN {s.cutIns} · STOPPED {s.stopped} · WAITED {secs(s.medianWaitMs)} · REPLY{' '}
          {secs(s.medianReplyMs)} · FIRST SOUND {secs(s.medianFirstSoundMs)} · LONGEST PAUSE {secs(s.longestPauseMs)}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="t-label w-full" style={{ borderSpacing: '12px 4px', borderCollapse: 'separate' }}>
            <thead>
              <tr style={{ color: 'var(--on-ink-faint)' }}>
                <th align="left">#</th>
                <th align="left">HOW</th>
                <th align="left">BY</th>
                <th align="right">WAITED</th>
                <th align="right">PAUSES</th>
                <th align="right">REPLY</th>
                <th align="right">SOUND</th>
                <th align="left" />
              </tr>
            </thead>
            <tbody>
              {log.map((x, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{x.how.toUpperCase()}</td>
                  <td>{x.decidedBy === 'check' ? `CHECK ${secs(x.checkMs)}` : x.decidedBy.toUpperCase()}</td>
                  <td align="right">{x.decidedBy === 'them' ? '-' : secs(x.waitedMs)}</td>
                  <td align="right">{x.pauses.length ? x.pauses.map((p) => secs(p)).join(' ') : '-'}</td>
                  <td align="right">{secs(x.replyMs)}</td>
                  <td align="right">{secs(x.firstSoundMs)}</td>
                  <td style={{ color: 'var(--accent)' }}>
                    {[x.cutIn && 'CUT IN', x.stopped && 'STOPPED'].filter(Boolean).join(' ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
