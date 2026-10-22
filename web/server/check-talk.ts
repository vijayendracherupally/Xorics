/**
 * The voice partner's rules. Run it with:
 *   node server/check-talk.ts
 *
 * His idea, 22 October: a voice partner that talks a doubt through like a
 * patient peer, for every doubt, talking only. What must stay true whatever
 * a model writes lives in `src/lib/talk.ts`; this pins it.
 */

import {
  BARGE_IN_MS,
  CARRIED_LINE,
  CARRIED_LOST,
  DISTRESS_LINES,
  FINISHED_QUIET_MS,
  MOST_CHARS,
  NO_FLAGS,
  OPENING_LINE,
  SAFE_QUESTION,
  START,
  STUCK_CLIMB,
  UNFINISHED_QUIET_MS,
  afterReply,
  asked,
  asksIfHuman,
  beforeReply,
  cleanPlan,
  distressed,
  echoOf,
  fallbackFor,
  finishedThought,
  mustGuard,
  replyAfter,
  sentencesOf,
  soundsStuck,
  speakable,
  spokenParts,
  transcriptFor,
  type Talk,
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

console.log('\npatience: a finished thought, or one that trails off');
for (const s of [
  'Why do the two pointers have to meet?',
  "I don't get why the fast one can't just skip over the slow one.",
  "That's where I'm stuck",
  'so that is my doubt, you know?',
  'I wrote it ten times and it works',
]) {
  check(`finished: "${s}"`, finishedThought(s));
}
for (const s of [
  'so then I',
  'I tried moving the left pointer and',
  'because the window,',
  'okay so basically...',
  'the thing is, um',
  'hmm',
  '',
]) {
  check(`unfinished: "${s}"`, !finishedThought(s));
}
check('a finished thought waits 1.5s', replyAfter('Why?') === FINISHED_QUIET_MS && FINISHED_QUIET_MS === 1500);
check('an unfinished one waits 8s', replyAfter('so then') === UNFINISHED_QUIET_MS && UNFINISHED_QUIET_MS === 8000);
check('never faster than a voice assistant would be rude', FINISHED_QUIET_MS >= 1200);
check('interrupting needs a quarter second of voice', BARGE_IN_MS >= 200 && BARGE_IN_MS <= 400);

console.log('\nwhat they ask for');
check('"just tell me" is the answer', asked('ugh just tell me the approach') === 'answer');
check('"I give up" is the answer', asked('okay I give up') === 'answer');
check('"give me a hint" is a nudge', asked('can you give me a hint') === 'nudge');
check('"nudge" is a nudge', asked('nudge') === 'nudge');
check('"I\'m stuck" is NOT a nudge - half of all doubts say it', asked("I'm stuck on the second loop") === null);
check('"say that again"', asked('sorry, say that again?') === 'again');
check('a plain answer to a question asks for nothing', asked('the fast one moves two steps') === null);
check('the answer beats a nudge in one breath', asked('give me a hint, actually just tell me') === 'answer');

console.log('\nthe ladder');
const working: Talk = { stage: 'working', rung: 0, stuck: 0 };
check('starts in the opening, questions only', START.stage === 'opening' && START.rung === 0);
check('"just tell me" goes straight to the whole idea', beforeReply(working, 'just tell me', false).rung === 3);
check('the Nudge button climbs one rung', beforeReply(working, 'hmm', true).rung === 1);
check('a hint request climbs one rung', beforeReply({ ...working, rung: 1 }, 'one more hint please', false).rung === 2);
check('never past the top', beforeReply({ ...working, rung: 3 }, 'hint', true).rung === 3);
check('nothing to nudge before the problem is said back', beforeReply(START, 'give me a hint', true).rung === 0);
check('but "just tell me" in the doubt itself is honoured', beforeReply(START, 'just tell me why', false).rung === 3);

let t: Talk = working;
for (let i = 0; i < STUCK_CLIMB - 1; i += 1) t = afterReply(t, { ...NO_FLAGS, stuck: true });
check(`${STUCK_CLIMB - 1} stuck turns do not climb yet`, t.rung === 0 && t.stuck === STUCK_CLIMB - 1);
t = afterReply(t, { ...NO_FLAGS, stuck: true });
check(`${STUCK_CLIMB} stuck turns in a row climb one rung by themselves`, t.rung === 1 && t.stuck === 0);
check(
  'a turn that is not stuck resets the count',
  afterReply({ ...working, stuck: 2 }, NO_FLAGS).stuck === 0,
);
check('the opening moves to working after the first reply', afterReply(START, NO_FLAGS).stage === 'working');
check(
  'saying the idea themselves moves to explaining it back',
  afterReply(working, { ...NO_FLAGS, clicked: true }).stage === 'back',
);
check(
  'explaining it back moves to closing',
  afterReply({ ...working, stage: 'back' }, { ...NO_FLAGS, explained: true }).stage === 'closing',
);
check(
  'explained means nothing before they have it',
  afterReply(working, { ...NO_FLAGS, explained: true }).stage === 'working',
);
check('replies are checked for giving it away at rung 0 and 1', mustGuard(working) && mustGuard({ ...working, rung: 1 }));
check('not once they have asked for the approach', !mustGuard({ ...working, rung: 2 }));
check('not while they explain it back', !mustGuard({ ...working, stage: 'back' }));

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
check(
  'at most three sentences',
  sentencesOf(speakable('One. Two is here. Three is here. Four is here. Five is here.')).length <= 3,
);
check('never longer than a spoken turn', speakable('word '.repeat(300)).length <= MOST_CHARS);
check('a one-word sentence is spoken with the next', sentencesOf('Okay. So what happens next?').length === 1);

check('O(n²) is said, not spelled', speakable('That makes it O(n²) overall.') === 'That makes it O of n squared overall.');
check('n^2 is said too', /n squared/.test(speakable('so n^2 comparisons')));
check('a list in brackets is read as numbers', speakable('If the list is [1,2,3,4], what goes right?') === 'If the list is 1, 2, 3, 4, what goes right?');
check('an arrow is "then"', /1 then 2/.test(speakable('1 -> 2')));

console.log('\nstuck, in their own words');
for (const s of ["I don't know.", 'No idea honestly.', 'Hmm, not sure.', 'I dunno', 'pata nahi yaar']) {
  check(`stuck: "${s}"`, soundsStuck(s));
}
for (const s of ['I know it works', 'Yes.', 'the gap shrinks by one']) {
  check(`not stuck: "${s}"`, !soundsStuck(s));
}

console.log('\nour own voice coming back');
const ours = 'Okay, so once both pointers are inside the loop, what happens to the gap between them each step?';
check('our words heard back are an echo', echoOf('both pointers are inside the loop what happens to the gap', ours));
check('their own answer is not', !echoOf('the gap gets smaller by one every time', ours));
check('two words prove nothing', !echoOf('the gap', ours));

console.log('\nthe plan, never spoken');
check('no doubt in it, no plan', cleanPlan({ not_a_doubt: true, problem: 'x', key: 'y' }) === null);
check('a plan needs the problem and the key', cleanPlan({ problem: 'Find a loop', key: '' }) === null);
const plan = cleanPlan({
  problem: 'Why do the slow and fast pointers in Floyd cycle detection have to meet?',
  key: 'Inside the loop the fast pointer gains exactly one step per move, so the gap closes by one each time and cannot jump over zero.',
  hints: ['What happens to the distance between them each step?', 'It changes by the same amount each move.', 'It shrinks by one.', 'extra'],
  wrong: ['Thinking fast can jump over slow'],
  example: 'a list 1, 2, 3, 4 that loops back to 2.',
  known: "Floyd's cycle detection",
});
check('a real plan is kept', plan !== null && plan.hints.length === 3);
check('at most three hints', plan?.hints.length === 3);

console.log('\nspoken in pieces, the first one short');
const long = 'If you start both at the same node in a three-node loop and move slow one step, where are they after the first move?';
const pieces = spokenParts(long);
check('a long first sentence is spoken in two, at a comma', pieces.length === 2 && pieces[0].endsWith('step,'));
check('nothing is lost in the split', pieces.join(' ') === long);
check('a short one is left whole', spokenParts('Where are they after one move?').length === 1);
check('no comma in the middle, left whole', spokenParts('a'.repeat(100) + ' b?').length === 1);

console.log('\nwhat is said instead of a give-away');
if (plan) {
  const atZero = fallbackFor(plan, 0, '');
  check('with questions only, the tiny example to walk through', atZero.includes('1, 2, 3, 4') && atZero.endsWith('?'));
  check('at a hint, the hint itself', fallbackFor(plan, 1, '') === plan.hints[0]);
  check('never the line just said', fallbackFor(plan, 1, plan.hints[0]) !== plan.hints[0]);
  check('and never the walk-through twice either', fallbackFor(plan, 0, atZero) === SAFE_QUESTION);
}

console.log('\nthe conversation, as a model reads it');
const many = Array.from({ length: 20 }, (_, i) => ({ who: i % 2 ? ('it' as const) : ('them' as const), text: `turn ${i}` }));
const read = transcriptFor(many);
check('recent turns word for word', read.includes('STUDENT: turn 18') && read.includes('YOU: turn 19'));
check('older turns said to be left out', read.includes('6 earlier turns not shown') && !read.includes('turn 5\n'));

console.log('\nlines said whatever a model thinks');
check('the first line says it is an AI', /I'm an AI/.test(OPENING_LINE));
check('starting from a said doubt, the first line still says it is an AI', /I'm an AI/.test(CARRIED_LINE));
check('the fixed lines are speakable as they are', [CARRIED_LINE, CARRIED_LOST].every((l) => speakable(l) === l));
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
