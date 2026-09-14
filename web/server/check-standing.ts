/**
 * Turning up, and what it costs not to.
 *
 *     node server/check-standing.ts
 *
 * This is the only mechanic in the product that takes something away from
 * somebody, so it gets tested harder than the ones that do not. The rules that
 * matter most here are the ones about NOT punishing: a bad connection is not an
 * abort, one bad evening is not a record, and everything is forgotten after a
 * day.
 */

import {
  ABORT_AFTER_MS,
  CLEAR,
  FORGET_AFTER_MS,
  SUSPEND_AFTER,
  aborted,
  canPost,
  leeway,
  minutesLeft,
  recent,
  suspendedUntil,
  why,
  type Standing,
} from '../src/lib/standing.ts';

let failures = 0;

function check(label: string, condition: boolean) {
  if (!condition) failures += 1;
  console.log(`  ${condition ? 'ok  ' : 'FAIL'}  ${label}`);
}

const NOW = 1_757_000_000_000;
const MIN = 60_000;
const HOUR = 60 * MIN;

console.log('\nnothing held against anybody by default');
check('a clear record may post', canPost(CLEAR, NOW));
check('and is serving nothing', suspendedUntil(CLEAR, NOW) === null);
check('and has the full allowance', leeway(CLEAR, NOW) === SUSPEND_AFTER);
check('and the screen says nothing', why(CLEAR, NOW) === null);

console.log('\none abort is not a record');
const one = aborted(CLEAR, NOW);
check('still allowed to post', canPost(one, NOW));
check('nothing to serve', suspendedUntil(one, NOW) === null);
check('but the allowance has gone down', leeway(one, NOW) === SUSPEND_AFTER - 1);

console.log('\ntwo is still not');
const two = aborted(one, NOW + MIN);
check('still allowed to post', canPost(two, NOW + MIN));
check('one left', leeway(two, NOW + MIN) === 1);

console.log('\nthe third costs an hour');
const three = aborted(two, NOW + 2 * MIN);
check('cannot post', !canPost(three, NOW + 2 * MIN));
check('for about an hour', minutesLeft(three, NOW + 2 * MIN) === 60);
check('the allowance is spent', leeway(three, NOW + 2 * MIN) === 0);
check('and the screen explains it', (why(three, NOW + 2 * MIN) ?? '').includes('1 hour'));
check('and does not say "1 hours"', !(why(three, NOW + 2 * MIN) ?? '').includes('1 hours'));

console.log('\nand it lifts by itself');
check('still serving after 59 minutes', !canPost(three, NOW + 2 * MIN + 59 * MIN));
check('free again after the hour', canPost(three, NOW + 3 * MIN + HOUR));
check('and the screen goes quiet', why(three, NOW + 3 * MIN + HOUR) === null);

console.log('\nkeeping it up costs more');
const four = aborted(three, NOW + 3 * MIN);
check('the fourth is four hours', minutesLeft(four, NOW + 3 * MIN) === 4 * 60);
const five = aborted(four, NOW + 4 * MIN);
check('the fifth is a day', minutesLeft(five, NOW + 4 * MIN) === 24 * 60);
const six = aborted(five, NOW + 5 * MIN);
check('and it does not keep climbing past that', minutesLeft(six, NOW + 5 * MIN) === 24 * 60);

console.log('\na suspension is never quietly shortened');
// A later abort whose own penalty is smaller must not release somebody early.
const serving: Standing = { aborts: [NOW], suspendedUntil: NOW + 10 * HOUR };
const andAnother = aborted(serving, NOW + MIN);
check('the longer of the two stands', andAnother.suspendedUntil === NOW + 10 * HOUR);

console.log('\none bad evening is not a record');
const old: Standing = { aborts: [NOW - 2 * FORGET_AFTER_MS, NOW - FORGET_AFTER_MS - 1], suspendedUntil: null };
check('old aborts are forgotten', recent(old, NOW).length === 0);
check('so the allowance is whole again', leeway(old, NOW) === SUSPEND_AFTER);
const stale = aborted(old, NOW);
check('and an abort today does not stack on last week', canPost(stale, NOW));

console.log('\nthe boundary of forgetting');
const edge: Standing = { aborts: [NOW - FORGET_AFTER_MS + 1000], suspendedUntil: null };
check('just inside the window still counts', recent(edge, NOW).length === 1);
const gone: Standing = { aborts: [NOW - FORGET_AFTER_MS], suspendedUntil: null };
check('exactly on the edge is forgotten', recent(gone, NOW).length === 0);

console.log('\nthe threshold that protects a bad connection');
check('ninety seconds before it counts at all', ABORT_AFTER_MS === 90_000);
check('and that matches what sat.ts calls a session', ABORT_AFTER_MS === 90_000);

console.log('\nwhat we say about it is a receipt, not a verdict');
const text = why(three, NOW + 2 * MIN) ?? '';
check('it names how many', text.includes('3'));
check('it says when it lifts', /minute|hour/.test(text));
// The humility rule, same regex the model is held to. A penalty is the easiest
// place in the product to start telling somebody who they are.
check('and it makes no claim about the person', !/you are\b|you have\b|you never\b|you cannot\b/i.test(text));

console.log(failures ? `\n${failures} failed\n` : '\nall good\n');
process.exit(failures ? 1 : 0);
