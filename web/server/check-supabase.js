/**
 * Smoke test for the Supabase Realtime signaling transport.
 *
 * Run it with the Supabase values loaded from .env.local:
 *
 *     node --env-file=.env.local server/check-supabase.js
 *
 * It joins one room as two separate peers and checks the things the production
 * transport depends on: that presence sees both people, that the polite/impolite
 * roles come out opposite on the two sides, that a handshake message reaches the
 * other person and not the sender, and that leaving is noticed.
 *
 * None of this needs a browser, a microphone, or a deployed site - so a broken
 * Supabase project shows up here rather than as two students staring at a room
 * that never connects.
 */

const { createClient } = require('@supabase/supabase-js');

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const ROOM = 'room:SMOKE-' + Math.random().toString(36).slice(2, 8).toUpperCase();

let failures = 0;

function check(label, condition) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}`);
}

const settle = (ms) => new Promise((r) => setTimeout(r, ms));

/** Joins the room the same way src/lib/supabase-signaling.ts does. */
function joinAs(sessionId) {
  const client = createClient(URL, ANON_KEY, {
    auth: { persistSession: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });

  const received = [];
  const channel = client.channel(ROOM, {
    config: {
      // Must mirror src/lib/supabase-signaling.ts exactly, including
      // presence.enabled - a test that configures the channel differently from
      // the app is a test that can pass while the app is broken.
      presence: { key: sessionId, enabled: true },
      broadcast: { self: false },
    },
  });

  channel.on('broadcast', { event: 'signal' }, ({ payload }) => received.push(payload));
  channel.on('presence', { event: 'sync' }, () => {});

  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${sessionId} could not subscribe within 15s`)),
      15000,
    );
    channel.subscribe(async (status, err) => {
      if (status === 'SUBSCRIBED') {
        clearTimeout(timer);
        await channel.track({ at: Date.now() });
        resolve({ sessionId, client, channel, received });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        clearTimeout(timer);
        reject(new Error(err?.message ?? `${sessionId} got ${status}`));
      }
    });
  });
}

const peersSeenBy = (peer) =>
  Object.keys(peer.channel.presenceState()).filter((id) => id !== peer.sessionId);

async function main() {
  if (!URL || !ANON_KEY) {
    console.error('Missing Supabase settings. Run with --env-file=.env.local');
    process.exit(1);
  }

  console.log(`Supabase signaling smoke test`);
  console.log(`Project: ${URL}`);
  console.log(`Room:    ${ROOM}\n`);

  // Session ids are deliberately ordered so the polite/impolite outcome is
  // predictable: the lower id is the polite peer.
  const alice = await joinAs('aaaa-first');
  const bob = await joinAs('zzzz-second');
  await settle(1500);

  console.log('Both peers are visible to each other:');
  check('first peer sees the second', peersSeenBy(alice).includes(bob.sessionId));
  check('second peer sees the first', peersSeenBy(bob).includes(alice.sessionId));

  console.log('\nRoles come out opposite on the two sides:');
  const alicePolite = alice.sessionId < (peersSeenBy(alice)[0] ?? '');
  const bobPolite = bob.sessionId < (peersSeenBy(bob)[0] ?? '');
  check('lower session id is polite', alicePolite === true);
  check('higher session id is impolite', bobPolite === false);
  check('the two sides disagree, as they must', alicePolite !== bobPolite);

  console.log('\nHandshake messages reach the other person:');
  await bob.channel.send({
    type: 'broadcast',
    event: 'signal',
    payload: { description: { type: 'offer', sdp: 'test-sdp' } },
  });
  await settle(1500);
  check('offer arrives at the other peer', alice.received.length === 1);
  check('payload survives intact', alice.received[0]?.description?.sdp === 'test-sdp');
  check('sender does not receive their own message', bob.received.length === 0);

  console.log('\nLeaving is noticed:');
  await bob.channel.untrack();
  await bob.client.removeChannel(bob.channel);
  await settle(2000);
  check('remaining peer sees an empty room', peersSeenBy(alice).length === 0);

  await alice.client.removeChannel(alice.channel);

  console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('\nCould not run the test.');
  console.error(err.message);
  process.exit(1);
});
