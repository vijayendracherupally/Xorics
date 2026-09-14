/**
 * The engine's rules, purely.
 *
 *     node server/check-engine.ts
 *
 * `engine.ts` is the specification the database's matchmaker must follow;
 * `check-engine-sql.ts` proves the SQL does the same thing. This file proves
 * the specification says what was decided - above all the parts that are about
 * caring for people rather than arithmetic:
 *  - a room never counts against you;
 *  - the swap comes first;
 *  - a block is one pair's business, not a verdict;
 *  - somebody watched after reports is never put in front of somebody new;
 *  - the person who keeps helping is owed a room where they get helped;
 *  - two people alone are never made to stare at an empty lobby.
 */

import {
  allowed,
  CAN,
  crack,
  evaluate,
  expected,
  g,
  givingRun,
  isFit,
  MAX_RD,
  MIN_RD,
  moodOf,
  pairUp,
  play,
  rdAfter,
  reliability,
  roomsFor,
  seeded,
  START_RATING,
  START_RD,
  thresholds,
  type History,
  type Person,
  type Skill,
} from '../src/lib/engine.ts';
import { cleanFiling, cleanStart, cleanStory, withStory, type Filing } from '../src/lib/filing.ts';
import { pairKey } from '../src/lib/matching.ts';

let failures = 0;
function check(label: string, condition: boolean, detail?: unknown) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
}

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

function who(id: string, over: Partial<Person> = {}): Person {
  return {
    id,
    openedAt: NOW - 60_000,
    hereSince: NOW - 60_000,
    avoid: [],
    words: [],
    file: null,
    skills: {},
    base: { r: START_RATING, rd: START_RD },
    reliability: 0.75,
    mood: 'steady',
    giving: 0,
    watch: false,
    ...over,
  };
}

const none = (): History => ({});
const file = (area: Filing['area'], level: Filing['level'], kind: Filing['kind']): Filing => ({ area, level, kind });
const strong: Skill = { r: 1850, rd: 80 };

console.log('The numbers\n');
check('an opponent we know exactly counts fully', Math.abs(g(0) - 1) < 1e-12);
check('an uncertain opponent counts for less', g(350) < g(100) && g(100) < g(0));
check('equal strength is a coin toss', Math.abs(expected(1500, 1500, 0) - 0.5) < 1e-12);
check('more strength, better odds', expected(1700, 1500, 100) > 0.5);
check('uncertainty comes back with time away', rdAfter(60, 30) > 60 && rdAfter(60, 0) === 60);
check('but never past knowing nothing', rdAfter(300, 10_000) === MAX_RD);

console.log('\nWhat moves them:');
const fresh: Skill = { r: 1500, rd: 200 };
const easyLoss = play(fresh, 'easy', 'asked');
const hardLoss = play(fresh, 'hard', 'asked');
check('asking about something counts a little against the number', easyLoss.r < fresh.r);
check('stuck on an easy problem says more than stuck on a hard one', fresh.r - easyLoss.r > fresh.r - hardLoss.r);
check('stuck on a hard problem costs almost nothing', fresh.r - hardLoss.r < 15, fresh.r - hardLoss.r);
check('and asking can never RAISE it - not even about a hard one', hardLoss.r <= fresh.r, hardLoss.r);
check('being stuck still makes us surer of where somebody is', hardLoss.rd < fresh.rd);
const expert: Skill = { r: 1900, rd: 90 };
const helpedExpert = play(expert, 'easy', 'helped');
check('A ROOM NEVER COUNTS AGAINST YOU: helped, even far above the problem, never lowers it', helpedExpert.r >= expert.r);
check('but it is still evidence - we become surer', helpedExpert.rd < expert.rd);
check('a room that helped raises somebody below the problem', play(fresh, 'hard', 'helped').r > fresh.r);
check('"it helped some" can never lower it either', play(expert, 'easy', 'some').r >= expert.r);
check('solving it alone raises it', play(fresh, 'medium', 'solved').r > fresh.r);
check('explaining it to somebody who says it helped raises it', play(fresh, 'medium', 'gave').r > fresh.r);
let many = fresh;
for (let i = 0; i < 200; i += 1) many = play(many, 'medium', 'solved');
check('many games make us sure, never certain', many.rd >= MIN_RD && many.rd < 70, many.rd);

