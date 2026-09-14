'use client';

/**
 * Asking the model what somebody said.
 *
 * The browser never holds the credential - it posts the transcript to
 * `/api/read` and that talks to the model. Unlike audio, there is no version of
 * this where the words do not leave: understanding them is the whole point, and
 * a heuristic that ran locally is exactly what we just threw out for being
 * unable to understand anything. So the honest thing is not to hide it. Every
 * screen that uses this says, in words, that what you say goes to a model to be
 * read, and that nothing said inside a room ever does.
 *
 * The word list in `reading.ts` stays as the floor. It is bad, but it is
 * instant, free and always there, so it is what you see before the real reading
 * lands and what you keep if the model is unreachable. The screen always says
 * which of the two read you.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { notice, wordCount, type Notice } from '@/lib/reading';
import { cleanAsks } from '@/lib/asks';
import { ENOUGH_WORDS, type Step } from '@/lib/debrief';
import { INTRO_AT_LEAST, type Line, type Part } from '@/lib/intro';
import { cleanFiling, cleanStart, NO_START, type Filing, type Start } from '@/lib/filing';

export type Source = 'model' | 'words';

export type Reading = {
  notices: Notice[];
  /** Each separate thing they are asking, as a title. Empty until a model has read it. */
  asks: string[];
  /**
   * How the model filed it for the engine - where it lives, how hard the problem
   * is, what kind of stuck. NEVER SHOWN to anybody: it goes with the post to a
   * table no browser can read. Null until a model has read it, and whenever
   * only the word list did.
   */
  file: Filing | null;
  /**
   * Whether a model read it, or the word list stood in. Which model is
   * deliberately not carried: it changes between one read and the next as keys
   * run out, and it is not the person's problem.
   */
  source: Source;
  /** A request is out. The paper turn waits on this; the margin does not. */
  reading: boolean;
  /** True once anything real has come back, so a screen can hold its statement. */
  settled: boolean;
  /**
   * The read did not come back at all - offline, a dead route, or slower than
   * we are willing to make somebody sit.
   *
   * THIS IS NOT THE SAME AS COMING BACK WITH NOTHING, and conflating the two is
   * what made this screen say "We have not got the line yet." while the request
   * was still in the air. That sentence is a finding about a person. It must
   * only ever be said when a model actually read them and found nothing - never
   * because our own network was slow.
   */
  failed: boolean;
  /** Try the read again. The screen offers this rather than a dead end. */
  again: () => void;
};

/**
 * How long somebody is made to sit before we admit it is not coming.
 *
 * Measured, not guessed: reads on this project come back in 4-9 seconds, and
 * every key being rested or rate-limited pushes it further. So the ceiling is
 * generous - cutting a read off at five seconds would throw away answers that
 * were about to arrive - but it is a ceiling, because before this there was
 * none at all and a dropped request left the screen reading for ever.
 */
export const GIVE_UP_MS = 30_000;

/** One silent retry before anybody is told. Most failures here are transient. */
export const TRIES = 2;

/** Matches the route. Below this there is nothing to read and we do not try. */
const TOO_SHORT = 4;

type Answer = { for: string; notices: Notice[]; asks: string[]; file: Filing | null; source: Source };

/**
 * `quiet` is how long the text must stop changing before we spend a call.
 * Zero is right for a screen that has already been handed a finished sentence;
 * about a second is right for a margin that fills in while somebody is still
 * talking, where every keystroke would otherwise be a request.
 */
