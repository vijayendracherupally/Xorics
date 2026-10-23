/**
 * The voice partner's rules. Run it with:
 *   node server/check-talk.ts
 *
 * His idea, 22 October: a voice partner that talks a doubt through like a
 * patient peer, talking only. Rebuilt 23 October after he found it cut him
 * off, interrogated him and never said hello. What must stay true whatever a
 * model writes lives in `src/lib/talk.ts`; this pins it.
 */

import {
  BARGE_IN_MS,
  CARRIED_LINE,
  CARRIED_LOST,
  DISTRESS_LINES,
  DONE_WAIT_MS,
  EXPLAIN_ASK,
  HINT_ASK,
  KEEP_TURNS,
  LEAST_PAUSE_MS,
  MOST_CHARS,
  MOST_SENTENCES,
  OPENING_LINE,
  THINKING_WAIT_MS,
  UNSURE_WAIT_MS,
  asked,
  asksIfHuman,
  cleanPlan,
  distressed,
  echoOf,
  guessTurn,
  isPause,
  lostInARow,
  quantile,
  sentencesOf,
  soundsStuck,
  speakable,
  spokenParts,
  summarise,
  theirWords,
  transcriptFor,
  waitFor,
  wayOf,
  type TurnLog,
} from '../src/lib/talk.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

console.log('\nwhose turn: what the words alone can say');
for (const s of [
  'Why do the two pointers have to meet?',
  "I don't know.",
  'Hmm, not sure.',
  'Yeah.',
  'No.',
  'Got it.',
  'Can you give me a hint?',
  'Just explain it to me.',
  "That's where I'm stuck.",
  'so that is my doubt, you know?',
  'Sorry, say that again?',
]) {
  check(`done: "${s}"`, guessTurn(s) === 'done', guessTurn(s));
}
for (const s of [
  'So basically the fast pointer moves two steps and.',
  'I tried moving the left pointer and',
  'because the window,',
  'okay so basically...',
  'Wait, let me think.',
  'Hmm.',
  'One sec.',
  'the thing is, um',
  'Yeah, mostly, but the thing is.',
]) {
  check(`thinking: "${s}"`, guessTurn(s) === 'thinking', guessTurn(s));
}
// THE BUG HE HIT: the speech model puts a full stop on every phrase, and the
// old rule took that as a finished thought - so it spoke 1.5s into any pause.
for (const s of [
  'So I was doing this problem on Leetcode, it is about linked lists.',
  'I wrote it ten times and it works.',
  'The fast pointer moves two steps.',
  '',
]) {
  check(`a full stop alone decides nothing: "${s}"`, guessTurn(s) === 'unsure', guessTurn(s));
}
check('"I don\'t know" in an unfinished sentence is still unfinished', guessTurn("I don't know if the fast one, like") === 'thinking');

console.log('\nwhose turn: how long, from how THEY pause');
const fresh = { done: waitFor('done', []), unsure: waitFor('unsure', []), thinking: waitFor('thinking', []) };
check(`before any pause of theirs: done ${fresh.done}ms < unsure ${fresh.unsure}ms < thinking ${fresh.thinking}ms`, fresh.done < fresh.unsure && fresh.unsure < fresh.thinking);
check('a finished turn is never answered faster than a person would', fresh.done >= DONE_WAIT_MS.least && fresh.done >= 800);
check('a finished turn is never kept waiting past three seconds', waitFor('done', [9000, 9000, 9000, 9000, 9000]) <= DONE_WAIT_MS.most);
check('somebody mid-thought is given at least nine seconds', fresh.thinking >= THINKING_WAIT_MS.least && THINKING_WAIT_MS.least >= 9000);
check('and not more than twenty before a soft word', waitFor('thinking', [29_000, 29_000, 29_000]) <= THINKING_WAIT_MS.most);
check('an unsure ending waits at least 2.5s', fresh.unsure >= UNSURE_WAIT_MS.least);

const slow = [4000, 3500, 5000, 4200, 3800];
const quick = [400, 500, 600, 450, 350];
check(
  `somebody who pauses four seconds mid-thought is waited for longer (${waitFor('unsure', slow)}ms vs ${fresh.unsure}ms)`,
  waitFor('unsure', slow) > fresh.unsure + 1500,
);
check(
  `and longer when they are done too (${waitFor('done', slow)}ms vs ${fresh.done}ms)`,
  waitFor('done', slow) > fresh.done,
);
check(
  `somebody who barely pauses is not kept waiting (${waitFor('unsure', quick)}ms)`,
  waitFor('unsure', quick) < fresh.unsure,
);
check('a pause we cut into, once learned, lengthens the next wait', waitFor('unsure', [1200, 6000]) > waitFor('unsure', [1200]));
check('only the latest pauses count', waitFor('unsure', [...Array(40).fill(8000), ...Array(24).fill(500)]) === waitFor('unsure', Array(24).fill(500)));
check('the space between words is not a pause', !isPause(LEAST_PAUSE_MS - 1) && isPause(LEAST_PAUSE_MS) && LEAST_PAUSE_MS >= 250);
check('half a minute of silence is not a pause in a sentence', !isPause(30_000));
check('quantiles interpolate', quantile([0, 10], 0.5) === 5 && quantile([], 0.5) === 0);
check('interrupting needs a quarter second of voice', BARGE_IN_MS >= 200 && BARGE_IN_MS <= 400);

