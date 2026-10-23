'use client';

/**
 * Talk to Xorics (23 October, the second rebuild).
 *
 * His words after the first two: it "stops for every minute sound", the voice
 * sounded "illiterate" next to Ethos's, nothing was kept, it was nowhere on
 * Home, and getting to it meant pressing through screens to a Start button -
 * "all this is kind of extra nonsense". So:
 *  - NO START SCREEN. The press that brought them here - the centre button,
 *    Home, "Talk it through now" - is the start. It greets them first.
 *  - one model hears and speaks (`lib/live-talking.ts`; why and what was
 *    measured in `lib/live-talk.ts`), with six voices to choose by ear.
 *  - the mark is what they talk to (`Living`): it breathes, listens, thinks
 *    and speaks with their levels and its own.
 *  - every word both ways is on screen as it goes and KEPT
 *    (`lib/talks.ts`): /talks has every conversation, with a note on each,
 *    and the notes are what it remembers next time.
 *
 * If the live voice cannot be reached (its free allowance spent, the service
 * down), the older partner (`legacy.tsx`) takes over by itself.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import { Living, type LivingState } from '@/components/Living';
import { ScreenHead } from '@/components/ui';
import { useWaiting } from '@/components/Waiting';
import { useChrome } from '@/lib/chrome';
import { letGo } from '@/lib/following';
import { VOICES, type Continued, type Line, type VoiceId } from '@/lib/live-talk';
import { useLiveTalk, type LiveTalk, type StartWith } from '@/lib/live-talking';
import {
  dropCarried,
  dropStart,
  keepVoice,
  liveAvailable,
  readCarried,
  readStart,
  readVoice,
  startTalk,
  TALK_AGAIN,
  type Carried,
} from '@/lib/talk-entry';
import { getTalk, memoryOf, useTalks, type Talk } from '@/lib/talks';
import { consider } from '@/lib/use-checkin';
import { useUser } from '@/lib/use-user';
import { LegacyTalk } from './legacy';

export default function TalkPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const [round, setRound] = useState(0);
  const [live, setLive] = useState<boolean | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  useEffect(() => {
    let on = true;
    void liveAvailable().then((ok) => {
      if (on) setLive(ok);
    });
    return () => {
      on = false;
    };
  }, []);

  if (!user || live === null) return <main className="min-h-dvh" />;
  const again = () => {
    router.replace('/talk');
    setRound((r) => r + 1);
  };
  return <Rounds key={round} userId={user.id} live={live} onAgain={again} onFallback={() => setLive(false)} />;
}

/** One conversation's screen; the Talk tab pressed after it has ended starts the next. */
function Rounds({
  userId,
  live,
  onAgain,
  onFallback,
}: {
  userId: string;
  live: boolean;
  onAgain: () => void;
  onFallback: () => void;
}) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!over) return;
    const go = () => onAgain();
    window.addEventListener(TALK_AGAIN, go);
    return () => window.removeEventListener(TALK_AGAIN, go);
  }, [over, onAgain]);
  if (!live) return <LegacyTalk userId={userId} onAgain={onAgain} />;
  return <LiveRoom uid={userId} onAgain={onAgain} onFallback={onFallback} onOver={() => setOver(true)} />;
}

type Outcome = 'solved' | 'not-yet' | null;

