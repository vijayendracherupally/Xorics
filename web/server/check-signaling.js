/**
 * Smoke test for the signaling server.
 *
 * Run it with the dev server already running:
 *
 *     node server/check-signaling.js
 *
 * It exercises the room rules without needing a microphone or a browser:
 * who becomes the polite peer, whether messages reach the other person, whether
 * a third person is turned away, and whether leaving notifies the person left
 * behind. Every one of those is a bug that would otherwise only show up as a
 * silent failure in a real session.
 */

const WebSocket = require('ws');

const URL = process.env.SIGNALING_URL || 'ws://localhost:3001';
const ROOM = 'SMOKE-' + Math.random().toString(36).slice(2, 8).toUpperCase();

let failures = 0;

function check(label, condition) {
  const mark = condition ? 'PASS' : 'FAIL';
  if (!condition) failures += 1;
  console.log(`  [${mark}] ${label}`);
}

/** Opens a client and collects every message it receives. */
function connect(name) {
  const socket = new WebSocket(URL);
  const inbox = [];
  socket.on('message', (raw) => inbox.push(JSON.parse(raw.toString())));
  return new Promise((resolve, reject) => {
    socket.on('open', () => resolve({ name, socket, inbox }));
    socket.on('error', reject);
  });
}

const send = (client, payload) => client.socket.send(JSON.stringify(payload));
const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const kinds = (client) => client.inbox.map((m) => m.type);

async function main() {
  console.log(`Signaling smoke test against ${URL}`);
  console.log(`Room: ${ROOM}\n`);

  // --- first person in --------------------------------------------------
  const alice = await connect('alice');
  send(alice, { type: 'join', room: ROOM });
  await settle();

  const aliceJoined = alice.inbox.find((m) => m.type === 'joined');
  console.log('First person joins:');
  check('receives a joined message', Boolean(aliceJoined));
  check('is the polite peer', aliceJoined?.polite === true);
  check('is told nobody else is here', aliceJoined?.peerPresent === false);

  // --- second person in --------------------------------------------------
  const bob = await connect('bob');
  send(bob, { type: 'join', room: ROOM });
  await settle();

  const bobJoined = bob.inbox.find((m) => m.type === 'joined');
  console.log('\nSecond person joins:');
  check('receives a joined message', Boolean(bobJoined));
  check('is the impolite peer', bobJoined?.polite === false);
  check('is told someone is already here', bobJoined?.peerPresent === true);
  check('first person is notified', kinds(alice).includes('peer-joined'));

  // --- handshake relay ---------------------------------------------------
  console.log('\nHandshake messages reach the other person:');
  send(bob, { type: 'signal', data: { description: { type: 'offer', sdp: 'x' } } });
  await settle();
  const relayed = alice.inbox.find((m) => m.type === 'signal');
  check('offer arrives at the other peer', Boolean(relayed));
  check('payload survives intact', relayed?.data?.description?.sdp === 'x');
  check('sender does not receive their own message', !kinds(bob).includes('signal'));

  // --- third person turned away -----------------------------------------
  console.log('\nA third person is turned away:');
  const carol = await connect('carol');
  send(carol, { type: 'join', room: ROOM });
  await settle();
  check('is told the room is full', kinds(carol).includes('room-full'));
  check('is not given a joined message', !kinds(carol).includes('joined'));
  carol.socket.close();

  // --- leaving -----------------------------------------------------------
  console.log('\nLeaving notifies the other person:');
  bob.socket.close();
  await settle(250);
  check('remaining peer is told', kinds(alice).includes('peer-left'));

  // --- roles after a swap -------------------------------------------------
  // Regression test. If the person left behind keeps their old role, two
  // impolite peers can end up in the same room, each ignoring the other, and
  // the call never connects. The room must re-state the roles on every arrival.
  console.log('\nRoles are reassigned when a new person takes the empty slot:');
  const dave = await connect('dave');
  send(dave, { type: 'join', room: ROOM });
  await settle();

  const aliceSecondNotice = alice.inbox.filter((m) => m.type === 'peer-joined').pop();
  const daveJoined = dave.inbox.find((m) => m.type === 'joined');
  check('person left behind is told they are polite', aliceSecondNotice?.polite === true);
  check('newcomer is impolite', daveJoined?.polite === false);
  check('newcomer sees someone already there', daveJoined?.peerPresent === true);

  dave.socket.close();
  alice.socket.close();

  console.log(
    failures === 0
      ? '\nAll checks passed.'
      : `\n${failures} check(s) failed.`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('\nCould not run the test. Is the dev server running?');
  console.error(err.message);
  process.exit(1);
});
