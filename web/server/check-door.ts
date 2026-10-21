/**
 * Consent at the door, over real Supabase Realtime. Run it with:
 *   node --env-file=.env.local server/check-door.ts
 *
 * check-joining.ts proves the rules in isolation. This one drives the actual
 * Lobby class - the one that ships - from independent clients that can only
 * reach each other over the network, which is the only way the interesting
 * failures show up. Every bug this protocol can have is a timing bug between
 * two browsers.
 *
 * SINCE 21 OCTOBER every message goes to one person's own inbox (inbox.ts)
 * rather than to a lobby everybody joined, and who is paired with whom is the
 * database's (`match_me()`). The database cannot be asked from here - these
 * people are not signed in - so a stand-in matchmaker with the same contract
 * (a pairing is a proposal until both have asked; "not this one" is never
 * paired) sits behind them. What is under test is everything the browser does
 * with its answers: the nudge, the `let` from whoever said yes second, both
 * arriving in the same room, the door, and nothing pairing while a door is
 * open. scale.sql's matchmaker itself is tested by check-scale-sql.ts.
 *
 * Every run has its own inbox prefix, so it can never knock on somebody
 * actually waiting. The prefix the app uses is therefore not covered - check
 * that by eye in inbox.ts.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Lobby, type Matchmaker, type TurnedAway } from '../src/lib/lobby.ts';
import { pairKey, roomIdFor, type WaitingPeer } from '../src/lib/matching.ts';
import type { Answer } from '../src/lib/matchmaker.ts';
import { deliver } from '../src/lib/inbox.ts';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const RUN = Math.random().toString(36).slice(2, 8);
const PREFIX = `door-${RUN}`;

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

/**
 * The database's matchmaker, as the browser sees it: here while asking, a
 * pairing is a proposal until both have asked, "not this one" is never paired,
 * stepping out lapses anything waiting on you. Whether anybody may be paired
 * at all is switched by each scenario (`allow`), standing in for the rules.
 */
class StandIn {
  allow = false;
  private here = new Map<string, string[]>();
  private proposals: { a: string; b: string; aOk: boolean; bOk: boolean; state: 'pending' | 'on' | 'lapsed' }[] = [];

  for(id: string): Matchmaker {
    return {
      ask: async (refusals) => this.ask(id, refusals),
      stepOut: async () => {
        this.here.delete(id);
        for (const p of this.proposals) if (p.state === 'pending' && (p.a === id || p.b === id)) p.state = 'lapsed';
      },
    };
  }

  private ask(me: string, refusals: string[]): Answer {
    const other = (p: { a: string; b: string }) => (p.a === me ? p.b : p.a);
    const on = this.proposals.find((p) => p.state === 'on' && (p.a === me || p.b === me));
    if (on) {
      this.here.delete(me);
      return { state: 'go', partner: other(on) };
    }
    this.here.set(me, refusals);
    const pending = this.proposals.find((p) => p.state === 'pending' && (p.a === me || p.b === me));
    if (pending) {
      if (pending.a === me) pending.aOk = true;
      else pending.bOk = true;
      if (pending.aOk && pending.bOk) {
        pending.state = 'on';
        this.here.delete(pending.a);
        this.here.delete(pending.b);
        return { state: 'go', partner: other(pending) };
      }
      return { state: 'proposed', partner: other(pending), nudge: [other(pending)] };
    }
    if (!this.allow) return { state: 'waiting', nudge: [] };
    const busy = (id: string) => this.proposals.some((p) => p.state !== 'lapsed' && (p.a === id || p.b === id));
    const free = [...this.here.keys()].filter((id) => !busy(id)).sort();
    const nudge: string[] = [];
    let partner: string | null = null;
    for (const x of free) {
      for (const y of free) {
        if (x >= y || busy(x) || busy(y)) continue;
        const key = pairKey(x, y);
        if ((this.here.get(x) ?? []).includes(key) || (this.here.get(y) ?? []).includes(key)) continue;
        this.proposals.push({ a: x, b: y, aOk: x === me, bOk: y === me, state: 'pending' });
        nudge.push(...[x, y].filter((id) => id !== me));
        if (x === me) partner = y;
        if (y === me) partner = x;
      }
    }
    return partner ? { state: 'proposed', partner, nudge } : { state: 'waiting', nudge };
  }
}

/** One person in the lobby, with everything their browser was told. */
type Person = {
  id: string;
  card: WaitingPeer;
  lobby: Lobby;
  client: SupabaseClient;
  asked: WaitingPeer[];
  asking: WaitingPeer[];
  turned: TurnedAway[];
  matched: Array<{ room: string; partner: string }>;
  errors: string[];
};

const everybody: Person[] = [];

