'use client';

/**
 * The one surface, and the rule that governs it.
 *
 * ONE SURFACE, ALWAYS EDITABLE. Speaking and writing are not two modes in this
 * product. Recognition drops finished phrases into the same text somebody can
 * reach into at any moment, so a mangled word gets fixed mid-sentence without
 * stopping the microphone. Anything else means choosing between being heard and
 * being understood correctly, and this is a product about being understood
 * correctly.
 *
 * It lives here rather than inside `/speak` because there is now more than one
 * screen where somebody talks - intake, and the twenty seconds after a room -
 * and the caret rule is the kind of thing that silently grows a second, subtly
 * different implementation. It already cost one real bug (the cursor being
 * dragged backwards every time a phrase landed) and the fix is only worth
 * having if there is exactly one copy of it.
 *
 * A textarea cannot colour one word differently from the next, so the field is
 * transparent and sits on top of a mirror rendering the same text, weighed. The
 * two share every metric through `.t-speech` plus whatever `fit()` returns, or
 * the caret drifts off the letters.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { caretAfter } from '@/lib/caret';
import { joinHeard } from '@/lib/heard';
import { useListen, type Listening } from '@/lib/listen';
import { DICTATION_CUT_AFTER_MS } from '@/lib/phrases';
import { weigh, type Token, type Weight } from '@/lib/reading';

/**
 * THE FLOOR CAME UP, 23 OCTOBER. Words weighed `drop` were #3e3c40 on a
 * near-black ground and `soft` barely lighter - so most of what somebody said
 * could not be read back, and the words still being heard were the same grey
 * as words already settled. His verdict on the microphone: "confusing". Every
 * word heard is now readable; the weight still lifts what matters; and the
 * one thing in faint grey is a word not heard in full yet (`LIVE_COLOR`).
 */
export const WEIGHT_COLOR: Record<Weight, string> = {
  drop: 'var(--on-ink-label)',
  soft: 'var(--on-ink-read)',
  kept: 'var(--on-ink)',
  key: 'var(--accent)',
};

/** Words still being heard: faint, and they brighten as they settle. */
export const LIVE_COLOR = 'var(--on-ink-faint)';

/**
 * The type ramp moved to `@/lib/fitting` so a screen with no microphone on it
 * can set somebody's words without importing the speech engine. Re-exported
 * here because four screens already reach for it through this component and
 * there was no reason to touch them.
 */
export { fit, fitBeside } from '@/lib/fitting';

export type Saying = {
  /** What is in the field right now: their edits, or whatever it started with. */
  text: string;
  /** A direct edit. Typing, clearing, applying a repair. */
  set: (next: string) => void;
  /** Seconds of microphone time on this screen, plus anything carried in. */
  seconds: number;
  speech: Listening;
  /** Both layers, plus the scroller that keeps the newest words in view. */
  field: React.RefObject<HTMLTextAreaElement | null>;
  scroller: React.RefObject<HTMLDivElement | null>;
  noteCaret: (at: number) => void;
  notePinned: (pinned: boolean) => void;
  /** Make the words still being heard into text, because somebody touched them. */
  claimUnfinished: () => void;
  /** Put the cursor in the field. Starting the microphone should land you in it. */
  focus: () => void;
  /** The settled text plus whatever the engine has not finished deciding on. */
  tokens: Token[];
  /** Stop the microphone and start again from nothing. */
  clear: () => void;
};

/**
 * Everything that has to be true for the surface to behave.
 *
 * `initial` is what is already there when the screen opens - the sentence
 * somebody came back with after refusing a reading, for instance. It stays
 * reactive: null in `edited` means "they have not touched it", so what is on
 * screen is still whatever arrived, and nothing has to be written into state
 * from an effect (which is a build error under the React 19 rules anyway).
 */
/** Somebody dictating: a phrase ends at a longer pause, and the live words show it meanwhile. */
const DICTATION = { cutAfterMs: DICTATION_CUT_AFTER_MS };

