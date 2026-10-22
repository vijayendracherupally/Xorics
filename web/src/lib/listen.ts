/**
 * Listening, properly - rebuilt 21 October.
 *
 * WHAT WAS WRONG. Since 24 Sep every microphone had been on the browser's own
 * engine, because the live line to the paid speech service kept dropping on
 * xorics.com. His report a month later: press the microphone, it "holds for
 * five or six seconds", and then "0% accuracy". Both are that engine: Chrome
 * sends the audio to Google's own service and guesses from the surrounding
 * words, so a sentence of DSA vocabulary in an Indian accent comes back
 * mangled - and in Brave (which he uses) it is not there at all: it fails
 * with a network error and retries, silently, while nothing appears.
 *
 * WHAT IT IS NOW. The browser cuts the speech into phrases at the pauses
 * (`phrases.ts`) and each phrase goes to a real speech model (`/api/hear`,
 * Whisper first) - measured at about 98 words in 100 on Indian-accented
 * doubts, clean or with a fan running. The words land about half a second
 * after each pause. On a laptop's Chrome or Edge the browser's own engine
 * runs alongside as a PREVIEW only - grey words the moment they are said,
 * replaced by the model's at each pause, never kept. On a phone it does not
 * run: two things holding one phone's microphone can leave one of them with
 * silence, and the one that must not get silence is the model's.
 * The browser's engine on its own is what is left when the model cannot be
 * reached (signed out, the day's limit, no key) - and the screen says which.
 *
 * WHERE THE AUDIO GOES, said on /speak and /privacy: each phrase passes
 * through our server to the speech model and is dropped there. Nothing said
 * inside a room ever does - rooms are peer to peer.
 *
 * WHAT IT COSTS, and why it stays small: only a phrase with a voice in it is
 * ever sent; 30 seconds with nothing said, or a minute away from the tab,
 * turns the microphone off; it pauses after two minutes of talking in one
 * press (one tap goes on); and four phrases in a row heard as no words at all
 * is noise, so it stops. All in `phrases.ts`.
 */

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSpeech, type SpeechBlock, type SpeechState } from './speech';
import { authHeaders } from './api';
import { hear, newVoice } from './voice';
import {
  AWAY_STOP_MS,
  CHUNK_MS,
  cutNow,
  EMPTY_STOP,
  feed,
  newCutter,
  QUIET_STOP_MS,
  SPOKEN_PER_PRESS_MS,
  tailOf,
  wav,
  type Phrase,
} from './phrases';

export type Engine = 'model' | 'browser' | 'none';

/** Where the audio goes: through our server to the speech model, or nowhere we send it. */
export type Route = 'server' | null;

/** Why the microphone turned itself off, when it did. */
export type StopReason = 'quiet' | 'away' | 'long' | 'noise';

export type Listening = SpeechState & {
  /** Which one is actually hearing you. Shown, never hidden. */
  engine: Engine;
  route: Route;
  /** Why it turned itself off, if it did. `idled` is this, as a yes or no. */
  stopped: StopReason | null;
  /** A phrase was lost on the way (every service refused it). Cleared by the next one heard. */
  missed: boolean;
  /**
   * Somebody is speaking this moment, by the local voice detector - no
   * hangover, so it goes false within a tenth of a second of them stopping.
   * The voice partner times its turns on this (talk.ts).
   */
  voiced: boolean;
  /** Phrases sent and not yet heard back. */
  pending: number;
  /**
   * This session's ticket (`/api/listen`), minted on first ask and again
   * before it runs out. The voice partner's replies ride on it too, so one
   * session counts once against somebody's day. Null when refused.
   */
  ticket: () => Promise<string | null>;
  /**
   * Everything said up to this moment, as text - including the phrase still
   * being spoken and the ones still being heard - instead of through
   * `onPhrase`. Waits for them, a second or two at most. The microphone stays
   * as it was; call `stop` after for a screen that is moving on.
   */
  finish: () => Promise<string>;
};

