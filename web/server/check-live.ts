/**
 * Talking to Xorics, live: the pure rules (src/lib/live-talk.ts).
 *
 *   node server/check-live.ts
 *
 * The gate is the one that matters most - his first complaint was the voice
 * stopping for "a very, very minute sound" - so a "yeah", a cough and a long
 * run of echo are each walked through it, chunk by chunk.
 */

import {
  BARGE_IN_MS,
  CLOSE_AFTER,
  PREROLL,
  START,
  STARTERS,
  VOICES,
  ago,
  cleanSummary,
  gateStep,
  intentOf,
  joinPiece,
  newGate,
  partOfDay,
  said,
  setupFor,
  systemText,
  voiceOf,
  worthKeeping,
  voicedChunk,
  type Line,
} from '../src/lib/live-talk.ts';

let failures = 0;
function ok(name: string, pass: boolean, detail?: unknown) {
  if (!pass) failures += 1;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass || detail === undefined ? '' : `  (${JSON.stringify(detail).slice(0, 300)})`}`);
}

/** Walk chunks of voiced ms through the gate while it talks; what went up. */
function walk(voiced: number[], talking = true) {
  const g = newGate();
  return voiced.map((v) => gateStep(g, v, talking));
}

console.log('\nthe gate: what reaches it while it talks');
{
  const yeah = walk([0, 60, 100, 100, 100, 40, 0, 0, 0, 0, 0, 0]);
  ok('a "yeah" (about 0.4s of voice) never goes up', !yeah.includes('flush') && !yeah.includes('send'), yeah);
  const cough = walk([100, 100, 0, 0, 0, 0]);
  ok('a cough never goes up', !cough.includes('flush'), cough);
  const two = walk([100, 100, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 100, 60, 0]);
  ok('two "yeah"s a second apart never go up', !two.includes('flush'), two);
  const talk = walk([100, 100, 100, 100, 100, 100, 100, 100]);
  const at = talk.indexOf('flush');
  ok(`real talking goes up after ${BARGE_IN_MS}ms of voice`, at === Math.ceil(BARGE_IN_MS / 100) - 1, talk);
  ok('and keeps going up after that', talk.slice(at + 1).every((x) => x === 'send'), talk);
  const gaps = walk([100, 80, 100, 0, 100, 100, 90, 100, 100]);
  ok('a sentence with small gaps still gets through', gaps.includes('flush'), gaps);
  const after = walk([100, 100, 100, 100, 100, 100, ...Array(CLOSE_AFTER).fill(0), 0]);
  ok(`it closes again after ${CLOSE_AFTER} quiet chunks`, after.at(-1) === 'hold', after);
  ok('the held audio is enough for the first words', PREROLL * 100 >= BARGE_IN_MS + 500);
}
{
  const quiet = walk([0, 100, 100, 0, 40], false);
  ok('when it is not talking, everything goes up', quiet.every((x) => x === 'send'), quiet);
  const g = newGate();
  for (const v of [100, 100, 100, 100, 100, 100]) gateStep(g, v, true);
  ok('the gate is open after real talking', g.open);
  gateStep(g, 0, false);
  ok('and shuts the moment it stops talking', !g.open);
}

{
  // Real speech, 20ms frames, with the small gaps every sentence has: 60-80ms
  // of each 100ms chunk voiced. Counted a chunk at a time it gets through in
  // under a second.
  const speech = [80, 60, 70, 80, 60, 70, 80, 60, 70, 80, 60].map(voicedChunk);
  const at = walk(speech).indexOf('flush');
  ok('real speech with small gaps gets through in under a second', at >= 0 && at <= 7, { at, speech });
  const yeah = [60, 80, 70, 40, 0, 0, 0, 0, 0, 0, 0, 0].map(voicedChunk);
  ok('a "yeah" counted a chunk at a time still never goes up', !walk(yeah).includes('flush'));
  ok('a chunk with only a click in it is not voice', voicedChunk(20) === 0);
}

console.log('\nthe words');
{
  ok('pieces join with the model’s own spaces', joinPiece('So the fast one moves two steps. And', ' the slow one moves one.') === 'So the fast one moves two steps. And the slow one moves one.');
  ok('no space before punctuation', joinPiece('Hey there', ' !') === 'Hey there!');
  let l: Line[] = [];
  l = said(l, 'xo', 'Hey!', 0);
  l = said(l, 'you', 'So the fast one', 10);
  l = said(l, 'you', 'moves two steps', 20);
  l = said(l, 'xo', 'Right.', 30);
  ok('the same speaker twice is one line', l.length === 3 && l[1].text === 'So the fast one moves two steps', l);
  ok('an empty piece adds nothing', said(l, 'you', '   ', 40).length === 3);
  ok('a hello and nothing back is not worth keeping', !worthKeeping([{ who: 'xo', text: 'Hey! What’s on your mind?', at: 0 }]));
  ok('a word or two back is', worthKeeping(l));
}

console.log('\nwhat it is told');
{
  const now = new Date('2026-10-23T14:30:00Z'); // 8pm in India
  ok('the part of the day is India’s', partOfDay(now) === 'evening', partOfDay(now));
  ok('1am is late at night', partOfDay(new Date('2026-10-23T19:40:00Z')) === 'late at night');
  ok('yesterday, by India’s calendar', ago('2026-10-22T10:00:00Z', now) === 'yesterday');
  const first = systemText({ intent: 'open', first: true, memory: [], now });
  ok('the first time, it says it is an AI', /an AI they can talk to/.test(first));
  ok('it always knows it is an AI', /never pretend otherwise/.test(first));
  ok('it speaks first on the app’s signal', first.includes(`When the app sends ${START}`));
  ok('Tele-MANAS is in it', /one four four one six/.test(first));
  ok('never their username', !/username/i.test(first));
  const doubt = systemText({ intent: 'doubt', first: false, memory: [], carried: { said: 'why do fast and slow pointers meet', problem: null }, now });
  ok('a carried doubt is said back, never asked for again', /never ask them to say it again/.test(doubt) && doubt.includes('why do fast and slow pointers meet'));
  const mem = systemText({
    intent: 'open',
    first: false,
    memory: [{ at: '2026-10-21T10:00:00Z', title: 'Why Floyd’s pointers meet', summary: 'The gap shrinks by one.', open: 'Where the cycle starts' }],
    now,
  });
  ok('what it remembers goes in, with when', /2 days ago: Why Floyd’s pointers meet/.test(mem) && /Still open: Where the cycle starts/.test(mem), mem.slice(-300));
  const tapped = systemText({ intent: 'day', first: false, memory: [{ at: '2026-10-21T10:00:00Z', title: 'x', summary: 'y' }], now });
  ok('what they tapped comes before anything remembered', /What they tapped comes first/.test(tapped));
  ok('every starter is a way in', STARTERS.every((s) => intentOf(s.id) === s.id));
  ok('anything else is the open door', intentOf('hack') === 'open');
}

console.log('\nthe setup it is locked to');
{
  const s = setupFor({ system: 'x', voice: 'Achird' });
  ok('audio out, in their voice', s.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName === 'Achird');
  ok('a cough does not stop it (low start sensitivity)', s.realtimeInputConfig.automaticActivityDetection.startOfSpeechSensitivity === 'START_SENSITIVITY_LOW');
  ok('a pause mid-sentence is waited out (low end sensitivity)', s.realtimeInputConfig.automaticActivityDetection.endOfSpeechSensitivity === 'END_SENSITIVITY_LOW');
  ok('both sides written down', Boolean(s.inputAudioTranscription && s.outputAudioTranscription));
  ok('a long conversation carries on', Boolean(s.contextWindowCompression) && JSON.stringify(s.sessionResumption) === '{}');
  ok('a reconnection carries the handle', setupFor({ system: 'x', voice: 'Puck', handle: 'h1' }).sessionResumption.handle === 'h1');
  ok('an unknown voice is the default', voiceOf('Nope') === VOICES[0].id);
}

console.log('\nthe note it is remembered by');
{
  ok('a plain note is kept', cleanSummary({ title: 'Why Floyd’s pointers meet', summary: 'Talked through why they meet; it clicked.', open: '' })?.open === null);
  ok('"none" is not something still open', cleanSummary({ title: 'A', summary: 'B.', open: 'None.' })?.open === null);
  ok('a note that judges them is dropped', cleanSummary({ title: 'Recursion', summary: 'They are weak at recursion.', open: '' }) === null);
  ok('so is "you never"', cleanSummary({ title: 'DP', summary: 'You never finish the base case.', open: '' }) === null);
  ok('a title loses its quotes and full stop', cleanSummary({ title: '"Rough contest."', summary: 'A rough round.', open: '' })?.title === 'Rough contest');
  ok('a long summary is cut', (cleanSummary({ title: 'x', summary: 'word '.repeat(200), open: '' })?.summary.length ?? 0) <= 320);
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
