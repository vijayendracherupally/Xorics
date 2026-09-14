/**
 * Reading the lobby without being in it, over real Supabase presence.
 *
 *     node --env-file=.env.local server/check-watching.ts
 *
 * WHY THIS EXISTS. `/lobby` used to refuse to subscribe at all unless the
 * browser already had a sentence in sessionStorage. A person who signed in and
 * opened the lobby therefore joined nothing: they saw an empty room list for
 * ever AND were invisible to everybody else, and since sessionStorage dies with
 * the tab, closing it and coming back did the same. It also killed one of the
 * two ways a room is supposed to close - somebody reads your sentence and walks
 * in - because the person who came to READ other people's doubts is exactly the
 * person who has not written one.
 *
 * Three things have to be true of a watcher, and none of them can be seen from
 * a browser here: two tabs share one Supabase session and are one presence key,
 * so a watcher and a waiter cannot be told apart locally. So this drives the
 * SHIPPING `Lobby` class from node, one client each, on its own random topic -
 * the same technique as check-door.ts, and for the same reason.
 */

import { createClient } from '@supabase/supabase-js';
import { Lobby } from '../src/lib/lobby.ts';
import type { WaitingPeer } from '../src/lib/matching.ts';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let failures = 0;

function check(label: string, condition: boolean) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}`);
}

const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));

function client() {
  return createClient(URL!, ANON_KEY!, { auth: { persistSession: false } });
}

async function main() {
  if (!URL || !ANON_KEY) {
    console.error('Needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
    process.exit(1);
  }

  const topic = 'watch-test-' + Math.random().toString(36).slice(2, 8);
  console.log(`\nWatching the lobby, on ${topic}\n`);

  let waiterSees: WaitingPeer[] = [];
  let watcherSees: WaitingPeer[] = [];
  let waiterMatched = false;
  let watcherMatched = false;

  // Somebody who actually posted a doubt.
  const waiter = new Lobby(
    client(),
    {
      onWaitingChange: (list) => {
        waiterSees = list;
      },
      onMatched: () => {
        waiterMatched = true;
      },
      onAsked: () => {},
      onAsking: () => {},
      onTurnedAway: () => {},
      onError: () => {},
    },
    topic,
  );

  // Somebody who signed in and came to look. No sentence at all.
  const watcher = new Lobby(
    client(),
    {
      onWaitingChange: (list) => {
        watcherSees = list;
      },
      onMatched: () => {
        watcherMatched = true;
      },
      onAsked: () => {},
      onAsking: () => {},
      onTurnedAway: () => {},
      onError: () => {},
    },
    topic,
  );

  await waiter.join({
    userId: 'waiter-1111',
    said: 'I can write the two pointer solution but I cannot say why it never misses a pair.',
    notices: [],
  });

  await watcher.join({ userId: 'watcher-2222', said: '', notices: [] });

  // Presence takes 2-3 seconds to converge. Measured, not guessed.
  await settle(5000);

  console.log('A watcher can read the room:');
  check('the watcher sees the person waiting', watcherSees.some((p) => p.id === 'waiter-1111'));

  console.log('\nAnd is not in it:');
  check('the waiter does not see the watcher', !waiterSees.some((p) => p.id === 'watcher-2222'));
  check('the watcher does not see themselves', !watcherSees.some((p) => p.id === 'watcher-2222'));

  console.log('\nAnd is never dropped into a room they did not choose:');
  // The ladder's widest rung opens at 6s with two people, so this is well past
  // the point where a tracked pair would already have been matched.
  await settle(8000);
  check('the watcher was not auto-matched', !watcherMatched);
  check('the waiter was not auto-matched by a watcher', !waiterMatched);
  check('the watcher can still see the room', watcherSees.some((p) => p.id === 'waiter-1111'));

  waiter.leave();
  watcher.leave();
  await settle(1200);

  console.log(failures ? `\n${failures} failed.\n` : '\nall good\n');
  process.exit(failures ? 1 : 0);
}

void main();
