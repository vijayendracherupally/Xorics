'use client';

/**
 * The one message two people send each other after a room.
 *
 * This is the only thing in the product that carries one person's words to
 * another person's record, and it exists because an outside read of yourself is
 * the single thing this product can produce that nothing else can. You cannot
 * see how you sound explaining something you half understand. Somebody who sat
 * through it can.
 *
 * IT IS DELIBERATELY FRAGILE, AND THE SCREEN SAYS SO. It goes over the same
 * Realtime broadcast the call's handshake used, on a topic derived from the
 * room, and it reaches the other person only if they are still on their own
 * debrief when you send it. Nothing is queued, nothing is stored, nothing is
 * retried. That is not a limitation we are working around - the alternative is a
 * table holding what strangers think about each other, waiting to be delivered,
 * and that table is not one this product is willing to have. If it misses, it
 * misses, and nobody is told anything about anybody.
 *
 * A SEPARATE TOPIC FROM THE ROOM, on purpose. Rejoining `room:<id>` would look
 * to anybody still sitting in it like a peer arriving, and would set a WebRTC
 * negotiation going for a call that has ended.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createSignaling } from '@/lib/create-signaling';
import type { Signaling } from '@/lib/signaling';
import type { Notice } from '@/lib/reading';
import { fitToShow } from '@/lib/moderation';
import { heldBack } from '@/lib/after';

/** What travels. Nothing else about either person goes anywhere. */
type Message = {
  kind: 'read';
  notices: Notice[];
  at: number;
};

function isMessage(value: unknown): value is Message {
  const m = value as Partial<Message> | null;
  return Boolean(m && m.kind === 'read' && Array.isArray(m.notices));
}

/**
 * At most two, and only ever the fields a notice actually needs to be read.
 * And nothing that is mostly abuse or carries a way to find somebody: this
 * lands on a person's own record, from a browser that is not ours to trust.
 */
function trim(notices: Notice[]): Notice[] {
  const fine = (n: Partial<Notice> | null) => {
    const text = String(n?.text ?? '');
    const detail = String(n?.detail ?? '');
    return Boolean(text) && fitToShow(text) && fitToShow(detail) && !heldBack(text) && !heldBack(detail);
  };
  return notices.filter(fine).slice(0, 2).map((n) => ({
    text: String(n.text ?? '').slice(0, 200),
    detail: n.detail ? String(n.detail).slice(0, 200) : undefined,
    confident: false,
  }));
}

export type Across = {
  /** What the other person sent, if they sent it while we were here. */
  theirs: Notice[];
  /** Hand ours over. Once - a second press changes nothing. */
  send: (notices: Notice[]) => void;
  /** True once ours has gone. Not a delivery receipt; there is no such thing here. */
  sent: boolean;
};

/**
 * Open the channel for as long as this screen is open, and close it on the way
 * out. `room` being null (arrived with no session behind them) does nothing at
 * all rather than opening a socket to a topic that means nothing.
 */
export function useAcross(room: string | null): Across {
  const [theirs, setTheirs] = useState<Notice[]>([]);
  const [sent, setSent] = useState(false);
  const channel = useRef<Signaling | null>(null);

  useEffect(() => {
    if (!room) return;
    // React runs effects twice on mount in development. Without this we would
    // hold two subscriptions to the same topic, and Supabase caches channels by
    // topic - the second one is the same already-subscribed object.
    if (channel.current) return;

    const signaling = createSignaling();
    channel.current = signaling;

    signaling.onMessage((msg) => {
      // Presence chatter from the shared transport - joined, peer-joined,
      // peer-left - means nothing here. There is no call to negotiate.
      if (msg.type !== 'signal' || !isMessage(msg.data)) return;
      const arrived = trim(msg.data.notices);
      // First one wins. A second message on this topic is not something the
      // product produces, so it is something to ignore rather than to trust.
      setTheirs((prev) => (prev.length ? prev : arrived));
    });

    void signaling.join(`after:${room}`).catch(() => {
      // Nothing arrives and nothing goes. Neither is claimed on the screen, so
      // there is nothing to report and nobody to report it to.
    });

    return () => {
      signaling.close();
      channel.current = null;
    };
  }, [room]);

  const send = useCallback((notices: Notice[]) => {
    if (sent || notices.length === 0) return;
    setSent(true);
    channel.current?.signal({ kind: 'read', notices: trim(notices), at: Date.now() });
  }, [sent]);

  return { theirs, send, sent };
}
