/**
 * Consent at the door, tested without a browser. Run it with:
 *   node server/check-joining.ts
 *
 * This screen is the only place in the product where one person is asked to
 * decide something about another person, and the two dangerous ways to get it
 * wrong are both here.
 *
 * The first is TIMING. The room opens by itself after twelve seconds, and the
 * person standing outside gives up after twenty. If those two numbers ever
 * cross, somebody is told the room closed while the owner's countdown is still
 * running and the two browsers walk off in different directions. The gap is
 * pinned here so nobody can tune one of them alone.
 *
 * The second is WHAT THE SCREEN CLAIMS. A stranger's sentence is about to be
 * read by somebody deciding whether to spend half an hour with them, which is
 * exactly the moment a product starts inventing reassurance - session counts,
 * clean records, "you have not been matched with them before". We hold none of
 * that. So there are tests here that fail if our reading of a person is ever
 * handed to somebody else as a fact, and if the panel of what we do not know
 * quietly turns into a boast about what we do.
 */

import {
  AUTO_MS,
  GIVE_UP_MS,
  UNKNOWN,
  abandoned,
  ago,
  clock,
  expired,
  known,
  refusalKey,
  secondsLeft,
  shares,
  stillOpenTo,
} from '../src/lib/joining.ts';
import { pairKey, type WaitingPeer } from '../src/lib/matching.ts';
import type { Notice } from '../src/lib/reading.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function peer(over: Partial<WaitingPeer> = {}): WaitingPeer {
  return {
    id: 'them',
    said: 'I can write the recursion but I cannot say why the memo table is right',
    notices: [],
    joinedAt: 0,
    avoid: [],
    ...over,
  };
}

function notice(over: Partial<Notice> = {}): Notice {
  return { text: 'something is being taken on trust', confident: true, ...over };
}

console.log('\nthe two clocks, which must never cross');
{
  check('the room opens by itself before anybody gives up', AUTO_MS < GIVE_UP_MS);

  // Not merely less than - the margin has to survive a slow render and a
  // broadcast crossing the network twice.
  check('and with a real margin, not a hair', GIVE_UP_MS - AUTO_MS >= 5_000, `${GIVE_UP_MS - AUTO_MS}ms`);

  check('twelve seconds, as drawn', AUTO_MS === 12_000);

  // The whole point of the countdown is that it is short enough that the
  // person outside is not left standing there reading a paragraph twice.
  check('short enough to be a pause, not a wait', AUTO_MS <= 20_000);
}

console.log('\nthe countdown');
{
  check('starts at twelve', secondsLeft(0, 0) === 12);
  check('a second in, eleven', secondsLeft(0, 1_000) === 11);
  check('rounds up, so 11.4 seconds left still reads 12', secondsLeft(0, 600) === 12);
  check('never goes negative', secondsLeft(0, 999_999) === 0);

  check('has not expired at the start', !expired(0, 0));
  check('has not expired one millisecond early', !expired(0, AUTO_MS - 1));
  check('has expired on the mark', expired(0, AUTO_MS));

  // Reading zero and opening must be the same instant. If the screen could
  // show 0:00 while expired() was still false, it would sit there saying the
  // room was about to open and not open it.
  check('reads zero exactly when it opens', secondsLeft(0, AUTO_MS) === 0 && expired(0, AUTO_MS));
}

console.log('\ngiving up, from outside the door');
{
  check('does not give up while the countdown runs', !abandoned(0, AUTO_MS - 1));
  check('does not give up the moment it expires either', !abandoned(0, AUTO_MS));
  check('gives up at twenty seconds', abandoned(0, GIVE_UP_MS));

  // The case this number exists for: the owner's tab is gone, so the
  // countdown never fires and nothing is ever sent.
  check('a dead tab is not an infinite wait', abandoned(0, 60_000));
}

console.log('\nthe clock face');
{
  check('twelve seconds', clock(12) === '0:12');
  check('nine seconds keeps the zero', clock(9) === '0:09');
  check('zero', clock(0) === '0:00');
  check('never renders a negative', clock(-4) === '0:00');
  check('a minute, if it ever came to that', clock(75) === '1:15');
}

console.log('\nwhat the two of them share');
{
  const mine = 'I can write the recursion but the memo table confuses me';
  const theirs = 'the recursion is fine, the memo table is what I cannot explain';

  const both = shares(mine, theirs);
  check('finds the words that carried in both', both.length > 0, JSON.stringify(both));
  check('every word it found really is in theirs', both.every((w) => theirs.toLowerCase().includes(w)));
  check('every word it found really is in mine', both.every((w) => mine.toLowerCase().includes(w)));

  // The screen prints this list as "what both of you said". A duplicate would
  // read as emphasis that nobody put there.
  const twice = shares('memo memo table', 'the memo table and the memo again');
  check('never lists the same word twice', new Set(twice).size === twice.length);

  check(
    'two sentences with nothing in common share nothing',
    shares('I freeze when somebody is watching me', 'segment trees and lazy propagation').length === 0,
  );

  check('nothing to compare against is not a crash', shares('', theirs).length === 0);
  check('and neither is an empty room card', shares(mine, '').length === 0);
}

