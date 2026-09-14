/**
 * What the relay service hands back, cleaned into a list the browser takes.
 *
 *     node server/check-relay.ts
 */

import { cleanServers, relays } from '../src/lib/relay.ts';

let failed = 0;
function ok(name: string, got: unknown, want: unknown) {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  const pass = a === b;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass ? '' : `\n          got    ${a}\n          wanted ${b}`}`);
  if (!pass) failed += 1;
}

const TURN = {
  urls: [
    'turn:turn.cloudflare.com:3478?transport=udp',
    'turn:turn.cloudflare.com:53?transport=udp',
    'turn:turn.cloudflare.com:3478?transport=tcp',
    'turns:turn.cloudflare.com:5349?transport=tcp',
    'turns:turn.cloudflare.com:443?transport=tcp',
  ],
  username: 'u1',
  credential: 'c1',
};
const KEPT_TURN = {
  urls: [
    'turn:turn.cloudflare.com:3478?transport=udp',
    'turn:turn.cloudflare.com:3478?transport=tcp',
    'turns:turn.cloudflare.com:5349?transport=tcp',
    'turns:turn.cloudflare.com:443?transport=tcp',
  ],
  username: 'u1',
  credential: 'c1',
};

console.log('\nthe shapes that arrive');
ok(
  'a list under iceServers (the current endpoint), port 53 dropped',
  cleanServers({
    iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] }, TURN],
  }),
  [{ urls: ['stun:stun.cloudflare.com:3478'] }, KEPT_TURN],
);
ok('one server under iceServers (the older endpoint)', cleanServers({ iceServers: TURN }), [KEPT_TURN]);
ok('a bare list', cleanServers([TURN]), [KEPT_TURN]);
ok('a single url as a string', cleanServers([{ urls: 'turn:a.example:3478', username: 'u', credential: 'c' }]), [
  { urls: ['turn:a.example:3478'], username: 'u', credential: 'c' },
]);
ok('the old `url` spelling', cleanServers([{ url: 'stun:a.example:3478' }]), [{ urls: ['stun:a.example:3478'] }]);

console.log('\nwhat must never reach the browser');
ok('a relay with no credential is dropped', cleanServers([{ urls: ['turn:a.example:3478'], username: 'u' }]), []);
ok(
  'a mixed server without credentials keeps only its STUN half',
  cleanServers([{ urls: ['stun:a.example:3478', 'turn:a.example:3478'] }]),
  [{ urls: ['stun:a.example:3478'] }],
);
ok('an address that is not stun/turn', cleanServers([{ urls: ['https://evil.example', 'javascript:alert(1)'] }]), []);
ok('only port 53', cleanServers([{ urls: ['stun:a.example:53'] }]), []);
ok('port 5349 is not port 53', cleanServers([{ urls: ['stun:a.example:5349'] }]), [{ urls: ['stun:a.example:5349'] }]);
ok('the same address twice', cleanServers([{ urls: ['stun:a.example:3478', 'stun:a.example:3478'] }]), [
  { urls: ['stun:a.example:3478'] },
]);
ok('non-string credentials', cleanServers([{ urls: ['turn:a.example'], username: 1, credential: {} }]), []);
ok('nothing', cleanServers(null), []);
ok('a string', cleanServers('turn:a.example'), []);
ok('an error body', cleanServers({ success: false, errors: [{ message: 'bad token' }] }), []);
ok(
  'never more than three servers',
  cleanServers([1, 2, 3, 4, 5].map((n) => ({ urls: [`stun:s${n}.example:3478`] }))).length,
  3,
);

console.log('\nwhether a list can relay');
ok('a relay with credentials', relays(cleanServers([TURN])), true);
ok('STUN alone', relays(cleanServers([{ urls: ['stun:a.example:3478'] }])), false);
ok('an empty list', relays([]), false);

console.log(failed === 0 ? '\nall good\n' : `\n${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