export function useReading(transcript: string, refused: string[], quiet = 900): Reading {
  const text = transcript.trim();
  const enough = wordCount(text) >= TOO_SHORT;

  const [answer, setAnswer] = useState<Answer | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Bumped by `again()`, which is the only way a failed read is retried. */
  const [asked, setAsked] = useState(0);

  const again = useCallback(() => {
    setFailed(false);
    setAsked((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enough) return;

    let dropped = false;

    const run = async () => {
      setInFlight(true);
      for (let attempt = 1; attempt <= TRIES && !dropped; attempt += 1) {
        // A deadline, so a request that never comes back cannot leave somebody
        // reading for ever. AbortController rather than a racing timer: the
        // socket actually closes, instead of being abandoned and still costing.
        const stop = new AbortController();
        const deadline = setTimeout(() => stop.abort(), GIVE_UP_MS);
        try {
          const r = await fetch('/api/read', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ transcript: text, refused }),
            signal: stop.signal,
          });
          if (!r.ok) throw new Error(String(r.status));
          const data = (await r.json()) as {
            notices?: Notice[];
            asks?: unknown;
            file?: unknown;
            source?: Source;
          };
          if (dropped) return;
          const model = data.source === 'model';
          setAnswer({
            for: text,
            notices: Array.isArray(data.notices) ? data.notices : [],
            asks: cleanAsks(data.asks),
            // Only a model files anything. The word list cannot tell dp from graphs.
            file: model ? cleanFiling(data.file) : null,
            source: model ? 'model' : 'words',
          });
          setFailed(false);
          setInFlight(false);
          return;
        } catch {
          // Transient far more often than not, so the first failure is nobody's
          // business but ours.
        } finally {
          clearTimeout(deadline);
        }
      }

      if (dropped) return;
      // Out of tries. SAY SO, rather than leaving `settled` false for ever and
      // letting the screen sit on a state that will never end.
      setFailed(true);
      setInFlight(false);
    };

    const timer = setTimeout(() => void run(), quiet);

    return () => {
      dropped = true;
      clearTimeout(timer);
    };
  }, [text, refused, quiet, enough, asked]);

  // The instant, free, bad reading. It is what somebody sees for the first
  // second and what they keep if the model never answers.
  const local = useMemo(() => (enough ? notice(text, refused) : []), [text, refused, enough]);

  return {
    notices: answer ? answer.notices : local,
    asks: answer ? answer.asks : [],
    file: answer ? answer.file : null,
    source: answer ? answer.source : 'words',
    // Still out of date while they carry on talking past the last answer.
    reading: inFlight || (enough && answer !== null && answer.for !== text),
    // Too few words is settled, not pending. There is nothing to send and we
    // never send it, so waiting on a read that will not happen left the screen
    // reading for ever on anybody who wrote three words.
    settled: !enough || answer !== null,
    failed,
    again,
  };
}

/* ---- the second reading: after a room ----------------------------------- */

export type Debrief = {
  notices: Notice[];
  step: Step | null;
  /**
   * What they said about the person they sat with, shown to THEM first with a
   * way to drop any of it. Nothing here has gone anywhere yet.
   */
  aboutThem: Notice[];
  /**
   * 'none' means nothing read it. Unlike the intake there is no word list to
   * fall back to - `reading.ts` cannot possibly know what changed in somebody's
   * head in the last half hour, and a canned line pretending to is exactly what
   * got the first version of the understanding thrown out. The screen says so.
   */
  source: 'model' | 'none';
  /** A request is out. */
  reading: boolean;
  /** True once anything real has come back. */
  settled: boolean;
  /** It never came back. Same distinction, and the same reason, as the intake. */
  failed: boolean;
  /** Ask again. */
  again: () => void;
};

export type Sitting = {
  /** What they said at intake, so the twenty seconds has a subject. */
  doubt: string;
  /** Their twenty seconds on what happened. */
  said: string;
  minutes: number;
  /** Lines already on their record, so a recurrence comes back in the same words. */
  held: string[];
  /** Steps they have already refused. */
  refused: string[];
};

type Told = {
  for: string;
  notices: Notice[];
  step: Step | null;
  aboutThem: Notice[];
  source: 'model' | 'none';
};

/**
 * Ask what the last half hour was worth.
 *
 * Debounced like the margin rather than fired at once like the paper turn,
 * because the person is still talking when this is on screen - the record panel
 * fills in beside them while they say it. Only `said` re-triggers a read; the
 * record and the intake sentence are context, and a read costs a second nobody
 * asked for when the only thing that changed is context.
 */
