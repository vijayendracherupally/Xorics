'use client';

/**
 * The voice partner, in the browser (22 October): whose turn it is, the
 * microphone, the voice, and the conversation. The rules it follows are pure
 * and live in `talk.ts`; the replies come from `/api/talk`.
 *
 * THE TURN. Their words arrive a phrase at a time (`useListen`, Whisper on
 * our server). It becomes our turn when they have stopped - a finished
 * thought and 1.5s of quiet, a trailing one and 8s, or a press of *Your turn* -
 * and never while they are holding (*I'm thinking*). A short "okay" plays at
 * once from a file, so the second or two the reply takes is a partner
 * thinking, not a dead line.
 *
 * INTERRUPTING. Their voice over ours for a quarter of a second stops ours.
 * The microphone stays open while it speaks for exactly that, so on a
 * laptop's speakers it can hear us; the browser's echo cancelling takes most
 * of that out and `echoOf` drops the rest, so we never answer ourselves.
 *
 * NOTHING IS KEPT. The conversation lives in this component and goes when it
 * does. Audio passes our server to be heard and is dropped there.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useListen } from './listen';
import { LEAST_VOICE_TALKING_MS } from './phrases';
import {
  afterReply,
  asked,
  BARGE_IN_MS,
  beforeReply,
  echoOf,
  LOST_LINE,
  OPENING_LINE,
  PAUSE_AFTER_MS,
  replyAfter,
  SOFT_AFTER_MS,
  SOFT_LINE,
  START,
  type Flags,
  type Plan,
  type Said,
  type Talk,
} from './talk';

export type Phase = 'ready' | 'listening' | 'thinking' | 'speaking' | 'ended';
export type VoiceName = 'her' | 'him';
export type Refused = 'signed-out' | 'unavailable' | null;

type Reply = {
  say: string[];
  audio: string | null;
  plan?: Plan | null;
  flags: Flags;
  guarded: string;
  ms: Record<string, number>;
};

/** A reply that takes longer than this is not coming. */
const REPLY_DEADLINE_MS = 20_000;
/** Phrases arriving this soon after we stopped speaking are checked for being our own voice. */
const ECHO_WINDOW_MS = 2000;
/** The short things said at once while the reply is made. Files, so they cost nothing. */
const ACKS = ['okay', 'hmm', 'right'] as const;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function bufferOf(base64: string): ArrayBuffer {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return bytes.buffer;
}

/** With no voice for a line, the caption stays up about as long as it takes to read. */
function readingMs(line: string): number {
  return Math.min(6000, Math.max(1200, line.length * 55));
}