console.log('\nwhat we actually know about them');
{
  const facts = known(peer({ joinedAt: 0 }), 9 * 60_000);

  check('when they posted is the first thing', facts[0]?.label === 'THEY POSTED');
  check('and it is not a guess', facts[0]?.guess === false);
  check('nine minutes ago, as drawn', facts[0]?.text === '9 MINUTES AGO');

  // The rule this file exists to hold. `confident: true` means we are sure;
  // it does not mean somebody else should be told it as a fact about a
  // stranger. Every notice crossing this screen is marked a guess.
  const sure = known(
    peer({ notices: [notice({ text: 'the base case is being taken on trust', confident: true })] }),
    0,
  );
  const readings = sure.filter((f) => f.label === 'WHAT WE READ IN IT');
  check('a reading of a person reaches a stranger only as a guess', readings.every((f) => f.guess));
  check('and it does reach them', readings.length === 1);

  // The wall is the thing somebody is deciding whether they want half an hour
  // of, so it goes first among the readings.
  const ordered = known(
    peer({
      notices: [
        notice({ text: 'they mentioned an interview' }),
        notice({ text: 'the recursion is being taken on trust', wall: true }),
      ],
    }),
    0,
  );
  check('the wall is put before the aside', ordered[1]?.text.includes('recursion') === true);

  check(
    'never more than two readings, however many we have',
    known(peer({ notices: [notice(), notice(), notice(), notice()] }), 0).filter(
      (f) => f.label === 'WHAT WE READ IN IT',
    ).length === 2,
  );

  check(
    'an empty reading is dropped rather than printed as a blank line',
    known(peer({ notices: [notice({ text: '   ' })] }), 0).length === 1,
  );

  check('somebody with no reading at all still has a receipt', known(peer(), 0).length === 1);
}

console.log('\nwhat we do not know, said out loud');
{
  check('there is a panel at all', UNKNOWN.length >= 3);

  const all = UNKNOWN.join(' ').toLowerCase();

  // The three lines are each a consequence of a decision made elsewhere. If
  // any of them goes missing, the screen has started implying we hold
  // something we do not.
  check('it says we hold no report count', /report/.test(all));
  // It used to say "rooms leave nothing behind". Since 12 September a room
  // leaves a private fact - who sat with whom (people.sql) - so that line had
  // become false and must not come back. What stays true: nobody is asked who
  // they are.
  check('it no longer claims rooms leave nothing behind', !/rooms leave nothing behind/.test(all));
  check('it says nobody is asked for a name or a college', /name/.test(all) && /college/.test(all));
  check('it says the sentence is all there is', /did not put in that sentence/.test(all));

  // A zero that reads as a clean record is the exact failure this replaces.
  check('it never offers a count as reassurance', !/\b\d+\s+(sessions?|reports?)\b/.test(all));

  // Same rule the rest of the product is held to: nothing we say about a
  // person is phrased as a finding about them.
  const verdict = /\byou (are|have|never|cannot|can't)\b|\bthey (are|have|never|cannot|can't)\b/i;
  check('and nothing in it is a verdict about either of them', !verdict.test(UNKNOWN.join(' ')));
}

console.log('\na refusal, which has to be true and not merely kind');
{
  const me = 'me';
  const them = 'them';
  const key = refusalKey(me, them);

  check('a refusal writes the same key a block writes', key === pairKey(me, them));
  check('and it does not depend on who asks first', refusalKey(them, me) === key);

  const open = peer({ id: them, avoid: [] });
  check('an untouched room is open to me', stillOpenTo(open, me));

  const shut = peer({ id: them, avoid: [key] });
  check('a room that turned me away is not open to me', !stillOpenTo(shut, me));

  // The point of using the pair key rather than a list of names: it says
  // nothing about anybody else, so the same published field is safe to read.
  const other = peer({ id: them, avoid: [pairKey(them, 'somebody-else')] });
  check('a room that turned somebody else away is still open to me', stillOpenTo(other, me));

  check('a room with no avoid list at all is open', stillOpenTo(peer({ id: them, avoid: undefined }), me));

  // Both copies count, exactly as eligible() checks a block from both sides.
  // The two presence lists converge a moment apart, so if only their copy
  // counted, a room you had just been told had closed would sit in your lobby
  // open for the second before their re-track landed.
  check('my own copy of the refusal is enough', !stillOpenTo(open, me, [key]));
  check('and somebody else s refusal in my list does not hide them', stillOpenTo(open, me, [pairKey(me, 'third')]));
  check('neither side holding it means open', stillOpenTo(open, me, []));
}

console.log('\nhow long ago');
{
  check('under a minute is not a stopwatch', ago(0, 30_000) === 'JUST NOW');
  check('one minute is singular', ago(0, 60_000) === '1 MINUTE AGO');
  check('nine minutes', ago(0, 9 * 60_000) === '9 MINUTES AGO');
  check('an hour', ago(0, 60 * 60_000) === '1 HOUR AGO');
  check('two hours', ago(0, 125 * 60_000) === '2 HOURS AGO');
  check('a clock that has gone backwards does not print a negative', ago(1_000, 0) === 'JUST NOW');
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
