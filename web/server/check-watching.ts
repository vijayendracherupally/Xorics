/**
 * Reading Rooms without being in it - and being here by asking - over real
 * Supabase Realtime.
 *
 *     node --env-file=.env.local server/check-watching.ts
 *
 * WHY THIS EXISTS. `/lobby` once refused to join anything unless the browser
 * already had a sentence in sessionStorage, so somebody who came to READ other
 * people's doubts - exactly the person who has not written one - saw an empty
 * list for ever and could never walk in. A watcher has to be able to knock and
 * be answered, and must never be dropped into a room they did not choose.
 *
 * SINCE 21 OCTOBER being here is asking the matchmaker (lobby.ts): somebody
 * with a room up asks every few seconds, and ninety seconds without one and
 * they are not here. So this also holds the clock to it: a waiter asks, often
 * enough, and stops the moment they leave; a watcher never asks at all.
 *
 * The shipping `Lobby` class, from node, one client each, with a stand-in
 * matchmaker that counts the questions and would pair anybody it is asked by.
 */

import { createClient } from '@supabase/supabase-js';
import { Lobby, type Matchmaker } from '../src/lib/lobby.ts';
import type { Answer } from '../src/lib/matchmaker.ts';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const PREFIX = `watch-${Math.random().toString(36).slice(2, 8)}`;

let failures = 0;
function check(label: string, condition: boolean, detail?: unknown) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
}
const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Counts every question, and would pair anybody with anybody who asks. */
function counting(asked: number[], steppedOut: number[]): Matchmaker {
  return {
    ask: async (): Promise<Answer> => {
      asked.push(Date.now());
      return { state: 'waiting', nudge: [] };
    },
    stepOut: async () => {
      steppedOut.push(Date.now());
    },
  };
}

async function main() {
  if (!URL || !ANON_KEY) {
    console.error('Needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
    process.exit(1);
  }
  console.log(`\nWatching, on ${PREFIX}\n`);

  const waiterAsks: number[] = [];
  const waiterOut: number[] = [];
  const watcherAsks: number[] = [];
  const watcherOut: number[] = [];
  let watcherMatched = false;
  const handlers = (onMatched: () => void) => ({
    onMatched,
    onAsked: () => {},
    onAsking: () => {},
    onTurnedAway: () => {},
    onError: () => {},
  });

  const client = () => createClient(URL, ANON_KEY, { auth: { persistSession: false } });
  const waiter = new Lobby(client(), handlers(() => {}), { server: true, matchmaker: counting(waiterAsks, waiterOut), inbox: PREFIX });
  const watcher = new Lobby(client(), handlers(() => (watcherMatched = true)), { server: true, matchmaker: counting(watcherAsks, watcherOut), inbox: PREFIX });

  const started = Date.now();
  await waiter.join({ userId: 'waiter-1111', said: 'I can write the two pointer solution but not say why it works.', notices: [] });
  await watcher.join({ userId: 'watcher-2222', said: '', notices: [] });
  await settle(13_000);

  console.log('Somebody with a room up is here by asking:');
  check('they ask the moment they arrive', waiterAsks.length > 0 && waiterAsks[0] - started < 3000, waiterAsks.map((t) => t - started));
  const gaps = waiterAsks.slice(1).map((t, i) => t - waiterAsks[i]);
  check('and again every few seconds - well inside the ninety that count as here', waiterAsks.length >= 3 && gaps.every((g) => g < 6000), gaps);

  console.log('\nSomebody only reading never is:');
  check('the watcher never asks the matchmaker', watcherAsks.length === 0, watcherAsks.length);
  check('and is never matched', !watcherMatched);

  console.log('\nLeaving stops it:');
  waiter.leave();
  watcher.leave();
  const left = waiterAsks.length;
  await settle(6000);
  check('a waiter who leaves steps out', waiterOut.length === 1);
  check('and asks nothing more', waiterAsks.length === left, waiterAsks.length - left);
  check('a watcher leaving has nothing to step out of', watcherOut.length === 0);

  console.log(failures ? `\n${failures} failed.\n` : '\nall good\n');
  process.exit(failures ? 1 : 0);
}

void main();
