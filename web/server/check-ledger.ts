/**
 * The ledger, tested without a browser. Run it with:
 *   node server/check-ledger.ts
 *
 * The record is the only durable thing in the product and it is the thing that
 * decides who somebody is put with, so what is protected here is not the
 * arithmetic - it is the three promises the screen makes out loud:
 *
 *   nothing is in here without its source
 *   it fades on its own
 *   wrong means gone
 *
 * The storage half needs a browser and is not covered; everything that decides
 * what we would claim about a person is pure and is.
 */

import {
  ACT_ABOVE,
  EMPTY,
  FORGOTTEN_KEPT,
  HALF_LIFE_MS,
  actsOn,
  correct,
  correctable,
  countSession,
  fingerprintOf,
  forget,
  forgetText,
  idFor,
  merge,
  note,
  ordered,
  receipt,
  weightOf,
  wiped,
  type Ledger,
} from '../src/lib/ledger.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const NOW = 1_700_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

const GAP = 'reads like an explanation gap rather than a coding one';
const TABLES = 'reaches for recursion before a table';

function withOne(source: 'said' | 'agreed' | 'partner' | 'signup' = 'agreed', confident = false) {
  return note(EMPTY, { text: GAP, source, confident }, NOW);
}

console.log('\nwriting it down');
{
  const l = withOne();
  check('a noticing goes in', l.beliefs.length === 1);
  check('it carries its source', l.beliefs[0].source === 'agreed');
  check('it carries when', l.beliefs[0].first === NOW && l.beliefs[0].last === NOW);
  check('a guess is recorded as a guess', l.beliefs[0].confident === false);

  const twice = note(l, { text: GAP, source: 'agreed', confident: false }, NOW + DAY);
  check('the same thing again is not a second row', twice.beliefs.length === 1);
  check('it counts the times instead', twice.beliefs[0].times === 2);
  check('and moves the date forward', twice.beliefs[0].last === NOW + DAY);
  check('but remembers when it started', twice.beliefs[0].first === NOW);

  const punctuated = note(l, { text: `${GAP.toUpperCase()}.`, source: 'agreed', confident: false }, NOW);
  check('punctuation and case do not make a new belief', punctuated.beliefs.length === 1);

  const firmer = note(l, { text: GAP, source: 'said', confident: true }, NOW);
  check('a firmer source firms it up', firmer.beliefs[0].confident === true);

  const softer = note(firmer, { text: GAP, source: 'agreed', confident: false }, NOW);
  check('and a weaker one never softens it back', softer.beliefs[0].confident === true);

  check('an empty noticing is not written down', note(EMPTY, { text: '   ', source: 'said', confident: true }, NOW).beliefs.length === 0);
}

console.log('\nit fades on its own');
{
  const fresh = withOne('said', true).beliefs[0];
  check('something just said is worth most of what it can be', weightOf(fresh, NOW) > 0.5);
  check(
    'one half-life on, it is worth about half',
    Math.abs(weightOf(fresh, NOW + HALF_LIFE_MS) - weightOf(fresh, NOW) / 2) < 0.01,
  );
  check('a year on it is nearly gone', weightOf(fresh, NOW + 365 * DAY) < 0.02);
  check('it never goes negative', weightOf(fresh, NOW + 10 * 365 * DAY) >= 0);

  const guess = withOne('agreed', false).beliefs[0];
  check('a guess never starts as high as something said outright', weightOf(guess, NOW) < weightOf(fresh, NOW));

  // Repetition is the whole difference between a guess and a pattern.
  let many: Ledger = EMPTY;
  for (let i = 0; i < 6; i += 1) {
    many = note(many, { text: TABLES, source: 'agreed', confident: false }, NOW + i * DAY);
  }
  const seenOften = many.beliefs[0];
  check('seen six times it outweighs seen once', weightOf(seenOften, NOW + 5 * DAY) > weightOf(guess, NOW));

  check('a fresh certainty is acted on', actsOn(fresh, NOW));
  check('a stale one is not', !actsOn(fresh, NOW + 2 * 365 * DAY));
  check('the line is where the screen says it is', ACT_ABOVE > 0 && ACT_ABOVE < 1);
}

