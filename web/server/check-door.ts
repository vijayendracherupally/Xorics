/**
 * Consent at the door, over real Supabase Realtime. Run it with:
 *   node --env-file=.env.local server/check-door.ts
 *
 * check-joining.ts proves the rules in isolation. This one drives the actual
 * Lobby class - the one that ships - from two independent clients that can only
 * see each other over the network, which is the only way the interesting
 * failures show up. Every bug this protocol can have is a timing bug between
 * two browsers:
 *
 *  - The person knocking untracks as they knock, so by the time the owner reads
 *    the message they may already be gone from presence - and the owner's whole
 *    screen is built out of their waiting-list entry.
 *  - Both people are off the lobby while a door is open, so neither can be
 *    auto-matched out from under the other.
 *  - A refusal has to be real. The screen tells somebody the room closed; if the
 *    matcher then pairs them anyway thirty seconds later, that was a lie with a
 *    stranger on the end of it.
 *
 * It runs on a random topic rather than "lobby", so it can never put a phantom
 * in front of somebody actually waiting. The topic name itself is therefore not
 * covered - check that by eye in lobby.ts.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Lobby, type TurnedAway } from '../src/lib/lobby.ts';
import { pairKey, roomIdFor, type WaitingPeer } from '../src/lib/matching.ts';
import { stillOpenTo } from '../src/lib/joining.ts';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const RUN = Math.random().toString(36).slice(2, 8);

/**
 * A topic per scenario, not one for the whole run.
 *
 * Presence takes two to three seconds to let go of somebody who has left, and
 * these scenarios reuse the same sentences - so somebody in the next scenario
 * auto-matches instantly with the ghost of the last one, whose words are
 * identical. That is not the product misbehaving, it is a test standing in its
 * own way, and it cost a full run to see.
 */
const topicFor = (scene: string) => `door-${RUN}-${scene}`;

if (!URL || !ANON_KEY) {
  console.log('\nNEXT_PUBLIC_SUPABASE_URL / _ANON_KEY are not set. Run with --env-file=.env.local\n');
  process.exit(1);
}

let failures = 0;

