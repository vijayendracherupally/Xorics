/**
 * Listening, properly.
 *
 * The browser's own speech engine is free and noticeably bad at the vocabulary
 * this product runs on. It guesses from surrounding words, so it does well on a
 * flowing sentence and badly on an isolated technical term - which is exactly
 * what somebody says when they describe where they are stuck. No amount of
 * local cleverness fixes that; it needs a real speech model.
 *
 * So this hook prefers a streaming model when the server has one configured,
 * and falls back to the browser engine when it does not. Same shape either way,
 * so the screen never has to care - but it always knows WHICH, because a
 * product that promises to say where things came from cannot be vague about
 * where its own understanding came from.
 *
 * WHAT THIS COSTS, HONESTLY: when the model is in use, the audio of somebody
 * saying what they are stuck on leaves their browser and goes to a
 * transcription service. Nothing said inside a room ever does - those calls are
 * peer to peer and there is nothing to send. That distinction has to be stated
 * on the screen, in those words, or we are quietly doing the one thing we told
 * people we do not do.
 *
 * There is no time limit on how long somebody may talk. Billing is per minute,
 * so a long intake costs more than a short one - that is our problem to carry,
 * not a reason to cut somebody off mid-thought.
 *
 * What we DO stop paying for is everything that is not somebody speaking. An
 * open microphone with nobody talking into it - a fan, traffic, a corridor -
 * bills exactly the same as somebody thinking out loud, so whether anybody is
 * speaking is decided here in the browser, for free (`voice.ts`): the recorder
 * is paused whenever nobody is, so that audio is never sent at all, and 45
 * seconds with nothing said turns the microphone off. Resuming is one press.
 * The distinction matters: we are cutting off dead air and noise, never a
 * person mid-thought - a pause of up to 1.2s mid-sentence still goes up.
 * (Deepgram's own docs: audio may stop and resume on the same connection with
 * `KeepAlive` between, and its clock counts audio sent, not time connected.)
 */

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { countWords, dropWords } from './caret';
import { useSpeech, type SpeechBlock, type SpeechState } from './speech';
import { authHeaders } from './api';
import { hear, newVoice, QUIET_OFF_MS, type Frame } from './voice';

export type Engine = 'model' | 'browser' | 'none';

/**
 * How the audio reaches the speech service.
 *
 * 'direct'  - browser straight to the service. We never hold a byte, so
 *             "we cannot keep your audio" is true by construction.
 * 'relay'   - through our own server, because the credential cannot issue a
 *             browser session token. Nothing is stored, but the promise weakens
 *             from "cannot" to "do not" and the screen must say so.
 */
export type Route = 'direct' | 'relay' | null;

export type Listening = SpeechState & {
  /** Which one is actually hearing you. Shown, never hidden. */
  engine: Engine;
  /** And by what path, when it is the model. Also shown. */
  route: Route;
};

/** Audio goes up in slices this big. Small enough to feel live, big enough to be sane. */
const SLICE_MS = 250;
/** The socket closes itself if we go quiet, and quiet is normal when thinking. */
const KEEPALIVE_MS = 7000;

/**
 * The two levels `voice.ts` decides on, measured off the microphone locally.
 *
 * An AudioWorklet where there is one (`public/voice-meter.js`): it keeps time
 * with the audio, so a backgrounded tab - whose timers the browser slows to
 * once a second - still hears somebody start talking. Two analysers on a timer
 * where there is not. Returns how to stop it.
 */
async function meter(
  ctx: AudioContext,
  mic: MediaStream,
  onFrame: (frame: Frame, ms: number) => void,
): Promise<() => void> {
  const source = ctx.createMediaStreamSource(mic);
  const low = ctx.createBiquadFilter();
  low.type = 'highpass';
  low.frequency.value = 300;
  const band = ctx.createBiquadFilter();
  band.type = 'lowpass';
  band.frequency.value = 3400;
  source.connect(low);
  low.connect(band);

  try {
    await ctx.audioWorklet.addModule('/voice-meter.js');
    const node = new AudioWorkletNode(ctx, 'voice-meter', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });
    source.connect(node, 0, 0);
    band.connect(node, 0, 1);
    // Pulled by the graph through a silent gain, so every browser runs it.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    node.connect(mute);
    mute.connect(ctx.destination);
    node.port.onmessage = (e: MessageEvent<{ rms: number; band: number; ms: number }>) => {
      onFrame({ rms: e.data.rms, band: e.data.band }, e.data.ms);
    };
    return () => {
      node.port.onmessage = null;
    };
  } catch {
    const full = ctx.createAnalyser();
    const voice = ctx.createAnalyser();
    full.fftSize = 1024;
    voice.fftSize = 1024;
    source.connect(full);
    band.connect(voice);
    const a = new Float32Array(full.fftSize);
    const b = new Float32Array(voice.fftSize);
    const rms = (x: Float32Array) => {
      let sum = 0;
      for (let i = 0; i < x.length; i += 1) sum += x[i] * x[i];
      return Math.sqrt(sum / x.length);
    };
    let last = performance.now();
    const timer = setInterval(() => {
      full.getFloatTimeDomainData(a);
      voice.getFloatTimeDomainData(b);
      const now = performance.now();
      onFrame({ rms: rms(a), band: rms(b) }, now - last);
      last = now;
    }, 50);
    return () => clearInterval(timer);
  }
}