function LiveRoom({
  uid,
  onAgain,
  onFallback,
  onOver,
}: {
  uid: string;
  onAgain: () => void;
  onFallback: () => void;
  onOver: () => void;
}) {
  const router = useRouter();
  const t = useLiveTalk(uid);
  const talks = useTalks(uid);
  const waiting = useWaiting();
  // Read once, on the first draw: what brought them here.
  const [carried] = useState<Carried | null>(() => readCarried());
  const [begin] = useState(() => readStart());
  const [voice, setVoice] = useState<VoiceId>(() => readVoice());
  const [picking, setPicking] = useState(false);
  const [typing, setTyping] = useState(false);
  const [kept, setKept] = useState<Talk | null>(null);
  const [noting, setNoting] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  useChrome({ focus: t.phase !== 'ended' });

  // Start the moment their conversations are known (what it remembers, and
  // whether this is their first time). No button: they pressed one to get here.
  const begun = useRef(false);
  const { start } = t;
  useEffect(() => {
    if (!talks.ready || begun.current) return;
    begun.current = true;
    void (async () => {
      let continued: Continued | null = null;
      if (begin?.about === 'again' && begin.again) {
        const was = await getTalk(uid, begin.again);
        if (was) continued = { title: was.title ?? 'An earlier conversation', summary: was.summary ?? '', lines: was.lines };
      }
      const w: StartWith = carried
        ? {
            intent: 'doubt',
            carried: { said: carried.said, problem: carried.problem || carried.asks.join(' / ') || null },
            memory: memoryOf(talks.talks),
            first: talks.talks.length === 0,
          }
        : {
            intent: continued ? 'again' : (begin?.about ?? 'open'),
            continued,
            memory: memoryOf(talks.talks, begin?.again),
            first: talks.talks.length === 0,
          };
      // Used: the next conversation starts fresh unless something carries a new one here.
      dropStart();
      dropCarried();
      await start(w, voice);
    })();
  }, [talks.ready, talks.talks, carried, begin, uid, start, voice]);

  // The live voice could not be reached: the older partner takes over, now.
  useEffect(() => {
    if (t.failure === 'busy' || t.failure === 'unavailable') onFallback();
  }, [t.failure, onFallback]);

  useEffect(() => {
    if (t.phase === 'ended') onOver();
  }, [t.phase, onOver]);

  // Somebody knocked on their room: a person comes first.
  const { pause } = t;
  useEffect(() => {
    if (waiting.atDoor) pause();
  }, [waiting.atDoor, pause]);

  const finish = useCallback(async () => {
    const talk = await t.end();
    setKept(talk);
    if (talk) {
      setNoting(true);
      const noted = await t.note(talk);
      setKept(noted);
      setNoting(false);
    }
  }, [t]);

  const decide = (o: Outcome) => {
    setOutcome(o);
    if (o === 'solved' && carried?.from === 'lobby' && waiting.mine) waiting.takeDown('solved');
    if (o === 'solved' && carried?.from === 'doubt' && carried.key) {
      letGo(uid, carried.key);
      void consider(uid, 'solved');
    }
    dropCarried();
  };

  const choose = (v: VoiceId) => {
    setVoice(v);
    keepVoice(v);
    t.changeVoice(v);
  };

  if (t.phase === 'ended') {
    return (
      <Ended
        kept={kept}
        noting={noting}
        carried={carried}
        outcome={outcome}
        roomUp={Boolean(waiting.mine)}
        onDecide={decide}
        onAgain={() => {
          dropCarried();
          onAgain();
        }}
        onRead={(id) => router.push(`/talks/${id}`)}
      />
    );
  }

  const failed =
    t.failure === 'denied' || t.failure === 'no-mic' || t.failure === 'signed-out' || t.failure === 'limit' || t.failure === 'dropped';
  if (failed) return <Failed failure={t.failure} onAgain={onAgain} />;

  return (
    <main className="talk-live flex min-h-dvh shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow">TALKING TO XORICS</p>
        <div className="flex items-center gap-3 md:gap-4">
          <span className="chip">
            <i className={`live-dot${t.phase === 'live' && !t.muted ? ' is-on' : ''}`} aria-hidden />
            {statusOf(t)}
          </span>
          <span className="t-label hidden tabular-nums sm:inline" style={{ color: 'var(--on-ink-label)' }}>
            {clock(t.seconds)}
          </span>
          <button type="button" className="btn-quiet" onClick={() => setPicking(true)}>
            VOICE
          </button>
          <button type="button" className="btn-quiet" onClick={() => void finish()}>
            END
          </button>
        </div>
      </header>

      <div className="talk-stage">
        <section className="talk-main">
          <button
            type="button"
            className="living-door"
            onClick={t.needsTap ? t.tap : t.mute}
            aria-label={t.needsTap ? 'Tap to start' : t.muted ? 'Turn the microphone back on' : 'Turn the microphone off'}
          >
            <Living state={livingOf(t)} levels={t.levels} size="clamp(168px, 30vh, 280px)" />
          </button>
          {t.needsTap && (
            <p className="t-label mt-2" style={{ color: 'var(--accent)' }}>
              TAP IT TO START
            </p>
          )}
          <Now t={t} />
        </section>
        <Said lines={t.lines} />
      </div>

      {t.distress && <Distress onClose={t.dismissDistress} />}

      {typing && <Typing onType={t.type} onDone={() => setTyping(false)} />}

      <div aria-hidden className="h-4 shrink-0" />
      <Dock
        listening={t.phase === 'live' && !t.muted}
        supported
        onMic={t.mute}
        left={
          <button type="button" className="btn-quiet" aria-pressed={typing} onClick={() => setTyping((x) => !x)}>
            TYPE
          </button>
        }
        right={
          <button type="button" className="btn btn-secondary" onClick={() => void finish()}>
            End
          </button>
        }
      />

      {picking && <Voices voice={voice} onChoose={choose} onClose={() => setPicking(false)} />}
    </main>
  );
}

