/**
 * Listening.
 *
 * Speaking is the primary input everywhere in this product and typing is the
 * fallback, so this module has one job: turn a microphone into text without
 * ever pretending it did better than it did.
 *
 * It deliberately does NOT own the transcript. Recognition hands finished
 * phrases to the caller and forgets them, because the text belongs to the
 * person, who must be able to reach into the middle of it and fix a mangled
 * word WITHOUT stopping talking. A hook that held the transcript would fight
 * the editor for it every time a phrase settled.
 *
 * Three things here are load-bearing and easy to lose:
 *
 * 1. `lang = 'en-IN'`. The audience is Indian students. The default locale
 *    mangles Indian English badly enough that the understanding screen shows
 *    nonsense, which is the single worst first impression this product could
 *    make. This one line is a real accuracy difference, not a nicety.
 *
 * 2. Chrome stops the recogniser on its own after a pause, even with
 *    `continuous = true`. If we do not restart it, the user is still talking
 *    into a microphone that stopped listening thirty seconds ago and nothing
 *    on screen says so. We restart, and the caller keeps everything already
 *    said.
 *
 * 3. The service drops. Chrome's recogniser is a network service and it falls
 *    over mid-sentence on ordinary connections. That is not a terminal state
 *    and must never be presented as one: we reconnect with a backoff, the text
 *    already said is untouched because this module does not own it, and the
 *    screen says "reconnecting" rather than putting up a wall.
 *
 * 4. Confidence is reported, not hidden. When the engine says it is unsure we
 *    say so and point at the editor, rather than publishing a guess under
 *    somebody's name.
 *
 * Support is Chrome and Edge. Firefox and Safari have no usable implementation
 * at the time of writing, so `supported` is false there and the caller is
 * expected to show the typed route as an equal, not as a consolation.
 */

'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { countWords, dropWords } from './caret';

/* The Web Speech API is not in TypeScript's DOM lib. These are the parts we
   actually touch, declared narrowly rather than pulling in a package. */

type SpeechAlt = { transcript: string; confidence: number };
type SpeechResult = { isFinal: boolean; length: number; 0: SpeechAlt };
type SpeechResultList = { length: number; [i: number]: SpeechResult };
type SpeechEvent = { resultIndex: number; results: SpeechResultList };
type SpeechErrorEvent = { error: string };

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
};

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Why we are not listening, when we are not. */
export type SpeechBlock =
  | 'unsupported' // this browser has no speech engine
  | 'denied' // the person or the machine said no to the microphone
  | 'no-mic' // nothing to listen with
  | 'network' // the engine could not reach its service
  | null;

export type SpeechState = {
  supported: boolean;
  listening: boolean;
  /** The service dropped and we are climbing back. Not an error to the user. */
  reconnecting: boolean;
  /** We stopped because the room went quiet, not because anything went wrong. */
  idled: boolean;
  /** Words still being decided. Shown as unsettled, and never editable yet. */
  interim: string;
  /** 0-1, from the engine. Low means point at the editor rather than guess. */
  confidence: number;
  blocked: SpeechBlock;
  start: () => void;
  stop: () => void;
  /**
   * Hand over the words still being decided, now, as finished text.
   *
   * Called the moment somebody touches the surface. Unfinished words are
   * drawn but are not in the field, so a tap on one landed the caret on some
   * other word entirely - his report, 10 September, and the words people tap
   * are exactly those, because a mis-hear shows up there first. What is handed
   * over is not sent again: the engine keeps count and takes those words off
   * whatever it sends next.
   */
  claim: () => string;
};

/* Whether this browser has a speech engine is a fact about the environment, not
   application state, so it is read rather than stored. Going through
   useSyncExternalStore keeps the server render ("no engine") honest and lets the
   client correct it on hydration, instead of setting state inside an effect and
   causing a cascading render. */
const NEVER_CHANGES = () => () => {};
const hasEngineNow = () => recognitionCtor() !== null;
const hasEngineOnServer = () => false;

/** After this many drops in a row the service is genuinely gone, not blinking. */
const MAX_DROPS = 6;

/**
 * How many stretches of silence before we stop listening.
 *
 * Chrome reports `no-speech` after roughly eight seconds of nothing, so two in
 * a row is the better part of twenty seconds - long enough to think through a
 * hard step out loud, short enough that a microphone is never left running in
 * an empty room. Any result at all resets the count.
 *
 * This is not about cost here; the browser engine is free. It is that a live
 * microphone nobody is talking into is a lie about what the screen is doing.
 */
const QUIET_LIMIT = 2;

/**
 * @param onPhrase called with each finished phrase, exactly once. The caller
 *   decides where it lands in the text, which is what makes it possible to be
 *   typing in the middle of a sentence while still being listened to.
 */
