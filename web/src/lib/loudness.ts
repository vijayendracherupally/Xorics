'use client';

/**
 * Who is making a sound, measured on this machine.
 *
 * The room shows two things it could not otherwise know: which of them has the
 * floor right now, and how the talking has split across the session. Both come
 * from watching the audio level of the two streams in this browser, and neither
 * costs anything or goes anywhere.
 *
 * THAT IS THE ONLY WAY IT COULD WORK HERE, and it is worth being clear about
 * why. Audio in a room goes straight between the two browsers; we do not
 * receive it and there is nothing on a server to measure. So the choice was
 * never "measure it here or measure it there" - it was measure it here or do
 * not have it. The screen says as much where it says the room is quiet: your own
 * browser measures whether audio is being sent, on your machine, and tells
 * nobody but you.
 *
 * Nothing here is stored. It dies with the page like the room does.
 */

import { useEffect, useRef, useState } from 'react';
import { SILENCE_FLOOR, SILENT, type Floor } from '@/lib/room';

/** How often the levels are sampled. Four times a second is plenty for a bar. */
const EVERY_MS = 250;

export type Heard = {
  /** Seconds each side has been above the floor. */
  floor: Floor;
  /** Whether they are making a sound right now. */
  themNow: boolean;
  /** Whether we are. */
  meNow: boolean;
  /**
   * Seconds since either of them last made a sound, measured on the same tick
   * that measures everything else.
   *
   * Reported rather than left to the caller to work out, because a screen
   * cannot ask the clock what time it is while it is rendering - and because
   * the honest answer is "since the last sample", which only this hook knows.
   * Null until somebody has said something at all: a room nobody has spoken in
   * yet is not a quiet room, it is a room that has not started.
   */
  silentFor: number | null;
  /**
   * False when the browser would not give us an AudioContext at all. The room
   * then shows nothing about the talking rather than showing zeros, because a
   * bar reading 0% is a claim and "we cannot tell" is the truth.
   */
  measuring: boolean;
};

const NOTHING: Heard = {
  floor: SILENT,
  themNow: false,
  meNow: false,
  silentFor: null,
  measuring: false,
};

function meter(ctx: AudioContext, stream: MediaStream) {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const frame = new Float32Array(analyser.fftSize);

  return () => {
    analyser.getFloatTimeDomainData(frame);
    let sum = 0;
    for (let i = 0; i < frame.length; i += 1) sum += frame[i] * frame[i];
    return Math.sqrt(sum / frame.length);
  };
}

/**
 * Watch both sides for as long as both streams exist.
 *
 * Passing null for either is the ordinary case for most of a room's life - one
 * of them has not connected yet, or has left - and it simply measures the one it
 * has. The tally survives a stream being replaced, because a partner dropping
 * and coming back is the same session.
 */
export function useHeard(mine: MediaStream | null, theirs: MediaStream | null): Heard {
  const [heard, setHeard] = useState<Heard>(NOTHING);

  // The running tally lives in a ref, not in state: it changes four times a
  // second and re-rendering a room that often would be absurd. State is
  // written from the same interval, at the same rate, with rounded values.
  const tally = useRef<Floor>(SILENT);
  const spokeAt = useRef(0);

  useEffect(() => {
    if (!mine && !theirs) return;

    let ctx: AudioContext | null = null;
    let readMine: (() => number) | null = null;
    let readTheirs: (() => number) | null = null;

    try {
      ctx = new AudioContext();
      if (mine) readMine = meter(ctx, mine);
      if (theirs) readTheirs = meter(ctx, theirs);
    } catch {
      // No AudioContext. The room says nothing about the talking rather than
      // showing a bar built out of nothing.
      return;
    }

    const step = EVERY_MS / 1000;
    const id = setInterval(() => {
      const me = readMine ? readMine() : 0;
      const them = readTheirs ? readTheirs() : 0;
      const meNow = me > SILENCE_FLOOR;
      const themNow = them > SILENCE_FLOOR;

      if (meNow) tally.current = { ...tally.current, mine: tally.current.mine + step };
      if (themNow) tally.current = { ...tally.current, theirs: tally.current.theirs + step };
      if (meNow || themNow) spokeAt.current = Date.now();

      setHeard({
        floor: tally.current,
        meNow,
        themNow,
        silentFor: spokeAt.current ? (Date.now() - spokeAt.current) / 1000 : null,
        measuring: true,
      });
    }, EVERY_MS);

    return () => {
      clearInterval(id);
      void ctx?.close();
    };
  }, [mine, theirs]);

  return heard;
}