/** Longest anybody waits for the last phrase when moving on. */
const FINISH_WAIT_MS = 6000;

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function previewCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** A phone or a tablet: one microphone, and it must go to the model. */
function handheld(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = navigator.userAgent;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * For a screen where the microphone stays open through a conversation (the
 * voice partner): silence there is somebody thinking after a question, so it
 * may last longer before the microphone gives up, and two minutes of speech is
 * not a television left on but twenty minutes of talking something through.
 */
export type ListenOptions = { quietStopMs?: number; spokenPerPressMs?: number; leastVoiceMs?: number };

/* ---- the model, phrase by phrase ----------------------------------------- */

function usePhrases(onPhrase: (phrase: string) => void, options: ListenOptions = {}) {
  const quietStopMs = options.quietStopMs ?? QUIET_STOP_MS;
  const spokenPerPressMs = options.spokenPerPressMs ?? SPOKEN_PER_PRESS_MS;
  const leastVoiceMs = options.leastVoiceMs;
  const [available, setAvailable] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [failure, setFailure] = useState<SpeechBlock>(null);
  const [stopped, setStopped] = useState<StopReason | null>(null);
  const [missed, setMissed] = useState(false);
  const [preview, setPreview] = useState('');
  /** Phrases sent and not yet back. */
  const [waiting, setWaiting] = useState(0);
  /** Whether the voice detector hears somebody right now. */
  const [voiced, setVoiced] = useState(false);

  const wanted = useRef(false);
  const alive = useRef(true);
  const teardownRef = useRef<() => void>(() => {});

  // The order phrases were said in, and the order they are put down in.
  const sent = useRef(0);
  const next = useRef(0);
  const results = useRef(new Map<number, string | null>());
  // Phrases below this number belong to a `finish()` in progress.
  const claimBelow = useRef(0);
  const claimed = useRef<string[]>([]);
  const finishers = useRef<(() => void)[]>([]);

  const ticket = useRef<{ value: string; until: number } | null>(null);
  const saidSoFar = useRef('');
  const spoken = useRef(0);
  const empties = useRef(0);
  const hiddenAt = useRef<number | null>(null);
  // The preview (see startPreview): its recogniser, whether it has given up,
  // and what it has finished hearing since the model last put words down.
  const recognizer = useRef<SpeechRecognitionLike | null>(null);
  const previewOff = useRef(false);
  const previewHeard = useRef('');
  // `send` needs `halt` and `halt` needs `send`; the ref breaks the circle.
  const haltRef = useRef<(why: StopReason | null) => void>(() => {});

  const deliver = useRef(onPhrase);
  useEffect(() => {
    deliver.current = onPhrase;
  });

  // Ask once whether the server has a model at all. Until this answers we do
  // not know which engine we are, and the screen shows neither.
  useEffect(() => {
    alive.current = true;
    let live = true;
    fetch('/api/listen')
      .then((r) => r.json())
      .then((d: { available?: boolean }) => {
        if (live) setAvailable(Boolean(d.available));
      })
      .catch(() => {
        if (live) setAvailable(false);
      });
    return () => {
      live = false;
      alive.current = false;
      wanted.current = false;
      teardownRef.current();
    };
  }, []);

  /** A ticket to send phrases with, minted again a minute before it runs out. */
  const ticketNow = useCallback(async (): Promise<string | null> => {
    const held = ticket.current;
    if (held && held.until - Date.now() > 60_000) return held.value;
    try {
      const r = await fetch('/api/listen', { method: 'POST', headers: await authHeaders() });
      if (!r.ok) return null;
      const body = (await r.json()) as { ticket?: string; expiresIn?: number };
      if (!body.ticket) return null;
      ticket.current = { value: body.ticket, until: Date.now() + (body.expiresIn ?? 900) * 1000 };
      return body.ticket;
    } catch {
      return null;
    }
  }, []);

  /** Put down, in the order they were said, every phrase that is back. */
  const drain = useCallback(() => {
    while (results.current.has(next.current)) {
      const seq = next.current;
      const text = results.current.get(seq) ?? null;
      results.current.delete(seq);
      next.current += 1;
      if (text === null) {
        setMissed(true);
        continue;
      }
      if (!text) {
        empties.current += 1;
        continue;
      }
      empties.current = 0;
      setMissed(false);
      saidSoFar.current = `${saidSoFar.current} ${text}`.trim().slice(-400);
      if (seq < claimBelow.current) claimed.current.push(text);
      else if (alive.current) deliver.current(text);
      // The preview's words up to here have been replaced by the real ones.
      setPreview('');
      previewHeard.current = '';
    }
    if (next.current >= claimBelow.current && finishers.current.length) {
      const done = finishers.current.splice(0);
      done.forEach((f) => f());
    }
  }, []);

  /** One phrase to the model, retried; its words go into `results` either way. */
  const send = useCallback(
    async (phrase: Phrase) => {
      const seq = sent.current;
      sent.current += 1;
      spoken.current += phrase.ms;
      setWaiting((n) => n + 1);
      const body = wav(phrase.pcm);
      const before = tailOf(saidSoFar.current);
      let text: string | null = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const pass = await ticketNow();
        if (!pass) break;
        try {
          const r = await fetch('/api/hear', {
            method: 'POST',
            headers: {
              'Content-Type': 'audio/wav',
              'x-hear': pass,
              'x-hear-before': encodeURIComponent(before),
              'x-hear-voiced': String(Math.round(phrase.voiced)),
            },
            body: body as BodyInit,
            signal: AbortSignal.timeout(20_000),
          });
          if (r.status === 401) {
            ticket.current = null;
            continue;
          }
          if (r.ok) {
            text = ((await r.json()) as { text?: string }).text ?? '';
            break;
          }
          if (r.status === 413) break;
        } catch {
          // The network blinked. Once more, after a moment.
        }
        await sleep(900 * (attempt + 1));
      }
      results.current.set(seq, text);
      setWaiting((n) => n - 1);
      drain();
      // Noise heard as phrases, again and again: nobody is talking to it.
      if (empties.current >= EMPTY_STOP && wanted.current) haltRef.current('noise');
    },
    [ticketNow, drain],
  );

  /* ---- the preview: the browser's own engine, words only, never kept ---- */

  const startPreview = useCallback(() => {
    const Ctor = previewCtor();
    if (!Ctor || previewOff.current || handheld()) return;
    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let done = '';
      let pending = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const r = e.results[i];
        if (r.isFinal) done += r[0].transcript;
        else pending += r[0].transcript;
      }
      if (done.trim()) previewHeard.current = `${previewHeard.current} ${done}`.trim();
      setPreview(`${previewHeard.current} ${pending}`.trim());
    };
    rec.onerror = (e) => {
      // Brave, a blocked service, a phone's microphone already taken: the
      // preview is a nicety, so it simply stops for this session.
      if (e.error !== 'no-speech' && e.error !== 'aborted') previewOff.current = true;
    };
    rec.onend = () => {
      if (wanted.current && !previewOff.current && recognizer.current === rec) {
        try {
          rec.start();
        } catch {
          // Already running.
        }
      }
    };
    recognizer.current = rec;
    try {
      rec.start();
    } catch {
      previewOff.current = true;
    }
  }, []);

  const stopPreview = useCallback(() => {
    const rec = recognizer.current;
    recognizer.current = null;
    if (!rec) return;
    rec.onresult = null;
    rec.onend = null;
    rec.onerror = null;
    try {
      rec.abort();
    } catch {
      // Gone.
    }
  }, []);

  /* ---- the microphone itself ---- */
  const graph = useRef<{ ctx: AudioContext; mic: MediaStream; node: AudioWorkletNode } | null>(null);
  const cutter = useRef(newCutter());

  const teardown = useCallback(() => {
    stopPreview();
    const g = graph.current;
    graph.current = null;
    if (!g) return;
    g.node.port.onmessage = null;
    g.mic.getTracks().forEach((t) => t.stop());
    void g.ctx.close().catch(() => {});
  }, [stopPreview]);
  useEffect(() => {
    teardownRef.current = teardown;
  }, [teardown]);

  /** Off, sending whatever phrase was open so its words still land. */
  const halt = useCallback(
    (why: StopReason | null) => {
      const open = cutNow(cutter.current);
      wanted.current = false;
      setListening(false);
      setVoiced(false);
      setStopped(why);
      teardown();
      if (open) void send(open);
      else setPreview('');
    },
    [teardown, send],
  );
  useEffect(() => {
    haltRef.current = halt;
  }, [halt]);

  useEffect(() => {
    const seen = () => {
      hiddenAt.current = document.visibilityState === 'hidden' ? Date.now() : null;
    };
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, []);

  /**
   * @returns whether the model took the press. False means the caller should
   *   use the browser's own engine instead - nobody who pressed a microphone
   *   button is left with nothing happening.
   */
  const start = useCallback(async (): Promise<boolean> => {
    if (wanted.current) return true;
    wanted.current = true;
    setFailure(null);
    setStopped(null);
    setMissed(false);
    spoken.current = 0;
    empties.current = 0;

    // Both at once: the microphone and the ticket. Nobody waits on one to ask for the other.
    const [micGot, pass] = await Promise.all([
      navigator.mediaDevices
        .getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        })
        .then((m) => ({ m, e: null as unknown }))
        .catch((e: unknown) => ({ m: null, e })),
      ticketNow(),
    ]);
    if (!micGot.m) {
      wanted.current = false;
      const name = micGot.e instanceof DOMException ? micGot.e.name : '';
      setFailure(name === 'NotFoundError' || name === 'OverconstrainedError' ? 'no-mic' : 'denied');
      // The browser engine would be refused the same microphone.
      return true;
    }
    const mic = micGot.m;
    if (!pass) {
      // Signed out, the day's limit, or no key: the browser's engine instead.
      mic.getTracks().forEach((t) => t.stop());
      wanted.current = false;
      return false;
    }
    if (!wanted.current) {
      mic.getTracks().forEach((t) => t.stop());
      return true;
    }

    let ctx: AudioContext;
    let node: AudioWorkletNode;
    try {
      ctx = new AudioContext();
      await ctx.audioWorklet.addModule('/phrase-capture.js');
      node = new AudioWorkletNode(ctx, 'phrase-capture', {
        numberOfInputs: 2,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      });
    } catch {
      mic.getTracks().forEach((t) => t.stop());
      wanted.current = false;
      return false;
    }
    if (!wanted.current) {
      mic.getTracks().forEach((t) => t.stop());
      void ctx.close().catch(() => {});
      return true;
    }
    void ctx.resume().catch(() => {});
    const source = ctx.createMediaStreamSource(mic);
    // Input 0: the voice, with what a 16 kHz recording cannot hold taken off
    // first, so averaging down to 16 kHz does not fold it back in as hiss.
    const smooth = ctx.createBiquadFilter();
    smooth.type = 'lowpass';
    smooth.frequency.value = 7200;
    source.connect(smooth);
    smooth.connect(node, 0, 0);
    // Input 1: the band voices live in, for the voice detector.
    const low = ctx.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 300;
    const band = ctx.createBiquadFilter();
    band.type = 'lowpass';
    band.frequency.value = 3400;
    source.connect(low);
    low.connect(band);
    band.connect(node, 0, 1);
    // Pulled by the graph through a silent gain, so every browser runs it.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    node.connect(mute);
    mute.connect(ctx.destination);
    graph.current = { ctx, mic, node };

    const voice = newVoice();
    cutter.current = newCutter(leastVoiceMs);
    let lastVoiced = false;
    node.port.onmessage = (e: MessageEvent<{ pcm: ArrayBuffer; frames: ArrayBuffer }>) => {
      if (!wanted.current) return;
      const frames = new Float32Array(e.data.frames);
      let heardMs = 0;
      for (let i = 0; i + 2 < frames.length; i += 3) {
        hear(voice, { rms: frames[i], band: frames[i + 1] }, frames[i + 2]);
        if (voice.since === 0) heardMs += frames[i + 2];
      }
      const now = heardMs > 0;
      if (now !== lastVoiced) {
        lastVoiced = now;
        setVoiced(now);
      }
      const phrase = feed(cutter.current, new Int16Array(e.data.pcm), heardMs);
      if (phrase) void send(phrase);

      if (voice.quiet >= quietStopMs) halt('quiet');
      else if (hiddenAt.current !== null && Date.now() - hiddenAt.current >= AWAY_STOP_MS) halt('away');
      else if (spoken.current + cutter.current.chunks.length * CHUNK_MS >= spokenPerPressMs) halt('long');
    };

    setListening(true);
    startPreview();
    return true;
  }, [ticketNow, send, halt, startPreview, quietStopMs, spokenPerPressMs, leastVoiceMs]);

  const stop = useCallback(() => {
    if (!wanted.current) return;
    halt(null);
  }, [halt]);

  /**
   * A tap on the words. Whatever phrase is open is ended now, so its words
   * arrive in half a second instead of at the next pause - the words being
   * spoken are not text yet, and inventing them from the preview would put
   * the browser's guesses into somebody's sentence.
   */
  const claim = useCallback(() => {
    if (!wanted.current) return '';
    const open = cutNow(cutter.current);
    if (open) void send(open);
    // The cutter is closed now; the next voice opens the next phrase.
    return '';
  }, [send]);

  const finish = useCallback(async (): Promise<string> => {
    const open = cutNow(cutter.current);
    if (open) void send(open);
    claimBelow.current = sent.current;
    claimed.current = [];
    if (next.current < claimBelow.current) {
      await Promise.race([
        new Promise<void>((resolve) => finishers.current.push(resolve)),
        sleep(FINISH_WAIT_MS),
      ]);
    }
    // Anything still out after the wait is let go rather than landing later
    // in the wrong place - and the screen says a few words did not come through.
    while (next.current < claimBelow.current) {
      results.current.delete(next.current);
      next.current += 1;
      setMissed(true);
    }
    const out = claimed.current.join(' ').trim();
    claimed.current = [];
    setPreview('');
    previewHeard.current = '';
    return out;
  }, [send]);

  // What is shown in grey, after the text: the preview's words where there is
  // one, and otherwise a mark that something is being heard.
  const interim = preview || (listening && voiced) || waiting > 0 ? preview || '…' : '';

  return {
    available,
    listening,
    blocked: failure,
    stopped,
    missed,
    interim,
    voiced: listening && voiced,
    pending: waiting,
    ticket: ticketNow,
    start,
    stop,
    claim,
    finish,
  };
}