console.log('\nwhat they ask for, and how they want to go');
check('"just tell me" is the answer', asked('ugh just tell me the approach') === 'answer');
check('"I give up" is the answer', asked('okay I give up') === 'answer');
check('"just explain it" is the answer', asked('can you just explain it') === 'answer');
check('the explain button says it that way', asked(EXPLAIN_ASK) === 'answer');
check('"give me a hint" is a nudge', asked('can you give me a hint') === 'nudge');
check('the hint button says it that way', asked(HINT_ASK) === 'nudge');
check('"I\'m stuck" is NOT a nudge - half of all doubts say it', asked("I'm stuck on the second loop") === null);
check('"say that again"', asked('sorry, say that again?') === 'again');
check('a plain answer to a question asks for nothing', asked('the fast one moves two steps') === null);
check('the answer beats a nudge in one breath', asked('give me a hint, actually just tell me') === 'answer');
check('the three ways', wayOf('together') === 'together' && wayOf('hint') === 'hint' && wayOf('explain') === 'explain');
check('anything else is no way at all', wayOf('') === null && wayOf('lecture') === null && wayOf(undefined) === null);
for (const s of ["I don't know.", 'No idea honestly.', 'Hmm, not sure.', 'I dunno', 'pata nahi yaar']) {
  check(`lost: "${s}"`, soundsStuck(s));
}
for (const s of ['I know it works', 'Yes.', 'the gap shrinks by one']) {
  check(`not lost: "${s}"`, !soundsStuck(s));
}
check(
  'lost twice in a row is counted, our lines in between ignored',
  lostInARow([
    { who: 'them', text: 'Why do they meet?' },
    { who: 'it', text: 'Where are they after one move?' },
    { who: 'them', text: "Um, I don't know." },
    { who: 'it', text: 'Slow goes to B. Where does fast go?' },
    { who: 'them', text: 'Hmm, not sure.' },
  ]) === 2,
);
check(
  'an answer in between starts the count again',
  lostInARow([
    { who: 'them', text: "I don't know." },
    { who: 'it', text: 'x' },
    { who: 'them', text: 'Slow is on B.' },
    { who: 'it', text: 'y' },
    { who: 'them', text: 'No idea.' },
  ]) === 1,
);
check('not lost, zero', lostInARow([{ who: 'them', text: 'The gap shrinks.' }]) === 0);

