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
  ABOUT_MOST,
  aboutOf,
  helloText,
  englishOnly,
  foreign,
  mended,
  voicedSpan,
  BARGE_IN_MS,
  CLOSE_AFTER,
  PREROLL,
  REPLY_LEAD,
  START,
  VOICES,
  ago,
  cleanSummary,
  gateStep,
  intentOf,
  joinPiece,
  newGate,
  partOfDay,
  pickedOf,
  replyFrom,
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

/**
 * Walk chunks of voiced ms through the gate; what each step did. `talking` is
 * one flag for all, or one per chunk. 'hold' = silence went up in its place,
 * 'send' = this chunk alone, 'flush' = held chunks went up because they
 * talked over it, 'reply' = held chunks went up because it finished.
 */
function walk(voiced: number[], talking: boolean | boolean[] = true) {
  const g = newGate<number>();
  return voiced.map((v, i) => {
    const s = gateStep(g, i, v, Array.isArray(talking) ? talking[i] : talking);
    if (s.barge) return 'flush';
    if (!s.up.length) return 'hold';
    return s.up.length === 1 && s.up[0] === i ? 'send' : 'reply';
  });
}
/** The chunk numbers that went up, in order. */
function sent(voiced: number[], talking: boolean[]) {
  const g = newGate<number>();
  return voiced.flatMap((v, i) => gateStep(g, i, v, talking[i]).up);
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
  const g = newGate<number>();
  const up = [100, 100, 100, 100, 100, 100].flatMap((v, i) => gateStep(g, i, v, true).up);
  ok('a real cut-in sends everything they said, in order', JSON.stringify(up) === '[0,1,2,3,4,5]', up);
}
{
  const quiet = walk([0, 100, 100, 0, 40], false);
  ok('when it is not talking, everything goes up', quiet.every((x) => x === 'send'), quiet);
  const g = newGate<number>();
  for (const [i, v] of [100, 100, 100, 100, 100, 100].entries()) gateStep(g, i, v, true);
  ok('the gate is open after real talking', g.open);
  gateStep(g, 6, 0, false);
  ok('and shuts the moment it stops talking', !g.open);
}