export function useSaying(initial = '', carriedSeconds = 0): Saying {
  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? initial;

  const [ticks, setTicks] = useState(0);
  const seconds = ticks + carriedSeconds;

  const field = useRef<HTMLTextAreaElement | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);

  /**
   * Where the caret is RIGHT NOW, kept current on every selection change.
   *
   * This used to be a snapshot taken at the moment a phrase arrived, and that
   * was a real bug: between the phrase arriving and React committing it,
   * somebody typing in the middle of their sentence had already moved on, and
   * the caret was then forced back to where it had been. Every finished phrase
   * dragged them backwards a few characters, which reads exactly as the cursor
   * getting stuck in the middle of the text.
   */
  const caretAt = useRef(0);
  /** Whether the view is scrolled to the bottom. A different question entirely. */
  const viewPinned = useRef(true);
  /** The last text committed, so a phrase landing can be told from an edit. */
  const lastText = useRef('');

  // Read inside the phrase updater, which must not close over a stale value and
  // must not re-create itself every keystroke. Assigned in an effect, never
  // during render.
  const initialRef = useRef('');
  useEffect(() => {
    initialRef.current = initial;
  }, [initial]);

  /**
   * A finished phrase arrives. It goes on the end - but the caret does not
   * follow unless it was already there, because the person may be halfway
   * through fixing "going chains" into "coin change" while they keep talking.
   */
  const takePhrase = useCallback((phrase: string) => {
    setEdited((prev) => {
      const base = prev ?? initialRef.current;
      // Joined the way it was said: a sentence paused over mid-way stays one
      // sentence (heard.ts).
      return joinHeard(base, phrase);
    });
  }, []);

  const speech = useListen(takePhrase, DICTATION);

  /**
   * THE CURSOR WENT TO THE WRONG WORD, and this is why. His report, 10
   * September: he tapped a word, the cursor would not go there, and the words
   * kept moving on. Reproduced with a faked speech socket and a real click:
   * tapping "chains" while it was still being heard put the caret inside
   * "doing", on the line above - because unfinished words are drawn in the
   * mirror but are not in the field, so there was nothing under the finger to
   * put a caret in. Tapping a finished word always worked. And the words
   * somebody taps are the unfinished ones, because that is where a mis-hear
   * shows up first.
   *
   * So touching the surface settles them. This runs on pointer-down, and React
   * commits it before the browser places the caret for that same press - so the
   * word under the finger is real text by the time the caret goes looking for
   * it. The engine is told they were taken and does not send them again.
   */
  const claimWords = speech.claim;
  const claimUnfinished = useCallback(() => {
    const words = claimWords();
    if (words) takePhrase(words);
  }, [claimWords, takePhrase]);

  // The caret, from the browser's own event, on top of the three the field
  // listens to. It catches every way a caret moves - including a phone's
  // keyboard moving it, which reports late or not at all through click and
  // keyup - and it reads the live position rather than a remembered one.
  useEffect(() => {
    const note = () => {
      const el = field.current;
      if (el && document.activeElement === el) caretAt.current = el.selectionStart;
    };
    document.addEventListener('selectionchange', note);
    return () => document.removeEventListener('selectionchange', note);
  }, []);

  // Putting the caret back after the value lands, not during, so the browser
  // does not get a chance to paint it in the wrong place first.
  useLayoutEffect(() => {
    const el = field.current;
    const before = lastText.current;
    lastText.current = text;

    // The rule lives in caret.ts, where it can be tested - the microphone
    // cannot be driven from this machine, so the decision is proved separately
    // from the wiring.
    const at = caretAfter(before, text, caretAt.current);
    if (el && at !== null && document.activeElement === el) {
      el.setSelectionRange(at, at);
      caretAt.current = at;
    }

    // Keep the newest words in view while dictation runs on - but never yank
    // the view away from somebody who has scrolled back to fix a word.
    if (viewPinned.current && scroller.current) {
      scroller.current.scrollTop = scroller.current.scrollHeight;
    }
  }, [text, speech.interim]);

  useEffect(() => {
    if (!speech.listening) return;
    const id = setInterval(() => setTicks((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [speech.listening]);

  // The weighing stays local and instant. It runs on every keystroke and every
  // half-heard phrase, it is the visual rhythm rather than a claim about
  // anybody, and a network call per character is not a thing that can exist.
  // Only the settled words are weighed. Weighing them with the live words
  // after them drew the gap between the two twice ("cases. … …").
  const tokens = useMemo(() => weigh(text), [text]);

  const stop = speech.stop;
  const clear = useCallback(() => {
    stop();
    setEdited('');
    setTicks(0);
  }, [stop]);

  const focus = useCallback(() => {
    field.current?.focus();
  }, []);

  return {
    text,
    set: setEdited,
    seconds,
    speech,
    field,
    scroller,
    noteCaret: (at) => {
      caretAt.current = at;
    },
    notePinned: (pinned) => {
      viewPinned.current = pinned;
    },
    claimUnfinished,
    focus,
    tokens,
    clear,
  };
}

/**
 * The surface itself.
 *
 * Interim words live in the mirror only. They are not yours to edit until the
 * engine has finished deciding what they were.
 */
export function Surface({
  saying,
  marked,
  label,
  placeholder,
  maxHeight,
  minHeight,
  type,
}: {
  saying: Saying;
  /** Lowercased words we would not send to a stranger, so they can be seen. */
  marked?: Set<string>;
  /** What the field is called, for anybody not looking at the screen. */
  label: string;
  /** Two lines: before the microphone is on, and while it is listening. */
  placeholder: [string, string];
  /** Past this the surface scrolls rather than pushing the footer off the page. */
  maxHeight: string;
  /** At least this tall, so the whole of an empty surface takes a tap. Three lines if not given. */
  minHeight?: string;
  /** How the two layers are set. Both get exactly this object, or the caret drifts. */
  type: React.CSSProperties;
}) {
  const { text, tokens, speech, field, scroller } = saying;
  const flagged = marked ?? EMPTY_MARKS;

  // The mirror renders the settled words, weighed, then the live ones after
  // them, so the box does not jump when a phrase lands.
  const settled = tokens;
  const gap = text && !/\s$/.test(text) ? ' ' : '';

  const noteCaret = (el: HTMLTextAreaElement) => saying.noteCaret(el.selectionStart);
  // Words scrolled up out of view: the top edge fades, instead of a scrollbar
  // sliding beside the words as they arrive (his note, 23 Oct).
  const [above, setAbove] = useState(false);

  return (
    <div
      ref={scroller}
      className="speech-scroll overflow-y-auto"
      data-above={above}
      style={{ maxHeight }}
      onScroll={(e) => {
        // Somebody who has scrolled up is reading or fixing something, and the
        // view must not be dragged back down under them by the next phrase.
        const el = e.currentTarget;
        const bottom = el.scrollHeight - el.clientHeight - el.scrollTop;
        saying.notePinned(bottom < 24);
        setAbove(el.scrollTop > 4);
      }}
    >
      <div className="relative">
        <div
          aria-hidden
          className="t-speech speech-mirror"
          style={{ ...type, minHeight: minHeight ?? `${3 * Number(type.lineHeight ?? 1.34)}em` }}
        >
          {text.length === 0 && speech.interim.length === 0 && (
            <span style={{ color: 'var(--on-ink-drop)' }}>
              {speech.listening ? placeholder[1] : placeholder[0]}
            </span>
          )}

          {settled.map((token, i) =>
            token.gap ? (
              // Spaces and punctuation: a full stop has to be readable too.
              <span key={i} style={{ color: WEIGHT_COLOR.drop }}>
                {token.text}
              </span>
            ) : flagged.has(token.text.toLowerCase()) ? (
              // Not hidden and not softened. It is shown, underlined, exactly as
              // it was heard, because the only way to correct a mis-hear is to
              // be able to see it.
              <span
                key={i}
                className="weigh"
                style={{
                  color: 'var(--accent)',
                  textDecoration: 'underline',
                  textDecorationThickness: '1px',
                  textUnderlineOffset: '5px',
                }}
              >
                {token.text}
              </span>
            ) : (
              <span key={i} className="weigh" style={{ color: WEIGHT_COLOR[token.weight] }}>
                {token.text}
              </span>
            ),
          )}

          {speech.interim && (
            <span style={{ color: LIVE_COLOR }}>
              {gap}
              {speech.interim}
            </span>
          )}

          {/* Keeps the last line's height when the text ends on a newline. */}
          {'​'}
        </div>

        <textarea
          ref={field}
          value={text}
          // Before the browser places the caret for this press. See
          // `claimUnfinished`: the word under the finger has to be text first.
          onPointerDown={saying.claimUnfinished}
          onChange={(e) => {
            saying.set(e.target.value);
            noteCaret(e.currentTarget);
          }}
          onKeyUp={(e) => noteCaret(e.currentTarget)}
          onClick={(e) => noteCaret(e.currentTarget)}
          // Catches arrow keys, dragging and select-all, which the other two miss.
          onSelect={(e) => noteCaret(e.currentTarget)}
          spellCheck={false}
          aria-label={label}
          className="t-speech speech-input absolute inset-0 h-full w-full resize-none overflow-hidden outline-none"
          style={type}
        />
      </div>
    </div>
  );
}

const EMPTY_MARKS: Set<string> = new Set();

/**
 * What the microphone is doing, when it is worth saying.
 *
 * Every one of these is a real state that occurs constantly on the machines
 * this product is for - a college machine that refuses the microphone, a
 * connection that drops the speech service mid-sentence, an engine that is
 * genuinely poor at Indian English. None of them is a wall and none of them
 * reads like one.
 *
 * Stopping for silence is the one that had to be written most carefully. It is
 * not a failure and it must not read like one: it is the meter being switched
 * off in an empty room. Any copy implying somebody has said enough is a bug -
 * the more they say, the more there is to read.
 */
export function micLine(speech: Listening): { text: string; tone: 'quiet' | 'label' | 'warn' } {
  const { blocked, reconnecting, confidence, stopped, listening, missed } = speech;
  // Turned itself off (lib/phrases.ts says when). Never "you've said enough":
  // each one says what happened and that one tap goes on.
  if (stopped === 'quiet') return { text: 'NOTHING SAID FOR A WHILE, SO THE MIC TURNED OFF. TAP IT TO GO ON.', tone: 'label' };
  if (stopped === 'away') return { text: 'YOU LEFT THIS TAB, SO THE MIC TURNED OFF. TAP IT TO GO ON.', tone: 'label' };
  if (stopped === 'long') return { text: 'THE MIC PAUSES AFTER TWO MINUTES OF TALKING. TAP IT TO KEEP GOING.', tone: 'label' };
  if (stopped === 'noise') return { text: 'WE COULD ONLY HEAR NOISE, SO THE MIC TURNED OFF.', tone: 'label' };
  if (missed) return { text: 'A FEW WORDS DIDN’T COME THROUGH. SAY THAT PART AGAIN.', tone: 'warn' };
  // A dropped service is a thing that is being dealt with, not a wall. It reads
  // in the ordinary label colour, and it says the only thing anybody actually
  // wants to know at that moment.
  if (reconnecting) return { text: 'THE SPEECH SERVICE DROPPED — RECONNECTING.', tone: 'label' };
  if (blocked) {
    const why =
      blocked === 'denied'
        ? 'YOUR BROWSER SAID NO TO THE MICROPHONE.'
        : blocked === 'unsupported'
          ? 'THIS BROWSER CAN’T LISTEN — CHROME AND EDGE CAN.'
          : blocked === 'no-mic'
            ? 'WE CAN’T FIND A MICROPHONE ON THIS MACHINE.'
            : 'THE SPEECH SERVICE IS UNREACHABLE RIGHT NOW.';
    return { text: `${why} YOU CAN TYPE INSTEAD.`, tone: 'warn' };
  }
  if (confidence > 0 && confidence < 0.6) return { text: 'WE ARE ONLY HALF CATCHING THAT.', tone: 'warn' };
  return {
    text: listening ? 'TAP ANY WORD TO FIX IT, EVEN WHILE YOU TALK.' : 'ANY WORD CAN BE FIXED, EVEN WHILE YOU TALK.',
    tone: 'quiet',
  };
}

const TONE = { quiet: 'var(--on-ink-faint)', label: 'var(--on-ink-label)', warn: 'var(--accent)' } as const;

/** The line, under a surface that is not in a `Stage` yet. */
export function MicNotes({ speech }: { speech: Listening }) {
  const { text, tone } = micLine(speech);
  return (
    <p className="t-label mt-10 max-w-[66ch]" style={{ color: TONE[tone] }}>
      {text}
    </p>
  );
}

/**
 * The speaking stage - the one frame every screen where somebody talks puts
 * their words in (24 September). His note was about "basic UI manners": the
 * words floated on the black with a label column beside them and a 64px
 * square far below, so nothing said where to talk or that it was listening.
 * The stage says both: its head names what this is and whether the microphone
 * is on (the edge lights while it is), the surface sits inside it, and its foot
 * is the one line about the microphone that `MicNotes` used to print loose.
 */
export function Stage({
  saying,
  label,
  clock,
  marked,
  placeholder,
  maxHeight,
  minHeight,
  type,
  after,
}: {
  saying: Saying;
  /** What is being said: YOUR DOUBT, YOUR ANSWER. */
  label: string;
  /** How long the microphone has been on, when that is worth showing. */
  clock?: string;
  marked?: Set<string>;
  placeholder: [string, string];
  maxHeight: string;
  minHeight?: string;
  type: React.CSSProperties;
  /** Anything that belongs inside the frame under the words: a warning, a repair. */
  after?: React.ReactNode;
}) {
  const { speech } = saying;
  const line = micLine(speech);
  const state = speech.reconnecting
    ? 'RECONNECTING'
    : speech.listening
      ? 'LISTENING'
      : speech.blocked || !speech.supported
        ? 'TYPING'
        : 'MIC PAUSED';
  return (
    <div className="stage" data-live={speech.listening}>
      <div className="stage-head">
        <span style={{ color: 'var(--on-ink)' }}>{label}</span>
        <span className="inline-flex items-center gap-2.5" style={{ color: speech.listening ? 'var(--accent)' : undefined }}>
          <i className={`live-dot${speech.listening ? ' is-on' : ''}`} aria-hidden />
          {state}
          {clock ? `  ${clock}` : ''}
        </span>
      </div>
      <div className="stage-body">
        <Surface
          saying={saying}
          marked={marked}
          label={label.toLowerCase()}
          placeholder={placeholder}
          maxHeight={maxHeight}
          minHeight={minHeight}
          type={type}
        />
        {after}
      </div>
      <div className="stage-foot" style={{ color: TONE[line.tone] }}>
        <span>{line.text}</span>
        {speech.supported && !speech.blocked && (
          <span className="hidden md:inline" style={{ color: 'var(--on-ink-drop)' }}>
            ESC · MIC ON / OFF
          </span>
        )}
      </div>
    </div>
  );
}