const LISTEN_URL =
  'wss://api.deepgram.com/v1/listen' +
  '?model=nova-2' +
  '&language=en-IN' + // the whole reason for doing this
  '&smart_format=true' +
  '&punctuate=true' +
  '&interim_results=true' +
  '&endpointing=400';

type DeepgramMessage = {
  type?: string;
  is_final?: boolean;
  channel?: { alternatives?: { transcript?: string; confidence?: number }[] };
};

/**
 * PULSE (smallest.ai), preferred since 24 Sep when the server has its key.
 * Everything below was MEASURED against the live service with a probe, not
 * read off a page:
 *  - it reads raw 16 kHz 16-bit samples, not the recorder's webm, so the
 *    audio comes off a worklet (`public/pcm-capture.js`) in 100ms chunks;
 *  - an unfinished line is the whole segment so far; a finished one is only
 *    the new segment, and can stop SHORT of the last unfinished one ("...my"
 *    after "...my rec") - the rest opens the next segment;
 *  - it finishes a phrase only once it hears the quiet after it. Room noise
 *    does it (0.9s); NO audio does not - a phrase waited 34s for the next
 *    word. The 1.2s after the last word already goes up (voice.ts), and a
 *    moment of silence follows if a phrase is still open;
 *  - the token is checked only when the socket opens, and the socket stayed
 *    open through 34s with nothing sent;
 *  - `close_stream` ends it, answered by an empty line marked last.
 */
const PULSE_URL =
  'wss://api.smallest.ai/waves/v1/stt/live' +
  '?model=pulse' +
  '&language=en' +
  '&encoding=linear16' +
  '&sample_rate=16000';

/** One chunk from the worklet: 100ms of 16 kHz 16-bit samples. */
const PULSE_CHUNK_BYTES = 3200;
/** Kept from just before somebody starts, so a first syllable is never clipped. */
const PREROLL_CHUNKS = 3;
/** Held while the socket opens - somebody who presses and talks at once. */
const OPENING_CHUNKS = 30;
/** Silence after a phrase that is still open, so the service finishes it. */
const TAIL_BYTES = PULSE_CHUNK_BYTES * 8;
/** With nothing sent for this long, a tenth of a second of silence keeps the line. */
const PULSE_IDLE_MS = 20_000;

type PulseMessage = {
  type?: string;
  transcript?: string;
  is_final?: boolean;
  is_last?: boolean;
};

/* ---- the streaming model ----------------------------------------------- */