console.log('\nWhere sign-up puts somebody:');
const solid = seeded({ level: 'solid', strong: ['arrays'], weak: ['graphs'] });
check('"solid" starts above the middle, a little surer', solid.base.r === 1700 && solid.base.rd === 300);
check('an area they said they are comfortable in starts higher', solid.areas.arrays?.r === 1850);
check('an area they said they have not touched starts lower', solid.areas.graphs?.r === 1550);
check('saying nothing about level is the middle, knowing nothing', seeded({ level: null, strong: [], weak: [] }).base.r === START_RATING && seeded({ level: null, strong: [], weak: [] }).base.rd === START_RD);

console.log('\nReading what the model filed:');
check('a real area files', cleanFiling({ area: 'DP', level: 'hard', kind: 'why' })?.area === 'dp');
check('an area we do not know files nothing at all', cleanFiling({ area: 'quantum', level: 'hard' }) === null);
check('a missing level is the honest middle', cleanFiling({ area: 'graphs' })?.level === 'medium');
check('a missing kind stays missing', cleanFiling({ area: 'graphs', kind: 'vibes' })?.kind === null);
const start = cleanStart({ level: 'SOME', strong: ['arrays', 'arrays', 'junk', 'strings', 'trees', 'dp'], weak: ['arrays', 'graphs'] });
check('sign-up: at most three strong areas, real ones only', start.strong.join() === 'arrays,strings,trees');
check('sign-up: an area is never both strong and weak', start.weak.join() === 'graphs');

console.log('\nThe last problem that stumped them, told at sign-up:');
check('a story needs a real area and an outcome', cleanStory({ area: 'graphs', level: 'medium' }) === null && cleanStory({ area: 'vibes', did: 'looked' }) === null);
check('a story with no difficulty is the honest middle', cleanStory({ area: 'graphs', did: 'looked' })?.level === 'medium');
const looked = cleanStart({ level: '', strong: [], weak: [], story: { area: 'graphs', level: 'medium', did: 'looked' } });
check('looked at the answer on a medium one: that area starts lower', looked.weak.join() === 'graphs' && looked.strong.length === 0);
const cracked = cleanStart({ level: 'some', strong: ['arrays', 'strings', 'trees'], weak: ['dp'], story: { area: 'dp', level: 'hard', did: 'cracked' } });
check('cracked a hard one alone: strong there, first, and off the weak list', cracked.strong.join() === 'dp,arrays,strings' && cracked.weak.length === 0);
check('stuck on a hard one says nothing - that is ordinary', cleanStart({ story: { area: 'dp', level: 'hard', did: 'stuck' } }).weak.length === 0);
check('cracking an easy one says nothing', cleanStart({ story: { area: 'arrays', level: 'easy', did: 'cracked' } }).strong.length === 0);
check('a hint says nothing either way', withStory({ level: null, strong: [], weak: [] }, { area: 'trees', level: 'medium', did: 'hinted' }).strong.length === 0);
check('the story never sets the level', looked.level === null && cracked.level === 'some');
// The story is one game, so it should land about where the engine would put
// somebody after playing that game from nothing.
const upByStory = seeded(cleanStart({ story: { area: 'dp', level: 'medium', did: 'cracked' } })).areas.dp?.r ?? 0;
const upByGame = play({ r: START_RATING, rd: START_RD }, 'medium', 'solved').r;
check('cracked alone lands near where one game would', Math.abs(upByStory - upByGame) < 100, [upByStory, Math.round(upByGame)]);
const downByStory = seeded(looked).areas.graphs?.r ?? 0;
const downByGame = play({ r: START_RATING, rd: START_RD }, 'medium', 'asked').r;
check('looked at the answer lands near where one game would', Math.abs(downByStory - downByGame) < 100, [downByStory, Math.round(downByGame)]);

