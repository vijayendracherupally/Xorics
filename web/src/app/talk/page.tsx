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

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import { Living, type LivingState } from '@/components/Living';
import { ScreenHead } from '@/components/ui';
import { useWaiting } from '@/components/Waiting';
import { useChrome } from '@/lib/chrome';
import { letGo } from '@/lib/following';
import { introFromTalk, introOf, markAsked } from '@/lib/intros';
import { fingerprintOf, idFor, type Ledger } from '@/lib/ledger';
import { aboutOf, VOICES, type Continued, type VoiceId } from '@/lib/live-talk';
import { useLiveTalk, type LiveTalk, type StartWith } from '@/lib/live-talking';
import {
  dropCarried,
  dropStart,
  keepQuiet,
  keepVoice,
  liveAvailable,
  readCarried,
  readQuiet,
  readStart,
  readVoice,
  startTalk,
  TALK_AGAIN,
  type Carried,
} from '@/lib/talk-entry';
import { stamp } from '@/lib/talk-list';
import { getTalk, memoryOf, useTalks, type Talk } from '@/lib/talks';
import { complete, consider } from '@/lib/use-checkin';
import { useLedger } from '@/lib/use-ledger';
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

/**
 * Who they are, in their own words, for Xorics to know who it is talking to
 * (his question, 23 Oct night): the lines they kept when they introduced
 * themselves, then what they have said about themselves since. Never what we
 * guessed. A slow table never holds the conversation up past a second and a half.
 */
async function aboutThem(uid: string, ledger: Ledger): Promise<{ about: string[]; told: boolean }> {
  const intro = await Promise.race([
    introOf(uid).catch(() => 'missing' as const),
    new Promise<'slow'>((r) => setTimeout(() => r('slow'), 1500)),
  ]);
  // Only a definite "never told us" asks the three questions: a slow or
  // missing table must not quiz somebody who answered long ago.
  const told = intro !== null;
  if (intro === 'slow') return { about: aboutOf(sinceThen(ledger)), told };
  // A line they took off or rewrote on You stays off: the record remembers
  // what was deleted (`forgotten`), and a wipe of all of it, by its time.
  const gone = new Set(ledger.forgotten ?? []);
  const kept =
    intro && intro !== 'missing' && !(ledger.wipedAt && ledger.wipedAt >= intro.at)
      ? intro.lines.map((l) => l.text).filter((t) => !gone.has(fingerprintOf(idFor(t))))
      : [];
  return { about: aboutOf([...kept, ...sinceThen(ledger)]), told };
}

