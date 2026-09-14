/**
 * Speech relay for local development.
 *
 * Deepgram will not let a browser connect with the real API key - and it should
 * not, since anybody could read it. The clean answer is a short-lived session
 * token minted server-side, which is what `/api/listen` tries first: the browser
 * then talks to Deepgram directly and the audio never comes near us, so
 * "we cannot keep your audio" is true by construction.
 *
 * But issuing that token needs an admin-scoped credential, and a plain
 * transcription key cannot do it. Rather than making somebody fight their
 * console before they can hear their own product work, this relay lets a
 * transcription-only key work: the browser sends audio here, we forward it to
 * Deepgram with the key held server-side, and pass the transcripts back.
 *
 * THE COST OF THAT, STATED PLAINLY: with the relay in the path, everyone's
 * intake audio passes through this process. We do not store a byte of it - the
 * chunks are forwarded and dropped, there is no buffer and no disk - but the
 * honest claim weakens from "we cannot keep it" to "we do not keep it". On a
 * product whose entire argument is the first kind of promise, that matters, and
 * the screen says which mode is in use rather than glossing it.
 *
 * So this is the development path. Production should use a credential that can
 * mint session tokens, and go direct.
 *
 * Nothing said inside a room ever comes through here. Those calls are peer to
 * peer and there is nothing to relay.
 */

const { WebSocketServer, WebSocket } = require('ws');

const PORT = process.env.LISTEN_RELAY_PORT || 3002;
const KEY = process.env.DEEPGRAM_API_KEY;

const UPSTREAM =
  'wss://api.deepgram.com/v1/listen' +
  '?model=nova-2' +
  '&language=en-IN' + // the whole reason for paying for this
  '&smart_format=true' +
  '&punctuate=true' +
  '&interim_results=true' +
  '&endpointing=400';

if (!KEY) {
  console.log('[listen] no DEEPGRAM_API_KEY - relay idle, browsers will use their own engine');
}

const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (browser) => {
  if (!KEY) {
    browser.close(1011, 'no speech key configured');
    return;
  }

  const upstream = new WebSocket(UPSTREAM, { headers: { Authorization: `Token ${KEY}` } });

  // Audio that arrives before the far end is ready. Held only for the moment it
  // takes the upstream socket to open, then forwarded and forgotten - this is
  // the only place a byte of audio is ever held, and it is measured in
  // milliseconds.
  let pending = [];
  let open = false;

  upstream.on('open', () => {
    open = true;
    for (const chunk of pending) upstream.send(chunk);
    pending = [];
  });

  upstream.on('message', (data) => {
    if (browser.readyState === WebSocket.OPEN) browser.send(data.toString());
  });

  upstream.on('error', (err) => {
    console.log('[listen] upstream error:', err.message);
    if (browser.readyState === WebSocket.OPEN) {
      browser.send(JSON.stringify({ type: 'RelayError', message: err.message }));
      browser.close(1011, 'upstream failed');
    }
  });

  upstream.on('close', () => {
    if (browser.readyState === WebSocket.OPEN) browser.close();
  });

  browser.on('message', (data, isBinary) => {
    if (!isBinary) {
      // KeepAlive and CloseStream are JSON and go straight through.
      if (open && upstream.readyState === WebSocket.OPEN) upstream.send(data.toString());
      return;
    }
    if (!open) {
      pending.push(data);
      return;
    }
    if (upstream.readyState === WebSocket.OPEN) upstream.send(data);
  });

  browser.on('close', () => {
    pending = [];
    if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) {
      upstream.close();
    }
  });
});

console.log(`[listen] speech relay listening on ws://localhost:${PORT}`);
