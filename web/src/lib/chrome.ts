'use client';

/**
 * What the frame around a screen should do, when the route alone cannot say.
 *
 * The shell decides almost everything from the path: tabs get the bar, flows
 * get a way to close, a room gets nothing. But two screens are states of
 * `/lobby` rather than routes of their own - somebody at a door - and those are
 * paper, and a decision, so the bar has to go for as long as they are up. A
 * screen claims that here while it is mounted and gives it back when it is not.
 *
 * A store rather than context, so a claim is a plain effect with nothing to
 * wire up, and the shell reads it through `useSyncExternalStore` like every
 * other environment fact in this product.
 */

import { useEffect, useSyncExternalStore } from 'react';

export type Claim = {
  /** The system is speaking on this screen, so the frame turns to paper too. */
  paper?: boolean;
  /** A decision is on screen. No tab bar and no close to wander off through. */
  focus?: boolean;
};

type Claims = { paper: boolean; focus: boolean };

const NONE: Claims = { paper: false, focus: false };

const held = new Map<number, Claims>();
let nextId = 0;
let snapshot: Claims = NONE;
const listeners = new Set<() => void>();

function publish() {
  const all = [...held.values()];
  const paper = all.some((c) => c.paper);
  const focus = all.some((c) => c.focus);
  if (paper === snapshot.paper && focus === snapshot.focus) return;
  snapshot = { paper, focus };
  listeners.forEach((fire) => fire());
}

function subscribe(fire: () => void) {
  listeners.add(fire);
  return () => {
    listeners.delete(fire);
  };
}

/** Hold a claim on the frame for as long as the calling screen is mounted. */
export function useChrome({ paper = false, focus = false }: Claim) {
  useEffect(() => {
    const id = nextId++;
    held.set(id, { paper, focus });
    publish();
    return () => {
      held.delete(id);
      publish();
    };
  }, [paper, focus]);
}

export function useClaims(): Claims {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => NONE,
  );
}

/**
 * The last tab somebody was on, so closing a flow puts them back there.
 *
 * Instagram's rule and the right one: pressing the microphone from Rooms and
 * then closing it should land you in Rooms, not on a home screen you never
 * asked for. Browser history cannot say this - the flow may have been three
 * screens deep - so the shell writes it down on every tab it renders.
 */
let tab = '/home';

export function noteTab(path: string) {
  tab = path;
}

export function lastTab(): string {
  return tab;
}
