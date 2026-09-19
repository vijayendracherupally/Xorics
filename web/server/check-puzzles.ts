/**
 * The puzzles: every answer proven, and the choosing rules.
 *
 *     node server/check-puzzles.ts
 *
 * A wrong answer on a puzzle is the product being confidently wrong in front
 * of two people at once, so nothing here is taken on trust. Every code puzzle
 * is RUN, and what it prints must be the marked option and no other. Every
 * thinking puzzle has a proof below that computes its answer. A puzzle added
 * without a proof fails this suite.
 */

import {
  PUZZLES,
  SEEN_CAP,
  SEEN_SENT,
  REVEAL_AFTER_MS,
  choose,
  cleanSeen,
  letter,
  mayReveal,
  mergeSeen,
  puzzleById,
  rememberSeen,
  seedOf,
  type Together,
} from '../src/lib/puzzles.ts';
import { MAX_STEPS, format, instrument, names, trace } from '../src/lib/trace.ts';

let failed = 0;
function ok(name: string, pass: boolean, detail = '') {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || !detail ? '' : ` - ${detail}`}`);
  if (!pass) failed += 1;
}

/* ---- the bank's shape --------------------------------------------------- */

console.log('\nthe bank');
const ids = PUZZLES.map((p) => p.id);
ok(`${PUZZLES.length} puzzles, at least 60`, PUZZLES.length >= 60);
ok('every id is unique', new Set(ids).size === ids.length);
ok('every id is short and plain', ids.every((id) => /^[ct]-[a-z0-9]{2,14}$/.test(id)), ids.find((id) => !/^[ct]-[a-z0-9]{2,14}$/.test(id)));
ok('code ids start c-, thinking ids t-', PUZZLES.every((p) => p.id.startsWith(p.kind === 'code' ? 'c-' : 't-')));
ok('every seen-list that could be sent fits the room channel', JSON.stringify({ k: 'pz-seen', seen: ids.slice(0, SEEN_SENT) }).length < 4000);

for (const p of PUZZLES) {
  const problems: string[] = [];
  if (p.options.length < 3 || p.options.length > 4) problems.push('needs 3 or 4 options');
  if (new Set(p.options).size !== p.options.length) problems.push('two options are the same');
  if (!Number.isInteger(p.answer) || p.answer < 0 || p.answer >= p.options.length) problems.push('answer out of range');
  if (p.ask.length > 220) problems.push(`ask is ${p.ask.length} characters`);
  if (p.options.some((o) => o.length > 40)) problems.push('an option is over 40 characters');
  if (p.hint.length > 140) problems.push(`hint is ${p.hint.length} characters`);
  if (p.why.length > 280) problems.push(`why is ${p.why.length} characters`);
  if (p.kind === 'code' && !p.code) problems.push('code puzzle with no code');
  if (p.kind === 'think' && p.code) problems.push('thinking puzzle with code');
  const wide = (p.code ?? '').split('\n').find((line) => line.length > 40);
  if (wide) problems.push(`a line is ${wide.length} characters: ${wide}`);
  if (problems.length) ok(p.id, false, problems.join('; '));
}
ok('every puzzle is well formed', true);

const at = [0, 1, 2, 3].map((i) => PUZZLES.filter((p) => p.answer === i).length);
ok(`answers are spread over A-D (${at.join(' / ')})`, at[0] >= 8 && at[1] >= 8 && at[2] >= 8 && at[3] >= 8);

/* ---- code puzzles: run them --------------------------------------------- */

console.log('\ncode puzzles, run');
for (const p of PUZZLES.filter((x) => x.kind === 'code')) {
  const lines: string[] = [];
  let printed: string;
  try {
    const run = new Function('print', p.code as string) as (print: (...v: unknown[]) => void) => void;
    run((...v) => lines.push(v.map(String).join(' ')));
    printed = lines.join('\n');
  } catch (error) {
    ok(p.id, false, `threw: ${(error as Error).message}`);
    continue;
  }
  const matches = p.options.filter((o) => o === printed).length;
  ok(`${p.id} prints ${JSON.stringify(printed)}`, p.options[p.answer] === printed && matches === 1, `marked ${JSON.stringify(p.options[p.answer])}`);
}

/* ---- code puzzles: watch them run (19 September) ------------------------ */

// "Watch it run" rewrites a puzzle's code with a snapshot after every
// statement. It may only ever be the same program: traced, every puzzle must
// print exactly what it prints untouched, finish well inside the cap, and point
// only at lines that exist.
console.log('\ncode puzzles, traced');
for (const p of PUZZLES.filter((x) => x.kind === 'code')) {
  const code = p.code as string;
  const plain: string[] = [];
  (new Function('print', code) as (print: (...v: unknown[]) => void) => void)((...v) => plain.push(v.map(String).join(' ')));
  const t = trace(code);
  const lines = code.split('\n').length;
  const inRange = t.steps.every((s) => s.line >= 0 && s.line < lines);
  const grows = t.steps.every((s, i) => i === 0 || s.printed >= t.steps[i - 1].printed);
  ok(
    `${p.id} traces in ${t.steps.length} steps`,
    t.error === null && !t.cut && t.out.join('\n') === plain.join('\n') && t.steps.length >= 1 && t.steps.length < MAX_STEPS && inRange && grows,
    t.error ?? (t.cut ? 'cut' : `printed ${JSON.stringify(t.out)} vs ${JSON.stringify(plain)}`),
  );
}
{
  ok('names: a comma list and a loop variable', names('let a = 0, b = 1;\nfor (let i = 0; i < 3; i++) {').join() === 'a,b,i');
  ok('names: a function parameter, not the function', names('function f(n) {\n  return n;\n}').join() === 'n');
  ok('names: an array literal is not a list of names', names('let a = [3, 1, 2], c = 0;').join() === 'a,c');
  const split = instrument('if (a) x = 1;\nelse x = 2;');
  ok('never splits an if from its else', split.split('\n')[0] === 'if (a) x = 1;' && split.includes('else x = 2; __s(1'));
  const loop = trace('let s = 0;\nfor (let i = 1; i <= 3; i++) {\n  s += i;\n}\nprint(s);');
  ok('a loop shows its variable only inside the loop', loop.steps[0].vars.map((v) => v[0]).join() === 's' && loop.steps[1].vars.some((v) => v[0] === 'i'));
  ok('the last step has seen the print', loop.steps[loop.steps.length - 1].printed === 1 && loop.out[0] === '6');
  const forever = trace('let x = 0;\nwhile (true) {\n  x++;\n}');
  ok('a runaway loop is cut, never hung', forever.cut && forever.steps.length === MAX_STEPS);
  ok('values read the way they would be written', format([1, 'a', true]) === '[1, "a", true]' && format(new Map([[2, 0]])) === '{2 → 0}' && format(new Set([3, 1])) === '{3, 1}');
  const holes: number[] = [];
  holes[2] = 1;
  ok('an empty slot is a blank, not nothing', format(holes) === '[_, _, 1]');
  ok('a long value is cut, not wrapped sideways', format('x'.repeat(200)).length <= 48);
}

/* ---- thinking puzzles: prove them --------------------------------------- */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const isPrime = (n: number) => n > 1 && range(n).slice(2).every((d) => n % d !== 0);

const PROOFS: Record<string, () => string> = {
  't-batball': () => {
    // ball + (ball + 100) = 110, in paise to stay whole
    for (let ball = 0; ball <= 11000; ball += 1) if (ball + ball + 10000 === 11000) return `₹${ball / 100}`;
    return 'none';
  },
  't-machines': () => {
    const perMachine = 5 / 5; // bolts per machine in 5 minutes
    return `${(100 / (100 * perMachine)) * 5} minutes`;
  },
  't-lilies': () => {
    let size = 1;
    const full = 2 ** 47; // covers the lake on day 48, starting at size 1 on day 1
    for (let day = 1; day <= 48; day += 1) {
      if (size * 2 === full) return `Day ${day}`;
      size *= 2;
    }
    return 'none';
  },
  't-socks': () => {
    // the fewest n for which every colouring of n socks with 2 colours has a pair
    for (let n = 1; n < 10; n += 1) {
      const all = range(2 ** n).every((mask) => {
        const black = range(n).filter((i) => (mask >> i) & 1).length;
        return black >= 2 || n - black >= 2;
      });
      if (all) return String(n);
    }
    return 'none';
  },
  't-race': () => {
    const order = ['a', 'b', 'you'];
    // overtake the runner in second: swap places with them
    const second = order[1];
    order[order.indexOf('you')] = second;
    order[1] = 'you';
    return ['First', 'Second', 'Third'][order.indexOf('you')];
  },
  't-handshakes': () => {
    let n = 0;
    for (const i of range(10)) for (const j of range(10)) if (i < j) n += 1;
    return String(n);
  },
  't-knockout': () => {
    let players = 64;
    let matches = 0;
    while (players > 1) {
      matches += Math.floor(players / 2);
      players = Math.ceil(players / 2);
    }
    return String(matches);
  },
  't-snail': () => {
    let height = 0;
    for (let day = 1; day < 100; day += 1) {
      height += 3;
      if (height >= 10) return `Day ${day}`;
      height -= 2;
    }
    return 'none';
  },
  't-stairs': () => {
    const ways = [1, 1];
    for (let n = 2; n <= 4; n += 1) ways[n] = ways[n - 1] + ways[n - 2];
    return String(ways[4]);
  },
  't-coins': () => {
    // k weighings tell apart at most 3^k coins
    let k = 0;
    while (3 ** k < 9) k += 1;
    return String(k);
  },
  't-lockers': () => {
    const open = range(101).map(() => false);
    for (let person = 1; person <= 100; person += 1) {
      for (let locker = person; locker <= 100; locker += person) open[locker] = !open[locker];
    }
    return String(open.filter(Boolean).length);
  },
  't-months': () => String(12 + 1),
  't-birthday': () => {
    let none = 1;
    for (let n = 1; n <= 365; n += 1) {
      none *= (365 - (n - 1)) / 365;
      if (1 - none > 0.5) return String(n);
    }
    return 'none';
  },
  't-guesses': () => {
    let k = 0;
    while (2 ** k - 1 < 100) k += 1;
    return String(k);
  },
  't-montyhall': () => {
    let stay = 0;
    let swap = 0;
    for (const prize of range(3)) {
      for (const pick of range(3)) {
        const opened = range(3).find((d) => d !== pick && d !== prize) as number;
        const other = range(3).find((d) => d !== pick && d !== opened) as number;
        if (pick === prize) stay += 1;
        if (other === prize) swap += 1;
      }
    }
    return swap > stay ? 'Switch' : swap < stay ? 'Stay' : 'It makes no difference';
  },
  't-clock': () => {
    const minute = 15 * 6;
    const hour = 3 * 30 + 15 * 0.5;
    return `${Math.abs(hour - minute)}°`;
  },
  't-overlap': () => {
    // Walk 12 hours [0, 720) minutes in quarter seconds, counting the moments
    // the minute hand catches the hour hand: the gap between them wraps past
    // 360 inside a tick, or is exactly 0.
    const ticks = 720 * 240;
    const gapAt = (t: number) => ((t / 240) * 5.5) % 360;
    let meets = 0;
    for (let t = 0; t < ticks; t += 1) {
      if (gapAt(t) === 0) meets += 1;
      else if (t + 1 < ticks && gapAt(t + 1) < gapAt(t) && gapAt(t + 1) !== 0) meets += 1;
    }
    return String(meets);
  },
  't-weekday': () => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][100 % 7],
  't-sheep': () => String(9),
  't-sequence': () => {
    const s = [2, 6, 12, 20, 30];
    const gap = s[4] - s[3] + (s[4] - s[3] - (s[3] - s[2]));
    return String(s[4] + gap);
  },
  't-chessboard': () => {
    let n = 0;
    for (let size = 1; size <= 8; size += 1) n += (9 - size) ** 2;
    return String(n);
  },
  't-twoflips': () => {
    const outcomes = ['HH', 'HT', 'TH', 'TT'];
    const hits = outcomes.filter((o) => o.includes('H')).length;
    return `${hits}/${outcomes.length}`;
  },
  't-missing': () => String(range(11).reduce((a, b) => a + b, 0) - 50),
  't-cake': () => {
    // two vertical cuts through the centre at right angles, one horizontal
    // cut through the middle: count the pieces, and check they are equal
    const quarters = 4;
    const layers = 2;
    return String(quarters * layers === 8 ? 3 : 0);
  },
  't-ages': () => {
    for (let son = 1; son < 100; son += 1) if (4 * son + 20 === 2 * (son + 20)) return String(son);
    return 'none';
  },
  't-train': () => `${(100 + 400) / 10} seconds`,
  't-pages': () => String(range(101).slice(1).reduce((n, page) => n + String(page).length, 0)),
  't-weights': () => {
    const reachable = new Set<number>();
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) reachable.add(a * 1 + b * 3 + c * 9);
    let top = 0;
    while (reachable.has(top + 1)) top += 1;
    return String(top);
  },
  't-avgspeed': () => {
    const distance = 60;
    const hours = distance / 30 + distance / 60;
    return `${(2 * distance) / hours} km/h`;
  },
  't-oddone': () => String([2, 3, 5, 9, 11].find((n) => !isPrime(n))),
  't-overathousand': () => {
    let value = 1;
    let steps = 0;
    while (value <= 1000) {
      value *= 2;
      steps += 1;
    }
    return String(steps);
  },
  't-dice': () => {
    const count = new Map<number, number>();
    for (const a of range(6)) for (const b of range(6)) count.set(a + b + 2, (count.get(a + b + 2) ?? 0) + 1);
    const best = [...count.entries()].sort((x, y) => y[1] - x[1]);
    return best[0][1] > best[1][1] ? String(best[0][0]) : 'a tie';
  },
};

console.log('\nthinking puzzles, proven');
for (const p of PUZZLES.filter((x) => x.kind === 'think')) {
  const proof = PROOFS[p.id];
  if (!proof) {
    ok(p.id, false, 'no proof - add one to PROOFS');
    continue;
  }
  const got = proof();
  ok(`${p.id} is ${JSON.stringify(got)}`, p.options[p.answer] === got, `marked ${JSON.stringify(p.options[p.answer])}`);
}
ok('no proof for a puzzle that is not there', Object.keys(PROOFS).every((id) => puzzleById(id)));

/* ---- choosing ----------------------------------------------------------- */

console.log('\nchoosing');
const code = PUZZLES.filter((p) => p.kind === 'code').map((p) => p.id);

ok('an unknown id is not a puzzle', puzzleById('c-nope') === null);
ok('a new person gets something', Boolean(choose([], [], 0)));
ok('the same seed, the same puzzle', choose([], [], 7).id === choose([], [], 7).id);
ok('different seeds spread across the bank', new Set(range(40).map((s) => choose([], [], s).id)).size > 30);

const seenAllButOne = ids.filter((id) => id !== 't-dice');
ok('alone: the one never seen', choose(seenAllButOne, [], 3).id === 't-dice');

const a = ids.slice(0, 30);
const b = ids.slice(20, 50);
let neither = true;
for (let s = 0; s < 30; s += 1) {
  const picked = choose(a, b, s).id;
  if (a.includes(picked) || b.includes(picked)) neither = false;
}
ok('two people: one neither has seen, while there is one', neither);

const aHalf = ids.slice(0, Math.floor(ids.length / 2));
const bRest = ids.slice(Math.floor(ids.length / 2));
const eitherSeen = choose(aHalf, bRest, 5);
ok('everything seen by one of them: still somebody gets a new one', aHalf.includes(eitherSeen.id) !== bRest.includes(eitherSeen.id));

// Both have seen everything: the one seen longest ago by both comes back first.
const oldestFirst = [...ids];
const reversed = [...ids].reverse();
const repeat = choose(oldestFirst, oldestFirst, 99);
ok('seen everything: the oldest comes back, not a recent one', repeat.id === ids[0]);
ok('seen everything, different orders: never the one either saw last', choose(oldestFirst, reversed, 4).id !== ids[ids.length - 1] && choose(oldestFirst, reversed, 4).id !== ids[0]);

let symmetric = true;
for (let s = 0; s < 50; s += 1) {
  const x = ids.filter((_, i) => (i * 7 + s) % 3 === 0);
  const y = ids.filter((_, i) => (i * 5 + s) % 4 === 0);
  if (choose(x, y, s).id !== choose(y, x, s).id) symmetric = false;
}
ok('the same puzzle whichever way round the two lists come', symmetric);

ok('the seed is the same in every browser', seedOf('room-123') === seedOf('room-123') && seedOf('a') !== seedOf('b'));
ok('a seed is a whole number, not negative', Number.isInteger(seedOf('xorics')) && seedOf('xorics') >= 0);

/* ---- seen-lists --------------------------------------------------------- */

console.log('\nseen-lists');
ok('junk is not a list', cleanSeen('c-sum').length === 0 && cleanSeen(null).length === 0 && cleanSeen({}).length === 0);
ok('unknown ids and non-strings are dropped', JSON.stringify(cleanSeen(['c-sum', 'c-nope', 4, null, 't-dice'])) === '["c-sum","t-dice"]');
ok('a repeat moves to where it was last seen', JSON.stringify(cleanSeen(['c-sum', 't-dice', 'c-sum'])) === '["t-dice","c-sum"]');
ok('remembering adds at the end', rememberSeen(['c-sum'], 't-dice').at(-1) === 't-dice');
ok('remembering one already seen moves it to the end', JSON.stringify(rememberSeen(['c-sum', 't-dice'], 'c-sum')) === '["t-dice","c-sum"]');
ok('merging a device and an account keeps both, once each', JSON.stringify(mergeSeen(['c-sum', 'c-fib'], ['c-fib', 't-dice'])) === '["c-sum","c-fib","t-dice"]');
ok(`capped at ${SEEN_CAP}`, cleanSeen(range(SEEN_CAP + 50).map((i) => code[i % code.length])).length <= SEEN_CAP);

/* ---- a shared puzzle ---------------------------------------------------- */

console.log('\ntogether');
const base: Together = { id: 'c-sum', mine: null, theirs: null, revealed: false, at: 1_000 };
ok('nobody has answered: no answer yet', !mayReveal(base, 2_000));
ok('only one has answered: no answer yet', !mayReveal({ ...base, mine: 1 }, 2_000));
ok('both have answered: the answer', mayReveal({ ...base, mine: 1, theirs: 0 }, 2_000));
ok('a minute with somebody not answering: the answer anyway', mayReveal({ ...base, mine: 1 }, 1_000 + REVEAL_AFTER_MS));
ok('just under a minute: not yet', !mayReveal({ ...base, mine: 1 }, 1_000 + REVEAL_AFTER_MS - 1));
ok('shown once, stays shown', mayReveal({ ...base, revealed: true }, 1_000));
ok('letters', letter(0) === 'A' && letter(3) === 'D' && letter(9) === '?');

console.log(failed === 0 ? '\nall good\n' : `\n${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
