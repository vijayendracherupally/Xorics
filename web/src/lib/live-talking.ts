'use client';

/**
 * Talking to Xorics, live - the browser half (23 October, the second rebuild).
 * Why one model hears and speaks now, and what was measured, is the head of
 * `live-talk.ts`. This file is the plumbing:
 *
 *  - a key for one conversation from `/api/live` (everything the model is
 *    told is locked into it on our server), then a socket from this browser
 *    straight to the voice model. Audio never passes through us.
 *  - the microphone: the same worklet the speaking screens use (16 kHz, 100ms
 *    chunks, and the levels `voice.ts` judges speech by), so a phone, a
 *    headset in call mode and a laptop all send the same thing.
 *  - THE GATE (`gateStep`): while it talks, their audio is held and silence
 *    goes up instead, until they have really been talking for 0.6s - then the
 *    held audio goes up and it stops for them. A "yeah", a cough, a chair:
 *    never heard. That was his first complaint, word for word.
 *  - its voice, 24 kHz, played as it arrives, cut the moment it is told it
 *    was interrupted; its level and theirs, for the screen to move with.
 *  - the words both ways, put in order and kept as the conversation goes
 *    (`talks.ts`), so a closed tab loses nothing; a short note when it ends.
 *  - the line's ten-minute life: a resumption handle and a fresh key carry
 *    the conversation on without losing a word (MEASURED 23 Oct: it still
 *    knew what was said before the reconnect).
 *  - somebody in distress: matched here on their words, not left to a model,
 *    and the screen shows the number too.
 *  - QUIET (27 Oct): its voice can be silent and the microphone never opened
 *    - a bus, a library, no headset - and a microphone that is refused or
 *    missing no longer ends the conversation: it goes on typed. On a phone
 *    put away for half a minute, the microphone pauses.
 */

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { authHeaders, refusalOf } from './api';
import { ABOVE_ROOM, hear, MIN_LEVEL, newVoice, roomOf, VOICE_SHARE } from './voice';
import { distressed } from './talk';
import { asBefore } from './heard';
import { joined, tailOf, wav } from './phrases';
import {
  CHUNK_MS,
  englishOnly,
  foreign,
  gateStep,
  joinPiece,
  LIVE_MODEL,
  mended,
  newGate,
  said as addLine,
  START,
  voicedChunk,
  worthKeeping,
  type Carried,
  type Continued,
  type Intent,
  type Line,
  type PickedTalk,
  type Remembered,
  type VoiceId,
  voicedSpan,
} from './live-talk';
import { keepTalk, newTalkId, noteTalk, type Talk } from './talks';

export type LivePhase = 'idle' | 'connecting' | 'live' | 'ended';
/** Who has the floor right now, for the screen. */
export type Floor = 'quiet' | 'you' | 'thinking' | 'xo';
export type LiveFailure = 'signed-out' | 'limit' | 'busy' | 'unavailable' | 'denied' | 'no-mic' | 'dropped' | null;

export type StartWith = {
  intent: Intent;
  carried?: Carried | null;
  continued?: Continued | null;
  memory: Remembered[];
  /** Their own lines about themselves (/hello, and since): who it is talking to. */
  about?: string[];
  /** A problem the engine picked for them, to think through out loud. */
  picked?: PickedTalk | null;
  first: boolean;
  /** They have not told Xorics about themselves yet: it asks its three questions (live-talk.ts `helloText`). */
  hello?: boolean;
};

/**
 * QUIET (27 October). His words: a student travelling "can't simply let the
 * mic open", the voice out loud is a nuisance to everybody around, "and
 * everyone won't have a ready headset". So a conversation can start with its
 * voice silent and the microphone never opened - they type, and read what it
 * says as it says it. Either half can be turned back on mid-conversation.
 */
export type StartHow = { quiet?: boolean };

const SOCKET =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
/** Its voice comes back as 16-bit samples at this rate. */
const OUT_RATE = 24_000;
/** Played this far ahead, so the first chunk never starts in the past. */
const PLAY_LEAD = 0.06;
/**
 * Still "talking" this long after its voice goes quiet, for the gate: an echo
 * tails off. Counted from the last AUDIBLE sample, not the end of the audio -
 * MEASURED 23 Oct, every turn ends in ~0.3s of silence, and counting from the
 * end of the audio held a quick "two" back until it was lost.
 */
const TALKING_TAIL_S = 0.2;
/** A sample this loud is its voice; under it, the silence at the end of a turn. */
const AUDIBLE = 0.01;
/** While it talks, their voice has to clear the room by this much more than usual. */
const STRICT = 2;
/** The conversation is written down this often while it goes. */
const KEEP_EVERY_MS = 6000;
const RECONNECT_TRIES = 3;
/** Nothing said by anybody for this long: the microphone pauses. */
const IDLE_MS = 3 * 60_000;
/** "Thinking" with nothing back for this long is just quiet again. */
const THINKING_MS = 8000;