async function stand(id: string, said: string, engine: StandIn): Promise<Person> {
  // A client each, as every browser has its own.
  const client = createClient(URL!, ANON_KEY!, { auth: { persistSession: false } });
  const uid = `${id}-${RUN}`;
  const person: Person = {
    id: uid,
    card: { id: uid, said, asks: [], brief: null, notices: [], joinedAt: Date.now(), avoid: [] },
    client,
    lobby: null as unknown as Lobby,
    asked: [],
    asking: [],
    turned: [],
    matched: [],
    errors: [],
  };
  person.lobby = new Lobby(
    client,
    {
      onMatched: (room, partner) => person.matched.push({ room, partner }),
      onAsked: (peer) => person.asked.push(peer),
      onAsking: (peer) => person.asking.push(peer),
      onTurnedAway: (why) => person.turned.push(why),
      onError: (message) => person.errors.push(message),
    },
    { server: true, matchmaker: engine.for(uid), inbox: PREFIX },
  );
  await person.lobby.join({ userId: uid, said, notices: [] });
  everybody.push(person);
  return person;
}

const OWNER_SAID = 'I can write the recursion but I cannot say why the memo table is right';
const WALKER_SAID = 'I freeze completely the moment somebody is watching me work';

async function main() {
  console.log(`\nrun ${RUN}\n`);

  /* -------------------------------------------------------------------- */
  console.log('Somebody walks in, and it stops at the door');
  const one = new StandIn();
  const owner = await stand('owner', OWNER_SAID, one);
  const walker = await stand('walker', WALKER_SAID, one);
  await settle(1500);

  walker.lobby.walkIn(owner.card);
  await settle(1500);

  check('the one who walked in is told they are being decided about', walker.asking.length === 1);
  check('and it is the right room', walker.asking[0]?.id === owner.id);
  check('the owner is told somebody walked in', owner.asked.length === 1);
  check('with their sentence, carried by the knock itself', owner.asked[0]?.said === WALKER_SAID);
  check('nobody has been sent anywhere yet', owner.matched.length === 0 && walker.matched.length === 0);

  console.log('\nNothing pairs while a door is open');
  one.allow = true;
  // Two ticks of the clock. If either were still asking the matchmaker it
  // would have paired them by now.
  await settle(9000);
  check('the owner was not matched out from under the decision', owner.matched.length === 0);
  check('and neither was the person at the door', walker.matched.length === 0);

  console.log('\nLetting them in');
  owner.lobby.letThemIn();
  await settle(1500);
  check('the owner goes to a room', owner.matched.length === 1);
  check('the person who walked in goes too', walker.matched.length === 1);
  check(
    'and it is the same room, derived not sent',
    owner.matched[0]?.room === walker.matched[0]?.room && owner.matched[0]?.room === roomIdFor(owner.id, walker.id),
    `${owner.matched[0]?.room} vs ${walker.matched[0]?.room}`,
  );
  check('each is told who the other is', owner.matched[0]?.partner === walker.id && walker.matched[0]?.partner === owner.id);
  owner.lobby.leave();
  walker.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nNot this one');
  const two = new StandIn();
  const kept = await stand('kept', OWNER_SAID, two);
  const sent = await stand('sent', WALKER_SAID, two);
  await settle(1500);
  sent.lobby.walkIn(kept.card);
  await settle(1500);
  check('the door is open', kept.asked.length === 1 && sent.asking.length === 1);

  kept.lobby.turnAway();
  await settle(2000);
  check('the one who walked in is told it did not happen', sent.turned.length === 1);
  check('and the screen is told it was a refusal (it never says so)', sent.turned[0] === 'refused');
  check('nobody was sent to a room', kept.matched.length === 0 && sent.matched.length === 0);

  console.log('\nAnd the refusal is real, not a form of words');
  const key = pairKey(kept.id, sent.id);
  check('the one who refused carries it to the matchmaker', kept.lobby.avoidKeys().includes(key));
  check('and so does the one turned away, so the room is gone from their list too', sent.lobby.avoidKeys().includes(key));
  // They were told the room closed; if the matchmaker hands them to each other
  // a few seconds later, that was a lie with a stranger on the end of it.
  two.allow = true;
  await settle(9000);
  check('and the matchmaker will not put them together either', kept.matched.length === 0 && sent.matched.length === 0);
  kept.lobby.leave();
  sent.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nA door nobody answers');
  const three = new StandIn();
  const absent = await stand('absent', OWNER_SAID, three);
  const knocker = await stand('knocker', WALKER_SAID, three);
  await settle(1500);
  knocker.lobby.walkIn(absent.card);
  await settle(1500);
  check('the knock landed', knocker.asking.length === 1);

  // The countdown that would open the room runs in the owner's browser, so a
  // closed tab sends nothing at all. joining.ts's clock is the only thing that
  // ends it; here it is driven by hand rather than waiting twenty real seconds.
  knocker.lobby.giveUp();
  await settle(2000);
  check('the one waiting is let go', knocker.turned.length === 1);
  check('told exactly what a refusal is told', knocker.turned[0] === 'no-answer');
  check('the owner had a door open and it closed with them', absent.asked.length === 1);
  // Giving up is NOT a refusal: the room may simply have been busy.
  const walkedOff = pairKey(absent.id, knocker.id);
  check('walking off writes no refusal', !knocker.lobby.avoidKeys().includes(walkedOff));
  check('and the room owner records nothing either', !absent.lobby.avoidKeys().includes(walkedOff));
  three.allow = true;
  await settle(9000);
  check('so the two may still be paired later', absent.matched.length === 1 && knocker.matched.length === 1);
  absent.lobby.leave();
  knocker.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nThe matchmaker, which nobody consents to because nobody chose');
  // Whoever asks first is proposed; the other is nudged to ask now, says yes
  // second, and tells the first with a `let` - so neither sits in an empty
  // room. A browser cannot show that. Two clients can.
  const four = new StandIn();
  four.allow = true;
  const alike = await stand('alike', 'the memo table is the part I cannot explain out loud', four);
  const akin = await stand('akin', 'honestly the memo table is the part I cannot explain either', four);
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
  check('quickly - well inside one tick of the clock', alike.matched.length === 1 && akin.matched.length === 1);
  alike.lobby.leave();
  akin.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nTwo people at one door');
  const five = new StandIn();
  const busy = await stand('busy', OWNER_SAID, five);
  const first = await stand('first', WALKER_SAID, five);
  const second = await stand('second', 'nothing about this sentence overlaps with anything', five);
  await settle(1500);
  first.lobby.walkIn(busy.card);
  await settle(1200);
  second.lobby.walkIn(busy.card);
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
  // THE REGRESSION HE FOUND BY PRESSING GO IN, 10 September: somebody reading
  // Rooms with no room of their own was answered `no` on the spot because the
  // owner had never seen them. The knock carries their card now.
  const six = new StandIn();
  const host = await stand('host', OWNER_SAID, six);
  const reader = await stand('reader', '', six);
  await settle(1500);
  reader.lobby.walkIn(host.card);
  await settle(1500);
  check('the knock opens a door rather than bouncing', host.asked.length === 1, `reader turned ${JSON.stringify(reader.turned)}`);
  check('and it is them at the door', host.asked[0]?.id === reader.id);
  check('the room has not vanished from the reader', reader.turned.length === 0);
  check('and no refusal was written', !reader.lobby.avoidKeys().includes(pairKey(host.id, reader.id)));
  host.lobby.letThemIn();
  await settle(1500);
  check('letting them in takes both to a room', host.matched.length === 1 && reader.matched.length === 1);
  check('the same room', host.matched[0]?.room === reader.matched[0]?.room && host.matched[0]?.room === roomIdFor(host.id, reader.id));
  host.lobby.leave();
  reader.lobby.leave();

  console.log('\nAnd when the owner says no to somebody who has not posted');
  const seven = new StandIn();
  const host2 = await stand('host2', OWNER_SAID, seven);
  const reader2 = await stand('reader2', '', seven);
  await settle(1500);
  reader2.lobby.walkIn(host2.card);
  await settle(1500);
  check('the door opened', host2.asked.length === 1);
  host2.lobby.turnAway();
  await settle(2000);
  check('the reader is told it did not happen', reader2.turned.length === 1);
  seven.allow = true;
  await settle(6000);
  check('and a reader is never matched afterwards - they have no room', reader2.matched.length === 0);
  check('nobody went anywhere', host2.matched.length === 0);
  host2.lobby.leave();
  reader2.lobby.leave();

  /* -------------------------------------------------------------------- */
  console.log('\nWhat a stranger\'s browser cannot do');
  const eight = new StandIn();
  const sat = await stand('sat', OWNER_SAID, eight);
  const looking = await stand('looking', '', eight);
  await settle(1500);
  const forger = createClient(URL!, ANON_KEY!, { auth: { persistSession: false } });
  // A `let` to somebody only reading Rooms would pull them into a room they
  // never chose.
  await deliver(forger, [{ to: looking.id, event: 'let', payload: { from: sat.id, to: looking.id } }], PREFIX);
  // A message in somebody's inbox addressed to somebody else is not for them.
  await deliver(forger, [{ to: sat.id, event: 'let', payload: { from: looking.id, to: 'somebody-else' } }], PREFIX);
  // A knock with no card, or a card for somebody else, is no knock.
  await deliver(forger, [{ to: sat.id, event: 'enter', payload: { from: 'x', to: sat.id, card: { id: 'y', said: 'hi' } } }], PREFIX);
  await settle(2000);
  check('a stray `let` never moves somebody who is only reading', looking.matched.length === 0);
  check('a letter addressed to somebody else is ignored', sat.matched.length === 0);
  check('a knock whose card is not the knocker\'s opens no door', sat.asked.length === 0);
  sat.lobby.leave();
  looking.lobby.leave();

  const allErrors = everybody.flatMap((p) => p.errors);
  check('nothing errored anywhere', allErrors.length === 0, allErrors.join('; '));
}

main()
  .then(() => {
    console.log(failures === 0 ? '\nAll checks passed.\n' : `\n${failures} failed\n`);
    process.exit(failures === 0 ? 0 : 1);
  })
  .catch((e: unknown) => {
    console.log(`\nthrew: ${e instanceof Error ? e.stack ?? e.message : String(e)}\n`);
    process.exit(1);
  });