console.log('\nwrong means gone');
{
  const two = note(withOne(), { text: TABLES, source: 'agreed', confident: false }, NOW);
  check('both are there to start', two.beliefs.length === 2);

  const after = forgetText(two, GAP);
  check('the one marked wrong is deleted', after.beliefs.length === 1);
  check('it is really gone, not hidden', !JSON.stringify(after).includes('explanation gap'));
  check('the other is untouched', after.beliefs[0].text === TABLES);

  const again = note(after, { text: TABLES, source: 'agreed', confident: false }, NOW + DAY);
  check('deleting one does not disturb the count of another', again.beliefs[0].times === 2);

  check('forgetting something we never thought is harmless', forgetText(EMPTY, 'anything').beliefs.length === 0);
}

console.log('\nwhat the record says about each line');
{
  const said = withOne('said', true).beliefs[0];
  check('it says when', receipt(said, NOW).startsWith('today|'));
  check('it says when, later', receipt(said, NOW + 3 * DAY).startsWith('3 days ago|'));
  check('yesterday reads as yesterday', receipt(said, NOW + DAY).startsWith('yesterday|'));
  check('it says the person said it', receipt(said, NOW).includes('you said so once'));

  const agreed = withOne('agreed', false).beliefs[0];
  check('it says we guessed and they let it stand', receipt(agreed, NOW).includes('let it stand'));

  const partner = withOne('partner', false).beliefs[0];
  check(
    'a partner read is marked as theirs, not ours',
    receipt(partner, NOW).includes('their read, not ours'),
  );

  // The humility rule reaches the record too: nothing in here may be a verdict.
  const VERDICT = /\byou (are|have|always|never|cannot|can't|don't)\b/i;
  const receipts = (['said', 'agreed', 'partner', 'signup'] as const).map((s) =>
    receipt(withOne(s, true).beliefs[0], NOW),
  );
  check('no receipt is phrased as a verdict', receipts.every((r) => !VERDICT.test(r)), receipts.join(' | '));
}

console.log('\ntheir own words, kept against the line');
{
  const q = (text: string, at: number) => ({ text, at, about: 'coin change' });

  const one = note(
    EMPTY,
    { text: GAP, source: 'agreed', confident: false, quote: q('what I am supposed to be memoising', NOW) },
    NOW,
  );
  check('a quote is kept with the belief', one.beliefs[0].said?.length === 1);
  check('with the day it was said', one.beliefs[0].said?.[0].at === NOW);
  check('and what it was about', one.beliefs[0].said?.[0].about === 'coin change');

  const twice = note(
    one,
    { text: GAP, source: 'agreed', confident: false, quote: q('what the state is meant to be', NOW + DAY) },
    NOW + DAY,
  );
  check('a second occasion adds a second', twice.beliefs[0].said?.length === 2);
  check('newest last', twice.beliefs[0].said?.[1].at === NOW + DAY);

  // Going back and forth on the reading and agreeing again is one occasion of
  // saying a thing, not three. A record must never inflate its own evidence.
  const again = note(
    twice,
    { text: GAP, source: 'agreed', confident: false, quote: q('what I am supposed to be memoising', NOW + 2 * DAY) },
    NOW + 2 * DAY,
  );
  check('the same sentence again is not a second quotation', again.beliefs[0].said?.length === 2);

  let many: Ledger = EMPTY;
  for (let i = 0; i < 5; i += 1) {
    many = note(
      many,
      { text: GAP, source: 'agreed', confident: false, quote: q('sentence number ' + i, NOW + i * DAY) },
      NOW + i * DAY,
    );
  }
  check('only the newest few are kept', many.beliefs[0].said?.length === 3);
  check('and it is the newest that survive', many.beliefs[0].said?.[2].text === 'sentence number 4');

  const none = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);
  check('a belief with no quotation is still a belief', none.beliefs.length === 1);
  check('and carries no empty list to render', none.beliefs[0].said === undefined);

  const blank = note(
    EMPTY,
    { text: GAP, source: 'agreed', confident: false, quote: q('   ', NOW) },
    NOW,
  );
  check('an empty quotation is not one', blank.beliefs[0].said === undefined);

  // Wrong means gone, and that has to take their own words with it.
  check('deleting the line deletes its words too', forgetText(many, GAP).beliefs.length === 0);
}