function useModel(onPhrase: (phrase: string) => void, onGiveUp: () => void) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [interim, setInterim] = useState('');
  const [confidence, setConfidence] = useState(1);
  const [failure, setFailure] = useState<SpeechBlock>(null);
  // Stopped because the room went quiet, rather than because anything failed.
  const [idled, setIdled] = useState(false);
  const [route, setRoute] = useState<Route>(null);

  const socket = useRef<WebSocket | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const keepalive = useRef<ReturnType<typeof setInterval> | null>(null);
  const wanted = useRef(false);

  const audio = useRef<AudioContext | null>(null);
  const stopMeter = useRef<(() => void) | null>(null);
  const stopCapture = useRef<(() => void) | null>(null);
  // Which service the socket is, since the two are spoken to differently.
  const service = useRef<'deepgram' | 'pulse'>('deepgram');

  // The unfinished words as they stand, for `claim`, and how many words of the
  // segment in flight have already been claimed. See `claim` in speech.ts.
  const unfinished = useRef('');
  const claimed = useRef(0);

  const deliver = useRef(onPhrase);
  const giveUp = useRef(onGiveUp);
  useEffect(() => {
    deliver.current = onPhrase;
    giveUp.current = onGiveUp;
  });

  // Ask once whether the server has a model at all. Until this answers we do
  // not know which engine we are, and the screen shows neither.
  useEffect(() => {
    let alive = true;
    fetch('/api/listen')
      .then((r) => r.json())
      .then((d: { available?: boolean }) => {
        if (alive) setAvailable(Boolean(d.available));
      })
      .catch(() => {
        if (alive) setAvailable(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const teardown = useCallback(() => {
    unfinished.current = '';
    claimed.current = 0;
    if (keepalive.current) clearInterval(keepalive.current);
    keepalive.current = null;
    stopMeter.current?.();
    stopMeter.current = null;
    stopCapture.current?.();
    stopCapture.current = null;

    if (audio.current) {
      void audio.current.close().catch(() => {});
      audio.current = null;
    }

    const rec = recorder.current;
    if (rec && rec.state !== 'inactive') rec.stop();
    recorder.current = null;

    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;

    const sock = socket.current;
    socket.current = null;
    if (sock && sock.readyState === WebSocket.OPEN) {
      // Tell the far end we meant it, so it flushes rather than timing out.
      try {
        sock.send(JSON.stringify({ type: service.current === 'pulse' ? 'close_stream' : 'CloseStream' }));
      } catch {
        // Closing anyway.
      }
    }
    sock?.close();
  }, []);

  /**
   * A session with Pulse, on a microphone already open and a token already
   * minted. Same rules as the other service - audio goes up only while
   * somebody is speaking, 45 seconds of nothing turns it off - with its own
   * wiring (see PULSE_URL).
   *
   * @returns false only when this browser cannot take the samples off the
   *   microphone at all, so the press goes to the browser engine instead.
   */
  const startPulse = useCallback(
    async (mic: MediaStream, key: string): Promise<boolean> => {
      service.current = 'pulse';
      let ctx: AudioContext | null = null;
      let capture: AudioWorkletNode;
      try {
        ctx = new AudioContext();
        await ctx.audioWorklet.addModule('/pcm-capture.js');
        capture = new AudioWorkletNode(ctx, 'pcm-capture', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
        });
      } catch {
        void ctx?.close().catch(() => {});
        wanted.current = false;
        mic.getTracks().forEach((t) => t.stop());
        stream.current = null;
        setRoute(null);
        setAvailable(false);
        return false;
      }
      if (!wanted.current) {
        // Stopped while the worklet loaded; the microphone went with it.
        void ctx.close().catch(() => {});
        return true;
      }
      audio.current = ctx;
      void ctx.resume().catch(() => {});
      ctx.createMediaStreamSource(mic).connect(capture);
      // Pulled by the graph through a silent gain, so every browser runs it.
      const mute = ctx.createGain();
      mute.gain.value = 0;
      capture.connect(mute);
      mute.connect(ctx.destination);

      // The token rides in the address: a browser socket cannot set a header.
      const sock = new WebSocket(`${PULSE_URL}&api_key=${encodeURIComponent(key)}`);
      sock.binaryType = 'arraybuffer';
      socket.current = sock;
      setRoute('direct');
      const live = () => wanted.current && socket.current === sock;

      const voice = newVoice();
      let speaking = true;
      let lastSent = performance.now();
      // What the report says if this session dies (see onclose).
      const began = performance.now();
      let openedAt = 0;
      let heard = 0;
      let sentBytes = 0;
      let other = '';
      const held: ArrayBuffer[] = [];
      const send = (data: ArrayBuffer | string) => {
        if (sock.readyState !== WebSocket.OPEN) return;
        sock.send(data);
        lastSent = performance.now();
        if (typeof data !== 'string') sentBytes += data.byteLength;
      };

      // Every 100ms of audio. It goes up only while somebody is speaking, with
      // the moment before they started kept back so the first syllable is not
      // the price of deciding - and, while the socket opens, the words of
      // somebody who pressed and talked at once.
      capture.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        if (!live()) return;
        const open = sock.readyState === WebSocket.OPEN;
        if (open && speaking) {
          for (const chunk of held.splice(0)) send(chunk);
          send(e.data);
          return;
        }
        held.push(e.data);
        const most = open ? PREROLL_CHUNKS : OPENING_CHUNKS;
        if (held.length > most) held.splice(0, held.length - most);
      };
      stopCapture.current = () => {
        capture.port.onmessage = null;
      };

      const onFrame = (frame: Frame, ms: number) => {
        if (!live()) return;
        const was = speaking;
        speaking = hear(voice, frame, ms);
        // A phrase still open when the talking stops gets a moment of silence,
        // so it is finished now rather than when the next word arrives.
        if (was && !speaking && unfinished.current) send(new ArrayBuffer(TAIL_BYTES));
        if (voice.quiet < QUIET_OFF_MS) return;
        wanted.current = false;
        setIdled(true);
        setListening(false);
        setInterim('');
        teardown();
      };
      void meter(ctx, mic, onFrame)
        .then((stop) => {
          if (!live()) stop();
          else stopMeter.current = stop;
        })
        .catch(() => {});

      sock.onopen = () => {
        openedAt = performance.now();
        if (!live()) return;
        setListening(true);
        setReconnecting(false);
        keepalive.current = setInterval(() => {
          if (!speaking && performance.now() - lastSent > PULSE_IDLE_MS) {
            send(new ArrayBuffer(PULSE_CHUNK_BYTES));
          }
        }, 5000);
      };

      sock.onmessage = (event) => {
        let msg: PulseMessage;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          other = String(event.data).slice(0, 300);
          return;
        }
        if (msg.type && msg.type !== 'transcription') {
          // An error from the service arrives like this, before it closes.
          other = String(event.data).slice(0, 300);
          return;
        }
        heard += 1;
        const said = msg.transcript?.trim() ?? '';

        if (msg.is_final) {
          // Words somebody claimed come off the front. A finished segment can
          // stop short of what was claimed, so the rest of the claim carries
          // into the next one rather than being said twice.
          const fresh = dropWords(said, claimed.current);
          claimed.current = Math.max(0, claimed.current - countWords(said));
          unfinished.current = '';
          setInterim('');
          if (fresh) deliver.current(fresh);
        } else if (said) {
          const tail = dropWords(said, claimed.current);
          unfinished.current = tail;
          setInterim(tail);
        }
      };

      sock.onerror = () => {
        if (live()) setReconnecting(true);
      };

      sock.onclose = (event) => {
        if (socket.current !== sock) return;
        setReconnecting(false);
        setListening(false);
        setInterim('');
        if (!wanted.current) return;
        // The line went while somebody was still talking. FOUND LIVE, 24 Sep:
        // on xorics.com a session died in his browser right after a good
        // token, and nothing here can hold a real microphone to see why. So
        // the numbers go to the server's log - never a word they said - and
        // the press is handed to the browser's own engine, so the person
        // keeps talking instead of reading that the service is unreachable.
        const now = performance.now();
        const report = {
          service: 'pulse',
          code: event.code,
          reason: event.reason.slice(0, 200),
          opened: openedAt > 0,
          openMs: openedAt > 0 ? Math.round(openedAt - began) : null,
          aliveMs: Math.round(now - (openedAt || began)),
          heard,
          sentKb: Math.round(sentBytes / 1024),
          rate: ctx.sampleRate,
          other,
        };
        void authHeaders()
          .then((auth) =>
            fetch('/api/listen', {
              method: 'POST',
              headers: { ...auth, 'Content-Type': 'application/json' },
              body: JSON.stringify({ report }),
              keepalive: true,
            }),
          )
          .catch(() => {});
        wanted.current = false;
        teardown();
        setAvailable(false);
        giveUp.current();
      };

      return true;
    },
    [teardown],
  );

  /**
   * @returns whether it actually got going. False means the caller should fall
   *   through to the browser engine rather than leaving somebody who pressed a
   *   microphone button with nothing happening at all.
   */
  const start = useCallback(async (): Promise<boolean> => {
    if (wanted.current) return true;
    wanted.current = true;
    setFailure(null);
    setReconnecting(false);
    setIdled(false);

    let mic: MediaStream;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      wanted.current = false;
      setFailure('denied');
      // The browser engine would be refused the same microphone, so there is
      // nothing to fall through to. This one is genuinely blocked.
      return true;
    }
    if (!wanted.current) {
      mic.getTracks().forEach((t) => t.stop());
      return true;
    }
    stream.current = mic;

    // The server decides how we reach the service: straight there with a
    // session token, or through its own relay when the credential cannot issue
    // one. A granted bearer token and a minted key also authenticate
    // differently on the socket, so it says which it handed us rather than the
    // client guessing and getting a silent 401.
    let sock: WebSocket;
    try {
      // As the person signed in: a key to listen with is minted only for them
      // (gate.ts). Refused, this falls through to the browser's own engine.
      const res = await fetch('/api/listen', { method: 'POST', headers: await authHeaders() });
      if (!res.ok) throw new Error('no way in');
      const body = (await res.json()) as {
        mode?: 'direct' | 'relay';
        service?: 'pulse';
        key?: string;
        kind?: 'token' | 'bearer';
        url?: string;
      };

      if (body.service === 'pulse' && body.key) return await startPulse(mic, body.key);
      service.current = 'deepgram';
      if (body.mode === 'relay' && body.url) {
        setRoute('relay');
        sock = new WebSocket(body.url);
      } else if (body.key) {
        setRoute('direct');
        sock = new WebSocket(LISTEN_URL, [body.kind ?? 'token', body.key]);
      } else {
        throw new Error('no way in');
      }
    } catch {
      // No key means no model - most often because the configured credential is
      // not allowed to mint one. Hand the microphone back and let the caller
      // use the browser engine, so the person who pressed the button still gets
      // heard, just less well.
      wanted.current = false;
      mic.getTracks().forEach((t) => t.stop());
      stream.current = null;
      setRoute(null);
      setAvailable(false);
      return false;
    }
    if (!wanted.current) {
      mic.getTracks().forEach((t) => t.stop());
      sock.close();
      return true;
    }

    socket.current = sock;

    sock.onopen = () => {
      if (!wanted.current) return;
      setListening(true);
      setReconnecting(false);

      // Opus in a webm container, straight from the browser. No resampling, no
      // worklet, and the service reads it as-is.
      const rec = new MediaRecorder(mic, { mimeType: 'audio/webm;codecs=opus' });
      rec.ondataavailable = (e) => {
        if (e.data.size > 0 && sock.readyState === WebSocket.OPEN) sock.send(e.data);
      };
      rec.start(SLICE_MS);
      recorder.current = rec;

      keepalive.current = setInterval(() => {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(JSON.stringify({ type: 'KeepAlive' }));
        }
      }, KEEPALIVE_MS);

      // Whether anybody is actually speaking, decided here rather than asked of
      // the service - it charges by the minute for that answer, and the
      // browser knows it for free (voice.ts). Audio goes up only while somebody
      // is; 45 seconds with nothing said turns the microphone off. Noise never
      // counts as saying something.
      const voice = newVoice();
      const onFrame = (frame: Frame, ms: number) => {
        if (!wanted.current || socket.current !== sock) return;
        const speaking = hear(voice, frame, ms);
        const rec = recorder.current;
        if (rec) {
          if (speaking && rec.state === 'paused') rec.resume();
          else if (!speaking && rec.state === 'recording') rec.pause();
        }
        if (voice.quiet < QUIET_OFF_MS) return;
        wanted.current = false;
        setIdled(true);
        setListening(false);
        setInterim('');
        teardown();
      };
      try {
        const ctx = new AudioContext();
        audio.current = ctx;
        void ctx.resume().catch(() => {});
        void meter(ctx, mic, onFrame)
          .then((stop) => {
            // Torn down while the meter was loading: stop it here, not never.
            if (!wanted.current || socket.current !== sock) stop();
            else stopMeter.current = stop;
          })
          .catch(() => {});
      } catch {
        // No AudioContext means nothing decides, so everything goes up, as it
        // always used to. A worse deal for us and no worse for the person.
      }
    };

    sock.onmessage = (event) => {
      let msg: DeepgramMessage;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (msg.type && msg.type !== 'Results') return;

      const alt = msg.channel?.alternatives?.[0];
      const said = alt?.transcript?.trim() ?? '';

      if (msg.is_final) {
        // A finished segment covers the same audio its unfinished versions
        // did, from the start - so words somebody claimed come off its front,
        // and after it the next segment starts from nothing.
        const fresh = dropWords(said, claimed.current);
        claimed.current = 0;
        unfinished.current = '';
        setInterim('');
        if (!said) return;
        if (typeof alt?.confidence === 'number') setConfidence(alt.confidence);
        if (fresh) deliver.current(fresh);
      } else if (said) {
        const tail = dropWords(said, claimed.current);
        unfinished.current = tail;
        setInterim(tail);
      }
    };

    sock.onerror = () => {
      if (wanted.current) setReconnecting(true);
    };

    sock.onclose = () => {
      if (!wanted.current) {
        setListening(false);
        setInterim('');
        return;
      }
      // The socket went away while somebody is still talking. Say so and stop
      // cleanly rather than looking alive with a dead line.
      setReconnecting(false);
      setListening(false);
      setInterim('');
      setFailure('network');
      wanted.current = false;
      teardown();
    };

    // The socket is opening. Whether it succeeds is reported through the state
    // above; what matters to the caller is that the model path took the press
    // and there is no need to fall back to the browser engine.
    return true;
  }, [teardown, startPulse]);

  const stop = useCallback(() => {
    // Words still being heard when the microphone goes off are kept. The
    // service would have finished them a moment later, and turning the
    // microphone off is not taking them back.
    const words = wanted.current ? unfinished.current.trim() : '';
    wanted.current = false;
    setListening(false);
    setReconnecting(false);
    setIdled(false);
    setInterim('');
    teardown();
    if (words) deliver.current(words);
  }, [teardown]);

  useEffect(() => () => teardown(), [teardown]);

  /**
   * Hand over the unfinished words now. See `claim` in speech.ts.
   *
   * And ask the service to finish the segment at once (`Finalize`), so the
   * finished phrase that comes back lines up with what was claimed rather than
   * arriving seconds later in a revised form that no longer matches.
   */
  const claim = useCallback(() => {
    const words = unfinished.current.trim();
    if (!wanted.current || !words) return '';
    claimed.current += countWords(words);
    unfinished.current = '';
    setInterim('');
    const sock = socket.current;
    // Pulse has no such message; its claimed words carry (see onmessage there).
    if (sock && sock.readyState === WebSocket.OPEN && service.current === 'deepgram') {
      try {
        sock.send(JSON.stringify({ type: 'Finalize' }));
      } catch {
        // The segment finishes on its own a moment later; nothing is lost.
      }
    }
    return words;
  }, []);

  return {
    available,
    listening,
    reconnecting,
    idled,
    route,
    interim,
    confidence,
    blocked: failure,
    start,
    stop,
    claim,
  };
}

