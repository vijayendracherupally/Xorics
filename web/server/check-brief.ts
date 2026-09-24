/**
 * The problem, as their partner will read it. Run it with:
 *   node server/check-brief.ts
 *
 * His rule, 19 September: a doubt from "a different platform, not a standard
 * question at all" has to be understood as a problem and summarised, so the
 * other person "should really understand what exactly this user is trying to
 * say". The model rebuilds it; this file holds what may reach a stranger.
 */

import {
  LIMITS,
  MAX_MISSING,
  aboutThePerson,
  briefHeld,
  briefKey,
  cleanBrief,
  cut,
  edited,
  fromStored,
  isBriefPart,
  outgoing,
  received,
  showable,
  stands,
  tidied,
  toStored,
  typing,
} from '../src/lib/brief.ts';
import { carriedFrom, NOTHING_CARRIED } from '../src/lib/room.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/** A problem from nowhere anybody could search: somebody's own assignment. */
const CUSTOM = {
  problem:
    'You are given n tasks, each with a start day and a length, and one machine that runs one task at a time. Find the most tasks that can finish by day d. n is up to 10^5.',
  tried: 'sorted by start day and took each task that fits',
  stuck: 'gives 3 instead of 4 on the second sample',
  known: '',
  missing: ['whether a task may start later than its start day', 'the range of d'],
};

console.log('\nwhat a model hands back');
{
  const b = cleanBrief(CUSTOM);
  check('a problem from nowhere comes through whole', b !== null && b.problem === CUSTOM.problem, JSON.stringify(b));
  check('"you are given" is how problems are written, and stays', b !== null && b.problem.startsWith('You are given'));
  check('what they tried and where it breaks survive', b?.tried === CUSTOM.tried && b?.stuck === CUSTOM.stuck);
  check('what a partner would ask survives, for them', b?.missing.length === 2);
  check('not an object is nothing', cleanBrief('a string') === null && cleanBrief(null) === null && cleanBrief(3) === null);
  check('no problem is no brief', cleanBrief({ ...CUSTOM, problem: '' }) === null);
  check('a title is not a problem', cleanBrief({ ...CUSTOM, problem: 'coin change memo' }) === null);
  check('whitespace from a transcript is flattened', cleanBrief({ ...CUSTOM, problem: CUSTOM.problem.replace(/ /g, '  \n ') })?.problem === CUSTOM.problem);
  check('nullish fields are empty, not a crash', (() => {
    const x = cleanBrief({ problem: CUSTOM.problem, tried: null, stuck: undefined, known: 4, missing: 'x' });
    return x !== null && x.tried === '' && x.stuck === '' && x.known === '' && x.missing.length === 0;
  })());
  check('a short line loses its full stop', cleanBrief({ ...CUSTOM, stuck: 'TLE at n = 10^5.' })?.stuck === 'TLE at n = 10^5');
  check(
    'a sentence the model left lower-case gets its capital (seen on the real model)',
    cleanBrief({ ...CUSTOM, problem: 'You may stop at any shop. maximise the candies left minus the steps.' })?.problem ===
      'You may stop at any shop. Maximise the candies left minus the steps.',
  );
  check('...but never on a variable: n is not N', cleanBrief({ ...CUSTOM, problem: 'Find the most tasks by day d. n is up to 10^5. k is small.' })?.problem === 'Find the most tasks by day d. n is up to 10^5. k is small.');
  check('...but never inside code', cleanBrief({ ...CUSTOM, problem: 'Return arr.length/2 when the array holds n integers.' })?.problem === 'Return arr.length/2 when the array holds n integers.');
  check('"tried" under TRIED is said once (seen on the real model)', cleanBrief({ ...CUSTOM, tried: 'tried every starting shop and simulated it' })?.tried === 'every starting shop and simulated it');
  check('..."tried to" is left alone', cleanBrief({ ...CUSTOM, tried: 'tried to use a heap' })?.tried === 'tried to use a heap');
}