/** What they have said about themselves on their record, newest first. */
function sinceThen(ledger: Ledger): string[] {
  return ledger.beliefs
    .filter((b) => b.source === 'signup' || b.source === 'said')
    .sort((a, b) => b.last - a.last)
    .map((b) => b.text);
}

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
  // This conversation asked the three questions: its words are read for who they are once it is kept.
  const asking = useRef(false);
  const t = useLiveTalk(uid, {
    onKept: (talk) => {
      if (!asking.current) return;
      // Gone through, answered or skipped: a person may be met in this tab while it is read.
      markAsked(uid);
      void introFromTalk(uid, talk.lines);
    },
  });
  const talks = useTalks(uid);
  const { ledger, ready: knownToUs } = useLedger(uid);
  const waiting = useWaiting();
  // Read once, on the first draw: what brought them here.
  const [carried] = useState<Carried | null>(() => readCarried());
  const [begin] = useState(() => readStart());
  const [voice, setVoice] = useState<VoiceId>(() => readVoice());
  // Quiet on this device (chosen here, or Home's "type instead"): it starts silent, with the keyboard.
  const [quietStart] = useState(() => readQuiet());
  const [picking, setPicking] = useState(false);
  // The keyboard: what they chose, else open whenever talking out loud is not on.
  const [typingChosen, setTyping] = useState<boolean | null>(null);
  const typing = typingChosen ?? (Boolean(t.micProblem) || (!t.sound && t.muted));
  const [kept, setKept] = useState<Talk | null>(null);
  const [noting, setNoting] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  useChrome({ focus: t.phase !== 'ended' });

  // Start the moment their conversations are known (what it remembers, and
  // whether this is their first time). No button: they pressed one to get here.
  const begun = useRef(false);
  const { start } = t;
  useEffect(() => {
    if (!talks.ready || !knownToUs || begun.current) return;
    begun.current = true;
    void (async () => {
      const { about, told } = await aboutThem(uid, ledger);
      // Never told Xorics who they are (or asked to tell it again): it asks, out loud.
      const hello = begin?.hello === true || !told;
      asking.current = hello;
      let continued: Continued | null = null;
      if (begin?.about === 'again' && begin.again) {
        const was = await getTalk(uid, begin.again);
        if (was)
          continued = {
            title: was.title ?? 'An earlier conversation',
            summary: was.summary ?? '',
            lines: was.lines,
          };
      }
      const w: StartWith = carried
        ? {
            intent: 'doubt',
            carried: {
              said: carried.said,
              problem: carried.problem || carried.asks.join(' / ') || null,
            },
            memory: memoryOf(talks.talks),
            about,
            first: talks.talks.length === 0,
            hello,
          }
        : {
            intent: continued ? 'again' : (begin?.about ?? 'open'),
            continued,
            picked: begin?.picked ?? null,
            memory: memoryOf(talks.talks, begin?.again),
            about,
            first: talks.talks.length === 0,
            hello,
          };
      // Used: the next conversation starts fresh unless something carries a new one here.
      dropStart();
      dropCarried();
      await start(w, voice, { quiet: quietStart });
    })();
  }, [talks.ready, talks.talks, knownToUs, ledger, carried, begin, uid, start, voice, quietStart]);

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
    // A picked problem talked through: the engine's quiet days start now, as
    // they did when the old watched page ended.
    if (talk && begin?.picked) complete(uid, begin.picked.idea);
    if (talk) {
      setNoting(true);
      const noted = await t.note(talk);
      setKept(noted);
      setNoting(false);
    }
  }, [t, begin, uid]);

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
        then={begin?.then ?? null}
        onDecide={decide}
        onAgain={() => {
          dropCarried();
          onAgain();
        }}
        onRead={(id) => router.push(`/talks/${id}`)}
      />
    );
  }

  const failed = t.failure === 'signed-out' || t.failure === 'limit' || t.failure === 'dropped';
  if (failed) return <Failed failure={t.failure} onAgain={onAgain} />;

  /**
   * QUIET, one press: its voice silent and the microphone off, the keyboard
   * open - a bus, a library, no headset. Remembered on this device. Off again:
   * its voice back, and the microphone if it can be had.
   */
  // Before the line opens, what it is about to be.
  const quiet = t.phase === 'idle' ? quietStart : !t.sound;
  const toQuiet = (on: boolean) => {
    keepQuiet(on);
    t.setSound(!on);
    if (on !== t.muted) t.mute();
    setTyping(null);
  };

  const floor = t.phase !== 'live' || t.muted ? 'quiet' : t.floor;
  // Large until anybody has said anything, then small at the top of the thread.
  const spoken = t.lines.length > 0 || Boolean(t.youNow || t.xoNow);
  return (
    <main className="talk-live" data-floor={floor} data-begun={spoken}>
      <header className="talk-top">
        <span className="state-pill" role="status">
          <i
            className="state-dot"
            data-floor={t.phase === 'live' && !t.muted && !t.idle ? t.floor : 'off'}
            aria-hidden
          />
          {statusOf(t)}
          <em>{clock(t.seconds)}</em>
        </span>
        <span className="talk-top-end">
          <button
            type="button"
            className="pill-btn"
            aria-pressed={quiet}
            onClick={() => toQuiet(!quiet)}
            title={quiet ? 'Talk out loud again' : 'Type and read instead: no sound, no microphone'}
          >
            <Icon name={quiet ? 'volumeOff' : 'volume'} size={16} />
            Quiet
          </button>
          {!quiet && (
            <button type="button" className="pill-btn" onClick={() => setPicking(true)} aria-label="Choose its voice">
              Voice
            </button>
          )}
        </span>
      </header>

      <button
        type="button"
        className="living-door talk-face"
        onClick={t.needsTap ? t.tap : t.mute}
        aria-label={t.needsTap ? 'Tap to start' : t.muted ? 'Turn the microphone back on' : 'Turn the microphone off'}
      >
        <Living state={livingOf(t)} levels={t.levels} size="100%" />
      </button>

      <Thread t={t} />

      {t.distress && <Distress onClose={t.dismissDistress} />}

      {typing && <Typing onType={t.type} onDone={() => setTyping(false)} />}

      <Dock
        listening={t.phase === 'live' && !t.muted}
        supported
        onMic={t.mute}
        left={
          <button type="button" className="pill-btn" aria-pressed={typing} onClick={() => setTyping(!typing)}>
            <Icon name="edit" size={16} />
            Type
          </button>
        }
        right={
          <button type="button" className="pill-btn is-end" onClick={() => void finish()}>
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
  if (t.phase === 'connecting' || t.phase === 'idle') return 'Connecting';
  if (t.reconnecting) return 'Reconnecting';
  if (t.idle) return 'Paused';
  if (t.floor === 'xo') return t.sound ? 'Speaking' : 'Writing';
  if (t.floor === 'thinking') return 'Thinking';
  if (t.muted) return t.sound ? 'Mic off' : 'Quiet';
  return 'Listening';
}

/** Words arriving one by one, keyed by place so a word already there never arrives twice. */
function Arriving({ text }: { text: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className="caption-words">
      {words.map((w, i) => (
        <Fragment key={i}>
          {i > 0 ? ' ' : null}
          <span>{w}</span>
        </Fragment>
      ))}
    </span>
  );
}

function livingOf(t: LiveTalk): LivingState {
  if (t.phase === 'connecting') return 'waking';
  if (t.muted) return 'off';
  return t.floor;
}

/**
 * THE CONVERSATION, ONE THREAD (24 Oct, later). Every line both ways, the turn
 * being said right now as the last bubble (its words arriving), the newest
 * just above the controls. It follows the newest line - unless you have
 * scrolled up to read, and then it stays where you are and a note offers the
 * way back down. Only this list scrolls; the screen never moves.
 */
function Thread({ t }: { t: LiveTalk }) {
  const box = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [away, setAway] = useState(false);
  const n = t.lines.length;

  const down = useCallback(() => {
    const el = box.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    el.dataset.above = String(el.scrollTop > 4);
  }, []);

  useEffect(() => {
    if (following.current) down();
  }, [n, t.xoNow, t.youNow, down]);

  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    following.current = near;
    el.dataset.above = String(el.scrollTop > 4);
    setAway(!near);
  };

  const quiet = n === 0 && !t.xoNow && !t.youNow;
  return (
    <div className="talk-where flex min-h-0 flex-1 flex-col">
      <div ref={box} className="talk-thread" onScroll={onScroll}>
        {t.lines.map((l, i) => (
          <div key={`line-${i}`} className={`bubble is-${l.who}`}>
            {l.text}
            <time>{stamp(l.at)}</time>
          </div>
        ))}
        {t.xoNow && (
          <div key={`line-${n}`} className="bubble is-xo is-live">
            <Arriving text={t.xoNow} />
          </div>
        )}
        {t.youNow && (
          <div key={`line-${n + (t.xoNow ? 1 : 0)}`} className="bubble is-you is-live">
            <Arriving text={t.youNow} />
          </div>
        )}
        {t.phase === 'connecting' && <p className="hint">waking up&hellip;</p>}
        {quiet && t.phase === 'live' && t.needsTap && (
          <p className="hint" style={{ color: 'var(--hand-red)' }}>
            tap the two of you to start
          </p>
        )}
        {quiet && t.phase === 'live' && !t.needsTap && t.sound && !t.micProblem && (
          <p className="hint">talk whenever you&rsquo;re ready &middot; on the move? tap quiet and type</p>
        )}
        {quiet && t.phase === 'live' && !t.sound && !t.micProblem && (
          <p className="hint">quiet &middot; it writes instead of speaking &middot; type below</p>
        )}
        {t.micProblem && t.phase === 'live' && (
          <p className="hint">
            {t.micProblem === 'denied'
              ? 'your mic is blocked, so it’s typing for now · allow it from the address bar, then tap the mic'
              : 'no microphone found, so it’s typing for now'}
          </p>
        )}
        {t.idle && <p className="hint">paused &middot; tap the mic to carry on</p>}
      </div>
      {away && (
        <button
          type="button"
          className="talk-latest"
          onClick={() => {
            following.current = true;
            setAway(false);
            down();
          }}
        >
          back to now &darr;
        </button>
      )}
    </div>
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
    <section
      className="card on-paper settle mx-auto mb-4 flex w-[calc(100%-2.5rem)] max-w-[64ch] flex-col gap-3 p-5"
      role="alert"
    >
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
  // A blocked or missing microphone is not here since 27 Oct: the conversation goes on, typed.
  const say: Record<string, { title: string; sub: string }> = {
    'signed-out': {
      title: 'Sign in again to talk.',
      sub: 'Your session ran out.',
    },
    limit: {
      title: 'That’s today’s talking used up.',
      sub: 'It comes back tomorrow.',
    },
    dropped: {
      title: 'The line dropped.',
      sub: 'Everything said so far is kept in your conversations.',
    },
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
          <Link href="/signin" className="btn btn-primary">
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
  then,
  onDecide,
  onAgain,
  onRead,
}: {
  kept: Talk | null;
  noting: boolean;
  carried: Carried | null;
  outcome: Outcome;
  roomUp: boolean;
  /** Where they were going when the questions came first: the way on goes back there. */
  then: string | null;
  onDecide: (o: Outcome) => void;
  onAgain: () => void;
  onRead: (id: string) => void;
}) {
  const router = useRouter();
  const asking = Boolean(carried) && carried?.from !== 'home' && outcome === null;
  const title = !kept ? 'Nothing to keep this time.' : (kept.title ?? 'Saved.');
  const sub = !kept
    ? 'Nothing was said, so nothing was kept. Talk any time.'
    : (kept.summary ?? (noting ? 'Writing a short note on it…' : 'Every word is in your conversations.'));
  return (
    <main className="flex min-h-dvh flex-col" data-floor="quiet">
      <div className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-5 pt-12 text-center md:pt-16">
        <Living state={noting ? 'thinking' : 'idle'} size={170} />
        <span className="kind rise rise-1 mt-6 self-center" data-k={kept ? 'solved' : 'open'}>
          <i />
          {kept ? (noting ? 'Saving a note on it' : 'Saved to your conversations') : 'Talking to Xorics'}
        </span>
        <h1 className="screen-title rise rise-1 mt-4">{title}</h1>
        <p className="screen-sub rise rise-2 mx-auto">{sub}</p>
        {kept?.open && <p className="open-tag rise rise-3 mt-5 text-[15px] font-semibold">Still open: {kept.open}</p>}
        {asking && (
          <section className="card rise rise-3 mt-8 w-full text-left">
            <div className="panel-body flex flex-col gap-4">
              <p className="t-lede" style={{ fontWeight: 650 }}>
                Did your doubt get solved?
              </p>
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
        {/*
          WHERE NEXT, 23 Oct night - his words: "after ending the conversation,
          read it back, talk again - just what are those two options? If I
          want to return to home screen, I should go and click the Home
          button? That's not acceptable." So the way on is the obvious one -
          Done, back where you were - and the others say what they are: every
          word of it, another conversation, or a person.
        */}
        {kept && (
          <button type="button" className="section-link rise rise-3 mt-5" onClick={() => onRead(kept.id)}>
            See the whole conversation
            <Icon name="arrow" size={16} />
          </button>
        )}
        <div className="ended-actions rise rise-4">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (kept && !carried) startTalk({ about: 'open' });
              onAgain();
            }}
          >
            <Icon name="mic" size={18} />
            Talk again
          </button>
          {!(outcome === 'not-yet' && carried?.from === 'speak') && !roomUp && (
            <Link href="/speak" className="btn btn-secondary">
              <Icon name="rooms" size={18} />
              Talk to a person
            </Link>
          )}
          {then && kept ? (
            <button type="button" className="btn btn-primary act-accent" onClick={() => router.push(then)}>
              {then.startsWith('/speak') ? 'Post your doubt' : then.startsWith('/lobby') ? 'Back to Rooms' : 'Carry on'}
              <Icon name="arrow" size={18} />
            </button>
          ) : roomUp && outcome !== 'solved' ? (
            <button type="button" className="btn btn-primary act-accent" onClick={() => router.push('/lobby')}>
              Back to Rooms
              <Icon name="arrow" size={18} />
            </button>
          ) : (
            <Link href="/home" className="btn btn-primary act-accent">
              Done
              <Icon name="check" size={18} />
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