const SILENCE_B64 = (() => {
  if (typeof btoa === 'undefined') return '';
  return btoa(String.fromCharCode(...new Uint8Array((16_000 * CHUNK_MS * 2) / 1000)));
})();

function b64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x2000) s += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
  return btoa(s);
}

/** Their audio kept for hearing again: the last 30 seconds of a turn at most. */
const TURN_AUDIO_MOST = 300;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** One chunk as it went up, back to 16-bit samples. */
function pcmOf(data: string): Int16Array {
  const bin = atob(data);
  const out = new Int16Array(bin.length >> 1);
  for (let i = 0; i < out.length; i += 1) {
    const v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
    out[i] = v >= 0x8000 ? v - 0x10000 : v;
  }
  return out;
}

/** How loud a chunk is, 0-1. */
function levelOf(pcm: Int16Array): number {
  let sum = 0;
  for (let i = 0; i < pcm.length; i += 1) sum += pcm[i] * pcm[i];
  return pcm.length ? Math.sqrt(sum / pcm.length) / 0x8000 : 0;
}

function samplesOf(data: string): Float32Array {
  const bin = atob(data);
  const n = bin.length >> 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const lo = bin.charCodeAt(i * 2);
    const hi = bin.charCodeAt(i * 2 + 1);
    let v = (hi << 8) | lo;
    if (v >= 0x8000) v -= 0x10000;
    out[i] = v / 0x8000;
  }
  return out;
}

/** The microphone is opened only when it is wanted: never in quiet, and after a refusal only on a press. */
type Graph = {
  ctx: AudioContext;
  mic: MediaStream | null;
  node: AudioWorkletNode | null;
  out: GainNode;
  meter: AnalyserNode;
};

/** On a phone, hidden this long - locked, in a pocket, another app - and the microphone pauses. */
const AWAY_MS = 30_000;

/** A phone, as far as a page can tell: the microphone travels with it. */
function onPhone(): boolean {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

type ServerMsg = {
  setupComplete?: unknown;
  goAway?: unknown;
  sessionResumptionUpdate?: { newHandle?: string; resumable?: boolean };
  voiceActivity?: { type?: string; voiceActivityType?: string };
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { data?: string } }[] };
    inputTranscription?: { text?: string };
    outputTranscription?: { text?: string };
    interrupted?: boolean;
    turnComplete?: boolean;
    generationComplete?: boolean;
  };
};

/** What the app tells it when their words sound like real distress. Not said by them. */
const DISTRESS_NOTE =
  '(A note from the app, not from them: what they just said may mean they are in real distress. Stop the coding now. In your own warm words: say it sounds really heavy; that if any part of them means it, please talk to someone right now - Tele-MANAS is free, any time of day, one four four one six; and that you are still here and the problem can wait. Then let them lead.)';

