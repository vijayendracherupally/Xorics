/**
 * Minimal WebRTC signaling server for local development.
 *
 * Its only job is to pass handshake messages between the two people in a room so
 * they can open a direct peer-to-peer connection. Once that connection is up,
 * all audio and screen video flows browser-to-browser and never touches this
 * server. That is what makes "nothing is recorded" true by construction rather
 * than by policy.
 *
 * Rooms hold a maximum of two people: the product is 1:1 by design.
 *
 * In production this is replaced by Supabase Realtime, which does the same job
 * without us running a server (Vercel cannot host WebSocket servers). The client
 * hides that difference behind the Signaling interface in src/lib/signaling.ts.
 */

const { WebSocketServer } = require('ws');

const PORT = process.env.SIGNALING_PORT || 3001;
const MAX_PEERS_PER_ROOM = 2;

/** roomId -> set of connected sockets */
const rooms = new Map();

const wss = new WebSocketServer({ port: PORT });

function send(socket, payload) {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(payload));
}

function peersOf(socket) {
  const room = rooms.get(socket.roomId);
  if (!room) return [];
  return [...room].filter((s) => s !== socket);
}

function leaveRoom(socket) {
  const room = rooms.get(socket.roomId);
  if (!room) return;
  room.delete(socket);
  for (const peer of room) send(peer, { type: 'peer-left' });
  if (room.size === 0) rooms.delete(socket.roomId);
  console.log(`[room ${socket.roomId}] left - ${room.size} remaining`);
}

wss.on('connection', (socket) => {
  socket.roomId = null;

  socket.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return; // ignore anything that is not JSON
    }

    if (msg.type === 'join') {
      const roomId = String(msg.room || '').trim();
      if (!roomId) return;

      if (!rooms.has(roomId)) rooms.set(roomId, new Set());
      const room = rooms.get(roomId);

      if (room.size >= MAX_PEERS_PER_ROOM) {
        send(socket, { type: 'room-full' });
        return;
      }

      socket.roomId = roomId;
      room.add(socket);

      // Whoever arrives second drives the negotiation and is the "impolite"
      // peer in the perfect-negotiation pattern; whoever was already here is
      // polite and backs down if both sides offer at the same time.
      //
      // The roles are re-sent on every arrival, not just the first. Without
      // that, a room where one person leaves and another joins can end up with
      // two impolite peers, each ignoring the other, connecting forever.
      const isSecond = room.size === 2;
      send(socket, { type: 'joined', polite: !isSecond, peerPresent: isSecond });
      for (const peer of peersOf(socket)) send(peer, { type: 'peer-joined', polite: true });

      console.log(`[room ${roomId}] joined - ${room.size} present`);
      return;
    }

    if (msg.type === 'signal') {
      for (const peer of peersOf(socket)) send(peer, { type: 'signal', data: msg.data });
    }
  });

  socket.on('close', () => leaveRoom(socket));
  socket.on('error', () => leaveRoom(socket));
});

console.log(`Signaling server listening on ws://localhost:${PORT}`);