function clock(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function statusOf(t: LiveTalk): string {
  if (t.phase === 'connecting') return 'CONNECTING';
  if (t.reconnecting) return 'RECONNECTING';
  if (t.idle) return 'PAUSED';
  if (t.muted) return 'MIC OFF';
  if (t.floor === 'xo') return 'SPEAKING';
  if (t.floor === 'thinking') return 'THINKING';
  return 'LISTENING';
}

function livingOf(t: LiveTalk): LivingState {
  if (t.phase === 'connecting') return 'waking';
  if (t.muted) return 'off';
  return t.floor;
}

/** What is being said right now: its words on paper (the system speaking), theirs on ink. */
function Now({ t }: { t: LiveTalk }) {
  const last = t.lines.at(-1);
  const xo = t.xoNow || (last?.who === 'xo' && !t.youNow ? last.text : '');
  const you = t.youNow || (last?.who === 'you' ? last.text : '');
  const begun = t.lines.some((l) => l.who === 'you');
  return (
    <div className="talk-now">
      {xo ? (
        <div className="card on-paper talk-said settle" key={t.lines.length}>
          <p className="t-lede" style={{ fontWeight: 600, lineHeight: 1.4 }}>
            {xo}
          </p>
        </div>
      ) : null}
      {you && (
        <p className="t-lede talk-you" style={{ color: t.youNow ? 'var(--on-ink-read)' : 'var(--on-ink-label)' }}>
          {you}
        </p>
      )}
      {!begun && t.phase === 'live' && !you && (
        <p className="t-label mt-6" style={{ color: 'var(--on-ink-faint)' }}>
          TALK WHENEVER YOU&rsquo;RE READY &middot; IT WAITS WHILE YOU THINK
        </p>
      )}
      {t.idle && (
        <p className="t-label mt-6" style={{ color: 'var(--on-ink-label)' }}>
          PAUSED &middot; TAP THE MIC TO CARRY ON
        </p>
      )}
    </div>
  );
}

/** Everything said, both ways, as it goes. Beside it on a laptop; folded on a phone. */
function Said({ lines }: { lines: Line[] }) {
  const [open, setOpen] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [lines.length]);
  if (!lines.length) return <aside className="talk-said-all is-empty" />;
  return (
    <aside className={`talk-said-all panel${open ? ' is-open' : ''}`}>
      <button type="button" className="panel-head w-full" onClick={() => setOpen((o) => !o)}>
        <span>THE CONVERSATION</span>
        <span className="lg:hidden">{open ? 'HIDE' : `${lines.length} LINES`}</span>
      </button>
      <div className="panel-body talk-lines">
        {lines.map((l, i) => (
          <div key={i} className={`talk-line is-${l.who}`}>
            <span className="t-label">{l.who === 'you' ? 'YOU' : 'XORICS'}</span>
            <p className="t-read">{l.text}</p>
          </div>
        ))}
        <div ref={end} />
      </div>
    </aside>
  );
}