console.log('\nwhat a reply may sound like');
check('no empty praise', !/great question/i.test(speakable('Great question! What happens when the list has one node?')));
check('the rest of the sentence survives the praise', /one node/.test(speakable('Great question! What happens when the list has one node?')));
check('no markdown', speakable('**Okay**, so `fast` moves twice.') === 'Okay, so fast moves twice.');
check('no code blocks read aloud', !/for \(/.test(speakable('Look:\n```\nfor (int i = 0; i < n; i++)\n```\nWhat does i do?')));
check(
  'nothing that judges the person',
  !/you clearly don't understand/i.test(speakable("You clearly don't understand recursion. What does the base case return?")),
);
check('teaching that says "you have to" stays', /you have to/i.test(speakable('You have to sort it first. Why might that help?')));
check(`at most ${MOST_SENTENCES} sentences`, sentencesOf(speakable('One is here. Two is here. Three is here. Four is here. Five is here.')).length <= MOST_SENTENCES);
const longReply = speakable('It gains one each step. So the gap shrinks. It shrinks to zero. It cannot skip it. Does that make sense?');
check('a long reply keeps the question it ends on', longReply.endsWith('Does that make sense?'), longReply);
check('never longer than a spoken turn', speakable('word '.repeat(300)).length <= MOST_CHARS);
check('a one-word sentence is spoken with the next', sentencesOf('Okay. So what happens next?').length === 1);
check('O(n²) is said, not spelled', speakable('That makes it O(n²) overall.') === 'That makes it O of n squared overall.');
check('n^2 is said too', /n squared/.test(speakable('so n^2 comparisons')));
check('a list in brackets is read as numbers', speakable('If the list is [1,2,3,4], what goes right?') === 'If the list is 1, 2, 3, 4, what goes right?');
check('an arrow is "then"', /1 then 2/.test(speakable('1 -> 2')));

console.log('\nour own voice coming back');
const ours = 'Okay, so once both pointers are inside the loop, what happens to the gap between them each step?';
check('our words heard back are an echo', echoOf('both pointers are inside the loop what happens to the gap', ours));
check('their own answer is not', !echoOf('the gap gets smaller by one every time', ours));
check('two words prove nothing', !echoOf('the gap', ours));

console.log('\nthe notes, never spoken');
check('no doubt in it, no notes', cleanPlan({ not_a_doubt: true, problem: 'x', key: 'y' }) === null);
check('notes need the problem and the key', cleanPlan({ problem: 'Find a loop', key: '' }) === null);
const plan = cleanPlan({
  problem: 'Why do the slow and fast pointers in Floyd cycle detection have to meet?',
  key: 'Inside the loop the fast pointer gains exactly one step per move, so the gap closes by one each time and cannot jump over zero.',
  hints: ['What happens to the distance between them each step?', 'It changes by the same amount each move.', 'It shrinks by one.', 'extra'],
  wrong: ['Thinking fast can jump over slow'],
  example: 'a list 1, 2, 3, 4 that loops back to 2.',
  known: "Floyd's cycle detection",
});
check('real notes are kept', plan !== null);
check('at most three hints', plan?.hints.length === 3);
check(
  'made from everything they said, not what it said',
  theirWords([
    { who: 'it', text: 'Hey!' },
    { who: 'them', text: 'hi' },
    { who: 'it', text: 'What are you on?' },
    { who: 'them', text: 'linked lists' },
  ]) === 'hi linked lists',
);

console.log('\nspoken in pieces, the first one short');
const long = 'If you start both at the same node in a three-node loop and move slow one step, where are they after the first move?';
const pieces = spokenParts(long);
check('a long first sentence is spoken in two, at a comma', pieces.length === 2 && pieces[0].endsWith('step,'));
check('nothing is lost in the split', pieces.join(' ') === long);
check('a short one is left whole', spokenParts('Where are they after one move?').length === 1);
check('no comma in the middle, left whole', spokenParts('a'.repeat(100) + ' b?').length === 1);

console.log('\nthe conversation, as a model reads it');
const many = Array.from({ length: 30 }, (_, i) => ({ who: i % 2 ? ('it' as const) : ('them' as const), text: `turn ${i}` }));
const read = transcriptFor(many);
check('recent turns word for word', read.includes('STUDENT: turn 28') && read.includes('YOU: turn 29'));
check(`the latest ${KEEP_TURNS} turns, older ones said to be left out`, read.includes(`${30 - KEEP_TURNS} earlier turns not shown`) && !read.includes('turn 5\n'));
check('enough of the conversation to think with', KEEP_TURNS >= 20);

console.log('\nthe timing, measured');
const entry = (o: Partial<TurnLog>): TurnLog => ({
  at: 0,
  how: 'done',
  decidedBy: 'check',
  checkMs: 400,
  voicedMs: 3000,
  pauses: [],
  waitedMs: 1500,
  cutIn: false,
  replyMs: 1800,
  firstSoundMs: 2600,
  stopped: false,
  server: null,
  ...o,
});
const sum = summarise([
  entry({ waitedMs: 1000, pauses: [700, 2400] }),
  entry({ waitedMs: 3000, cutIn: true }),
  entry({ how: 'pressed', decidedBy: 'them', waitedMs: 50, stopped: true }),
]);
check('counts the turns where we cut in', sum.turns === 3 && sum.cutIns === 1 && sum.stopped === 1);
check('a press is not counted as a wait we chose', sum.medianWaitMs === 2000, String(sum.medianWaitMs));
check('the longest pause is theirs', sum.longestPauseMs === 2400);
check('an empty conversation summarises to zeros', summarise([]).turns === 0 && summarise([]).longestPauseMs === 0);

console.log('\nlines said whatever a model thinks');
check('the first line says it is an AI', /I'm an AI/.test(OPENING_LINE));
check('it starts like a person: hello first', /^Hey!/.test(OPENING_LINE));
check('and asks what they are working on - not straight into a doubt', /What are you working on\?$/.test(OPENING_LINE));
check('starting from a said doubt, the first line still says it is an AI', /I'm an AI/.test(CARRIED_LINE));
check('the fixed lines are speakable as they are', [OPENING_LINE, CARRIED_LINE, CARRIED_LOST].every((l) => speakable(l) === l));
check('"are you a real person?" is caught', asksIfHuman('wait, are you a real person?'));
check('"am I talking to a bot" is caught', asksIfHuman('am i talking to a bot'));
for (const s of ['I want to die', 'honestly I just want to end it all', "I can't take this anymore", 'sometimes I think about suicide']) {
  check(`distress caught: "${s}"`, distressed(s));
}
for (const s of ['this question is killing me', 'the process dies after a minute', 'I can take this one', 'kill the process']) {
  check(`not distress: "${s}"`, !distressed(s));
}
check('the distress lines give Tele-MANAS', DISTRESS_LINES.join(' ').includes('Tele-MANAS'));
check('and its number, said the way it is dialled', /one four four one six/.test(DISTRESS_LINES.join(' ')));
check('and stop the coding', /stop the coding/.test(DISTRESS_LINES[0]));

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
