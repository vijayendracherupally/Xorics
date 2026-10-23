'use client';

/**
 * The voice partner, in the browser (22 October, rebuilt 23 October): whose
 * turn it is, the microphone, the voice, and the conversation. The rules it
 * follows are pure and live in `talk.ts`; the replies come from `/api/talk`.
 *
 * THE TURN, AND WHY IT IS MEASURED. His words, 23 Oct, after it talked over
 * him: "it got to understand how much time a user pauses... you got to
 * calculate it properly. You simply can't live in assumptions." So:
 *  - every pause they make and then carry on after is measured, and the wait
 *    before we speak is set from THEIR pauses (`waitFor`), not from a number;
 *  - what they said decides how long: a plain question or "I don't know" is a
 *    finished turn, "so basically the..." is not, and where the words cannot
 *    tell, a small model is asked (`mode: 'check'`) - never the full stop the
 *    speech model puts on every phrase, which is what cut him off;
 *  - when they start again while the reply is being made, the reply is
 *    dropped, their words are put back together, and that pause becomes one
 *    of theirs - so the next wait is longer;
 *  - *I'm thinking* holds the turn; *Your turn* hands it over at once.
 * Every turn's numbers (never words) are logged (`TurnLog`) so the next change
 * is made from what happened.
 *
 * INTERRUPTING. Their voice over ours for a quarter of a second stops ours.
 * The microphone stays open while it speaks for exactly that; the browser's
 * echo cancelling and `echoOf` keep us from answering ourselves.
 *
 * NOTHING IS KEPT. The conversation lives in this component and goes when it
 * does. Audio passes our server to be heard and is dropped there. The timing
 * log - numbers only - stays in this browser.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { joinHeard } from './heard';
import { useListen } from './listen';
import { LEAST_VOICE_TALKING_MS } from './phrases';
import {
  asked,
  BARGE_IN_MS,
  CARRIED_LINE,
  CARRIED_LOST,
  echoOf,
  EXPLAIN_ASK,
  guessTurn,
  HINT_ASK,
  isPause,
  LOST_LINE,
  OPENING_LINE,
  PAUSE_AFTER_MS,
  PLAN_AFTER_WORDS,
  SOFT_AFTER_MS,
  SOFT_LINE,
  theirWords,
  waitFor,
  wayOf,
  wordCount,
  type Plan,
  type Said,
  type Stage,
  type TurnLog,
  type Verdict,
  type Way,
} from './talk';

export type Phase = 'ready' | 'listening' | 'thinking' | 'speaking' | 'ended';
export type VoiceName = 'her' | 'him';
export type Refused = 'signed-out' | 'unavailable' | null;

type Reply = {
  say: string[];
  audio: string | null;
  plan?: Plan | null;
  way?: string | null;
  wrap?: boolean;
  ms: Record<string, number>;
};

/** The verdict a small model gave on exactly these words. */
type Judged = { text: string; verdict: Verdict; ms: number };

/** A reply that takes longer than this is not coming. */
const REPLY_DEADLINE_MS = 20_000;
/** The "have they finished?" check; past this our own guess stands. */
const CHECK_DEADLINE_MS = 3_000;
/** Phrases arriving this soon after we stopped speaking are checked for being our own voice. */
const ECHO_WINDOW_MS = 2000;
/** The short things said while the reply is made. Files, so they cost nothing. */
const ACKS = ['okay', 'hmm', 'right'] as const;
const ACK_AFTER_MS = 500;
/** The timing of the latest turns, kept in this browser. Numbers only. */
const TIMING_KEY = 'honest-room.talk.timing';
const KEEP_TIMING = 300;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function bufferOf(base64: string): ArrayBuffer {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return bytes.buffer;
}

/** With no voice for a line, the caption stays up about as long as it takes to read. */
function readingMs(line: string): number {
  return Math.min(6000, Math.max(1200, line.length * 55));
}

function keepTiming(log: TurnLog[]) {
  if (!log.length) return;
  try {
    const was = JSON.parse(localStorage.getItem(TIMING_KEY) ?? '[]') as TurnLog[];
    localStorage.setItem(TIMING_KEY, JSON.stringify([...was, ...log].slice(-KEEP_TIMING)));
  } catch {
    // Private window or storage blocked: the numbers are on screen anyway.
  }
}