console.log('\nabout the problem, never the person');
{
  check(
    'a verdict in the problem throws the whole brief away',
    cleanBrief({ ...CUSTOM, problem: 'The student clearly does not understand recursion and needs to go back to basics before this.' }) === null,
  );
  check(
    'second person, judging: gone',
    cleanBrief({ ...CUSTOM, problem: 'You clearly don\'t understand how the stack unwinds when a recursive call returns here.' }) === null,
  );
  check('"they can\'t see why" is a verdict and the line goes', cleanBrief({ ...CUSTOM, stuck: 'they can\'t see why the greedy choice is safe' })?.stuck === '');
  check('"they are confused" goes', cleanBrief({ ...CUSTOM, tried: 'they are confused by the recursion' })?.tried === '');
  check('"the user lacks" goes', aboutThePerson('the user lacks the basics of graphs'));
  check('"he struggles" goes', aboutThePerson('he struggles with dp'));
  check('"she has n coins" in a problem stays', !aboutThePerson('Alice has n coins and she has to pay exactly k'));
  check('"you have to sort it first" is a problem, not a verdict', !aboutThePerson('you have to sort it first'));
  check('...but a short line of ours holds the reading\'s stricter rule', aboutThePerson('you have to sort it first', true));
  check('"cannot see why the greedy choice is safe" has no person in it and stays', cleanBrief({ ...CUSTOM, stuck: 'cannot see why the greedy choice is safe' })?.stuck === 'cannot see why the greedy choice is safe');
  check('a missing item that judges is dropped', cleanBrief({ ...CUSTOM, missing: ['whether they never learned heaps', 'the range of d'] })?.missing.join('|') === 'the range of d');
}

console.log('\nshort, and never cut mid-word');
{
  const long = `${'Given an array of integers and a window size k, find the maximum in every window. '.repeat(12)}`.trim();
  const b = cleanBrief({ ...CUSTOM, problem: long });
  check('a long problem is cut to the limit', b !== null && b.problem.length <= LIMITS.problem, String(b?.problem.length));
  check('...at a sentence', b !== null && b.problem.endsWith('.'), b?.problem.slice(-30));
  check('cut at a word when there is no sentence', (() => {
    const c = cut('word '.repeat(80).trim(), 50);
    return c.endsWith('…') && !c.includes('wor…') && c.length <= 51;
  })());
  check('two missing at most', cleanBrief({ ...CUSTOM, missing: ['the range of n', 'whether values repeat', 'the time limit'] })?.missing.length === MAX_MISSING);
  check('the same missing item twice is one', cleanBrief({ ...CUSTOM, missing: ['the range of n', 'The range of n.'] })?.missing.length === 1);
  check('a line that is only the problem again is dropped', cleanBrief({ ...CUSTOM, tried: CUSTOM.problem })?.tried === '');
  check('stuck that repeats tried is dropped', cleanBrief({ ...CUSTOM, stuck: CUSTOM.tried })?.stuck === '');
  check('a name is a few words', cleanBrief({ ...CUSTOM, known: 'Coin Change' })?.known === 'Coin Change');
  check('a description is not a name', cleanBrief({ ...CUSTOM, known: 'the one where you pick coins to make change for an amount with fewest coins' })?.known === '');
}

console.log('\nwhat travels, and what only they see');
{
  const b = cleanBrief(CUSTOM)!;
  check('what they left out never leaves their screen', outgoing(b)!.missing.length === 0 && b.missing.length === 2);
  check('outgoing of nothing is nothing', outgoing(null) === null);
  const back = received(JSON.parse(JSON.stringify(outgoing(b))));
  check('a brief survives the wire', back !== null && back.problem === b.problem && back.tried === b.tried && back.stuck === b.stuck);
  check('a stranger cannot slip a list of "missing" in', received({ ...CUSTOM })?.missing.length === 0);
  check('a stranger\'s verdict is cleaned on arrival', received({ ...CUSTOM, stuck: 'he clearly never learned sorting' })?.stuck === '');
  check('garbage from the wire is nothing', received({ problem: 42 }) === null && received('x') === null);
  check('an enormous field from the wire is cut', (received({ ...CUSTOM, problem: 'a b c d e f g '.repeat(400) })?.problem.length ?? 0) <= LIMITS.problem + 1);
  check('abuse from the wire is not shown', !showable({ ...b, stuck: 'fuck you bitch madarchod' }));
  check('a clean one is shown', showable(b));
  check('the key changes when what a partner reads changes', briefKey(b) !== briefKey({ ...b, stuck: 'x' }));
  check('...and not when only their private list changes', briefKey(b) === briefKey({ ...b, missing: [] }));
}