console.log('\nthe order it is read in');
{
  let l: Ledger = EMPTY;
  l = note(l, { text: 'old and thin', source: 'agreed', confident: false }, NOW - 60 * DAY);
  l = note(l, { text: TABLES, source: 'said', confident: true }, NOW);
  const list = ordered(l, NOW);
  check('the strongest claim is at the top', list[0].text === TABLES);
  check('nothing is dropped from the list', list.length === 2);
  check('an empty ledger orders to nothing', ordered(EMPTY, NOW).length === 0);
}

console.log('\ncounting sessions');
{
  const one = countSession(EMPTY, NOW);
  check('the first one starts the clock', one.sessions === 1 && one.since === NOW);
  const two = countSession(one, NOW + DAY);
  check('the second does not move the start', two.sessions === 2 && two.since === NOW);
}

/*
 * Two devices.
 *
 * The record now exists in more than one place, and every test below is really
 * one question: can the three promises survive that? The dangerous one is the
 * third - a belief somebody deleted coming back from a phone that still had it
 * would be the product overruling them about their own record.
 */

console.log('\nwhat a deletion leaves behind');
{
  const one = withOne();
  const gone = forgetText(one, GAP);
  check('the belief is gone', gone.beliefs.length === 0);
  check('the deletion is remembered', (gone.forgotten ?? []).length === 1);
  check(
    'what is remembered is not the words',
    !(gone.forgotten ?? []).some((f) => f.includes('explanation') || f.includes('gap')),
    (gone.forgotten ?? [])[0],
  );
  check(
    'the fingerprint is the one the merge will look for',
    (gone.forgotten ?? [])[0] === fingerprintOf(idFor(GAP)),
  );
  check(
    'the same fingerprint every time, in any runtime',
    fingerprintOf('reads-like-an-explanation-gap') ===
      fingerprintOf('reads-like-an-explanation-gap'),
  );
  check(
    'different beliefs do not share one',
    fingerprintOf(idFor(GAP)) !== fingerprintOf(idFor(TABLES)),
  );

  let many = EMPTY;
  for (let i = 0; i < FORGOTTEN_KEPT + 20; i += 1) {
    many = forget(many, `belief-number-${i}`);
  }
  check('the list of deletions is bounded', (many.forgotten ?? []).length === FORGOTTEN_KEPT);
  check(
    'and it is the oldest that fall off',
    (many.forgotten ?? []).includes(fingerprintOf(`belief-number-${FORGOTTEN_KEPT + 19}`)) &&
      !(many.forgotten ?? []).includes(fingerprintOf('belief-number-0')),
  );

  check('deleting the same thing twice does not double up', (forget(gone, idFor(GAP)).forgotten ?? []).length === 1);
}

console.log('\nbringing two copies together');
{
  const laptop = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);
  const phone = note(EMPTY, { text: TABLES, source: 'said', confident: true }, NOW + DAY);

  const together = merge(laptop, phone);
  check('both are kept', together.beliefs.length === 2);
  check('nothing is invented', together.beliefs.every((b) => b.text === GAP || b.text === TABLES));
  check('the record starts when the earlier one did', together.since === NOW);

  // The same noticing on both devices is one noticing, not two.
  const alsoLaptop = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW + 2 * DAY);
  const same = merge(laptop, alsoLaptop);
  check('the same belief does not become two rows', same.beliefs.length === 1);
  check('it keeps the earliest first', same.beliefs[0].first === NOW);
  check('and the latest last', same.beliefs[0].last === NOW + 2 * DAY);

  // Syncing is not evidence. This is the one that would quietly make the
  // product more confident about somebody for no reason at all.
  const seenTwice = note(laptop, { text: GAP, source: 'agreed', confident: false }, NOW + DAY);
  check('times takes the larger, never the sum', merge(seenTwice, laptop).beliefs[0].times === 2);
  check(
    'sessions takes the larger too',
    merge(countSession(EMPTY, NOW), countSession(countSession(EMPTY, NOW), NOW)).sessions === 2,
  );

  // Humility does not lose a merge.
  const guessed = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);
  const certain = note(EMPTY, { text: GAP, source: 'agreed', confident: true }, NOW);
  check('a guess anywhere stays a guess', merge(certain, guessed).beliefs[0].confident === false);

  // Their own words are the strongest form of rule one, so a merge must not
  // lose one device's copy of them.
  const said = note(EMPTY, { text: GAP, source: 'said', confident: true, quote: { text: 'i can write it but i cannot say why', at: NOW } }, NOW);
  const alsoSaid = note(EMPTY, { text: GAP, source: 'said', confident: true, quote: { text: 'i freeze when somebody is watching', at: NOW + DAY } }, NOW + DAY);
  const bothSaid = merge(said, alsoSaid).beliefs[0].said ?? [];
  check('both of their sentences survive', bothSaid.length === 2);
  check(
    'and neither is a paraphrase of the other',
    bothSaid[0].text !== bothSaid[1].text,
  );
  const twice = merge(said, said).beliefs[0].said ?? [];
  check('the same sentence twice is one occasion of saying it', twice.length === 1);
}