console.log('\nThe other two numbers:');
check('somebody we know nothing about is assumed to turn up', reliability([], 0) === 0.75);
check('people who say they worked at it raise it', reliability(['yes', 'yes', 'yes', 'yes'], 0) > 0.9);
check('people who say they did not lower it', reliability(['no', 'no', 'no'], 0) < 0.4);
check('a no-show takes a little off', reliability([], 1) < reliability([], 0));
check('and it never goes below nothing', reliability(['no'], 20) === 0);
check('under two real rooms is new', moodOf([{ happened: 'yes', helped: 'yes' }]) === 'new');
check('two of the last three did not help: a bad run', moodOf([{ happened: 'yes', helped: 'no' }, { happened: 'dropped', helped: null }, { happened: 'yes', helped: 'yes' }]) === 'bad');
check('three that helped: a good run', moodOf([{ happened: 'yes', helped: 'yes' }, { happened: 'yes', helped: 'yes' }, { happened: 'yes', helped: 'yes' }]) === 'good');
check('otherwise steady', moodOf([{ happened: 'yes', helped: 'some' }, { happened: 'yes', helped: 'yes' }]) === 'steady');
check('giving without getting is counted from the newest', givingRun([{ gave: true, got: false }, { gave: true, got: false }, { gave: true, got: true }, { gave: true, got: false }]) === 2);

console.log('\nWho sits with whom - the example he was shown:');
// Riya: can write house robber's recursion, cannot see why the table works.
// Priya: stuck on house robber for the same reason. Arjun: got past dp tables
// last week, and is stuck on bfs versus dfs - which Riya knows.
const riya = who('riya', { file: file('dp', 'medium', 'why'), skills: { graphs: strong }, openedAt: NOW - 300_000 });
const priya = who('priya', { file: file('dp', 'medium', 'why'), openedAt: NOW - 200_000 });
const arjun = who('arjun', { file: file('graphs', 'medium', 'idea'), skills: { dp: strong }, openedAt: NOW - 100_000 });
const ra = evaluate(riya, arjun, {}, NOW);
const rp = evaluate(riya, priya, {}, NOW);
check('Riya and Arjun are a swap - the first choice', isFit(ra) && ra.level === 1, ra);
check('Riya and Priya, same area and same stuck - fourth', isFit(rp) && rp.level === 4, rp);
const pairs = pairUp([riya, priya, arjun], none, NOW);
check('the engine puts Riya with Arjun, not with Priya', pairs.length === 1 && pairs[0].a === 'arjun' && pairs[0].b === 'riya', pairs);
check('crack() is how likely somebody is to solve the other one\'s problem', (crack(arjun, riya) ?? 0) > CAN && (crack(priya, riya) ?? 1) < CAN);

console.log('\nThe other choices:');
const ahead = evaluate(who('x', { file: file('trees', 'medium', 'code') }), who('y', { skills: { trees: strong } }), {}, NOW);
check('somebody who can crack your problem is second', isFit(ahead) && ahead.level === 2, ahead);
const differentKind = evaluate(who('x', { file: file('trees', 'medium', 'code') }), who('y', { file: file('trees', 'easy', 'edge') }), {}, NOW);
check('same area, different kind of stuck is third', isFit(differentKind) && differentKind.level === 3, differentKind);
const strangers = evaluate(who('x', { file: file('trees', 'medium', 'code') }), who('y', { file: file('graphs', 'medium', 'idea') }), {}, NOW);
check('two unknowns in different areas: anybody reliable, fifth', isFit(strangers) && strangers.level === 5, strangers);
const unreliable = evaluate(who('x', { reliability: 0.4 }), who('y'), {}, NOW);
check('when one is not reliable: anybody at all, sixth', isFit(unreliable) && unreliable.level === 6, unreliable);
check('two strangers on a medium problem do not look like they can help each other', !isFit(strangers) || strangers.level > 2);
const flip = evaluate(arjun, riya, {}, NOW);
check('it is the same answer whichever way round', isFit(ra) && isFit(flip) && ra.level === flip.level && Math.abs(ra.score - flip.score) < 1e-12);

