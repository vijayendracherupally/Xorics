/**
 * Tests for the matching rules.
 *
 *     node server/check-matching.ts
 *
 * The property that matters most here is determinism. Every browser computes
 * the pairing independently from its own copy of the waiting list, and they
 * only end up in the same room because they all reach the same answer. If that
 * ever stops being true, two people get sent to different rooms and each sits
 * alone wondering where the other went - a bug that would be almost impossible
 * to reproduce by hand.
 *
 * The second thing being protected is that NOTHING IS MATCHED ON A LABEL. There
 * is no topic and no level in here any more. What two people are paired on is
 * the overlap in the words that carried when they spoke - the same words they
 * watched light up while they said them.
 */

import {
  carried,
  computePairs,
  eligible,
  ladderFor,
  pairKey,
  partnerFor,
  roomIdFor,
  shared,
  stageOf,
  type WaitingPeer,
} from '../src/lib/matching.ts';

let failures = 0;

function check(label: string, condition: boolean) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}`);
}

const NOW = 1_700_000_000_000;

/** A busy lobby, so eligibility is tested against real patience. */
const CROWD = 40;

function peer(id: string, opts: { said?: string; waitedSec?: number } = {}): WaitingPeer {
  return {
    id,
    said: opts.said ?? '',
    notices: [],
    joinedAt: NOW - (opts.waitedSec ?? 0) * 1000,
  };
}

const COIN = 'I am on coin change and the recursion times out';
const MEMO = 'coin change again, my memo version and I do not get why it works';
const ISLANDS = 'islands in a grid with dfs, I never know where to begin';
const CLONE = 'clone graph with a hashmap and dfs';

console.log('Matching rules\n');

console.log('What is matched on is what the person watched light up:');
check('the weighed words come out', carried(COIN).has('coin') && carried(COIN).has('recursion'));
check('filler is not matched on', !carried(COIN).has('the') && !carried(COIN).has('and'));
check('two people on the same thing overlap', shared(peer('a', { said: COIN }), peer('b', { said: MEMO })) >= 2);
check(
  'two people on different things barely do',
  shared(peer('a', { said: COIN }), peer('b', { said: ISLANDS })) === 0,
);
check('nothing said, nothing to match on', carried('').size === 0);
// Measured 12 September: a graphs doubt and a dp doubt paired instantly on
// "stuck", "why" and "don't know". Everybody says them; they are not a topic.
check(
  'being stuck is not a topic - the stuck words alone never pair two people',
  shared(
    peer('a', { said: "I'm stuck on dp and I don't know why the table works" }),
    peer('b', { said: "I'm stuck on graphs and I don't know why bfs is right" }),
  ) === 0,
);
check('but the screen still lights them up', carried("I'm stuck and I don't know why").has('stuck'));

console.log('\nPatience scales with how many people are actually here:');
// The tier that matters most: this product will have two people in it for a
// long time yet, and making those two sit out a busy lobby's ladder is the
// difference between a working product and an empty one.
check('a fresh arrival is always at the narrowest rung', stageOf(peer('a'), NOW, 2) === 0);
check(
  'with only two people, anyone will do within seconds',
  stageOf(peer('a', { waitedSec: 7 }), NOW, 2) === 2,
);
check(
  'the same seven seconds buys nothing in a handful',
  stageOf(peer('a', { waitedSec: 7 }), NOW, 5) === 0,
);
check('a busy lobby holds out properly', stageOf(peer('a', { waitedSec: 60 }), NOW, 40) === 1);
check('and still opens up eventually', stageOf(peer('a', { waitedSec: 150 }), NOW, 40) === 2);
check(
  'more people always means more patience, never less',
  ladderFor(2)[2] < ladderFor(5)[2] &&
    ladderFor(5)[2] < ladderFor(12)[2] &&
    ladderFor(12)[2] < ladderFor(100)[2],
);

console.log('\nTwo people alone are not made to stare at each other:');
const onlyTwo = [
  peer('a', { said: COIN, waitedSec: 8 }),
  peer('b', { said: ISLANDS, waitedSec: 8 }),
];
check('nothing in common, but nobody else is coming, so they pair', computePairs(onlyTwo, NOW).length === 1);
check(
  'the same two in a busy room would still be waiting',
  computePairs(
    [...onlyTwo, ...Array.from({ length: 20 }, (_, i) => peer(`f${i}`, { said: CLONE }))],
    NOW,
  ).every(([x, y]) => !((x === 'a' && y === 'b') || (x === 'b' && y === 'a'))),
);

console.log('\nWho is allowed to pair:');
const coin = peer('a', { said: COIN });
const memo = peer('b', { said: MEMO });
const islands = peer('c', { said: ISLANDS });
const clone = peer('d', { said: CLONE });

check('a real overlap pairs immediately', eligible(coin, memo, NOW, CROWD));
check('no overlap does not pair immediately', !eligible(coin, islands, NOW, CROWD));
check(
  'one shared word pairs once somebody has waited 45s',
  eligible(peer('c', { said: ISLANDS, waitedSec: 45 }), clone, NOW, CROWD),
);
check(
  'one shared word is still not enough before then',
  !eligible(peer('c', { said: ISLANDS }), clone, NOW, CROWD),
);
check(
  'in a busy lobby, anyone pairs once the wait is long enough',
  eligible(peer('a', { said: COIN, waitedSec: 150 }), islands, NOW, CROWD),
);
check(
  'and that same wait is not required when nobody else is here',
  eligible(peer('a', { said: COIN, waitedSec: 7 }), islands, NOW, 2),
);
check('somebody who said nothing does not match on emptiness', !eligible(peer('a'), peer('b'), NOW, CROWD));
check('nobody pairs with themselves', !eligible(coin, coin, NOW, CROWD));

console.log('\nWidening never removes a match that already qualified:');
check(
  'a strong overlap still pairs at the widest rung',
  eligible(coin, peer('b', { said: MEMO, waitedSec: 400 }), NOW, CROWD),
);

console.log('\nA block outranks every rung of the ladder:');
const blockKey = pairKey('a', 'b');
const blockedA = { ...peer('a', { said: COIN, waitedSec: 300 }), avoid: [blockKey] };
const blockedB = peer('b', { said: MEMO, waitedSec: 300 });
check('blocked pair never matches, however well they overlap', !eligible(blockedA, blockedB, NOW, CROWD));
check('blocked pair never matches at the widest rung', !eligible(blockedA, blockedB, NOW + 600_000, CROWD));
check(
  'the block holds when only the other side is carrying it',
  !eligible(peer('a', { said: COIN }), { ...peer('b', { said: MEMO }), avoid: [blockKey] }, NOW, CROWD),
);
check(
  'unrelated people are unaffected by a block',
  eligible({ ...peer('c', { said: COIN }), avoid: [blockKey] }, peer('d', { said: MEMO }), NOW, CROWD),
);
check('the pair key does not depend on order', pairKey('a', 'b') === pairKey('b', 'a'));

console.log('\nA blocked pair is left out of the group pairing:');
const blockedCrowd = [
  { ...peer('x', { said: COIN, waitedSec: 10 }), avoid: [pairKey('x', 'y')] },
  peer('y', { said: MEMO, waitedSec: 10 }),
  peer('z', { said: MEMO, waitedSec: 1 }),
];
const blockedPairs = computePairs(blockedCrowd, NOW);
check('the blocked two are not put together', !JSON.stringify(blockedPairs).includes('"x","y"'));
check('one of them still gets the third person', blockedPairs.length === 1);

console.log('\nEvery browser reaches the same pairing:');
const crowd = [
  peer('u1', { said: COIN, waitedSec: 5 }),
  peer('u2', { said: MEMO, waitedSec: 3 }),
  peer('u3', { said: ISLANDS, waitedSec: 200 }),
  peer('u4', { said: CLONE, waitedSec: 150 }),
  peer('u5', { said: 'lru cache with a doubly linked list', waitedSec: 1 }),
];
const canonical = JSON.stringify(computePairs(crowd, NOW));
const shuffles = [
  [crowd[4], crowd[0], crowd[3], crowd[1], crowd[2]],
  [crowd[2], crowd[1], crowd[4], crowd[3], crowd[0]],
  [...crowd].reverse(),
];
check(
  'the answer does not depend on list order',
  shuffles.every((s) => JSON.stringify(computePairs(s, NOW)) === canonical),
);
check('the two who overlap are paired', canonical.includes('"u1","u2"'));
check('an odd one out is simply left waiting', computePairs(crowd, NOW).length === 2);

console.log('\nLongest wait is served first:');
const queue = [
  peer('old', { said: COIN, waitedSec: 300 }),
  peer('new', { said: MEMO, waitedSec: 1 }),
  peer('mid', { said: MEMO, waitedSec: 100 }),
];
const served = computePairs(queue, NOW);
check('exactly one pair comes out of three people', served.length === 1);
check(
  'the longest waiter is served, and takes the longest-waiting partner open to them',
  JSON.stringify(served[0]) === JSON.stringify(['mid', 'old']),
);
check(
  'the newest arrival is the one left waiting',
  !JSON.stringify(served).includes('"new"'),
);

console.log('\nBoth sides of a pair agree:');
check(
  'partner lookup is symmetric',
  partnerFor('u1', crowd, NOW) === 'u2' && partnerFor('u2', crowd, NOW) === 'u1',
);
check('room name is the same from either side', roomIdFor('u1', 'u2') === roomIdFor('u2', 'u1'));
check('different pairs get different rooms', roomIdFor('u1', 'u2') !== roomIdFor('u3', 'u4'));
check('room name leaks neither id', !roomIdFor('alice-uuid', 'bob-uuid').includes('alice'));

console.log('\nNobody waiting:');
check('an empty queue produces no pairs', computePairs([], NOW).length === 0);
check('one person alone stays alone', computePairs([peer('solo')], NOW).length === 0);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