console.log('\nthe short answer: "two" as it finishes');
{
  // It asks, its voice ends at chunk 6; "two" (2 voiced chunks) starts at 5.
  const talking = [true, true, true, true, true, true, true, false, false, false, false];
  const two = [0, 0, 0, 0, 0, 100, 100, 0, 0, 0, 0];
  const up = sent(two, talking);
  ok('a "two" said as it finishes goes up when it does', up.includes(5) && up.includes(6), up);
  ok('from a little before it, in order', JSON.stringify(up.slice(0, 6)) === '[2,3,4,5,6,7]', up);
  ok('and nothing is sent twice', new Set(up).size === up.length, up);
  const walked = walk(two, talking);
  ok('it is held, not dropped, while it still talks', walked[5] === 'hold' && walked[7] === 'reply', walked);
  // A "yeah" long before the end is not a reply to anything.
  const early = sent([0, 100, 100, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [...Array(15).fill(true), false]);
  ok('a "yeah" in the middle of its turn still never goes up', !early.includes(1) && !early.includes(3), early);
  const none = sent([0, 0, 0, 0, 0, 0], [true, true, true, true, false, false]);
  ok('when nothing was said, nothing held goes up', JSON.stringify(none) === '[4,5]', none);
  ok(
    'where a reply starts: a little before their first sound',
    replyFrom([{ voiced: 0 }, { voiced: 0 }, { voiced: 0 }, { voiced: 0 }, { voiced: 100 }, { voiced: 100 }]) === 4 - REPLY_LEAD,
  );
  ok('no voice, no reply', replyFrom([{ voiced: 0 }, { voiced: 0 }]) === -1);
  // A click, or a blip of its own voice the echo cancelling missed: one chunk.
  const blip = sent([0, 0, 0, 100, 0, 0], [true, true, true, true, false, false]);
  ok('a single blip as it finishes never goes up', JSON.stringify(blip) === '[4,5]', blip);
}

{
  // Real speech, 20ms frames, with the small gaps every sentence has: 60-80ms
  // of each 100ms chunk voiced. Counted a chunk at a time it gets through in
  // under a second.
  const speech = [80, 60, 70, 80, 60, 70, 80, 60, 70, 80, 60].map((v) => voicedChunk(v));
  const at = walk(speech).indexOf('flush');
  ok('real speech with small gaps gets through in under a second', at >= 0 && at <= 7, { at, speech });
  const yeah = [60, 80, 70, 40, 0, 0, 0, 0, 0, 0, 0, 0].map((v) => voicedChunk(v));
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
  ok('a carried doubt is never asked for again', /never ask them to say it again/.test(doubt) && doubt.includes('why do fast and slow pointers meet'));
  ok('and it goes straight into helping, no confirming', /go straight into helping/.test(doubt) && /Don't stop to ask them to confirm/.test(doubt));
  // His 23 Oct report: "it asks me what part of the question should we tackle",
  // and it suggested skipping to another topic instead of his doubt.
  ok('a doubt is answered, never bounced back', /Never bounce it back/.test(first) && /which part to tackle/.test(first));
  ok('no asking how they want to go', !/ask once: work it out together/.test(first));
  ok('it never changes the subject itself', /Never change the subject yourself/.test(first));
  ok('a one-word answer is a whole answer', /A one-word answer is a whole answer/.test(first));
  ok('English, always', /Always speak English/.test(first) && !/Hinglish/.test(first));
  // His 24 Oct note: "for every question it gives answer and I have to ask to
  // keep continuing... sometimes it feels annoying". MEASURED: under "about
  // forty words at most" Dijkstra took four replies, one ending "does that
  // core idea make sense so far?"; under PACING the first reply was the whole
  // core (33s) and no reply in five scenarios asked leave to go on.
  ok('an explanation is not chopped into forty-word crumbs', /PACING/.test(first) && !/forty words/.test(first));
  // His 27 Oct note, the other way: "I ask a simple question, it keep on
  // explaining and explaining... there should be a good proper conversation."
  // MEASURED: "okay" after Dijkstra drew 42 more words of lecture and every
  // reply ended flat; after this, 18 words, and replies end on a question that
  // makes them think ("how many times can you halve a list of eight?").
  ok('a real conversation, never a minute-long speech', /back and forth, never a lecture/.test(first) && /never a minute-long speech/.test(first));
  ok('short replies, explaining included', /two or three spoken sentences/.test(first));
  ok('it keeps the conversation going itself', /so they never have to say "continue"/.test(first) && /ONE natural follow-up/.test(first));
  ok('"okay" is listening, not "more please"', /is them listening, not asking for more/.test(first) && !/"yeah" or "and then\?", they want the rest/.test(first));
  ok('never a hollow check, in any words', /Never check whether it landed, in any words/.test(first));
  ok('long only when they ask for it', /Go long only when they ask for it/.test(first));
  ok('a carried doubt is paced the same way', /paced the way PACING says/.test(doubt));
  const mem = systemText({
    intent: 'open',
    first: false,
    memory: [{ at: '2026-10-21T10:00:00Z', title: 'Why Floyd’s pointers meet', summary: 'The gap shrinks by one.', open: 'Where the cycle starts' }],
    now,
  });
  ok('what it remembers goes in, with when', /2 days ago: Why Floyd’s pointers meet/.test(mem) && /Still open: Where the cycle starts/.test(mem), mem.slice(-300));
  ok('and is background, never steered towards', /Background only: never steer/.test(mem));
  const tapped = systemText({ intent: 'day', first: false, memory: [{ at: '2026-10-21T10:00:00Z', title: 'x', summary: 'y' }], now });
  ok('what they tapped comes before anything remembered', /What they tapped comes first/.test(tapped));
  ok('the older ways in still read back', ['solved', 'stuck', 'learn', 'day'].every((s) => intentOf(s) === s));
  ok('anything else is the open door', intentOf('hack') === 'open');
}

console.log('\nthe setup it is locked to');
{
  const s = setupFor({ system: 'x', voice: 'Achird' });
  ok('audio out, in their voice', s.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName === 'Achird');
  // A one-word answer was ignored under LOW (measured 23 Oct); coughs while it
  // talks are the gate's job, above.
  ok('a one-word answer is heard (high start sensitivity)', s.realtimeInputConfig.automaticActivityDetection.startOfSpeechSensitivity === 'START_SENSITIVITY_HIGH');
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

console.log('\nEnglish, always (his words, 23 Oct night)');
{
  ok('plain English is English', !foreign('Okay so the fast pointer moves two, yaar.'));
  ok('Hinglish in English letters is English', !foreign('Yaar mujhe DP samajh nahi aa raha'));
  ok('accents and curly quotes are English', !foreign('café – it’s “fine”'));
  ok('Devanagari is not', foreign('मुझे समझ नहीं आया'));
  ok('Telugu is not', foreign('నాకు అర్థం కాలేదు'));
  ok('Urdu is not', foreign('مجھے سمجھ نہیں آیا'));
  ok('a whole line in another script shows as "…"', englishOnly('मुझे समझ नहीं आया') === '…');
  ok('only the other script goes', englishOnly('I think the answer is दो pointers') === 'I think the answer is … pointers', englishOnly('I think the answer is दो pointers'));
  ok('runs close together are one "…"', englishOnly('so मुझे, समझ नहीं आया and then') === 'so … and then', englishOnly('so मुझे, समझ नहीं आया and then'));
  ok('English is untouched', englishOnly('Why do they have to meet?') === 'Why do they have to meet?');

  const lines: Line[] = [
    { who: 'xo', text: 'How many pointers?', at: 0 },
    { who: 'you', text: 'I think … pointers', at: 1 },
  ];
  ok('the "…" is replaced by what was heard', mended(lines, 'I think … pointers', 'I think two pointers')[1].text === 'I think two pointers');
  const joinedLine: Line[] = [{ who: 'you', text: 'Okay. I think … pointers', at: 1 }];
  ok('only the part shown with "…" is replaced', mended(joinedLine, 'I think … pointers', 'I think two pointers')[0].text === 'Okay. I think two pointers');
  ok('heard again in another script: unchanged', mended(lines, 'I think … pointers', 'दो') === lines);
  ok('nothing heard: unchanged', mended(lines, 'I think … pointers', '  ') === lines);
  ok('its own lines are never touched', mended([{ who: 'xo', text: '…', at: 0 }], '…', 'two')[0].text === '…');

  ok('silence is not heard again', voicedSpan(Array(20).fill(0.002)) === null);
  const turn = [...Array(10).fill(0.002), ...Array(8).fill(0.2), ...Array(10).fill(0.002)];
  const span = voicedSpan(turn);
  ok('the voice, a little either side', span?.from === 7 && span?.to === 21 && span?.voiced === 800, span);
  ok('one click is not a voice', voicedSpan([...Array(10).fill(0.002), 0.3, ...Array(10).fill(0.002)]) === null);
}

console.log('\nwho they are (his question, 23 Oct night)');
{
  const about = aboutOf(['Second year, CSE', 'second year cse.', '', 7, 'Learning recursion', ...Array.from({ length: 20 }, (_, i) => `Line ${i}`)]);
  ok('repeats and empties go', about[0] === 'Second year, CSE' && about[1] === 'Learning recursion', about);
  ok('a handful at most', about.length === ABOUT_MOST);
  ok('nothing given: nothing', aboutOf(undefined).length === 0 && aboutOf('x').length === 0);
  const now = new Date('2026-10-23T14:00:00Z');
  const told = systemText({ intent: 'open', first: false, memory: [], about: ['Second year, CSE', 'Learning recursion'], now });
  ok('it is told who they are', told.includes('WHO THEY ARE') && told.includes('- Learning recursion'));
  ok('and never to read it back', /never read it back/i.test(told) && /you told me/i.test(told));
  ok('nobody to know: nothing said', !systemText({ intent: 'open', first: false, memory: [], now }).includes('WHO THEY ARE'));
  ok('it hears everything as English', /never translate/i.test(told));
}

console.log('\na problem picked for them (his report, 24 Oct)');
{
  const now = new Date('2026-10-24T14:00:00Z');
  const raw = {
    name: 'the longest calm stretch',
    hook: 'You have been on sliding windows all week.',
    statement: 'A day of readings. Find the longest run where the highest and lowest differ by at most k.',
    crux: 'the window only ever needs to shrink from the left once it breaks',
    idea: 'sliding window with two deques',
    ask: ['what has to be true of a stretch for it to count?', '', 7],
  };
  const p = pickedOf(raw);
  ok('a picked problem is read', p?.name === raw.name && p?.ask.length === 1, p);
  ok('no name or statement: not one', pickedOf({ name: '', statement: 'x' }) === null && pickedOf('x') === null);
  const told = systemText({ intent: 'open', first: false, memory: [], picked: p, now });
  ok('it opens with the problem, not "what is on your mind"', /Think it through/.test(told) && !/ask what’s on their mind today/.test(told));
  ok('it knows the problem and why', told.includes(raw.statement) && told.includes(raw.hook));
  ok('the crux is private until found', /PRIVATE/.test(told) && told.includes(raw.crux));
  ok('a hint, not the answer, after "I don\'t know"', /one small hint/i.test(told));
  ok('it still teaches the idea at the end', /name the idea underneath/i.test(told));
  ok('never a test', /never call it a test/i.test(told));
  ok('nothing picked: nothing said about it', !systemText({ intent: 'open', first: false, memory: [], now }).includes('PICKED FOR THEM'));
}

console.log('getting to know them, out loud (27 Oct)');
{
  const now = new Date('2026-10-27T14:00:00Z');
  const asks = helloText(true);
  ok('three questions, numbered, one at a time', /1. /.test(asks) && /2. /.test(asks) && /3. /.test(asks) && !/4. /.test(asks) && /one at a time/.test(asks));
  ok('the story question is one of them - the engine starts from it', /got stuck on recently/i.test(asks));
  ok('never interview prep, never how good they are', !/compan|interview|placement|how good|rating(?! )/i.test(asks.replace(/never mention ratings, levels or scores/i, '')));
  ok('never a form, a survey or a test', /Never call it a form, a survey, a test or an assessment/.test(asks));
  ok('a skip is fine, and never asked twice', /"Skip"/.test(asks) && /Never ask the same question twice/.test(asks));
  ok('a doubt halfway is helped with first', /help with it properly first/.test(asks));
  const first = systemText({ intent: 'open', first: true, memory: [], hello: true, now });
  ok('a newcomer is welcomed, told why, and asked the first one', /three quick questions first/.test(first) && /only just joined Xorics/.test(first) && /ask the first one/.test(first));
  ok('the questions come straight after the hello', /straight after your hello/.test(first));
  ok('the plain "what is on your mind" opening is not used', !/ask what’s on their mind today/.test(first));
  const doubt = systemText({ intent: 'doubt', first: true, memory: [], hello: true, carried: { said: 'why do fast and slow pointers meet', problem: null }, now });
  ok('they came with a doubt: helped first, asked after', /First help with what they came for/.test(doubt) && /never ask them to say it again/.test(doubt));
  const known = systemText({ intent: 'open', first: false, memory: [], now });
  ok('somebody who told it already is never asked', !/GETTING TO KNOW THEM/.test(known) && !/three quick questions/.test(known));
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