console.log('\nWith nothing filed, the words still count - but never the "stuck" words:');
const wordsTwo = evaluate(who('x', { words: ['coin', 'change'] }), who('y', { words: ['coin', 'change', 'memo'] }), {}, NOW);
check('two shared topic words: third', isFit(wordsTwo) && wordsTwo.level === 3, wordsTwo);
const wordsOne = evaluate(who('x', { words: ['dfs'] }), who('y', { words: ['dfs', 'graph'] }), {}, NOW);
check('one: fourth', isFit(wordsOne) && wordsOne.level === 4, wordsOne);

console.log('\nNever:');
check('a blocked pair', evaluate(riya, arjun, { blocked: true }, NOW) === 'blocked');
check('a pair one of them just turned away at the door', evaluate({ ...riya, avoid: [pairKey('riya', 'arjun')] }, arjun, {}, NOW) === 'refused');
check('a pairing that lapsed a moment ago', evaluate(riya, arjun, { lapsedAt: NOW - 10_000 }, NOW) === 'lapsed');
check('but a lapse a few minutes ago is forgotten', isFit(evaluate(riya, arjun, { lapsedAt: NOW - 5 * 60_000 }, NOW)));
check('"not again" inside a week', evaluate(riya, arjun, { notAgainAt: NOW - 2 * DAY }, NOW) === 'not-again');
const later = evaluate(riya, arjun, { notAgainAt: NOW - 10 * DAY }, NOW);
check('after a week, only when nothing else is left', isFit(later) && later.level === 6, later);
check('WATCHED AFTER REPORTS, NEVER WITH SOMEBODY NEW', evaluate(who('w', { watch: true }), who('n', { mood: 'new' }), {}, NOW) === 'watch-new');
check('watched, with somebody established, still gets a room', isFit(evaluate(who('w', { watch: true }), who('s'), {}, NOW)));
check('a block only ever touches that one pair', isFit(evaluate(who('p', { avoid: [pairKey('p', 'someone-else')] }), who('q'), {}, NOW)));

console.log('\nThe one who keeps giving is owed a room where they get:');
const helper = who('h', { skills: { trees: strong } });
const fresh2 = evaluate(helper, who('x', { file: file('trees', 'medium', 'code') }), {}, NOW);
const tired = evaluate({ ...helper, giving: 2 }, who('x', { file: file('trees', 'medium', 'code') }), {}, NOW);
check('normally, somebody ahead is second', isFit(fresh2) && fresh2.level === 2);
check('after two rooms of only giving, the same pairing drops a place', isFit(tired) && tired.level === 3, tired);
const tiredSwap = evaluate({ ...riya, giving: 3 }, arjun, {}, NOW);
check('a swap is never demoted - both of them get', isFit(tiredSwap) && tiredSwap.level === 1);

console.log('\nCare:');
const newcomer = who('n', { mood: 'new', file: file('arrays', 'easy', 'idea') });
const steady = evaluate(newcomer, who('r', { reliability: 0.95 }), {}, NOW);
const shaky = evaluate(newcomer, who('u', { reliability: 0.62 }), {}, NOW);
check('somebody new is steered to the more reliable of two', isFit(steady) && isFit(shaky) && steady.level === shaky.level && steady.score > shaky.score);
const bothNew = evaluate(newcomer, who('m', { mood: 'new', reliability: 0.95 }), {}, NOW);
check('two people who both need care are the less good pairing', isFit(bothNew) && isFit(steady) && bothNew.score < steady.score);
check('people who kept each other are preferred', (() => {
  const k = evaluate(who('a'), who('b'), { kept: true }, NOW);
  const n = evaluate(who('a'), who('b'), {}, NOW);
  return isFit(k) && isFit(n) && k.score > n.score;
})());