/* ---- picking one ------------------------------------------------------- */

/**
 * OFF SINCE 24 SEP, EVENING - HIS CALL, WHILE RECORDING THE PRODUCT DEMO. On
 * xorics.com the Pulse line kept dropping ("the service is dropped and
 * unreachable") with the cause still unknown, so every microphone uses the
 * browser's own engine (Chrome's) until it is found. Everything else here -
 * Pulse, Deepgram, the failure report - is left in place; set this back to
 * true to bring them back. Temporary, and it matters: Chrome's engine is the
 * weak one on technical words.
 */
const MODEL_SPEECH: boolean = false;

export function useListen(onPhrase: (phrase: string) => void): Listening {
  // When the model's line dies mid-session, the browser's own engine takes
  // the microphone over rather than leaving somebody at a dead end.
  const fallTo = useRef<() => void>(() => {});
  const model = useModel(onPhrase, () => fallTo.current());
  const browser = useSpeech(onPhrase);
  useEffect(() => {
    fallTo.current = () => browser.start();
  });

  // Hooks cannot be called conditionally, so both exist and neither does
  // anything until started. Only one is ever started.
  const useModelEngine = MODEL_SPEECH && model.available === true;

  const engine: Engine = useModelEngine ? 'model' : browser.supported ? 'browser' : 'none';

  const start = useCallback(() => {
    if (!useModelEngine) {
      browser.start();
      return;
    }
    // If the model cannot be reached - most often a credential that is not
    // allowed to mint a session key - the press must not vanish. Fall through
    // to the browser engine so somebody who pressed a microphone gets heard,
    // just less well, and the header changes to say which one they got.
    void model.start().then((began) => {
      if (!began) browser.start();
    });
  }, [useModelEngine, model, browser]);

  const stop = useCallback(() => {
    model.stop();
    browser.stop();
  }, [model, browser]);

  const active = useModelEngine ? model : browser;

  return {
    engine,
    route: useModelEngine ? model.route : null,
    supported: engine !== 'none',
    listening: active.listening,
    reconnecting: active.reconnecting,
    idled: active.idled,
    interim: active.interim,
    confidence: active.confidence,
    blocked: active.blocked,
    start,
    stop,
    claim: active.claim,
  };
}