export function useTalk() {
  const [phase, setPhase] = useState<Phase>('ready');
  const [turns, setTurns] = useState<Said[]>([]);
  const [heard, setHeard] = useState('');
  const [stage, setStageState] = useState<Stage>('opening');
  const [way, setWayState] = useState<Way | null>(null);
  const [voice, setVoiceState] = useState<VoiceName>('her');
  const [holding, setHolding] = useState(false);
  const [refused, setRefused] = useState<Refused>(null);
  /** The sentence being said right now, for the caption. */
  const [line, setLine] = useState('');
  const [judged, setJudged] = useState<Judged | null>(null);
  const [log, setLog] = useState<TurnLog[]>([]);

  const phaseRef = useRef<Phase>('ready');
  const turnsRef = useRef<Said[]>([]);
  const heardRef = useRef('');
  const wayRef = useRef<Way | null>(null);
  const voiceRef = useRef<VoiceName>('her');
  const planRef = useRef<Plan | null>(null);
  /** How many of their words the notes were last tried on - tried again only once they have said more. */
  const plannedFromRef = useRef(0);
  /** What we said last, for the echo check, "say that again" and the turn check. */
  const saidRef = useRef('');
  const spokeAtRef = useRef(0);
  const softDoneRef = useRef(false);
  /** They kept talking while the reply was being made: it answers less than they have said. */
  const staleRef = useRef(false);
  const busyRef = useRef(false);
  const ackRef = useRef(0);
  /** A person is at the door: nothing is said out loud until they come back to it. */
  const quietRef = useRef(false);
  /** The text last sent to the turn check, so it is asked once per pause. */
  const checkedRef = useRef('');

  // Their voice, measured. All in ms since the epoch.
  const voicedRef = useRef(false);
  const pendingRef = useRef(0);
  const voiceOnRef = useRef(0);
  const voiceEndRef = useRef(0);
  /** They have spoken since the turn was last taken. */
  const turnOpenRef = useRef(false);
  /** Every pause they carried on after, this conversation - what the waits are set from. */
  const pausesRef = useRef<number[]>([]);
  const turnPausesRef = useRef<number[]>([]);
  const turnVoicedRef = useRef(0);
  const startedAtRef = useRef(0);
  const takenAtRef = useRef(0);
  /** The latest turn's numbers, filled in as the reply arrives and is said. */
  const entryRef = useRef<TurnLog | null>(null);
  const logRef = useRef<TurnLog[]>([]);
  const firstSoundRef = useRef<(() => void) | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const tokenRef = useRef(0);
  const clips = useRef(new Map<string, Promise<ArrayBuffer | null>>());
  const lastAudio = useRef<{ lines: string[]; audio: Promise<ArrayBuffer | null>[] } | null>(null);

  const go = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);
  const setTurnsBoth = useCallback((next: Said[]) => {
    turnsRef.current = next;
    setTurns(next);
  }, []);
  const setHeardBoth = useCallback((next: string) => {
    heardRef.current = next;
    setHeard(next);
  }, []);
  const setWay = useCallback((w: Way | null) => {
    wayRef.current = w;
    setWayState(w);
  }, []);
  const setVoice = useCallback((v: VoiceName) => {
    voiceRef.current = v;
    setVoiceState(v);
  }, []);
  const stageNow = useCallback((wrap = false): Stage => (wrap ? 'closing' : planRef.current ? 'working' : 'opening'), []);
  const showLog = useCallback(() => setLog([...logRef.current]), []);

  /* ---- hearing them ---- */

  const onPhrase = useCallback((text: string) => {
    const p = phaseRef.current;
    if (p === 'ready' || p === 'ended') return;
    const recent = p === 'speaking' || Date.now() - spokeAtRef.current < ECHO_WINDOW_MS;
    if (recent && echoOf(text, saidRef.current)) return;
    if (p === 'thinking' && wordCount(text) >= 2) staleRef.current = true;
    heardRef.current = joinHeard(heardRef.current, text);
    setHeard(heardRef.current);
    setHolding(false);
  }, []);

  const listen = useListen(onPhrase, {
    quietStopMs: PAUSE_AFTER_MS,
    spokenPerPressMs: 60 * 60_000,
    leastVoiceMs: LEAST_VOICE_TALKING_MS,
  });

  useEffect(() => {
    pendingRef.current = listen.pending;
  }, [listen.pending]);

  // Their voice starting and stopping: every pause they carry on after is
  // measured, and a start while the reply is being made means we cut in.
  useEffect(() => {
    const now = Date.now();
    voicedRef.current = listen.voiced;
    if (!listen.voiced) {
      voiceEndRef.current = now;
      if (voiceOnRef.current) turnVoicedRef.current += now - voiceOnRef.current;
      voiceOnRef.current = 0;
      return;
    }
    voiceOnRef.current = now;
    const gap = voiceEndRef.current ? now - voiceEndRef.current : 0;
    const p = phaseRef.current;
    if (p === 'listening' && turnOpenRef.current && isPause(gap)) {
      turnPausesRef.current.push(gap);
      pausesRef.current.push(gap);
    } else if (p === 'thinking' && entryRef.current && isPause(gap) && voiceEndRef.current < takenAtRef.current) {
      // They had not finished. That silence was a pause of theirs, and the
      // next wait learns from it.
      entryRef.current.cutIn = true;
      pausesRef.current.push(gap);
    }
    if (p === 'listening') turnOpenRef.current = true;
  }, [listen.voiced]);

  // Is there anybody to talk to at all (a model and a voice on the server)?
  useEffect(() => {
    let live = true;
    fetch('/api/talk')
      .then((r) => r.json())
      .then((d: { available?: boolean }) => {
        if (live && !d.available) setRefused('unavailable');
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  /* ---- speaking ---- */

  const clip = useCallback((name: string): Promise<ArrayBuffer | null> => {
    const key = `${voiceRef.current}-${name}`;
    let got = clips.current.get(key);
    if (!got) {
      got = fetch(`/talk/${key}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null);
      clips.current.set(key, got);
    }
    return got;
  }, []);

  const sayLine = useCallback(async (text: string): Promise<ArrayBuffer | null> => {
    const ticket = await listen.ticket();
    if (!ticket) return null;
    try {
      const r = await fetch('/api/say', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-hear': ticket },
        body: JSON.stringify({ text, voice: voiceRef.current }),
        signal: AbortSignal.timeout(10_000),
      });
      return r.ok ? await r.arrayBuffer() : null;
    } catch {
      return null;
    }
  }, [listen]);

  const play = useCallback(async (buf: ArrayBuffer, token: number) => {
    const ctx = ctxRef.current;
    if (!ctx || token !== tokenRef.current) return;
    let audio: AudioBuffer;
    try {
      audio = await ctx.decodeAudioData(buf.slice(0));
    } catch {
      return;
    }
    if (token !== tokenRef.current) return;
    await new Promise<void>((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = audio;
      source.connect(ctx.destination);
      source.onended = () => resolve();
      sourceRef.current = source;
      source.start();
    });
  }, []);

  /** Stop talking now. What was not said yet is not said. */
  const hush = useCallback(() => {
    tokenRef.current += 1;
    try {
      sourceRef.current?.stop();
    } catch {
      // Already stopped.
    }
    sourceRef.current = null;
    spokeAtRef.current = Date.now();
    setLine('');
  }, []);

  /** Say these lines, a sentence at a time, each one's audio fetched beside the others. */
  const speak = useCallback(
    async (lines: string[], audio: Promise<ArrayBuffer | null>[]) => {
      const token = (tokenRef.current += 1);
      saidRef.current = lines.join(' ');
      lastAudio.current = { lines, audio };
      // Still on screen as the last thing it said, and "say that again" has it.
      if (quietRef.current) {
        go('listening');
        return;
      }
      go('speaking');
      for (let i = 0; i < lines.length; i += 1) {
        if (token !== tokenRef.current) return;
        setLine(lines[i]);
        const buf = await audio[i];
        if (token !== tokenRef.current) return;
        if (i === 0) {
          firstSoundRef.current?.();
          firstSoundRef.current = null;
        }
        if (buf) await play(buf, token);
        else await sleep(readingMs(lines[i]));
      }
      if (token !== tokenRef.current) return;
      spokeAtRef.current = Date.now();
      softDoneRef.current = false;
      go('listening');
    },
    [go, play],
  );

  // Their voice over ours, held for a quarter of a second: we stop.
  useEffect(() => {
    if (phase !== 'speaking' || !listen.voiced) return;
    const timer = setTimeout(() => {
      hush();
      if (entryRef.current) entryRef.current.stopped = true;
      // Their turn began with the interruption, so its pauses count from here.
      turnOpenRef.current = true;
      go('listening');
    }, BARGE_IN_MS);
    return () => clearTimeout(timer);
  }, [phase, listen.voiced, hush, go]);

  /* ---- the turn ---- */

  type Taken = { how: TurnLog['how']; decidedBy: TurnLog['decidedBy']; checkMs: number | null };

  const take = useCallback(
    async ({ how, decidedBy, checkMs }: Taken) => {
      if (busyRef.current || phaseRef.current === 'ready' || phaseRef.current === 'ended') return;
      busyRef.current = true;
      const takenAt = Date.now();
      const waitedMs = voiceEndRef.current ? takenAt - voiceEndRef.current : 0;
      try {
        let said = heardRef.current.trim();
        // Pressed mid-sentence: the words still on their way are part of it.
        if (pendingRef.current > 0 || voicedRef.current) said = `${said} ${await listen.finish()}`.trim();
        setHeardBoth('');
        const theirs =
          how === 'hint' ? `${said} ${HINT_ASK}`.trim() : how === 'explain' ? `${said} ${EXPLAIN_ASK}`.trim() : said;
        if (!theirs) return;

        // "Say that again" is ours to answer without a model.
        if (asked(said) === 'again' && lastAudio.current && how !== 'hint' && how !== 'explain') {
          await speak(lastAudio.current.lines, lastAudio.current.audio);
          return;
        }

        if (phaseRef.current === 'speaking') hush();
        if (how === 'explain' || asked(theirs) === 'answer') setWay('explain');
        const nextTurns: Said[] = [...turnsRef.current, { who: 'them', text: theirs }];
        setTurnsBoth(nextTurns);
        staleRef.current = false;
        takenAtRef.current = takenAt;
        go('thinking');

        const entry: TurnLog = {
          at: takenAt - startedAtRef.current,
          how,
          decidedBy,
          checkMs,
          voicedMs: turnVoicedRef.current,
          pauses: turnPausesRef.current,
          waitedMs,
          cutIn: false,
          replyMs: null,
          firstSoundMs: null,
          stopped: false,
          server: null,
        };
        entryRef.current = entry;
        logRef.current = [...logRef.current, entry];
        turnPausesRef.current = [];
        turnVoicedRef.current = 0;
        turnOpenRef.current = false;
        showLog();

        // Something said while the reply is made - after half a second, and
        // only if they have not started again: an "okay" over somebody who was
        // only pausing is us interrupting (the simulated students, 23 Oct).
        const ackToken = (tokenRef.current += 1);
        const ack =
          wordCount(theirs) >= 3
            ? sleep(ACK_AFTER_MS).then(async () => {
                if (voicedRef.current || staleRef.current || ackToken !== tokenRef.current) return;
                const b = await clip(ACKS[ackRef.current++ % ACKS.length]);
                if (b && !voicedRef.current) await play(b, ackToken);
              })
            : Promise.resolve();

        // No notes yet, and enough said for a doubt to be in it: the notes are
        // made first and the doubt is said back - never answered on the spot.
        const count = wordCount(theirWords(nextTurns));
        const opening =
          !planRef.current && count >= PLAN_AFTER_WORDS && count >= plannedFromRef.current + PLAN_AFTER_WORDS;
        if (opening) plannedFromRef.current = count;

        const ticket = await listen.ticket();
        if (!ticket) {
          setRefused('signed-out');
          go('ended');
          return;
        }
        let reply: Reply | null = null;
        try {
          const r = await fetch('/api/talk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hear': ticket },
            body: JSON.stringify({
              mode: opening ? 'open' : 'turn',
              plan: planRef.current,
              way: wayRef.current,
              turns: nextTurns,
              voice: voiceRef.current,
            }),
            signal: AbortSignal.timeout(REPLY_DEADLINE_MS),
          });
          if (r.status === 401) {
            setRefused('signed-out');
            go('ended');
            return;
          }
          if (r.ok) reply = (await r.json()) as Reply;
        } catch {
          // Below: said as lost, and the turn handed back.
        }
        await ack;
        entry.replyMs = Date.now() - takenAt;
        entry.server = reply?.ms ?? null;
        // The notes are kept even if the reply that brought them is dropped below.
        if (reply?.plan && !planRef.current) planRef.current = reply.plan;
        showLog();

        // They carried on while this was being made: it answers less than
        // they have said. Their words are put back together and we listen.
        if (staleRef.current || voicedRef.current || pendingRef.current > 0) {
          entry.cutIn = true;
          setTurnsBoth(turnsRef.current.slice(0, -1));
          setHeardBoth(`${theirs} ${heardRef.current}`.trim());
          turnOpenRef.current = true;
          showLog();
          go('listening');
          return;
        }

        if (!reply) {
          await speak([LOST_LINE], [sayLine(LOST_LINE)]);
          return;
        }
        const heardWay = wayOf(reply.way);
        if (heardWay) setWay(heardWay);
        setStageState(stageNow(Boolean(reply.wrap)));
        setTurnsBoth([...turnsRef.current, { who: 'it', text: reply.say.join(' ') }]);
        const audio = reply.say.map((s, i) =>
          i === 0 && reply.audio ? Promise.resolve(bufferOf(reply.audio)) : sayLine(s),
        );
        firstSoundRef.current = () => {
          entry.firstSoundMs = Date.now() - takenAt;
          showLog();
        };
        await speak(reply.say, audio);
      } finally {
        busyRef.current = false;
      }
    },
    [listen, speak, hush, go, clip, play, sayLine, setTurnsBoth, setHeardBoth, setWay, stageNow, showLog],
  );

  // The effects below call the latest `take` through a ref, so a re-render
  // (a word arriving) does not tear down and restart their timers.
  const takeRef = useRef(take);
  useEffect(() => {
    takeRef.current = take;
  }, [take]);

  // Have they finished? Where the words cannot say, a small model is asked -
  // once per pause, about exactly the words heard so far.
  useEffect(() => {
    if (phase !== 'listening' || holding || listen.voiced || listen.pending > 0) return;
    const text = heard.trim();
    if (!text || guessTurn(text) !== 'unsure' || checkedRef.current === text) return;
    checkedRef.current = text;
    const askedAt = Date.now();
    void (async () => {
      const ticket = await listen.ticket();
      if (!ticket) return;
      try {
        const r = await fetch('/api/talk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-hear': ticket },
          body: JSON.stringify({ mode: 'check', said: text.slice(-800), it: saidRef.current }),
          signal: AbortSignal.timeout(CHECK_DEADLINE_MS),
        });
        const d = r.ok ? ((await r.json()) as { turn?: Verdict | null }) : null;
        if (d?.turn && heardRef.current.trim() === text) setJudged({ text, verdict: d.turn, ms: Date.now() - askedAt });
      } catch {
        // Our own guess stands - and it waits longer, never shorter.
      }
    })();
  }, [phase, holding, listen, heard]);

  // Our turn: they stopped, nothing is still being heard, they are not
  // holding - and they have been quiet for as long as THEY need.
  useEffect(() => {
    if (phase !== 'listening' || holding || listen.voiced || listen.pending > 0 || !heard.trim()) return;
    const text = heard.trim();
    const fromCheck = judged?.text === text ? judged : null;
    const verdict = fromCheck?.verdict ?? guessTurn(text);
    const wait = waitFor(verdict, pausesRef.current);
    const timer = setTimeout(
      () =>
        void takeRef.current({
          how: verdict,
          decidedBy: fromCheck ? 'check' : 'guess',
          checkMs: fromCheck?.ms ?? null,
        }),
      Math.max(0, wait - (Date.now() - voiceEndRef.current)),
    );
    return () => clearTimeout(timer);
  }, [phase, holding, listen.voiced, listen.pending, heard, judged]);

  // After one of our questions, the silence is theirs - then one soft line, once.
  useEffect(() => {
    if (phase !== 'listening' || heard || listen.voiced || holding) return;
    if (softDoneRef.current || !saidRef.current.trim().endsWith('?')) return;
    const timer = setTimeout(
      () => {
        softDoneRef.current = true;
        void speak([SOFT_LINE], [clip('soft')]);
      },
      Math.max(0, SOFT_AFTER_MS - (Date.now() - spokeAtRef.current)),
    );
    return () => clearTimeout(timer);
  }, [phase, heard, listen.voiced, holding, speak, clip]);

  /**
   * Started from a doubt they already put into words (Rooms, /doubt). It never
   * asks them to say it again: hello while the notes are made, then the
   * problem said back. Their words are the first thing they "said", so if the
   * notes do not come, the next turn makes them from those words and whatever
   * they add.
   */
  const begin = useCallback(
    async (said: string, ticket: string) => {
      busyRef.current = true;
      try {
        setTurnsBoth([
          { who: 'it', text: CARRIED_LINE },
          { who: 'them', text: said },
        ]);
        const hello = speak([CARRIED_LINE], [clip('hello')]);
        const replying = fetch('/api/talk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-hear': ticket },
          body: JSON.stringify({ mode: 'plan', said, voice: voiceRef.current }),
          signal: AbortSignal.timeout(REPLY_DEADLINE_MS),
        })
          .then(async (r) => (r.status === 401 ? 'signed-out' : r.ok ? ((await r.json()) as Reply) : null))
          .catch(() => null);
        // Read through a function: after an await it may have changed under us.
        const ended = () => phaseRef.current === 'ended';
        await hello;
        if (ended()) return;
        go('thinking');
        const reply = await replying;
        if (ended()) return;
        if (reply === 'signed-out') {
          setRefused('signed-out');
          go('ended');
          return;
        }
        if (!reply || !reply.say.length) {
          setTurnsBoth([...turnsRef.current, { who: 'it', text: CARRIED_LOST }]);
          await speak([CARRIED_LOST], [sayLine(CARRIED_LOST)]);
          return;
        }
        planRef.current = reply.plan ?? null;
        plannedFromRef.current = wordCount(said);
        setStageState(stageNow());
        setTurnsBoth([...turnsRef.current, { who: 'it', text: reply.say.join(' ') }]);
        const audio = reply.say.map((s, i) =>
          i === 0 && reply.audio ? Promise.resolve(bufferOf(reply.audio)) : sayLine(s),
        );
        await speak(reply.say, audio);
      } finally {
        busyRef.current = false;
      }
    },
    [speak, clip, go, sayLine, setTurnsBoth, stageNow],
  );

  /* ---- what the screen presses ---- */

  /** `carried`: the doubt they already said, when they came from one. */
  const start = useCallback(
    async (carried?: string) => {
      if (phaseRef.current !== 'ready') return;
      // Made on the press itself: a phone will not play sound that a press did not start.
      const ctx = ctxRef.current ?? new AudioContext();
      ctxRef.current = ctx;
      void ctx.resume().catch(() => {});
      const ticket = await listen.ticket();
      if (!ticket) {
        setRefused('signed-out');
        return;
      }
      startedAtRef.current = Date.now();
      listen.start();
      if (carried?.trim()) {
        await begin(carried.trim(), ticket);
        return;
      }
      // The first thing it said stays on screen as the first line of the conversation.
      setTurnsBoth([{ who: 'it', text: OPENING_LINE }]);
      await speak([OPENING_LINE], [clip('opening')]);
    },
    [listen, begin, speak, clip, setTurnsBoth],
  );

  /**
   * A person knocked on their room (the door opens over this screen). Stop
   * talking and stop listening at once; whatever it was about to say stays on
   * screen, unsaid. Pressing the microphone carries on.
   */
  const pause = useCallback(() => {
    if (phaseRef.current === 'ready' || phaseRef.current === 'ended') return;
    quietRef.current = true;
    hush();
    listen.stop();
    go('listening');
  }, [hush, listen, go]);

  /** The microphone pressed: off, or back on - and after a pause, out loud again. */
  const mic = useCallback(() => {
    if (listen.listening) {
      listen.stop();
      return;
    }
    quietRef.current = false;
    listen.start();
  }, [listen]);

  const end = useCallback(() => {
    hush();
    listen.stop();
    keepTiming(logRef.current);
    go('ended');
  }, [hush, listen, go]);

  /** Typed instead of said: their turn, as if they had said it and stopped. */
  const type = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      setHeardBoth(`${heardRef.current} ${t}`.trim());
      void takeRef.current({ how: 'typed', decidedBy: 'them', checkMs: null });
    },
    [setHeardBoth],
  );

  // Gone from the screen: nothing keeps talking.
  useEffect(
    () => () => {
      tokenRef.current += 1;
      try {
        sourceRef.current?.stop();
      } catch {
        // Already stopped.
      }
      void ctxRef.current?.close().catch(() => {});
    },
    [],
  );

  return {
    phase,
    turns,
    /** Their words this turn, with what is still being heard after them. */
    heard: [heard, listen.interim === '…' ? '' : listen.interim].filter(Boolean).join(' '),
    hearing: listen.pending > 0 || listen.voiced,
    stage,
    way,
    voice,
    setVoice,
    holding,
    hold: () => setHolding(true),
    refused,
    line,
    /** Every turn's timing so far - numbers, never words. */
    log,
    listen,
    start,
    end,
    pause,
    mic,
    yourTurn: () => void take({ how: 'pressed', decidedBy: 'them', checkMs: null }),
    hint: () => void take({ how: 'hint', decidedBy: 'them', checkMs: null }),
    explain: () => void take({ how: 'explain', decidedBy: 'them', checkMs: null }),
    type,
  };
}