console.log('\nwrong still means gone, on the other device too');
{
  const laptop = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);
  const phone = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);

  const deleted = forgetText(laptop, GAP);
  check(
    'a belief deleted here does not come back from there',
    merge(deleted, phone).beliefs.length === 0,
  );
  check(
    'and not the other way round either',
    merge(phone, deleted).beliefs.length === 0,
  );
  check(
    'the deletion travels on, so a third device cannot restore it',
    (merge(deleted, phone).forgotten ?? []).includes(fingerprintOf(idFor(GAP))),
  );
}

console.log('\ndelete all of it means it');
{
  const full = note(note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW), { text: TABLES, source: 'said', confident: true }, NOW);
  const erased = wiped(NOW + DAY);

  check('an erase leaves no beliefs', erased.beliefs.length === 0);
  check('and no count of anything', erased.sessions === 0 && erased.since === 0);
  check('but it is stamped, or it could not travel', (erased.wipedAt ?? 0) === NOW + DAY);

  check('a newer erase throws away the older copy whole', merge(erased, full).beliefs.length === 0);
  check('whichever side it arrives from', merge(full, erased).beliefs.length === 0);

  // And the reverse: something written after an erase is not thrown away by it.
  const after = note(erased, { text: TABLES, source: 'said', confident: true }, NOW + 2 * DAY);
  check('what was written afterwards survives', merge(after, erased).beliefs.length === 1);
}

console.log('\nours is correctable, theirs stands');
{
  const ours = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);
  const theirs = note(EMPTY, { text: GAP, source: 'said', confident: true }, NOW);
  const across = note(EMPTY, { text: GAP, source: 'partner', confident: false }, NOW);
  const told = note(EMPTY, { text: GAP, source: 'signup', confident: true }, NOW);

  check('what we noticed can be rewritten', correctable(ours.beliefs[0]));
  check('so can somebody else s read of them', correctable(across.beliefs[0]));
  check('what they said themselves stands', !correctable(theirs.beliefs[0]));
  check('and so does what they told us at signup', !correctable(told.beliefs[0]));

  const tried = correct(theirs, idFor(GAP), TABLES, NOW + DAY);
  check(
    'correcting their own line does nothing at all',
    tried.beliefs.length === 1 && tried.beliefs[0].text === GAP,
    JSON.stringify(tried.beliefs[0]),
  );
}

