/**
 * End-to-end test of the queue over real Supabase presence.
 *
 *     node --env-file=.env.local server/check-lobby.ts
 *
 * check-matching.ts proves the pairing rules are right in isolation. This one
 * proves they still hold once the waiting list has travelled over the network:
 * two independent clients, each seeing presence separately, each computing its
 * own answer, having to arrive at the same room without ever talking to each
 * other about it.
 *
 * It runs against a test channel rather than the real "lobby", so it cannot
 * pair a phantom with a real person who happens to be waiting. The trade-off is
 * that the channel name itself is not covered here - check it by eye in
 * lobby.ts.
 */

import { createClient } from '@supabase/supabase-js';
import {
  partnerFor,
  roomIdFor,
  type WaitingPeer,
} from '../src/lib/matching.ts';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const CHANNEL = 'lobby-test-' + Math.random().toString(36).slice(2, 8);

let failures = 0;

function check(label: string, condition: boolean) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}`);
}

const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function joinLobby(me: WaitingPeer) {
  const client = createClient(URL!, ANON_KEY!, { auth: { persistSession: false } });
  const channel = client.channel(CHANNEL, {
    config: { presence: { key: me.id, enabled: true }, broadcast: { self: false } },
  });
  channel.on('presence', { event: 'sync' }, () => {});

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${me.id} timed out`)), 15000);
    channel.subscribe((status, err) => {
      if (status === 'SUBSCRIBED') {
        clearTimeout(timer);
        void channel.track(me).then(() => resolve());
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        clearTimeout(timer);
        reject(new Error(err?.message ?? status));
      }
    });
  });

  /** Exactly what Lobby.readWaiting does, from this client's own view. */
  const waiting = (): WaitingPeer[] => {
    const state = channel.presenceState<Partial<WaitingPeer>>();
    const peers: WaitingPeer[] = [];
    for (const entries of Object.values(state)) {
      const e = entries[0];
      if (!e?.id || !e.joinedAt || typeof e.said !== 'string') continue;
      peers.push({
        id: e.id,
        said: e.said,
        notices: Array.isArray(e.notices) ? e.notices : [],
        joinedAt: e.joinedAt,
      });
    }
    return peers;
  };

  return { me, client, channel, waiting };
}

async function main() {
  if (!URL || !ANON_KEY) {
    console.error('Missing Supabase settings. Run with --env-file=.env.local');
    process.exit(1);
  }

  console.log('Queue over real presence');
  console.log('Channel:', CHANNEL, '\n');

  const now = Date.now();

  // Two people whose weighed words overlap: the narrowest rung, pairs at once.
  const a = await joinLobby({
    id: 'user-aaaa',
    said: 'I am on coin change and the recursion times out',
    notices: [], joinedAt: now,
  });
  const b = await joinLobby({
    id: 'user-bbbb',
    said: 'coin change again, my memo version and I do not get why it works',
    notices: [], joinedAt: now,
  });
  // Deliberately generous, and reported at each step: if presence needs longer
  // to converge for a client that joined second, that is something the queue
  // has to know about, not something to paper over with a bigger sleep.
  for (const ms of [500, 1500, 3000, 5000]) {
    await settle(ms === 500 ? 500 : 1000);
    console.log(
      `  after ~${ms}ms  first sees [${a.waiting().map((p) => p.id).join(', ')}]  ` +
        `second sees [${b.waiting().map((p) => p.id).join(', ')}]`,
    );
  }
  console.log('');

  console.log('Both clients see the whole waiting list:');
  check('first client sees two people', a.waiting().length === 2);
  check('second client sees two people', b.waiting().length === 2);

  console.log('\nEach client independently reaches the same answer:');
  const partnerOfA = partnerFor(a.me.id, a.waiting(), Date.now());
  const partnerOfB = partnerFor(b.me.id, b.waiting(), Date.now());
  check('first is paired with the second', partnerOfA === b.me.id);
  check('second is paired with the first', partnerOfB === a.me.id);
  check(
    'both derive the same room',
    Boolean(partnerOfA) &&
      Boolean(partnerOfB) &&
      roomIdFor(a.me.id, partnerOfA!) === roomIdFor(b.me.id, partnerOfB!),
  );

  console.log('\nA third person with nothing in common waits their turn:');
  const c = await joinLobby({
    id: 'user-cccc',
    said: 'lru cache with a doubly linked list',
    notices: [], joinedAt: Date.now(),
  });
  await settle(2000);
  check('the third sees everyone', c.waiting().length === 3);
  check('the third is not paired yet', partnerFor(c.me.id, c.waiting(), Date.now()) === null);
  check(
    'the original pair is undisturbed',
    partnerFor(a.me.id, a.waiting(), Date.now()) === b.me.id,
  );

  console.log('\nThe ladder widens for whoever has waited:');
  const later = Date.now() + 130_000;
  check(
    'two minutes on, the third would pair with anyone left',
    partnerFor(c.me.id, [
      { ...c.me, joinedAt: c.me.joinedAt - 130_000 },
      { ...a.me, joinedAt: Date.now() },
    ], later) === a.me.id,
  );

  console.log('\nLeaving the queue removes you from it:');
  await b.channel.untrack();
  await settle(2000);
  check('the remaining clients no longer see them', a.waiting().length === 2);

  for (const p of [a, b, c]) await p.client.removeChannel(p.channel);

  console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('\nCould not run the test.');
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