function check(label: string, condition: boolean, detail?: string) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || !detail ? '' : ` — ${detail}`}`);
}

const settle = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One person standing in the lobby, with everything their browser was told. */
type Person = {
  id: string;
  lobby: Lobby;
  client: SupabaseClient;
  seen: WaitingPeer[];
  asked: WaitingPeer[];
  asking: WaitingPeer[];
  turned: TurnedAway[];
  matched: Array<{ room: string; partner: string }>;
  errors: string[];
};

async function stand(id: string, said: string, topic: string): Promise<Person> {
  // A client each. Two Lobby instances on one client would fight over the
  // cached channel for this topic and tear each other down - which is the same
  // reason the real product has exactly one client per browser.
  const client = createClient(URL!, ANON_KEY!, { auth: { persistSession: false } });

  const person: Person = {
    id,
    client,
    lobby: null as unknown as Lobby,
    seen: [],
    asked: [],
    asking: [],
    turned: [],
    matched: [],
    errors: [],
  };

  person.lobby = new Lobby(
    client,
    {
      onWaitingChange: (peers) => {
        person.seen = peers;
      },
      onMatched: (room, partner) => person.matched.push({ room, partner }),
      onAsked: (peer) => person.asked.push(peer),
      onAsking: (peer) => person.asking.push(peer),
      onTurnedAway: (why) => person.turned.push(why),
      onError: (message) => person.errors.push(message),
    },
    topic,
  );

  await person.lobby.join({ userId: id, said, notices: [] });
  return person;
}

/**
 * Two sentences with no weighed words in common, so nothing pairs by accident
 * during the first few seconds. With two people the ladder reaches "anybody who
 * is waiting" at six seconds, so every knock below happens well inside that.
 */
const OWNER_SAID = 'I can write the recursion but I cannot say why the memo table is right';
const WALKER_SAID = 'I freeze completely the moment somebody is watching me work';

async function main() {
  console.log(`\nrun ${RUN}\n`);

  /* -------------------------------------------------------------------- */
  console.log('Somebody walks in, and it stops at the door');
  const scene = topicFor('open');
  const owner = await stand('door-owner', OWNER_SAID, scene);
  const walker = await stand('door-walker', WALKER_SAID, scene);
  await settle(2500);

  check('both can see each other waiting', owner.seen.length === 2 && walker.seen.length === 2);

  walker.lobby.walkIn(owner.id);
  await settle(1500);

  check('the one who walked in is told they are being decided about', walker.asking.length === 1);
  check('and it is the right room', walker.asking[0]?.id === owner.id);
  check('the owner is told somebody walked in', owner.asked.length === 1);
  check('with their sentence, not an id', owner.asked[0]?.said === WALKER_SAID);

  // The bug this test exists for. Knocking untracks, so the owner cannot read
  // the knocker out of live presence - if lastSeen were not there, the owner
  // would have answered "no" to somebody standing right in front of them.
  check('the owner still has their words after they left presence', Boolean(owner.asked[0]?.said));

  check('nobody has been sent anywhere yet', owner.matched.length === 0 && walker.matched.length === 0);

  /* -------------------------------------------------------------------- */
  console.log('\nNothing pairs while a door is open');
  // Past the widest rung for a crowd of two. If either of them were still
  // advertising, the matcher would have taken them by now.
  await settle(7000);
  check('the owner was not matched out from under the decision', owner.matched.length === 0);
  check('and neither was the person at the door', walker.matched.length === 0);

  /* -------------------------------------------------------------------- */
  console.log('\nLetting them in');
  owner.lobby.letThemIn();
  await settle(1500);

  check('the owner goes to a room', owner.matched.length === 1);
  check('the person who walked in goes too', walker.matched.length === 1);
  check(
    'and it is the same room, derived not sent',
    owner.matched[0]?.room === walker.matched[0]?.room &&
      owner.matched[0]?.room === roomIdFor(owner.id, walker.id),
    `${owner.matched[0]?.room} vs ${walker.matched[0]?.room}`,
  );
  check('each is told who the other is', owner.matched[0]?.partner === walker.id && walker.matched[0]?.partner === owner.id);

  owner.lobby.leave();
  walker.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nNot this one');
  const refusing = topicFor('refuse');
  const kept = await stand('door-kept', OWNER_SAID, refusing);
  const sent = await stand('door-sent', WALKER_SAID, refusing);
  await settle(2500);

  sent.lobby.walkIn(kept.id);
  await settle(1500);
  check('the door is open', kept.asked.length === 1 && sent.asking.length === 1);

  kept.lobby.turnAway();
  // Long enough for the re-track to converge. Both are back up well before the
  // widest rung, and the refusal keeps the matcher off them anyway.
  await settle(3500);

  check('the one who walked in is told it did not happen', sent.turned.length === 1);
  check('and is never told it was a refusal on screen', sent.turned[0] === 'refused');
  check('nobody was sent to a room', kept.matched.length === 0 && sent.matched.length === 0);

  // Both go back up with the wait they already had, rather than losing their
  // place for having been chosen.
  check('the one who refused is back in the lobby', sent.seen.some((p) => p.id === kept.id));
  check('and so is the one who was turned away', kept.seen.some((p) => p.id === sent.id));

  /* -------------------------------------------------------------------- */
  console.log('\nAnd the refusal is real, not a form of words');
  const key = pairKey(kept.id, sent.id);
  const theirRoom = sent.seen.find((p) => p.id === kept.id);
  check('the refusal travelled with the waiting list', theirRoom?.avoid?.includes(key) === true, JSON.stringify(theirRoom?.avoid));
  check(
    'so that room is gone from the lobby of the person told it closed',
    theirRoom ? !stillOpenTo(theirRoom, sent.id) : false,
  );

  // The one that matters. They were told the room closed; if the matcher hands
  // them to each other a few seconds later, that was a lie with a stranger on
  // the end of it. Well past the widest rung for a crowd of two.
  await settle(8000);
  check('and the matcher will not put them together either', kept.matched.length === 0 && sent.matched.length === 0);

  kept.lobby.leave();
  sent.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nA door nobody answers');
  const quiet = topicFor('quiet');
  const absent = await stand('door-absent', OWNER_SAID, quiet);
  const knocker = await stand('door-knocker', WALKER_SAID, quiet);
  // A third body, purely so the ladder is the one for a crowd of three and its
  // widest rung is thirty seconds off. With two people it is six, and the
  // matcher would take them mid-assertion - which it is entitled to do, since
  // walking off is not a refusal.
  const bystander = await stand('door-bystander', 'lazy propagation on a segment tree', quiet);
  await settle(2500);

  knocker.lobby.walkIn(absent.id);
  await settle(1200);
  check('the knock landed', knocker.asking.length === 1);

  // The countdown that would open the room runs in the owner's browser, so a
  // closed tab sends nothing at all. joining.ts's clock is the only thing that
  // ends it; here it is driven by hand rather than waiting twenty real seconds.
  knocker.lobby.giveUp();
  await settle(3500);

  check('the one waiting is let go', knocker.turned.length === 1);
  check('told exactly what a refusal is told', knocker.turned[0] === 'no-answer');
  check('and put back in the lobby', absent.seen.some((p) => p.id === knocker.id));
  check('the owner had a door open and it closed with them', absent.asked.length === 1);

  // Giving up is NOT a refusal. Nobody decided anything about anybody - the
  // room may simply have been busy - so no key is written and the two are
  // still allowed to meet.
  const walkedOff = pairKey(absent.id, knocker.id);
  check('walking off writes no refusal', !knocker.lobby.avoidKeys().includes(walkedOff));
  check('and the room owner records nothing either', !absent.lobby.avoidKeys().includes(walkedOff));

  // Which is the whole difference from the section above, where the matcher was
  // forbidden to put them together ever again.
  //
  // There is deliberately NO assertion here about who ended up where. The
  // bystander is a legitimate partner for either of them, the ladder for a
  // crowd of three opens at twelve seconds, and a browser that momentarily
  // sees two people instead of three uses the six-second one - so "nobody was
  // matched" is a claim about network timing dressed up as a claim about the
  // product, and it failed on about one run in three saying nothing useful.
  // The claim worth making is the one above: no refusal was written.

  absent.lobby.leave();
  knocker.lobby.leave();
  bystander.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nThe matcher, which nobody consents to because nobody chose');
  // The regression this section exists for. Splitting the knock out gave the
  // auto-match its own message, and the handler for it had been written for
  // the knock alone - so the person whose browser did NOT get there first was
  // silently dropped, leaving one of them in a room and the other still
  // reading the lobby. A browser cannot show that. Two clients can.
  const paired = topicFor('paired');
  const same = 'the memo table is the part I cannot explain out loud';
  const alike = await stand('door-alike', same, paired);
  const akin = await stand('door-akin', `honestly ${same} either`, paired);
  await settle(4000);

  check('one of them was matched', alike.matched.length === 1 || akin.matched.length === 1);
  check(
    'and so was the other, rather than being left in an empty room',
    alike.matched.length === 1 && akin.matched.length === 1,
    `alike ${alike.matched.length}, akin ${akin.matched.length}`,
  );
  check(
    'both derived the same room',
    alike.matched[0]?.room === akin.matched[0]?.room && alike.matched[0]?.room === roomIdFor(alike.id, akin.id),
  );
  check('and neither was asked to consent to it', alike.asked.length === 0 && akin.asked.length === 0);

  alike.lobby.leave();
  akin.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nTwo people at one door');
  const crowded = topicFor('crowded');
  const busy = await stand('door-busy', OWNER_SAID, crowded);
  const first = await stand('door-first', WALKER_SAID, crowded);
  const second = await stand('door-second', 'nothing about this sentence overlaps with anything', crowded);
  await settle(3000);

  first.lobby.walkIn(busy.id);
  await settle(1200);
  second.lobby.walkIn(busy.id);
  await settle(1800);

  check('only one of them is at the door', busy.asked.length === 1);
  check('and it is the one who got there first', busy.asked[0]?.id === first.id);
  check('the second is answered at once rather than left counting down', second.turned.length === 1);
  check('and is back in the lobby', second.turned[0] === 'refused');
  check('the first is still standing there', first.turned.length === 0);

  busy.lobby.leave();
  first.lobby.leave();
  second.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nSomebody who has not posted anything walks in');
  // THE REGRESSION HE FOUND BY PRESSING GO IN, 10 September. Everybody above
  // this line was waiting - tracked, in every list - so the owner could always
  // find them. Somebody reading the lobby with no room of their own is a
  // watcher and is never tracked, so the owner had never seen them, answered
  // `no` on the spot, and the knocker's side took that as a refusal and hid the
  // room. From the outside: press Go in, and the doubt disappears.
  const reading = topicFor('reader');
  const host = await stand('door-host', OWNER_SAID, reading);
  const reader = await stand('door-reader', '', reading);
  await settle(2500);

  check('the reader can see the room', reader.seen.some((p) => p.id === host.id));
  check('and is in nobody else’s list', !host.seen.some((p) => p.id === reader.id));

  reader.lobby.walkIn(host.id);
  await settle(1500);

  check('the knock opens a door rather than bouncing', host.asked.length === 1, `reader turned ${JSON.stringify(reader.turned)}`);
  check('and it is them at the door', host.asked[0]?.id === reader.id);
  check('the room has not vanished from the reader', reader.turned.length === 0);
  check('and no refusal was written', !reader.lobby.avoidKeys().includes(pairKey(host.id, reader.id)));

  host.lobby.letThemIn();
  await settle(1500);
  check('letting them in takes both to a room', host.matched.length === 1 && reader.matched.length === 1);
  check(
    'the same room',
    host.matched[0]?.room === reader.matched[0]?.room && host.matched[0]?.room === roomIdFor(host.id, reader.id),
  );

  host.lobby.leave();
  reader.lobby.leave();

  console.log('\nAnd when the owner says no to somebody who has not posted');
  const readingNo = topicFor('reader-no');
  const host2 = await stand('door-host2', OWNER_SAID, readingNo);
  const reader2 = await stand('door-reader2', '', readingNo);
  await settle(2500);

  reader2.lobby.walkIn(host2.id);
  await settle(1500);
  check('the door opened', host2.asked.length === 1);

  host2.lobby.turnAway();
  await settle(3500);
  check('the reader is told it did not happen', reader2.turned.length === 1);
  // backToWaiting used to track everybody it put back, watchers included - an
  // empty card in every list that the matcher could pull into a room.
  check('and goes back to watching, not into the list', !host2.seen.some((p) => p.id === reader2.id));
  check('the owner is back up', reader2.seen.some((p) => p.id === host2.id));
  check('nobody went anywhere', host2.matched.length === 0 && reader2.matched.length === 0);

  host2.lobby.leave();
  reader2.lobby.leave();

  const allErrors = [owner, walker, kept, sent, absent, knocker, bystander, busy, first, second, alike, akin, host, reader, host2, reader2].flatMap(
    (p) => p.errors,
  );
  check('nothing errored anywhere', allErrors.length === 0, allErrors.join('; '));
}

main()
  .then(() => {
    console.log(failures === 0 ? '\nAll checks passed.\n' : `\n${failures} failed\n`);
    process.exit(failures === 0 ? 0 : 1);
  })
  .catch((e: unknown) => {
    console.log(`\nthrew: ${e instanceof Error ? e.message : String(e)}\n`);
    process.exit(1);
  });
