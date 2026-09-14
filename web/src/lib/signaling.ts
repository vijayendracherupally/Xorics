/**
 * Signaling transport.
 *
 * "Signaling" is just how two browsers exchange the handshake messages needed to
 * open a direct connection to each other. It sits behind an interface on purpose:
 * we use a local WebSocket server in development and will use Supabase Realtime
 * in production, because Vercel cannot host a WebSocket server.
 *
 * Swapping transports should mean adding one class in this file and changing
 * nothing else.
 */

export type SignalMessage =
  /** Sent to you when you join. `polite` decides who yields if both sides offer at once. */
  | { type: 'joined'; polite: boolean; peerPresent: boolean }
  /** Sent to whoever was already in the room. They are always the polite side. */
  | { type: 'peer-joined'; polite: boolean }
  | { type: 'peer-left' }
  | { type: 'room-full' }
  | { type: 'signal'; data: unknown };

export interface Signaling {
  /** Join a room and start receiving messages. Resolves once connected. */
  join(roomId: string): Promise<void>;
  /** Send a WebRTC handshake payload to the other person in the room. */
  signal(data: unknown): void;
  /** Register the handler called for every message from the server. */
  onMessage(handler: (msg: SignalMessage) => void): void;
  close(): void;
}

export class WebSocketSignaling implements Signaling {
  private socket: WebSocket | null = null;
  private handler: ((msg: SignalMessage) => void) | null = null;

  /**
   * Handshake messages produced before the socket finished connecting.
   *
   * This queue is not an optimisation. WebRTC can decide it needs to negotiate
   * at any moment, including before the socket is open, and a dropped offer
   * leaves both people sitting in a room that never connects.
   */
  private outbox: string[] = [];

  constructor(private url: string) {}

  join(roomId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(this.url);
      this.socket = socket;

      socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'join', room: roomId }));
        // Flush anything queued while connecting, in the order it was made.
        for (const queued of this.outbox) socket.send(queued);
        this.outbox = [];
        resolve();
      };

      socket.onerror = () =>
        reject(new Error(`Could not reach the signaling server at ${this.url}`));

      socket.onmessage = (event) => {
        try {
          this.handler?.(JSON.parse(event.data) as SignalMessage);
        } catch {
          // A malformed message is not worth tearing down a live call for.
        }
      };
    });
  }

  signal(data: unknown) {
    const payload = JSON.stringify({ type: 'signal', data });
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(payload);
    } else {
      this.outbox.push(payload);
    }
  }

  onMessage(handler: (msg: SignalMessage) => void) {
    this.handler = handler;
  }

  close() {
    this.outbox = [];
    this.socket?.close();
    this.socket = null;
  }
}
