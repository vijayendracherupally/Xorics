/**
 * Signaling over Supabase Realtime.
 *
 * This is the production transport. Vercel runs serverless functions, which
 * cannot hold a WebSocket open, so the local server in server/signaling.js
 * cannot be deployed. Supabase Realtime does the same job as a managed service
 * on the free tier.
 *
 * Two Realtime features carry the whole protocol:
 *
 *   presence  - who is currently in this room, and when that changes
 *   broadcast - the WebRTC handshake messages themselves
 *
 * No database table, no row level security, no schema. Nothing about a session
 * is written down anywhere, which is what makes "nothing is stored" true rather
 * than merely promised.
 *
 * Note how politeness is decided: both sides compare their own random session
 * id against the other one, and the lower id is polite. That is deterministic
 * on both ends with no server involved, so the roles can never disagree - which
 * is the bug that used to deadlock two peers into ignoring each other.
 */

import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { Signaling, SignalMessage } from './signaling';

const MAX_PEERS_PER_ROOM = 2;

export function createSupabaseClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: { persistSession: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });
}

export class SupabaseSignaling implements Signaling {
  private channel: RealtimeChannel | null = null;
  private handler: ((msg: SignalMessage) => void) | null = null;

  /** Identifies this browser tab for the length of one session only. */
  private readonly sessionId =
    globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);

  private peerId: string | null = null;
  private announcedJoin = false;

  constructor(private client: SupabaseClient) {}

  join(roomId: string): Promise<void> {
    // Supabase caches channels by topic, so asking for the same room twice
    // hands back the SAME object - already subscribed - and registering a
    // handler on a subscribed channel throws "cannot add presence callbacks
    // after subscribe()". React runs every effect twice on mount in
    // development, so this is not an edge case, it is every load. Clear
    // anything left on this topic first. (The lobby had exactly this bug.)
    const topic = `room:${roomId}`;
    for (const existing of this.client.getChannels()) {
      if (existing.topic === topic || existing.topic === `realtime:${topic}`) {
        void this.client.removeChannel(existing);
      }
    }

    const channel = this.client.channel(topic, {
      config: {
        // `enabled` is not optional here. Since supabase-js 2.x presence is
        // opt-in: without it presenceState() stays empty forever and nobody
        // ever sees anybody else, while broadcast keeps working perfectly -
        // which makes it look like WebRTC is broken rather than presence.
        presence: { key: this.sessionId, enabled: true },
        broadcast: { self: false },
      },
    });

    channel.on('broadcast', { event: 'signal' }, ({ payload }) => {
      this.handler?.({ type: 'signal', data: payload });
    });

    channel.on('presence', { event: 'sync' }, () => this.onPresenceSync());

    return new Promise<void>((resolve, reject) => {
      channel.subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          this.channel = channel;
          void channel.track({ at: Date.now() }).then(() => resolve());
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          reject(
            new Error(
              err?.message ?? 'Could not reach the signaling service. Check your connection.',
            ),
          );
        }
      });
    });
  }

  /**
   * Presence tells us who is in the room. Everything the old WebSocket server
   * announced - joined, peer-joined, peer-left, room-full - is derived here
   * from the difference between syncs.
   */
  private onPresenceSync() {
    if (!this.channel) return;

    const present = Object.keys(this.channel.presenceState());
    const others = present.filter((id) => id !== this.sessionId).sort();

    if (others.length >= MAX_PEERS_PER_ROOM) {
      this.handler?.({ type: 'room-full' });
      void this.channel.untrack();
      return;
    }

    const peer = others[0] ?? null;

    if (!peer) {
      if (!this.announcedJoin) {
        this.announcedJoin = true;
        this.handler?.({ type: 'joined', polite: true, peerPresent: false });
      } else if (this.peerId) {
        this.peerId = null;
        this.handler?.({ type: 'peer-left' });
      }
      return;
    }

    // Lower session id is the polite peer. Both sides compute the same answer.
    const polite = this.sessionId < peer;

    if (!this.announcedJoin) {
      this.announcedJoin = true;
      this.peerId = peer;
      this.handler?.({ type: 'joined', polite, peerPresent: true });
    } else if (this.peerId !== peer) {
      this.peerId = peer;
      this.handler?.({ type: 'peer-joined', polite });
    }
  }

  signal(data: unknown) {
    // Force plain JSON. RTCSessionDescription is a host object, and we want the
    // payload to survive the trip as data rather than depending on how the
    // transport happens to serialise it.
    const payload = JSON.parse(JSON.stringify(data));
    void this.channel?.send({ type: 'broadcast', event: 'signal', payload });
  }

  onMessage(handler: (msg: SignalMessage) => void) {
    this.handler = handler;
  }

  close() {
    const channel = this.channel;
    this.channel = null;
    this.handler = null;
    if (channel) void this.client.removeChannel(channel);
  }
}