export function useTalk() {
  const [phase, setPhase] = useState<Phase>('ready');
  const [turns, setTurns] = useState<Said[]>([]);
  const [heard, setHeard] = useState('');
  const [talk, setTalk] = useState<Talk>(START);
  const [voice, setVoiceState] = useState<VoiceName>('her');
  const [holding, setHolding] = useState(false);
  const [refused, setRefused] = useState<Refused>(null);
  /** The sentence being said right now, for the caption. */
  const [line, setLine] = useState('');
  /** Where the time went on the last reply, for measuring. */
  const [timing, setTiming] = useState<Record<string, number> | null>(null);

  const phaseRef = useRef<Phase>('ready');
  const turnsRef = useRef<Said[]>([]);
  const heardRef = useRef('');
  const talkRef = useRef<Talk>(START);
  const voiceRef = useRef<VoiceName>('her');
  const planRef = useRef<Plan | null>(null);
  const lastPhraseRef = useRef('');
  const voiceEndRef = useRef(0);
  /** What we said last, for the echo check and for "say that again". */
  const saidRef = useRef('');
  const spokeAtRef = useRef(0);
  const softDoneRef = useRef(false);
  /** They kept talking while the reply was being made: it answers words they have since added to. */
  const staleRef = useRef(false);
  const busyRef = useRef(false);
  const ackRef = useRef(0);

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
  const setTalkBoth = useCallback((next: Talk) => {
    talkRef.current = next;
    setTalk(next);
  }, []);
  const setVoice = useCallback((v: VoiceName) => {
    voiceRef.current = v;
    setVoiceState(v);
  }, []);

  /* ---- hearing them ---- */

  const onPhrase = useCallback((text: string) => {
    const p = phaseRef.current;
    if (p === 'ready' || p === 'ended') return;
    const recent = p === 'speaking' || Date.now() - spokeAtRef.current < ECHO_WINDOW_MS;
    if (recent && echoOf(text, saidRef.current)) return;
    if (p === 'thinking' && text.trim().split(/\s+/).length >= 2) staleRef.current = true;
    heardRef.current = `${heardRef.current} ${text}`.trim();
    lastPhraseRef.current = text;
    setHeard(heardRef.current);
    setHolding(false);
  }, []);

  const listen = useListen(onPhrase, {
    quietStopMs: PAUSE_AFTER_MS,
    spokenPerPressMs: 60 * 60_000,
    leastVoiceMs: LEAST_VOICE_TALKING_MS,
  });

  // When their voice stopped. The turn is timed from here, not from when the
  // words come back - they come back about a second later.
  useEffect(() => {
    if (!listen.voiced) voiceEndRef.current = Date.now();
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
      go('speaking');
      for (let i = 0; i < lines.length; i += 1) {
        if (token !== tokenRef.current) return;
        setLine(lines[i]);
        const buf = await audio[i];
        if (token !== tokenRef.current) return;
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
      go('listening');
    }, BARGE_IN_MS);
    return () => clearTimeout(timer);
  }, [phase, listen.voiced, hush, go]);

  /* ---- the turn ---- */

  const take = useCallback(
    async (nudged: boolean) => {
      if (busyRef.current || phaseRef.current === 'ready' || phaseRef.current === 'ended') return;
      busyRef.current = true;
      try {
        let said = heardRef.current.trim();
        // Pressed mid-sentence: the words still on their way are part of it.
        if (listen.pending > 0 || listen.voiced) said = `${said} ${await listen.finish()}`.trim();
        heardRef.current = '';
        setHeard('');
        if (!said && !nudged) return;

        // "Say that again" is ours to answer without a model.
        if (said && asked(said) === 'again' && lastAudio.current) {
          await speak(lastAudio.current.lines, lastAudio.current.audio);
          return;
        }

        if (phaseRef.current === 'speaking') hush();
        const before = beforeReply(talkRef.current, said, nudged);
        setTalkBoth(before);
        const theirs = said || 'Can I have a nudge?';
        const nextTurns: Said[] = [...turnsRef.current, { who: 'them', text: theirs }];
        setTurnsBoth(nextTurns);
        staleRef.current = false;
        go('thinking');

        // Something said at once, while the reply is made.
        const ackToken = (tokenRef.current += 1);
        const ack = said.split(/\s+/).length >= 3
          ? clip(ACKS[ackRef.current++ % ACKS.length]).then((b) => (b ? play(b, ackToken) : undefined))
          : Promise.resolve();

        const ticket = await listen.ticket();
        if (!ticket) {
          setRefused('signed-out');
          go('ended');
          return;
        }
        const planning = !planRef.current;
        const body = planning
          ? {
              mode: 'plan',
              said: nextTurns.filter((t) => t.who === 'them').map((t) => t.text).join(' '),
              voice: voiceRef.current,
            }
          : { mode: 'turn', plan: planRef.current, talk: before, turns: nextTurns, voice: voiceRef.current };

        let reply: Reply | null = null;
        try {
          const r = await fetch('/api/talk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hear': ticket },
            body: JSON.stringify(body),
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

        if (!reply) {
          await speak([LOST_LINE], [sayLine(LOST_LINE)]);
          return;
        }
        setTiming(reply.ms);
        if (planning) {
          planRef.current = reply.plan ?? null;
          // No doubt in it yet ("hi"): still the opening, and the next turn plans again.
          setTalkBoth(reply.plan ? afterReply(before, reply.flags) : before);
        } else {
          // They kept talking while this was made; it answers less than they have said.
          if (staleRef.current) {
            go('listening');
            return;
          }
          setTalkBoth(afterReply(before, reply.flags));
        }
        setTurnsBoth([...turnsRef.current, { who: 'it', text: reply.say.join(' ') }]);
        const audio = reply.say.map((s, i) =>
          i === 0 && reply.audio ? Promise.resolve(bufferOf(reply.audio)) : sayLine(s),
        );
        await speak(reply.say, audio);
      } finally {
        busyRef.current = false;
      }
    },
    [listen, speak, hush, go, clip, play, sayLine, setTalkBoth, setTurnsBoth],
  );

  // The effects below call the latest `take` through a ref, so a re-render
  // (a word arriving) does not tear down and restart their timers.
  const takeRef = useRef(take);
  useEffect(() => {
    takeRef.current = take;
  }, [take]);

  // Our turn: they stopped, nothing is still being heard, and they are not holding.
  useEffect(() => {
    if (phase !== 'listening' || holding || listen.voiced || listen.pending > 0 || !heard.trim()) return;
    const wait = replyAfter(lastPhraseRef.current) - (Date.now() - voiceEndRef.current);
    const timer = setTimeout(() => void takeRef.current(false), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [phase, holding, listen.voiced, listen.pending, heard]);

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

  /* ---- what the screen presses ---- */

  const start = useCallback(async () => {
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
    listen.start();
    // The first thing it said stays on screen as the first line of the conversation.
    setTurnsBoth([{ who: 'it', text: OPENING_LINE }]);
    await speak([OPENING_LINE], [clip('opening')]);
  }, [listen, speak, clip, setTurnsBoth]);

  const end = useCallback(() => {
    hush();
    listen.stop();
    go('ended');
  }, [hush, listen, go]);

  /** Typed instead of said: their turn, as if they had said it and stopped. */
  const type = useCallback((text: string) => {
    const t = text.trim();
    if (!t) return;
    heardRef.current = `${heardRef.current} ${t}`.trim();
    lastPhraseRef.current = t;
    setHeard(heardRef.current);
    void takeRef.current(false);
  }, []);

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
    talk,
    voice,
    setVoice,
    holding,
    hold: () => setHolding(true),
    refused,
    line,
    timing,
    listen,
    start,
    end,
    yourTurn: () => void take(false),
    nudge: () => void take(true),
    type,
  };
}