console.log('\na correction is their line, once, today');
{
  const ours = note(
    note(note(EMPTY, { text: GAP, source: 'agreed', confident: false, quote: { text: 'i knew the answer i could not say why', at: NOW } }, NOW), { text: GAP, source: 'agreed', confident: false }, NOW + DAY), { text: GAP, source: 'agreed', confident: false }, NOW + 2 * DAY,
  );
  check('ours stood at three occasions', ours.beliefs[0].times === 3);

  const fixed = correct(ours, idFor(GAP), TABLES, NOW + 3 * DAY);
  check('there is still exactly one line', fixed.beliefs.length === 1);
  check('and it is their sentence', fixed.beliefs[0].text === TABLES);
  check('ours is not still sitting under it', !fixed.beliefs.some((b) => b.text === GAP));
  check('the source is theirs now', fixed.beliefs[0].source === 'said');
  check('it is not a guess, they wrote it', fixed.beliefs[0].confident === true);
  check(
    'it counts as one occasion, not three',
    fixed.beliefs[0].times === 1,
    `times ${fixed.beliefs[0].times}`,
  );
  check('dated today, not when we first thought it', fixed.beliefs[0].first === NOW + 3 * DAY);
  check(
    'the receipt reads as theirs',
    receipt(fixed.beliefs[0], NOW + 3 * DAY) === 'today|you said so once',
    receipt(fixed.beliefs[0], NOW + 3 * DAY),
  );
  check(
    'our working does not hang under their line',
    fixed.beliefs[0].said === undefined,
    JSON.stringify(fixed.beliefs[0].said),
  );
}

console.log('\na correction is not undone by the other device');
{
  const laptop = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);
  const phone = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);

  const fixed = correct(laptop, idFor(GAP), TABLES, NOW + DAY);
  const after = merge(fixed, phone);

  check('our wording does not come back', !after.beliefs.some((b) => b.text === GAP));
  check('theirs survives the merge', after.beliefs.some((b) => b.text === TABLES));
  check(
    'and it survives from the other side too',
    !merge(phone, fixed).beliefs.some((b) => b.text === GAP),
  );
}

console.log('\na line they have just written is not a line they deleted');
{
  // They erased this sentence once, then later corrected one of ours into it.
  const before = forgetText(note(EMPTY, { text: TABLES, source: 'agreed', confident: false }, NOW), TABLES);
  check('it was erased', before.beliefs.length === 0);

  const ours = note(before, { text: GAP, source: 'agreed', confident: false }, NOW + DAY);
  const fixed = correct(ours, idFor(GAP), TABLES, NOW + 2 * DAY);

  check('their correction stands locally', fixed.beliefs.some((b) => b.text === TABLES));
  check(
    'and a merge does not take it away again',
    merge(fixed, EMPTY).beliefs.some((b) => b.text === TABLES),
    JSON.stringify(merge(fixed, EMPTY).beliefs),
  );
}

console.log('\nwhat is not a correction');
{
  const ours = note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW);

  check('an empty field is not one', correct(ours, idFor(GAP), '   ', NOW + DAY).beliefs[0].text === GAP);
  check('nor is the same sentence back', correct(ours, idFor(GAP), ` ${GAP} `, NOW + DAY).beliefs[0].source === 'agreed');
  check('nor is punctuation alone', correct(ours, idFor(GAP), '!!!', NOW + DAY).beliefs[0].text === GAP);
  check('a line that is not there is left alone', correct(ours, 'nothing-like-this', TABLES, NOW + DAY).beliefs.length === 1);

  // Only the punctuation changed, so the id is the same. It is still their line
  // now, and nothing may end up on the forgotten list that would erase it.
  const dotted = correct(ours, idFor(GAP), `${GAP}.`, NOW + DAY);
  check('a punctuation fix keeps one line', dotted.beliefs.length === 1, JSON.stringify(dotted.beliefs));
  check('with their punctuation', dotted.beliefs[0].text === `${GAP}.`);
  check('and it is theirs now', dotted.beliefs[0].source === 'said');
  check(
    'and no merge erases it',
    merge(dotted, EMPTY).beliefs.length === 1,
    JSON.stringify(merge(dotted, EMPTY)),
  );
}

console.log('\ncorrecting into something already on the record');
{
  const both = note(
    note(EMPTY, { text: GAP, source: 'agreed', confident: false }, NOW),
    { text: TABLES, source: 'said', confident: true },
    NOW,
  );

  const fixed = correct(both, idFor(GAP), TABLES, NOW + DAY);
  check('the record does not grow a duplicate', fixed.beliefs.length === 1, JSON.stringify(fixed.beliefs));
  check('the surviving line is theirs', fixed.beliefs[0].source === 'said');
  check('saying it again counts as saying it again', fixed.beliefs[0].times === 2);
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
