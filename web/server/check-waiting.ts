/**
 * Waiting survives moving around the product.
 *
 * His report on 10 September: "traveling to another route or another feature
 * breaks". One way it broke for real: the lobby lived inside `/lobby`, so a
 * person waiting who tapped Write-ups vanished from everybody's list. The
 * lobby is owned by the root layout now, and this pins the rule that decides
 * when its connection opens, stays and closes.
 *
 *   node server/check-waiting.ts
 */

import { connectionKey, modeFor, type WaitFacts } from '../src/lib/waiting.ts';

let failed = 0;
function ok(name: string, pass: boolean) {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}`);
  if (!pass) failed += 1;
}
function section(name: string) {
  console.log(`\n${name}`);
}

const ME = 'user-1';
const SAID = 'I get the recursion but not why the memo table is two dimensional';
const NOTES = ['reads like it goes wrong before any code is written'];

const facts = (path: string, roomUp: boolean, over: Partial<WaitFacts> = {}): WaitFacts => ({
  signedIn: true,
  configured: true,
  path,
  roomUp,
  ...over,
});

const keyAt = (path: string, roomUp: boolean, said = SAID, notes = NOTES) => {
  const mode = modeFor(facts(path, roomUp));
  return connectionKey(mode, ME, said, notes);
};

// Every screen somebody can be on while their room is up, bar the room itself.
const EVERYWHERE = [
  '/',
  '/home',
  '/lobby',
  '/speak',
  '/understood',
  '/experiences',
  '/experiences/abc123',
  '/write-up',
  '/record',
  '/assessment',
  '/return',
  '/debrief',
];

section('with a room up, the lobby follows you everywhere');
ok(
  'every screen is WAITING',
  EVERYWHERE.every((p) => modeFor(facts(p, true)) === 'waiting'),
);
const home = keyAt('/home', true);
ok('and the connection is the SAME one on every screen', EVERYWHERE.every((p) => keyAt(p, true) === home));
ok('which is a real connection, not the empty key', home !== '');

section('a room is the one place you are not in the lobby');
ok('inside a room it is OFF even with a room up', modeFor(facts('/room/ABC', true)) === 'off');
ok('and there is no connection to keep', keyAt('/room/ABC', true) === '');

section('without a room up you watch on Rooms, where you may knock, and nowhere else');
ok('Rooms watches', modeFor(facts('/lobby', false)) === 'watching');
// 21 October: Home asks for the count instead of holding a connection that is
// sent every arrival and departure - see waiting.ts.
ok('Home does not hold a connection to count the lobby', modeFor(facts('/home', false)) === 'off');
ok('the front page does not (it is for strangers too)', modeFor(facts('/', false)) === 'off');
ok('a door open keeps the connection whatever the screen behind it', ['/home', '/experiences', '/record'].every((p) => modeFor(facts(p, false, { atDoor: true })) === 'watching'));
ok('and with a room up, a door changes nothing about waiting', modeFor(facts('/speak', true, { atDoor: true })) === 'waiting');
ok(
  'everywhere else is OFF - nobody is counted for reading a write-up',
  ['/speak', '/experiences', '/record', '/write-up'].every((p) => modeFor(facts(p, false)) === 'off'),
);
ok('a watcher carries no sentence', !keyAt('/lobby', false).includes(SAID));

section('what changes the connection, and what must not');
ok('putting a room up changes it (watching becomes waiting)', keyAt('/lobby', false) !== keyAt('/lobby', true));
ok('revising the sentence changes it', keyAt('/home', true, `${SAID} and the base case`) !== home);
ok('trailing space from a save does not', keyAt('/home', true, `${SAID}  `) === home);
ok('the same notices after a save do not', keyAt('/home', true, SAID, [...NOTES]) === home);
ok('different notices do', keyAt('/home', true, SAID, ['sounds like it happens under pressure']) !== home);

section('owing an answer about the last room takes you out of the lobby, not off the screen');
// His rule, 12 September: feedback after every room is not optional, and the
// enforcement is that nobody walks into the next room without giving it.
ok(
  'with a room up and an answer owed, nobody can match or knock on you anywhere',
  EVERYWHERE.every((p) => modeFor(facts(p, true, { owed: true })) !== 'waiting'),
);
ok('you can still read who is here on Rooms', modeFor(facts('/lobby', true, { owed: true })) === 'watching');
ok('answering puts you straight back to waiting', modeFor(facts('/lobby', true, { owed: false })) === 'waiting');
ok('not knowing yet is not owing - a slow read never takes a room down', modeFor(facts('/lobby', true)) === 'waiting');

section('without the checks, you read Rooms but are never in it');
// His rule, 15 September: nobody meets anybody on a username and a password alone.
ok(
  'with a room up and the checks not done, nobody can match or knock on you anywhere',
  EVERYWHERE.every((p) => modeFor(facts(p, true, { unchecked: true })) !== 'waiting'),
);
ok('you can still read who is here on Rooms', modeFor(facts('/lobby', true, { unchecked: true })) === 'watching');
ok('doing them puts you straight back to waiting', modeFor(facts('/lobby', true, { unchecked: false })) === 'waiting');

section('nobody is in the lobby who should not be');
ok('signed out is OFF everywhere', EVERYWHERE.every((p) => modeFor(facts(p, true, { signedIn: false })) === 'off'));
ok('no Supabase project is OFF everywhere', EVERYWHERE.every((p) => modeFor(facts(p, true, { configured: false })) === 'off'));
ok('no user means no key, whatever the mode', connectionKey('waiting', null, SAID, NOTES) === '');

console.log(failed ? `\n${failed} failed` : '\nall good');
// exitCode, not exit(): on Windows an immediate exit while stdout is a pipe
// trips a libuv assertion and the results never print.
process.exitCode = failed ? 1 : 0;