function Typing({ onType, onDone }: { onType: (s: string) => void; onDone: () => void }) {
  const [text, setText] = useState('');
  return (
    <form
      className="mx-auto w-full max-w-[64ch] px-5 md:px-0"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onType(text);
        setText('');
      }}
    >
      <input
        autoFocus
        className="field w-full"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onDone();
        }}
        placeholder="Type it, and press Enter"
        aria-label="Type instead of talking"
      />
    </form>
  );
}

/** Somebody may be in real distress: the number on screen, not only in its voice. */
function Distress({ onClose }: { onClose: () => void }) {
  return (
    <section className="card on-paper settle mx-auto mb-4 flex w-[calc(100%-2.5rem)] max-w-[64ch] flex-col gap-3 p-5" role="alert">
      <p className="t-lede" style={{ fontWeight: 650 }}>
        If you&rsquo;re not okay, please talk to someone now.
      </p>
      <p className="t-read">Tele-MANAS is free, any time of day, in many languages.</p>
      <div className="actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          I&rsquo;m okay
        </button>
        <a href="tel:14416" className="btn btn-primary act-accent">
          Call 14416
        </a>
      </div>
    </section>
  );
}

/** The six voices, each heard before it is chosen. */
function Voices({ voice, onChoose, onClose }: { voice: VoiceId; onChoose: (v: VoiceId) => void; onClose: () => void }) {
  const player = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<VoiceId | null>(null);
  const hear = (v: VoiceId) => {
    player.current?.pause();
    const a = new Audio(`/talk/voices/${v}.wav`);
    player.current = a;
    setPlaying(v);
    a.onended = () => setPlaying(null);
    void a.play().catch(() => setPlaying(null));
  };
  useEffect(() => () => player.current?.pause(), []);
  return (
    <div className="sheet-back" role="dialog" aria-modal aria-label="Choose a voice" onClick={onClose}>
      <section className="sheet card settle" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <span>ITS VOICE</span>
          <button type="button" className="btn-quiet" onClick={onClose}>
            DONE
          </button>
        </div>
        <ul className="rows">
          {VOICES.map((v) => (
            <li key={v.id} className="voice-row">
              <button type="button" className="icon-btn" onClick={() => hear(v.id)} aria-label={`Hear ${v.feel}`}>
                <Icon name={playing === v.id ? 'volume' : 'play'} size={18} />
              </button>
              <span className="t-read flex-1">{v.feel}</span>
              <button
                type="button"
                className={`chip${voice === v.id ? ' pick' : ''}`}
                aria-pressed={voice === v.id}
                onClick={() => onChoose(v.id)}
              >
                {voice === v.id ? 'CHOSEN' : 'USE THIS'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Failed({ failure, onAgain }: { failure: LiveTalk['failure']; onAgain: () => void }) {
  const say: Record<string, { title: string; sub: string }> = {
    denied: {
      title: 'Your microphone is blocked.',
      sub: 'Allow it from the address bar and try again. If you opened this from inside another app, open it in Chrome or Safari.',
    },
    'no-mic': { title: 'No microphone found.', sub: 'Plug one in, or use your phone, and try again.' },
    'signed-out': { title: 'Sign in again to talk.', sub: 'Your session ran out.' },
    limit: { title: 'That’s today’s talking used up.', sub: 'It comes back tomorrow.' },
    dropped: { title: 'The line dropped.', sub: 'Everything said so far is kept in your conversations.' },
  };
  const s = say[failure ?? 'dropped'] ?? say.dropped;
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="flex-1 px-5 pt-10 md:px-16 md:pt-14">
        <ScreenHead eyebrow="TALKING TO XORICS" title={s.title} sub={s.sub} />
      </div>
      <footer className="action-bar">
        <Link href="/home" className="btn btn-secondary">
          Home
        </Link>
        {failure === 'signed-out' ? (
          <Link href="/#get-in" className="btn btn-primary">
            Sign in
          </Link>
        ) : failure !== 'limit' ? (
          <button type="button" className="btn btn-primary act-accent" onClick={onAgain}>
            Try again
            <Icon name="mic" size={18} />
          </button>
        ) : null}
      </footer>
    </main>
  );
}

function Ended({
  kept,
  noting,
  carried,
  outcome,
  roomUp,
  onDecide,
  onAgain,
  onRead,
}: {
  kept: Talk | null;
  noting: boolean;
  carried: Carried | null;
  outcome: Outcome;
  roomUp: boolean;
  onDecide: (o: Outcome) => void;
  onAgain: () => void;
  onRead: (id: string) => void;
}) {
  const router = useRouter();
  const asking = Boolean(carried) && outcome === null;
  const title = !kept ? 'Nothing to keep this time.' : kept.title ?? 'Saved.';
  const sub = !kept
    ? 'Nothing was said, so nothing was kept. Talk any time.'
    : kept.summary ?? (noting ? 'Writing a short note on it…' : 'Every word is in your conversations.');
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="flex-1 px-5 pt-10 md:px-16 md:pt-14">
        <ScreenHead eyebrow={kept ? 'SAVED TO YOUR CONVERSATIONS' : 'TALKING TO XORICS'} title={title} sub={sub} />
        {kept?.open && (
          <p className="t-label mt-6" style={{ color: 'var(--on-ink-label)' }}>
            STILL OPEN &middot; {kept.open.toUpperCase()}
          </p>
        )}
        {asking && (
          <section className="panel mt-8 max-w-[64ch]">
            <div className="panel-head">
              <span>YOUR DOUBT</span>
            </div>
            <div className="panel-body flex flex-col gap-4">
              <p className="t-read">Did it get solved?</p>
              <div className="actions">
                <button type="button" className="btn btn-secondary" onClick={() => onDecide('not-yet')}>
                  Not yet
                </button>
                <button type="button" className="btn btn-primary act-accent" onClick={() => onDecide('solved')}>
                  Solved
                  <Icon name="check" size={18} />
                </button>
              </div>
            </div>
          </section>
        )}
        {outcome === 'not-yet' && roomUp && (
          <p className="t-read mt-6" style={{ color: 'var(--on-ink-label)' }}>
            Your doubt is still up in Rooms, if somebody comes.
          </p>
        )}
        {outcome === 'not-yet' && carried?.from === 'speak' && (
          <button type="button" className="btn btn-secondary mt-6" onClick={() => router.push('/understood')}>
            Put it up for a person
            <Icon name="arrow" size={18} />
          </button>
        )}
      </div>
      <footer className="action-bar">
        {kept ? (
          <button type="button" className="btn btn-secondary" onClick={() => onRead(kept.id)}>
            Read it back
          </button>
        ) : (
          <Link href="/home" className="btn btn-secondary">
            Home
          </Link>
        )}
        {roomUp && outcome !== 'solved' ? (
          <button type="button" className="btn btn-primary act-accent" onClick={() => router.push('/lobby')}>
            Back to Rooms
            <Icon name="arrow" size={18} />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary act-accent"
            onClick={() => {
              if (kept && !carried) startTalk({ about: 'open' });
              onAgain();
            }}
          >
            Talk again
            <Icon name="mic" size={18} />
          </button>
        )}
      </footer>
    </main>
  );
}
