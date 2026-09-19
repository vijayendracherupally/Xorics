/**
 * After a room, and two people who keep each other.
 *
 *     node server/check-after.ts
 *
 * His rules, 12 September 2026: feedback after every room and it is not
 * optional; if both want to sit again, keep them and let them write to each
 * other - and nobody ever has to hand over a phone number to do it.
 *
 * The rules that matter most are the ones about NOT asking: nothing about the
 * other person when there is no other person or nothing happened, and no twenty
 * seconds on a room that fell over before it began. And the thread's two
 * patterns are checked against the SQL that enforces them, so the screen and
 * the database can never disagree about what is allowed.
 */

import { readFileSync } from 'node:fs';
import { screen } from '../src/lib/language.ts';
import {
  ENFORCED,
  NOTE_MAX,
  NOT_YET,
  SAY_AT_LEAST,
  SPEAK_AFTER,
  asked,
  heldBack,
  missing,
  sendable,
  stillOpen,
  stored,
  talkAbout,
  whyNot,
  type Answers,
} from '../src/lib/after.ts';
import { TOO_SHORT_TO_ASK } from '../src/lib/debrief.ts';

let failed = 0;
function ok(name: string, pass: boolean) {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}`);
  if (!pass) failed += 1;
}
function section(name: string) {
  console.log(`\n${name}`);
}

const a = (over: Partial<Answers>): Answers => ({ ...NOT_YET, ...over });
const LONG = 600;

section('which questions a room gets');
{
  const withThem = asked(a({ how: 'helped' }), LONG, true);
  ok('a room with somebody asks about them and about sitting again', withThem.engaged && withThem.again);
  const byCode = asked(a({ how: 'helped' }), LONG, false);
  ok('a room joined by code asks about neither - there is nobody to ask about', !byCode.engaged && !byCode.again);
  ok('a room that never really started does not ask whether they worked at it', !asked(a({ how: 'dropped' }), LONG, true).engaged);
  ok('but still asks about sitting again - a dropped line is a reason to try again', asked(a({ how: 'dropped' }), LONG, true).again);
  ok('the twenty seconds is owed once a room ran long enough', asked(a({ how: 'some' }), SPEAK_AFTER, true).speak);
  ok('and not for a room under that', !asked(a({ how: 'some' }), SPEAK_AFTER - 1, true).speak);
  ok('nor for one that never started, however long the tab was open', !asked(a({ how: 'dropped' }), 1800, true).speak);
  ok('before "how did it go" is answered, the twenty seconds is assumed owed', asked(NOT_YET, LONG, true).speak);
  ok('the line is the same one the debrief has always drawn', SPEAK_AFTER === TOO_SHORT_TO_ASK);
}

section('the one button says the one thing missing, in the order asked');
ok('nothing answered: how it went', missing(NOT_YET, 0, LONG, true) === 'Say how it went');
ok('then whether they worked at it', missing(a({ how: 'helped' }), 0, LONG, true) === 'Say whether they worked at it');
ok(
  'then sitting again',
  missing(a({ how: 'helped', engaged: 'yes' }), 0, LONG, true) === 'Say whether you would sit again',
);
ok(
  'then talking it through - never "what you understood", which assumes who listened',
  missing(a({ how: 'helped', engaged: 'yes', again: false }), SAY_AT_LEAST - 1, LONG, true) ===
    'Talk it through',
);
ok('a sentence opens it', missing(a({ how: 'helped', engaged: 'yes', again: true }), SAY_AT_LEAST, LONG, true) === null);
ok('"no" to sitting again is an answer, not a gap', missing(a({ how: 'no', engaged: 'no', again: false }), 20, LONG, true) === null);
ok('a short room is done after the taps', missing(a({ how: 'no', engaged: 'partly', again: false }), 0, 40, true) === null);
ok('a dropped room with nobody to ask is done after one tap', missing(a({ how: 'dropped' }), 0, 1800, false) === null);
ok('a dropped room still asks about sitting again when there was somebody', missing(a({ how: 'dropped' }), 0, LONG, true) === 'Say whether you would sit again');

section('what the debrief asks: never a role (19 September)');
{
  // His rule: we never hear the room, so nobody is told they were the one who
  // explained, or the one who listened. The question follows only their taps.
  const all = [
    talkAbout(null, null),
    talkAbout('helped', null),
    talkAbout('helped', true),
    talkAbout('some', null),
    talkAbout('no', null),
    talkAbout('helped', false),
  ];
  const ROLE = /\b(explain\w*|taught|teach\w*|underst\w*|listen\w*|learn\w*|helped them|mentor\w*)\b/i;
  ok('no question names a role', all.every((t) => !ROLE.test(t.lead) && !ROLE.test(t.hint)));
  ok('it asks about the two of them', all.some((t) => /you two/.test(t.lead)) && all.every((t) => /you two/.test(t.hint)));
  ok('the small print invites what one saw that the other did not - both ways', /one of you saw that the other/.test(all[0].hint));
  ok('it follows how it went', new Set([all[0].lead, all[1].lead, all[3].lead, all[4].lead]).size === 4);
  ok('a doubt still open is asked where they got to, not how it went', all[5].lead === 'Where did you two get to with it?');
  ok('never a limit: say as much as you like', all.every((t) => /say as much as you like/i.test(t.hint)));
  ok('never a verdict about a person', all.every((t) => !/\byou (are|have|always|never|cannot|can't|don't)\b/i.test(`${t.lead} ${t.hint}`)));
}

section('no doubt left hanging: is your doubt solved (18 September)');
{
  ok('somebody who came with a doubt is asked, once the room happened', asked(a({ how: 'helped' }), LONG, true, true).solved);
  ok('somebody who walked in to help, with no doubt of their own, is not', !asked(a({ how: 'helped' }), LONG, true, false).solved);
  ok('a room that never started is not asked - it obviously did not solve it', !asked(a({ how: 'dropped' }), LONG, true, true).solved);
  ok('asked straight after how it went', missing(a({ how: 'helped' }), 0, LONG, true, true) === 'Say whether your doubt is solved');
  ok(
    'and answering it moves on to the next question',
    missing(a({ how: 'helped', solved: false }), 0, LONG, true, true) === 'Say whether they worked at it',
  );
  ok('without a doubt of their own, the old order is untouched', missing(a({ how: 'helped' }), 0, LONG, true, false) === 'Say whether they worked at it');
  ok('"not yet" keeps it open', stillOpen(a({ how: 'some', solved: false }), true));
  ok('"solved" does not', !stillOpen(a({ how: 'helped', solved: true }), true));
  ok('a room that never started keeps it open without asking', stillOpen(a({ how: 'dropped' }), true));
  ok('and a helper with no doubt has nothing to hold', !stillOpen(a({ how: 'dropped', solved: false }), false));
  ok('the answer is never stored against anybody', !('solved' in stored(a({ how: 'no', solved: false }), true)));
}

section('what is stored');
{
  const dropped = stored(a({ how: 'dropped', engaged: 'yes', again: true }), true);
  ok('a dropped room stores no answer about how much it helped', dropped.happened === 'dropped' && dropped.helped === null);
  ok('and nothing about the other person - they were never asked', dropped.engaged === null);
  ok('but a yes to trying again stands', dropped.again === true);
  const noPartner = stored(a({ how: 'helped', engaged: 'no', again: true }), false);
  ok('no partner means no answer about a partner, whatever the screen held', noPartner.engaged === null && noPartner.again === false);
  const helped = stored(a({ how: 'helped', engaged: 'partly', again: null }), true);
  ok('how it went maps across', helped.happened === 'yes' && helped.helped === 'yes');
  ok('sitting again is only ever true when they pressed yes', helped.again === false);
  ok('some is some', stored(a({ how: 'some' }), true).helped === 'some');
}

section('the thread: ways to find somebody off this product stay out');
const HELD: [string, string][] = [
  ['my number is 98765 43210', 'phone'],
  ['+91 98765-43210 whatsapp me', 'phone'],
  ['9876543210', 'phone'],
  ['call 09876543210 after six', 'phone'],
  ['(987) 654-3210', 'phone'],
  ['mail me at someone.name@gmail.com', 'email'],
  ['SOMEONE@college.ac.in', 'email'],
  ['my insta is @code_wala', 'handle'],
  ['instagram.com/codewala', 'handle'],
  ['t.me/somebody', 'handle'],
  ['linkedin.com/in/someone', 'handle'],
];
for (const [text, why] of HELD) ok(`held back (${why}): "${text}"`, heldBack(text) === why);

const FINE = [
  'leetcode.com/problems/two-sum - this one tomorrow?',
  'answer mod 1000000007 and n up to 10^9',
  '@Override public int compare(int[] a, int[] b)',
  'tomorrow 7:30 pm? or 9 if you are in the library',
  'arr = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]',
  'meet on whatsapp? no, here is fine',
  'we did 12 problems in 3 hours',
  'dp[i][j] = dp[i-1][j] + dp[i][j-1]',
];
for (const text of FINE) ok(`goes through: "${text}"`, heldBack(text) === null);

// A known false positive, pinned so nobody is surprised by it: ten digits
// spaced out read as a number once the spaces go. The table does the same, so
// the screen and the database agree - and the message tells them what to do.
ok('ten single digits in a row read as a number, and the screen and table agree', heldBack('9 8 7 6 5 4 3 2 1 0') === 'phone');

section('sendable');
ok('empty cannot go', !sendable('   ').ok);
ok('over the limit cannot go', !sendable('x'.repeat(NOTE_MAX + 1)).ok);
ok('exactly the limit can', sendable('x'.repeat(NOTE_MAX)).ok);
ok('a time and a problem can', sendable('tomorrow 9pm? I want to redo the sliding window one').ok);
{
  const phone = sendable('text me 9876543210');
  ok('a phone number cannot, and the reason is the phone', !phone.ok && phone.why === 'phone');
  ok('and the screen says meet here instead', !phone.ok && /MEET HERE/.test(whyNot(phone.why)));
}
ok('mostly abuse cannot go', (() => { const s = sendable('fuck off'); return !s.ok && s.why === 'abuse'; })());
{
  const text =
    'I get the recursion for coin change but I do not see why the memo table needs two dimensions when the amount alone seems like enough state, and honestly fuck this whole topic';
  const s = sendable(text);
  ok('a swear inside a real doubt goes, with a warning', screen(text).level === 'some' && s.ok && s.warn);
}
ok('frustration at a problem goes without one', (() => { const s = sendable('this stupid problem is doing my head in'); return s.ok && !s.warn; })());

section('the screen and the database agree about what is refused');
{
  const sql = readFileSync(new URL('../supabase/people.sql', import.meta.url), 'utf8');
  ok('the phone pattern is the one the table checks', sql.includes(`'${ENFORCED.phone}'`));
  ok('stripped of the same characters first', sql.includes(`'${ENFORCED.strip}'`));
  ok('the email pattern is the one the table checks', sql.includes(`'${ENFORCED.email}'`));
  ok('and a message is the same length at most', sql.includes(`char_length(text) between 1 and ${NOTE_MAX}`));
}

console.log(failed === 0 ? '\nall passed' : `\n${failed} FAILED`);
process.exitCode = failed === 0 ? 0 : 1;