export function useLiveTalk(uid: string | null, opts: { onKept?: (talk: Talk) => void } = {}) {
  const [phase, setPhase] = useState<LivePhase>('idle');
  const [floor, setFloor] = useState<Floor>('quiet');
  const [lines, setLines] = useState<Line[]>([]);
  const [youNow, setYouNow] = useState('');
  const [xoNow, setXoNow] = useState('');
  const [failure, setFailureState] = useState<LiveFailure>(null);
  const failureNow = useRef<LiveFailure>(null);
  const setFailure = useCallback((f: LiveFailure | ((was: LiveFailure) => LiveFailure)) => {
    const next = typeof f === 'function' ? f(failureNow.current) : f;
    failureNow.current = next;
    setFailureState(next);
  }, []);
  const [needsTap, setNeedsTap] = useState(false);
  const [muted, setMuted] = useState(false);
  const [idle, setIdle] = useState(false);
  const [distress, setDistress] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  /** Its voice out loud. Off: its words still arrive on screen, nothing plays. */
  const [sound, setSoundState] = useState(true);
  const soundRef = useRef(true);
  /** The microphone was refused or is not there: they type, and the screen says why. */
  const [micProblem, setMicProblem] = useState<'denied' | 'no-mic' | null>(null);
  const onKept = useRef(opts.onKept);
  useEffect(() => {
    onKept.current = opts.onKept;
  }, [opts.onKept]);

  /** Their level and its level, 0-1, read by the screen every frame - never a render each. */
  const youLevel = useRef(0);
  const xoLevel = useRef(0);

  const wanted = useRef(false);
  const graph = useRef<Graph | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const handle = useRef<string | null>(null);
  const withRef = useRef<StartWith | null>(null);
  const voiceRef = useRef<VoiceId>('Sulafat');
  const tries = useRef(0);
  const opened = useRef(false);
  const mutedRef = useRef(false);

  const linesRef = useRef<Line[]>([]);
  const youBuf = useRef('');
  const xoBuf = useRef('');
  const xoTurnOpen = useRef(false);
  const distressTurn = useRef('');
  /** They talked over it: its voice stopped here at once, and the rest of that turn is dropped. */
  const barged = useRef(false);
  /** What went up of theirs since their last line was written down: heard again if it came back in another script. */
  const turnAudio = useRef<string[]>([]);
  /** For our own English-only hearing, from the same key. */
  const hearTicket = useRef<string | null>(null);
  /** Lines being heard again; the end waits for them, briefly. */
  const fixes = useRef(new Set<Promise<void>>());

  const sources = useRef(new Set<AudioBufferSourceNode>());
  const playEnd = useRef(0);
  /** When, on the audio clock, its voice stops being audible. */
  const audibleEnd = useRef(0);
  const thinkingSince = useRef(0);
  const voicedAt = useRef(0);
  const anyoneAt = useRef(0);

  const talkId = useRef('');
  const startedAt = useRef(0);
  const keptAt = useRef(0);
  const intentRef = useRef<Intent>('open');

  /* ---- the words ---- */

  /**
   * English, always (live-talk.ts, "English, always"): a turn the voice model
   * wrote down in another script is heard again from the same audio by our
   * own model, locked to English, and its words replace the "…" it showed.
   */
  const rehear = useCallback(async (audio: string[], part: string) => {
    const pass = hearTicket.current;
    if (!pass || audio.length === 0) return;
    const chunks = audio.map(pcmOf);
    const span = voicedSpan(chunks.map(levelOf));
    if (!span) return;
    const lastXo = [...linesRef.current].reverse().find((l) => l.who === 'xo')?.text ?? '';
    try {
      const r = await fetch('/api/hear', {
        method: 'POST',
        headers: {
          'Content-Type': 'audio/wav',
          'x-hear': pass,
          'x-hear-before': encodeURIComponent(asBefore(tailOf(lastXo))),
          'x-hear-voiced': String(span.voiced),
        },
        body: wav(joined(chunks.slice(span.from, span.to))) as BodyInit,
        signal: AbortSignal.timeout(12_000),
      });
      if (!r.ok) return;
      const words = ((await r.json()) as { text?: string }).text ?? '';
      const next = mended(linesRef.current, part, words);
      if (next === linesRef.current) return;
      linesRef.current = next;
      setLines(next);
      keptAt.current = 0;
    } catch {
      // Not heard again: the line keeps its "…", never the other script.
    }
  }, []);

  const commitYou = useCallback(() => {
    const t = youBuf.current.trim();
    youBuf.current = '';
    setYouNow('');
    const audio = turnAudio.current;
    turnAudio.current = [];
    if (!t) return;
    const shown = foreign(t) ? englishOnly(t) : t;
    linesRef.current = addLine(linesRef.current, 'you', shown, Date.now() - startedAt.current);
    setLines(linesRef.current);
    if (shown !== t) {
      const fix = rehear(audio, shown);
      fixes.current.add(fix);
      void fix.finally(() => fixes.current.delete(fix));
    }
  }, [rehear]);

  const commitXo = useCallback(() => {
    const t = xoBuf.current.trim();
    xoBuf.current = '';
    xoTurnOpen.current = false;
    setXoNow('');
    if (!t) return;
    linesRef.current = addLine(linesRef.current, 'xo', t, Date.now() - startedAt.current);
    setLines(linesRef.current);
  }, []);

  const talkNow = useCallback(
    (extra?: Partial<Talk>): Talk => ({
      id: talkId.current,
      startedAt: new Date(startedAt.current).toISOString(),
      updatedAt: new Date().toISOString(),
      title: null,
      summary: null,
      open: null,
      source: intentRef.current,
      voice: voiceRef.current,
      lines: linesRef.current,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
      ...extra,
    }),
    [],
  );

  const keepSoon = useCallback(() => {
    if (!uid || !talkId.current || !worthKeeping(linesRef.current)) return;
    if (Date.now() - keptAt.current < KEEP_EVERY_MS) return;
    keptAt.current = Date.now();
    void keepTalk(uid, talkNow()).catch(() => {});
  }, [uid, talkNow]);

  /* ---- its voice ---- */

  const hush = useCallback(() => {
    for (const s of sources.current) {
      try {
        s.stop();
      } catch {
        // Already stopped.
      }
    }
    sources.current.clear();
    playEnd.current = 0;
    const g = graph.current;
    audibleEnd.current = g ? Math.min(audibleEnd.current, g.ctx.currentTime) : 0;
  }, []);

  const play = useCallback((data: string) => {
    const g = graph.current;
    // Quiet: its words arrive on screen; its voice goes nowhere.
    if (!g || !soundRef.current) return;
    const samples = samplesOf(data);
    if (!samples.length) return;
    const buf = g.ctx.createBuffer(1, samples.length, OUT_RATE);
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    const src = g.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(g.out);
    const at = Math.max(g.ctx.currentTime + PLAY_LEAD, playEnd.current);
    src.start(at);
    playEnd.current = at + buf.duration;
    let loud = samples.length - 1;
    while (loud >= 0 && Math.abs(samples[loud]) < AUDIBLE) loud -= 1;
    if (loud >= 0) audibleEnd.current = Math.max(audibleEnd.current, at + (loud + 1) / OUT_RATE);
    sources.current.add(src);
    src.onended = () => {
      sources.current.delete(src);
    };
  }, []);

  /**
   * Its turn, for the gate: while the model is still sending it (a gap in the
   * stream is not the end), and until its voice goes quiet.
   */
  const talking = useCallback(() => {
    const g = graph.current;
    // With its voice off there is no echo to guard against: their voice goes straight up.
    if (!g || !soundRef.current) return false;
    return (xoTurnOpen.current && !barged.current) || g.ctx.currentTime < audibleEnd.current + TALKING_TAIL_S;
  }, []);

  /* ---- the line ---- */

  const send = useCallback((msg: unknown) => {
    const s = ws.current;
    if (s && s.readyState === WebSocket.OPEN) s.send(JSON.stringify(msg));
  }, []);

  const tokenFor = useCallback(async (resume: string | null): Promise<string | LiveFailure> => {
    const w = withRef.current;
    if (!w) return 'busy';
    // A fresh line in the middle of a conversation (the service lost the
    // session it would have resumed): it is told the conversation so far.
    const carryOn = !resume && opened.current && linesRef.current.length > 0;
    try {
      const r = await fetch('/api/live', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({
          intent: carryOn ? 'again' : w.intent,
          hello: w.hello === true,
          voice: voiceRef.current,
          carried: carryOn ? null : (w.carried ?? null),
          continued: carryOn
            ? { title: 'This conversation, so far', summary: 'The line dropped a moment ago; carry straight on.', lines: linesRef.current.slice(-12) }
            : (w.continued ?? null),
          memory: w.memory,
          about: w.about ?? [],
          picked: w.picked ?? null,
          first: w.first,
          handle: resume,
        }),
        signal: AbortSignal.timeout(16_000),
      });
      const refused = refusalOf(r.status);
      if (refused) return refused;
      if (!r.ok) return 'busy';
      const d = (await r.json()) as { token?: string; hear?: string };
      if (d.hear) hearTicket.current = d.hear;
      return d.token ?? 'busy';
    } catch {
      return 'busy';
    }
  }, []);

  const onMessage = useCallback(
    (m: ServerMsg) => {
      if (m.setupComplete !== undefined) {
        tries.current = 0;
        setReconnecting(false);
        if (!opened.current) {
          opened.current = true;
          setPhase('live');
          thinkingSince.current = Date.now();
          setFloor('thinking');
          send({ clientContent: { turns: [{ role: 'user', parts: [{ text: START }] }], turnComplete: true } });
        }
        return;
      }
      if (m.sessionResumptionUpdate?.newHandle) handle.current = m.sessionResumptionUpdate.newHandle;
      if (m.goAway !== undefined) {
        // The line is about to end; the next one carries on from the handle.
        ws.current?.close(4000, 'go away');
        return;
      }
      const va = m.voiceActivity?.voiceActivityType ?? m.voiceActivity?.type;
      if (va === 'ACTIVITY_END' && !talking()) {
        thinkingSince.current = Date.now();
        setFloor('thinking');
      }
      const c = m.serverContent;
      if (!c) return;
      if (c.inputTranscription?.text) {
        youBuf.current = joinPiece(youBuf.current, c.inputTranscription.text);
        setYouNow(englishOnly(youBuf.current));
        anyoneAt.current = Date.now();
        const recent = `${linesRef.current.at(-1)?.who === 'you' ? linesRef.current.at(-1)?.text : ''} ${youBuf.current}`;
        if (distressed(recent) && distressTurn.current !== recent.slice(0, 40)) {
          distressTurn.current = recent.slice(0, 40);
          setDistress(true);
          hush();
          send({ clientContent: { turns: [{ role: 'user', parts: [{ text: DISTRESS_NOTE }] }], turnComplete: true } });
        }
      }
      if (barged.current) {
        // The rest of a turn they talked over: not played, not written down.
        if (c.interrupted || c.turnComplete) {
          barged.current = false;
          commitYou();
          commitXo();
          keepSoon();
        }
        return;
      }
      const audio = c.modelTurn?.parts?.filter((p) => p.inlineData?.data) ?? [];
      if (audio.length || c.outputTranscription?.text) {
        if (!xoTurnOpen.current) {
          // Its turn begins: what they said before it is theirs, in order.
          xoTurnOpen.current = true;
          commitYou();
        }
        thinkingSince.current = 0;
        anyoneAt.current = Date.now();
      }
      for (const p of audio) play(p.inlineData!.data!);
      if (audio.length) setFloor('xo');
      if (c.outputTranscription?.text) {
        xoBuf.current = joinPiece(xoBuf.current, c.outputTranscription.text);
        setXoNow(xoBuf.current);
      }
      if (c.interrupted) {
        hush();
        commitXo();
        setFloor('you');
      }
      if (c.turnComplete) {
        commitYou();
        commitXo();
        keepSoon();
      }
    },
    [send, play, hush, talking, commitYou, commitXo, keepSoon],
  );

  const connectRef = useRef<(resume: string | null) => Promise<boolean>>(async () => false);
  const connect = useCallback(
    async (resume: string | null): Promise<boolean> => {
      const token = await tokenFor(resume);
      if (!wanted.current) return false;
      if (token === null || token === 'signed-out' || token === 'limit' || token === 'busy' || token === 'unavailable') {
        if (!opened.current) setFailure(token ?? 'busy');
        return false;
      }
      return new Promise<boolean>((resolve) => {
        const s = new WebSocket(`${SOCKET}?access_token=${encodeURIComponent(token)}`);
        s.binaryType = 'arraybuffer';
        ws.current = s;
        let ready = false;
        s.onopen = () => s.send(JSON.stringify({ setup: { model: `models/${LIVE_MODEL}` } }));
        s.onmessage = (ev) => {
          const text = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data as ArrayBuffer);
          let m: ServerMsg;
          try {
            m = JSON.parse(text) as ServerMsg;
          } catch {
            return;
          }
          if (m.setupComplete !== undefined && !ready) {
            ready = true;
            resolve(true);
          }
          onMessage(m);
        };
        s.onclose = () => {
          if (ws.current === s) ws.current = null;
          if (!ready) resolve(false);
          if (!wanted.current || ws.current) return;
          // Dropped, or told to go: carry on from where it was.
          hush();
          commitXo();
          void (async () => {
            setReconnecting(true);
            while (wanted.current && tries.current < RECONNECT_TRIES) {
              tries.current += 1;
              await new Promise((r) => setTimeout(r, 400 * tries.current));
              if (!wanted.current) return;
              // First, carry on from the handle. MEASURED 27 Oct: after the
              // service fails a line ("Internal error"), the handle is dead
              // ("session not found or expired") - so after one miss, a fresh
              // line that is told the conversation so far.
              const resume = tries.current === 1 ? handle.current : null;
              if (!resume) handle.current = null;
              if (await connectRef.current(resume)) return;
            }
            if (wanted.current) {
              setReconnecting(false);
              setFailure('dropped');
            }
          })();
        };
      });
    },
    [tokenFor, onMessage, hush, commitXo, setFailure],
  );
  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  /* ---- the microphone ---- */

  /** Its voice's way out, through a meter so the screen moves with it. Made with the line, microphone or not. */
  const buildGraph = useCallback((ctx: AudioContext) => {
    const out = ctx.createGain();
    const meter = ctx.createAnalyser();
    meter.fftSize = 512;
    out.connect(meter);
    meter.connect(ctx.destination);
    graph.current = { ctx, mic: null, node: null, out, meter };
  }, []);

  /** Their voice, from an open microphone: measured, gated, and sent up. */
  const listenTo = useCallback((g: Graph, mic: MediaStream) => {
    const ctx = g.ctx;
    const node = new AudioWorkletNode(ctx, 'phrase-capture', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1] });
    const source = ctx.createMediaStreamSource(mic);
    const smooth = ctx.createBiquadFilter();
    smooth.type = 'lowpass';
    smooth.frequency.value = 7200;
    source.connect(smooth);
    smooth.connect(node, 0, 0);
    const low = ctx.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 300;
    const band = ctx.createBiquadFilter();
    band.type = 'lowpass';
    band.frequency.value = 3400;
    source.connect(low);
    low.connect(band);
    band.connect(node, 0, 1);
    const mute = ctx.createGain();
    mute.gain.value = 0;
    node.connect(mute);
    mute.connect(ctx.destination);
    g.mic = mic;
    g.node = node;

    const voice = newVoice();
    const gate = newGate<string>();
    let wasVoiced = false;
    node.port.onmessage = (e: MessageEvent<{ pcm: ArrayBuffer; frames: ArrayBuffer }>) => {
      if (!wanted.current) return;
      const frames = new Float32Array(e.data.frames);
      let voicedMs = 0;
      let strictMs = 0;
      let peak = 0;
      for (let i = 0; i + 2 < frames.length; i += 3) {
        const f = { rms: frames[i], band: frames[i + 1] };
        const ms = frames[i + 2];
        hear(voice, f, ms);
        if (voice.since === 0) voicedMs += ms;
        const room = roomOf(voice);
        if (f.band >= Math.max(MIN_LEVEL * 2, (room === Infinity ? 0 : room) * ABOVE_ROOM * STRICT) && f.band >= VOICE_SHARE * f.rms)
          strictMs += ms;
        peak = Math.max(peak, f.band);
      }
      const on = voicedMs > 0 && !mutedRef.current;
      youLevel.current = on ? Math.min(1, Math.sqrt(peak) * 2.4) : youLevel.current * 0.8;
      if (on) {
        voicedAt.current = Date.now();
        anyoneAt.current = Date.now();
      }
      if (on !== wasVoiced) {
        wasVoiced = on;
        if (on && !talking()) setFloor('you');
      }
      if (mutedRef.current) return;
      const step = gateStep(gate, b64(e.data.pcm), voicedChunk(strictMs), talking());
      if (step.barge && sources.current.size > 0) {
        // They are really talking over it: it stops HERE, now - MEASURED 23 Oct,
        // waiting for the model to say it was interrupted took 3s. If the model
        // is still sending that turn, the rest of it is dropped; if it had
        // finished, its next turn is the answer to them and must be heard.
        if (xoTurnOpen.current) barged.current = true;
        hush();
        commitXo();
        setFloor('you');
      }
      if (!step.up.length) {
        send({ realtimeInput: { audio: { data: SILENCE_B64, mimeType: 'audio/pcm;rate=16000' } } });
        return;
      }
      for (const d of step.up) send({ realtimeInput: { audio: { data: d, mimeType: 'audio/pcm;rate=16000' } } });
      // What it heard of them, kept until their line is written down.
      turnAudio.current.push(...step.up);
      if (turnAudio.current.length > TURN_AUDIO_MOST) turnAudio.current.splice(0, turnAudio.current.length - TURN_AUDIO_MOST);
    };
  }, [send, talking, hush, commitXo]);

  /**
   * The microphone, opened when it is wanted: with the line unless they start
   * quiet, or on a press of the mic later. A refusal is no longer the end of
   * the conversation (27 Oct) - a college lab machine with no microphone, or a
   * browser that said no, still gets Xorics by typing.
   */
  const attaching = useRef<Promise<'denied' | 'no-mic' | null> | null>(null);
  const attachMic = useCallback((): Promise<'denied' | 'no-mic' | null> => {
    attaching.current ??= (async () => {
      const g = graph.current;
      if (!g) return 'no-mic' as const;
      if (g.mic) return null;
      let mic: MediaStream;
      try {
        mic = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        });
      } catch (e) {
        const name = e instanceof DOMException ? e.name : '';
        return name === 'NotFoundError' || name === 'OverconstrainedError' ? ('no-mic' as const) : ('denied' as const);
      }
      if (graph.current !== g || !wanted.current) {
        // Ended while the browser was asking.
        mic.getTracks().forEach((t) => t.stop());
        return null;
      }
      await g.ctx.audioWorklet.addModule('/phrase-capture.js');
      listenTo(g, mic);
      return null;
    })().finally(() => {
      attaching.current = null;
    });
    return attaching.current;
  }, [listenTo]);

  const closeAll = useCallback(() => {
    wanted.current = false;
    const s = ws.current;
    ws.current = null;
    try {
      s?.close(1000, 'done');
    } catch {
      // Already closed.
    }
    hush();
    const g = graph.current;
    graph.current = null;
    if (g) {
      if (g.node) g.node.port.onmessage = null;
      g.mic?.getTracks().forEach((t) => t.stop());
      void g.ctx.close().catch(() => {});
    }
  }, [hush]);

  /** The microphone on or off. Off means nothing of theirs goes up; it stays open only while it is on or paused. */
  const micTo = useCallback(
    (on: boolean) => {
      mutedRef.current = !on;
      setMuted(!on);
      setIdle(false);
      if (!on) send({ realtimeInput: { audioStreamEnd: true } });
      else anyoneAt.current = Date.now();
    },
    [send],
  );

  /* ---- what the screen presses ---- */

  const start = useCallback(
    async (w: StartWith, voice: VoiceId, how: StartHow = {}) => {
      if (wanted.current || !uid) return;
      wanted.current = true;
      withRef.current = w;
      voiceRef.current = voice;
      intentRef.current = w.intent;
      opened.current = false;
      handle.current = null;
      tries.current = 0;
      linesRef.current = [];
      setLines([]);
      setFailure(null);
      setPhase('connecting');
      talkId.current = newTalkId();
      startedAt.current = Date.now();
      anyoneAt.current = Date.now();
      const quiet = how.quiet === true;
      soundRef.current = !quiet;
      setSoundState(!quiet);
      setMicProblem(null);
      // Quiet: the microphone is never opened, so nothing around them is heard.
      mutedRef.current = quiet;
      setMuted(quiet);
      // Made as close to the press as can be: a phone plays nothing a press did not start.
      const ctx = new AudioContext();
      void ctx.resume().catch(() => {});
      buildGraph(ctx);
      const [mic, first] = await Promise.all([quiet ? Promise.resolve(null) : attachMic(), connect(null)]);
      let ok = first;
      // One more try before anything else: the line is usually there a second later.
      if (!ok && wanted.current && (failureNow.current === null || failureNow.current === 'busy')) {
        failureNow.current = null;
        setFailure(null);
        await new Promise((r) => setTimeout(r, 800));
        if (wanted.current) ok = await connect(null);
      }
      if (!wanted.current) return;
      if (!ok) {
        closeAll();
        setPhase('idle');
        setFailure((f) => f ?? 'busy');
        return;
      }
      if (mic) {
        // No microphone, or the browser said no: the conversation goes on, typed.
        setMicProblem(mic);
        mutedRef.current = true;
        setMuted(true);
      }
      if (soundRef.current && ctx.state !== 'running') setNeedsTap(true);
    },
    [uid, buildGraph, attachMic, connect, closeAll, setFailure],
  );

  /** A press that lets a browser that held the sound back play it. */
  const tap = useCallback(() => {
    const g = graph.current;
    if (!g) return;
    void g.ctx.resume().then(() => setNeedsTap(g.ctx.state !== 'running')).catch(() => {});
  }, []);

  /**
   * The mic, pressed. Turning it on opens the microphone if it never was
   * (they started quiet, or it was refused - a press is when to ask again).
   */
  const mute = useCallback(() => {
    if (!mutedRef.current) {
      micTo(false);
      return;
    }
    const g = graph.current;
    if (g?.mic) {
      setMicProblem(null);
      micTo(true);
      return;
    }
    void attachMic().then((problem) => {
      if (!wanted.current) return;
      setMicProblem(problem);
      if (!problem) micTo(true);
    });
  }, [micTo, attachMic]);

  /**
   * Its voice out loud, or on screen only. Off stops it mid-sentence; its
   * words keep arriving. On, a press is what lets a phone play sound.
   */
  const setSound = useCallback(
    (on: boolean) => {
      soundRef.current = on;
      setSoundState(on);
      if (!on) {
        hush();
        setNeedsTap(false);
        return;
      }
      const g = graph.current;
      if (g) void g.ctx.resume().catch(() => {});
    },
    [hush],
  );

  /** Somebody knocked on their room: quiet at once, the microphone off; the press carries on. */
  const pause = useCallback(() => {
    hush();
    if (!mutedRef.current) {
      mutedRef.current = true;
      setMuted(true);
      send({ realtimeInput: { audioStreamEnd: true } });
    }
  }, [hush, send]);

  /** Typed instead of said: a library, a roommate asleep. */
  const type = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      hush();
      commitXo();
      commitYou();
      linesRef.current = addLine(linesRef.current, 'you', t, Date.now() - startedAt.current);
      setLines(linesRef.current);
      thinkingSince.current = Date.now();
      setFloor('thinking');
      send({ clientContent: { turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: true } });
    },
    [hush, commitXo, commitYou, send],
  );

  /** Another voice: the line is opened again in it, carrying the conversation on. */
  const changeVoice = useCallback(
    (v: VoiceId) => {
      voiceRef.current = v;
      if (!wanted.current || !handle.current) return;
      hush();
      ws.current?.close(4001, 'voice');
    },
    [hush],
  );

  /** The end: everything said is kept, and a short note is asked for. Returns what was kept. */
  const end = useCallback(async (): Promise<Talk | null> => {
    const was = wanted.current;
    closeAll();
    commitYou();
    commitXo();
    setPhase('ended');
    setFloor('quiet');
    // A line still being heard again in English lands before it is kept.
    if (fixes.current.size > 0) await Promise.race([Promise.allSettled([...fixes.current]), wait(5000)]);
    if (!was || !uid || !worthKeeping(linesRef.current)) return null;
    const talk = talkNow();
    await keepTalk(uid, talk).catch(() => {});
    onKept.current?.(talk);
    return talk;
  }, [closeAll, commitYou, commitXo, uid, talkNow]);

  /** The note it is remembered by, asked for once it has ended. */
  const note = useCallback(async (talk: Talk): Promise<Talk> => (uid ? noteTalk(uid, talk) : talk), [uid]);

  // The clock, the meter of its voice, and the quiet rules - one loop while live.
  useEffect(() => {
    if (phase !== 'live') return;
    let raf = 0;
    const data = new Float32Array(512);
    const frame = () => {
      const g = graph.current;
      if (g) {
        g.meter.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
        const rms = Math.sqrt(sum / data.length);
        xoLevel.current = xoLevel.current * 0.6 + Math.min(1, rms * 5) * 0.4;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const tick = setInterval(() => {
      setSeconds(Math.round((Date.now() - startedAt.current) / 1000));
      // Its voice has finished playing.
      if (sources.current.size === 0) {
        setFloor((f) => {
          // Quiet: nothing plays, so it is "writing" for as long as its turn is arriving.
          if (f === 'xo') return !soundRef.current && xoTurnOpen.current ? 'xo' : 'quiet';
          if (f === 'thinking' && thinkingSince.current && Date.now() - thinkingSince.current > THINKING_MS) return 'quiet';
          if (f === 'you' && Date.now() - voicedAt.current > 1500) return thinkingSince.current ? 'thinking' : 'quiet';
          return f;
        });
      }
      if (!mutedRef.current && sources.current.size === 0 && Date.now() - anyoneAt.current > IDLE_MS) {
        mutedRef.current = true;
        setMuted(true);
        setIdle(true);
        send({ realtimeInput: { audioStreamEnd: true } });
      }
    }, 250);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(tick);
    };
  }, [phase, send]);

  /**
   * A PHONE PUT AWAY (27 Oct, his "you can't simply let the mic open"): locked,
   * in a pocket, another app. After half a minute out of sight the microphone
   * pauses, so a bus or a canteen is not heard as them and answered; whatever
   * it was saying finishes. A laptop is left alone - there, the tab going out
   * of sight usually means their code editor came forward, and talking a
   * problem through while looking at it is the point.
   */
  useEffect(() => {
    if (phase !== 'live') return;
    let timer = 0;
    const seen = () => {
      window.clearTimeout(timer);
      if (document.visibilityState !== 'hidden' || !onPhone()) return;
      timer = window.setTimeout(() => {
        if (document.visibilityState !== 'hidden' || mutedRef.current) return;
        mutedRef.current = true;
        setMuted(true);
        setIdle(true);
        send({ realtimeInput: { audioStreamEnd: true } });
      }, AWAY_MS);
    };
    document.addEventListener('visibilitychange', seen);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [phase, send]);

  // Leaving the screen ends it - and keeps what was said.
  const endRef = useRef(end);
  const noteRef = useRef(note);
  useEffect(() => {
    endRef.current = end;
    noteRef.current = note;
  }, [end, note]);
  // Only a real unmount: React's development double-mount unmounts and mounts
  // again in the same tick, and must not end a conversation that just began.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      setTimeout(() => {
        // Left the screen mid-conversation: kept, and its note asked for too.
        if (!mounted.current && wanted.current)
          void endRef.current().then((t) => (t ? noteRef.current(t) : null));
      }, 0);
    };
  }, []);
  useEffect(() => {
    const away = () => {
      if (wanted.current && uid && worthKeeping(linesRef.current)) void keepTalk(uid, talkNow()).catch(() => {});
    };
    window.addEventListener('pagehide', away);
    return () => window.removeEventListener('pagehide', away);
  }, [uid, talkNow]);

  return {
    phase,
    floor,
    lines,
    youNow,
    xoNow,
    failure,
    needsTap,
    muted,
    idle,
    distress,
    reconnecting,
    seconds,
    sound,
    micProblem,
    levels: { you: youLevel, xo: xoLevel } as { you: MutableRefObject<number>; xo: MutableRefObject<number> },
    start,
    tap,
    mute,
    setSound,
    pause,
    type,
    changeVoice,
    end,
    note,
    dismissDistress: () => setDistress(false),
  };
}

export type LiveTalk = ReturnType<typeof useLiveTalk>;