export function useSpeech(onPhrase: (phrase: string) => void): SpeechState {
  const supported = useSyncExternalStore(NEVER_CHANGES, hasEngineNow, hasEngineOnServer);

  const [listening, setListening] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [idled, setIdled] = useState(false);
  const [interim, setInterim] = useState('');
  const [confidence, setConfidence] = useState(1);
  const [failure, setFailure] = useState<SpeechBlock>(null);

  // A missing engine is not a failure that happened, it is a fact that was
  // always true, so it is derived rather than recorded.
  const blocked: SpeechBlock = failure ?? (supported ? null : 'unsupported');

  const recognition = useRef<Recognition | null>(null);
  // Whether the user still wants to be heard. Chrome ends the session on its
  // own; this is how we tell "they pressed stop" from "the browser gave up".
  const wanted = useRef(false);
  // Consecutive drops. Reset by any successful result, because one phrase
  // getting through means the service is back.
  const drops = useRef(0);
  // Consecutive stretches of silence, reset by anything actually heard.
  const quiet = useRef(0);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The unfinished words as they stand, for `claim`, and how many words of the
  // current utterance have already been claimed. Written in event handlers only.
  const unfinished = useRef('');
  const claimed = useRef(0);
  // Held in a ref so a caller that re-renders on every keystroke - which this
  // one does, because the text is editable while listening - does not tear the
  // recogniser down and rebuild it mid-sentence.
  const deliver = useRef(onPhrase);
  // Written after commit, not during render: a ref is not a render-time value.
  useEffect(() => {
    deliver.current = onPhrase;
  });

  useEffect(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let settled = '';
      let pending = '';
      let lowest = 1;

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alt = result[0];
        if (result.isFinal) {
          settled += alt.transcript;
          // Interim results report confidence 0 in Chrome, so only final
          // results are allowed to move the number.
          if (alt.confidence > 0) lowest = Math.min(lowest, alt.confidence);
        } else {
          pending += alt.transcript;
        }
      }

      // Words already claimed come off the front: first out of what has just
      // finished, then out of what is still pending. Once nothing is pending
      // the utterance is over and the count starts again.
      const fresh = dropWords(settled, claimed.current);
      const left = Math.max(0, claimed.current - countWords(settled));
      const tail = dropWords(pending, left);
      claimed.current = pending.trim() ? left : 0;

      if (settled.trim()) {
        // Something got through, so whatever went wrong before is over - and
        // somebody is plainly still here, so the silence count starts again.
        drops.current = 0;
        quiet.current = 0;
        setFailure(null);
        setReconnecting(false);
        setConfidence(lowest);
        if (fresh) deliver.current(fresh);
      }
      unfinished.current = tail;
      setInterim(tail);
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        wanted.current = false;
        setFailure('denied');
        setListening(false);
      } else if (event.error === 'audio-capture') {
        wanted.current = false;
        setFailure('no-mic');
        setListening(false);
      } else if (event.error === 'network') {
        // The service went away. onend will climb back; all this does is
        // record that it happened so the backoff lengthens.
        drops.current += 1;
        setFailure('network');
      }
      if (event.error === 'no-speech') {
        // Ordinary on its own - somebody paused to think. Several in a row is
        // an empty room, and onend decides which of the two this was.
        quiet.current += 1;
      }
      // 'aborted' is ordinary too: we stopped it ourselves.
    };

    rec.onend = () => {
      // Chrome ends the session after every pause, which ends the utterance.
      unfinished.current = '';
      claimed.current = 0;
      if (!wanted.current) {
        setListening(false);
        setReconnecting(false);
        setInterim('');
        return;
      }

      if (quiet.current >= QUIET_LIMIT) {
        // Nothing heard for a long stretch. Stop, rather than leave a
        // microphone open on an empty room and a screen claiming to listen.
        wanted.current = false;
        setIdled(true);
        setListening(false);
        setReconnecting(false);
        setInterim('');
        return;
      }

      // Chrome ends the session after every pause, and again whenever its
      // service drops. Both look identical here; the difference is how long to
      // wait before trying again. Hammering a dead service just gets refused.
      if (drops.current > MAX_DROPS) {
        wanted.current = false;
        setListening(false);
        setReconnecting(false);
        setInterim('');
        return;
      }

      const wait = drops.current === 0 ? 0 : Math.min(5000, 400 * 2 ** (drops.current - 1));
      setReconnecting(drops.current > 0);

      retry.current = setTimeout(() => {
        if (!wanted.current) return;
        try {
          rec.start();
        } catch {
          // Already running, which is the harmless case.
        }
      }, wait);
    };

    recognition.current = rec;

    return () => {
      wanted.current = false;
      if (retry.current) clearTimeout(retry.current);
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Already gone.
      }
      recognition.current = null;
    };
  }, []);

  const start = useCallback(() => {
    const rec = recognition.current;
    if (!rec) return;
    setFailure(null);
    setReconnecting(false);
    setIdled(false);
    drops.current = 0;
    quiet.current = 0;
    wanted.current = true;
    try {
      rec.start();
    } catch {
      // start() throws if it is already running, which is harmless.
    }
    setListening(true);
  }, []);

  const stop = useCallback(() => {
    const rec = recognition.current;
    wanted.current = false;
    if (retry.current) clearTimeout(retry.current);
    setListening(false);
    setReconnecting(false);
    setIdled(false);
    setInterim('');
    unfinished.current = '';
    claimed.current = 0;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      // Already stopped.
    }
  }, []);

  const claim = useCallback(() => {
    const words = unfinished.current.trim();
    if (!wanted.current || !words) return '';
    claimed.current += countWords(words);
    unfinished.current = '';
    setInterim('');
    return words;
  }, []);

  return { supported, listening, reconnecting, idled, interim, confidence, blocked, start, stop, claim };
}