console.log('\nin the doubts table, inside `notices`');
{
  const b = cleanBrief({ ...CUSTOM, known: 'Activity Selection' })!;
  const stored = toStored(b);
  check('one entry per part, each with its own text for the database to screen', stored.length === 4 && stored.every((s) => typeof s.text === 'string' && s.text.length > 0));
  check('nothing they left out is stored', !JSON.stringify(stored).includes('range of d'));
  check('empty parts are not stored', toStored({ ...b, tried: '', known: '' }).length === 2);
  const notices = [{ text: 'reads like the greedy order is wrong', wall: true }, { text: 'why greedy fails here', ask: true }, ...stored];
  const back = fromStored(notices);
  check('it comes back out', back !== null && back.problem === b.problem && back.known === 'Activity Selection');
  check('a notice is not a brief part', !isBriefPart(notices[0]) && isBriefPart(stored[0]));
  check('no brief stored, none read', fromStored([{ text: 'a note' }]) === null && toStored(null).length === 0);
}

console.log('\ntheir own corrections');
{
  const b = cleanBrief(CUSTOM)!;
  const e = edited(b, 'stuck', '  gives 3 instead of 4   on sample two. ');
  check('an edit is flattened and loses its full stop', e.stuck === 'gives 3 instead of 4 on sample two');
  check('an edit leaves the rest alone', e.problem === b.problem && e.tried === b.tried);
  // 24 Sep: every keystroke was tidied, so a trailing space vanished as it was typed.
  const t = typing(b, 'stuck', 'gives 3 instead ');
  check('typing keeps the space that starts the next word', t.stuck === 'gives 3 instead ');
  check('typing keeps a full stop at the end', typing(b, 'tried', 'sorted it first.').tried === 'sorted it first.');
  check('typing is still held to the limit', typing(b, 'problem', 'x'.repeat(900)).problem.length <= LIMITS.problem);
  const done = tidied(typing(typing(b, 'stuck', '  gives 3   instead of 4. '), 'problem', ` ${b.problem}  `));
  check('tidied flattens every part once they are done', done.stuck === 'gives 3 instead of 4' && done.problem === b.problem);
  check('an edit cannot grow past the limit', edited(b, 'problem', 'x '.repeat(900)).problem.length <= LIMITS.problem);
  check('deleting the problem means nothing stands', !stands(edited(b, 'problem', 'hi')) && stands(b));
  check('a phone number they typed is held', briefHeld(edited(b, 'tried', 'call me on 98765 43210')) === 'contact');
  check('an email is held', briefHeld(edited(b, 'problem', `${b.problem} mail me at someone@gmail.com`)) === 'contact');
  check('abuse is held', briefHeld(edited(b, 'stuck', 'fuck you bitch madarchod')) === 'abuse');
  check('a hand on the keyboard is held', briefHeld(edited(b, 'problem', 'asdf qwer zxcv hjkl sdfg wert xcvb')) === 'mash');
  check('the clean one goes', briefHeld(b) === null);
}

console.log('\ninto the room');
{
  const b = outgoing(cleanBrief(CUSTOM));
  const c = carriedFrom([{ text: 'reads like the order is wrong', wall: true }], { asks: ['Why greedy by start day fails'], brief: b });
  check('the room carries the ask and the brief', c.ask === 'Why greedy by start day fails' && c.brief?.problem === CUSTOM.problem);
  check('the wall still travels as before', c.wall === 'reads like the order is wrong');
  const bare = carriedFrom(undefined, { asks: ['Why greedy fails'], brief: b });
  check('no notices still carries the problem', bare.ask === 'Why greedy fails' && bare.brief !== null && bare.wall === '');
  check('nothing carries nothing', JSON.stringify(carriedFrom(undefined)) === JSON.stringify(NOTHING_CARRIED));
}

console.log(failures ? `\n${failures} FAILED\n` : '\nall passed\n');
process.exit(failures ? 1 : 0);