export function useDebrief(sitting: Sitting, quiet = 1400): Debrief {
  const said = sitting.said.trim();
  const enough = wordCount(said) >= ENOUGH_WORDS;

  const [answer, setAnswer] = useState<Told | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(0);

  const again = useCallback(() => {
    setFailed(false);
    setAsked((n) => n + 1);
  }, []);

  // Everything except `said` is context. Serialised so that an unchanged record
  // rendered as a new array each render does not spend a call per keystroke.
  const context = JSON.stringify({
    doubt: sitting.doubt,
    minutes: sitting.minutes,
    held: sitting.held,
    refused: sitting.refused,
  });

  useEffect(() => {
    if (!enough) return;

    let dropped = false;

    const run = async () => {
      setInFlight(true);
      for (let attempt = 1; attempt <= TRIES && !dropped; attempt += 1) {
        const stop = new AbortController();
        const deadline = setTimeout(() => stop.abort(), GIVE_UP_MS);
        try {
          const r = await fetch('/api/debrief', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...(JSON.parse(context) as object), said }),
            signal: stop.signal,
          });
          if (!r.ok) throw new Error(String(r.status));
          const data = (await r.json()) as {
            notices?: Notice[];
            step?: Step | null;
            aboutThem?: Notice[];
            source?: string;
          };
          if (dropped) return;
          setAnswer({
            for: said,
            notices: Array.isArray(data.notices) ? data.notices : [],
            step: data.step ?? null,
            aboutThem: Array.isArray(data.aboutThem) ? data.aboutThem : [],
            source: data.source === 'model' ? 'model' : 'none',
          });
          setFailed(false);
          setInFlight(false);
          return;
        } catch {
          // See the intake: one quiet retry before anybody hears about it.
        } finally {
          clearTimeout(deadline);
        }
      }

      if (dropped) return;
      setFailed(true);
      setInFlight(false);
    };

    const timer = setTimeout(() => void run(), quiet);

    return () => {
      dropped = true;
      clearTimeout(timer);
    };
  }, [said, context, quiet, enough, asked]);

  return {
    notices: answer ? answer.notices : [],
    step: answer ? answer.step : null,
    aboutThem: answer ? answer.aboutThem : [],
    source: answer ? answer.source : 'none',
    reading: inFlight || (enough && answer !== null && answer.for !== said),
    settled: answer !== null,
    failed,
    again,
  };
}

/* ---- the sixth reading: who somebody is --------------------------------- */

export type Intro = {
  lines: Line[];
  covered: Part[];
  /**
   * Where the engine starts them - a level and the areas they said they are
   * comfortable in or have not touched. NEVER SHOWN; `seed_skills()` keeps it,
   * once, and nothing about it is on any screen.
   */
  start: Start;
  /** 'none' means nothing read it. There is no word list for who somebody is. */
  source: 'model' | 'none';
  reading: boolean;
  settled: boolean;
  failed: boolean;
  again: () => void;
};

type Heard = { for: string; lines: Line[]; covered: Part[]; start: Start; source: 'model' | 'none' };

/**
 * Read an introduction while it is being given.
 *
 * Debounced like the debrief, because the person is still talking while the
 * lines fill in beside them - and the prompts they have not answered yet are
 * the useful half of what comes back.
 */
export function useIntro(said: string, quiet = 1400): Intro {
  const text = said.trim();
  const enough = wordCount(text) >= INTRO_AT_LEAST;

  const [answer, setAnswer] = useState<Heard | null>(null);
  const [inFlight, setInFlight] = useState(false);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(0);

  const again = useCallback(() => {
    setFailed(false);
    setAsked((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enough) return;
    let dropped = false;

    const run = async () => {
      setInFlight(true);
      for (let attempt = 1; attempt <= TRIES && !dropped; attempt += 1) {
        const stop = new AbortController();
        const deadline = setTimeout(() => stop.abort(), GIVE_UP_MS);
        try {
          const r = await fetch('/api/intro', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ said: text }),
            signal: stop.signal,
          });
          if (!r.ok) throw new Error(String(r.status));
          const data = (await r.json()) as {
            lines?: Line[];
            covered?: Part[];
            start?: unknown;
            source?: string;
          };
          if (dropped) return;
          const model = data.source === 'model';
          setAnswer({
            for: text,
            lines: Array.isArray(data.lines) ? data.lines : [],
            covered: Array.isArray(data.covered) ? data.covered : [],
            start: model ? cleanStart(data.start) : NO_START,
            source: model ? 'model' : 'none',
          });
          setFailed(false);
          setInFlight(false);
          return;
        } catch {
          // One quiet retry before anybody hears about it, as everywhere else.
        } finally {
          clearTimeout(deadline);
        }
      }
      if (dropped) return;
      setFailed(true);
      setInFlight(false);
    };

    const timer = setTimeout(() => void run(), quiet);
    return () => {
      dropped = true;
      clearTimeout(timer);
    };
  }, [text, quiet, enough, asked]);

  return {
    lines: answer ? answer.lines : [],
    covered: answer ? answer.covered : [],
    start: answer ? answer.start : NO_START,
    source: answer ? answer.source : 'none',
    reading: inFlight || (enough && answer !== null && answer.for !== text),
    settled: answer !== null,
    failed,
    again,
  };
}