/* ---- picking one ------------------------------------------------------- */

export function useListen(onPhrase: (phrase: string) => void, options?: ListenOptions): Listening {
  const model = usePhrases(onPhrase, options);
  const browser = useSpeech(onPhrase);
  // Pressed while the model could not be reached: the browser's engine for
  // the rest of this screen. Set in an event, never during render.
  const [fellBack, setFellBack] = useState(false);

  // The model unless it is known to be missing - before the server has
  // answered, a browser with no engine of its own (Firefox, Safari, Brave)
  // read "this browser cannot listen" for a moment, and a press then went
  // nowhere. A press before the answer simply tries the model.
  const useModel = model.available !== false && !fellBack;
  const engine: Engine = useModel ? 'model' : browser.supported ? 'browser' : 'none';

  const start = useCallback(() => {
    if (!useModel) {
      browser.start();
      return;
    }
    void model.start().then((took) => {
      if (took) return;
      setFellBack(true);
      browser.start();
    });
  }, [useModel, model, browser]);

  const stop = useCallback(() => {
    model.stop();
    browser.stop();
  }, [model, browser]);

  const finish = useCallback(async () => {
    if (useModel) return model.finish();
    return browser.claim();
  }, [useModel, model, browser]);

  if (useModel) {
    return {
      engine,
      route: 'server',
      supported: true,
      listening: model.listening,
      reconnecting: false,
      idled: model.stopped !== null,
      stopped: model.stopped,
      missed: model.missed,
      voiced: model.voiced,
      pending: model.pending,
      ticket: model.ticket,
      interim: model.interim,
      confidence: 1,
      blocked: model.blocked,
      start,
      stop,
      claim: model.claim,
      finish,
    };
  }
  return {
    engine,
    route: null,
    supported: engine !== 'none',
    listening: browser.listening,
    reconnecting: browser.reconnecting,
    idled: browser.idled,
    stopped: browser.idled ? 'quiet' : null,
    missed: false,
    // The browser's engine says nothing about voice, only words: words still
    // arriving is the nearest thing to somebody speaking.
    voiced: browser.listening && Boolean(browser.interim),
    pending: 0,
    ticket: model.ticket,
    interim: browser.interim,
    confidence: browser.confidence,
    blocked: browser.blocked,
    start,
    stop,
    claim: browser.claim,
    finish,
  };
}