console.log('\nPatience:');
check('with two people, anybody within six seconds', allowed(6, 2) === 6 && allowed(0, 2) === 3);
check('in a busy lobby, a fresh arrival holds out for the first two', allowed(0, 40) === 2);
check('and still opens up in the end', allowed(150, 40) === 6);
check('more people always means more patience, never less', thresholds(2)[5] < thresholds(5)[5] && thresholds(5)[5] < thresholds(12)[5] && thresholds(12)[5] < thresholds(40)[5]);

console.log('\nPairing a room full of people:');
const alone = [who('a', { hereSince: NOW - 7_000 }), who('b', { hereSince: NOW - 7_000 })];
check('two strangers alone are paired, nobody better is coming', pairUp(alone, none, NOW).length === 1);
const justArrived = [who('a', { hereSince: NOW, reliability: 0.3 }), who('b', { hereSince: NOW, reliability: 0.3 })];
check('but not in the same instant they arrive, when neither is reliable', pairUp(justArrived, none, NOW).length === 0);
const blockedPair = pairUp([who('a', { hereSince: NOW - 999_000 }), who('b', { hereSince: NOW - 999_000 })], () => ({ blocked: true }), NOW);
check('a blocked pair is never paired, however long they wait', blockedPair.length === 0);
const crowd = [
  who('u1', { file: file('dp', 'medium', 'why'), skills: { graphs: strong }, openedAt: NOW - 50_000 }),
  who('u2', { file: file('graphs', 'medium', 'idea'), skills: { dp: strong }, openedAt: NOW - 40_000 }),
  who('u3', { file: file('trees', 'easy', 'code'), openedAt: NOW - 400_000, hereSince: NOW - 400_000 }),
  who('u4', { file: file('trees', 'easy', 'edge'), openedAt: NOW - 300_000, hereSince: NOW - 300_000 }),
  who('u5', { openedAt: NOW - 1_000, hereSince: NOW - 1_000 }),
];
const canonical = JSON.stringify(pairUp(crowd, none, NOW));
const shuffled = [[crowd[4], crowd[2], crowd[0], crowd[3], crowd[1]], [...crowd].reverse()];
check('every order of the list gives the same pairing', shuffled.every((s) => JSON.stringify(pairUp(s, none, NOW)) === canonical), canonical);
check('the swap is made', canonical.includes('"a":"u1","b":"u2"'));
check('the two in the same area are made', canonical.includes('"a":"u3","b":"u4"'));
check('the one who just arrived waits', !canonical.includes('u5'));

console.log('\nThe Rooms list, for the person reading it:');
const reader = who('me', { file: file('dp', 'medium', 'why'), skills: { graphs: strong } });
const owners = [
  who('oldest', { openedAt: NOW - 9 * 3_600_000, reliability: 0.4 }),
  who('same', { file: file('dp', 'medium', 'why'), openedAt: NOW - 3_600_000 }),
  who('swap', { file: file('graphs', 'medium', 'idea'), skills: { dp: strong }, openedAt: NOW - 60_000 }),
  who('ahead', { skills: { dp: strong }, file: file('arrays', 'hard', 'idea'), openedAt: NOW - 120_000 }),
  who('blocked', { openedAt: NOW - 30_000 }),
];
const order = roomsFor(reader, owners, (a, b) => (b === 'blocked' || a === 'blocked' ? { blocked: true } : {}), NOW);
check('the best room for them comes first', order[0] === 'swap', order);
check('THE LONGEST-WAITING ROOM IS NEVER BELOW SECOND', order.indexOf('oldest') <= 1, order);
check('a blocked room is not listed', !order.includes('blocked'));
const watchedOrder = roomsFor(who('new', { mood: 'new' }), [who('w', { watch: true, openedAt: NOW - 10_000 }), who('a', { openedAt: NOW - 20_000 }), who('b', { openedAt: NOW - 30_000 })], none, NOW);
check('a room the matcher would never give somebody new goes last, not away', watchedOrder[watchedOrder.length - 1] === 'w', watchedOrder);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
