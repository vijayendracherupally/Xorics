/**
 * What a room changes on the record, tested without a browser, a model, or a
 * second human being. Run it with:
 *   node server/check-debrief.ts
 *
 * This is the most consequential arithmetic in the product: it is what turns
 * half an hour of two strangers talking into something the record will still be
 * claiming about somebody in three weeks. None of it can be verified by using
 * the app - the debrief needs two people in a room - so it is proved here.
 *
 * What is protected is not the counting. It is:
 *
 *   a session strengthens only what it actually touched
 *   a session that proved nothing about a held belief says so out loud
 *   a room can confirm a guess and can never promote one to a fact
 *   nothing on the screen is phrased as a verdict about a person
 */

import { EMPTY, note, type Ledger } from '../src/lib/ledger.ts';
import { changes, howLong, UNTOUCHED_SHOWN } from '../src/lib/debrief.ts';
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

const NOW = 1_700_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

const GAP = 'reads like an explanation gap rather than a coding one';
const TABLES = 'reaches for recursion before a table';
const CLICKED = 'says the state means the answer at i, unprompted';

function noticed(text: string, extra: Partial<Notice> = {}): Notice {
  return { text, confident: false, ...extra };
}

/** A record with one thing on it, held from `daysAgo`. */
function holding(text: string, daysAgo = 0, confident = false, times = 1): Ledger {
  let l = note(EMPTY, { text, source: 'agreed', confident }, NOW - daysAgo * DAY);
  for (let i = 1; i < times; i += 1) {
    l = note(l, { text, source: 'agreed', confident }, NOW - daysAgo * DAY);
  }
  return l;
}

console.log('\nsomething the record has never said');
{
  const out = changes(EMPTY, [noticed(CLICKED, { confident: true })], NOW);
  check('it comes back as new', out.length === 1 && out[0].kind === 'new');
  check('it carries the text it will be written under', out[0].text === CLICKED);
  check(
    'its id is the one the ledger will use',
    out[0].id === 'says-the-state-means-the-answer-at-i-unprompted',
    out[0].id,
  );
  check('a thing they plainly said stays confident', out[0].confident === true);

  const withDetail = changes(EMPTY, [noticed(CLICKED, { detail: 'said it twice, unasked' })], NOW);
  check('the receipt prefers their own terms', withDetail[0].because === 'said it twice, unasked');

  const bare = changes(EMPTY, [noticed(CLICKED)], NOW);
  check(
    'with no detail it still says where it came from',
    bare[0].because.includes('what you just said'),
    bare[0].because,
  );
}

console.log('\nsomething the record already said');
{
  const out = changes(holding(GAP), [noticed(GAP)], NOW);
  check('it comes back as stronger, not as new', out.length === 1 && out[0].kind === 'stronger');
  check(
    'the receipt counts the occasion, not the person',
    out[0].because.includes('second time'),
    out[0].because,
  );

  const third = changes(holding(GAP, 0, false, 2), [noticed(GAP)], NOW);
  check('a third occasion says third', third[0].because.includes('third time'), third[0].because);

  const many = changes(holding(GAP, 0, false, 6), [noticed(GAP)], NOW);
  check('past four it counts plainly', many[0].because.includes('7th time'), many[0].because);
}

console.log('\nwhat a room may and may not do to a guess');
{
  // The wall is always a guess - `reader.ts` forces it - and half an hour of
  // talking is not somebody saying it about themselves.
  const guessed = changes(holding(GAP, 0, false), [noticed(GAP)], NOW);
  check('a guess confirmed by a room is still a guess', guessed[0].confident === false);

  // But if they say it outright in their twenty seconds, that is them saying it.
  const said = changes(holding(GAP, 0, false), [noticed(GAP, { confident: true })], NOW);
  check('them saying it outright does firm it up', said[0].confident === true);

  // And nothing takes a firm belief back down to a guess.
  const firm = changes(holding(GAP, 0, true), [noticed(GAP, { confident: false })], NOW);
  check('a firm belief is not softened by a hedged read', firm[0].confident === true);
}

console.log('\nwhat the session did not touch');
{
  const ledger = holding(TABLES, 0, true);
  const out = changes(ledger, [noticed(CLICKED)], NOW);
  check('the untouched belief is reported', out.length === 2);
  check('the new thing comes first', out[0].kind === 'new');
  check('the untouched one is marked unchanged', out[1].kind === 'unchanged');
  check(
    'it says today proved nothing about it',
    out[1].because.includes('either way'),
    out[1].because,
  );

  // A belief the room DID touch must never also appear as untouched.
  const both = changes(holding(GAP, 0, true), [noticed(GAP)], NOW);
  check('nothing is reported twice', both.length === 1 && both[0].kind === 'stronger');
}

console.log('\nwhat is faint enough to leave out');
{
  // Below the acting line the record still holds it and the record still shows
  // it - but a debrief listing everything we half-believe is a wall.
  const faint = holding(TABLES, 90, false);
  const out = changes(faint, [noticed(CLICKED)], NOW);
  check('a nearly-gone belief is not dragged into the debrief', out.length === 1);

  // And the panel has a ceiling however much is held.
  let crowded: Ledger = EMPTY;
  for (let i = 0; i < 6; i += 1) {
    crowded = note(crowded, { text: `something we think ${i}`, source: 'said', confident: true }, NOW);
  }
  const many = changes(crowded, [noticed(CLICKED)], NOW);
  check(
    'the untouched list is capped',
    many.filter((c) => c.kind === 'unchanged').length === UNTOUCHED_SHOWN,
  );
  check('the heaviest untouched one is the one shown', many[1].kind === 'unchanged');
}

console.log('\nwhat the person they sat with thought');
{
  const THEIRS = 'explained it best after dropping the code';
  const out = changes(EMPTY, [], NOW, [noticed(THEIRS, { confident: true })]);
  check('it comes through', out.length === 1 && out[0].text === THEIRS);
  check('it goes in as their read, not ours', out[0].source === 'partner');
  check(
    'the receipt says whose read it is',
    out[0].because.includes('their read, not ours'),
    out[0].because,
  );
  // Half an hour with one stranger who was not asked to assess anybody. The
  // record shows it as a guess however sure they sounded, and it fades faster.
  check('it is never firm, whatever they said', out[0].confident === false);

  const both = changes(EMPTY, [noticed(CLICKED)], NOW, [noticed(THEIRS)]);
  check('mine comes first', both[0].text === CLICKED && both[0].source === 'agreed');
  check('theirs comes after', both[1].source === 'partner');

  // If they both said the same thing, the person's own words are the better
  // evidence and must not be re-attributed to a stranger.
  const same = changes(EMPTY, [noticed(GAP, { confident: true })], NOW, [noticed(GAP)]);
  check('the same thing from both is one line', same.length === 1);
  check('and it stays theirs, not the stranger’s', same[0].source === 'agreed');
  check('and keeps the weight their own words earned', same[0].confident === true);

  // A partner's line about something already held strengthens it like any other
  // occasion, and does not quietly become the source of a belief they gave us.
  const onHeld = changes(holding(GAP, 0, false), [], NOW, [noticed(GAP)]);
  check('it can strengthen something held', onHeld[0].kind === 'stronger');

  // Their read never counts as this session having touched something for the
  // purposes of the untouched list - it did touch it, so it is not untouched.
  const untouched = changes(holding(GAP, 0, true), [], NOW, [noticed(GAP)]);
  check('and is not also reported as unchanged', untouched.length === 1);
}

console.log('\nan empty read');
{
  check('nothing said, nothing held, nothing changes', changes(EMPTY, [], NOW).length === 0);
  const held = changes(holding(GAP, 0, true), [], NOW);
  check('nothing said still reports what stands', held.length === 1 && held[0].kind === 'unchanged');

  // Two reads of the same thing in one session are one occasion, not two.
  const twice = changes(EMPTY, [noticed(GAP), noticed(GAP)], NOW);
  check('the same noticing twice in one read counts once', twice.length === 1);
}

console.log('\nhow long it went');
{
  check('under a minute stays exact', howLong(41) === '41 SECONDS');
  check('one second is singular', howLong(1) === '1 SECOND');
  check('a real session rounds to minutes', howLong(31 * 60 + 12) === '31 MINUTES');
  check('one minute is singular', howLong(62) === '1 MINUTE');
  check('nothing at all does not go negative', howLong(-5) === '0 SECONDS');
}

console.log('\nthe humility rule, on the screen that says most about somebody');
{
  // The same regex `check-reading.ts` and `reader.ts` enforce. A debrief is the
  // point at which the product has the most evidence about a person and is
  // therefore the point at which it is most tempted to state a finding.
  const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;

  const lines: string[] = [];
  for (const times of [1, 2, 3, 6]) {
    lines.push(...changes(holding(GAP, 0, false, times), [noticed(GAP)], NOW).map((c) => c.because));
  }
  for (const days of [0, 1, 9, 30]) {
    lines.push(
      ...changes(holding(TABLES, days, true), [noticed(CLICKED)], NOW).map((c) => c.because),
    );
  }
  lines.push(...changes(EMPTY, [noticed(CLICKED)], NOW).map((c) => c.because));
  // The line one stranger's read arrives under is the single most dangerous
  // string in the product: it is somebody else's opinion, on your record.
  lines.push(...changes(EMPTY, [], NOW, [noticed(CLICKED, { confident: true })]).map((c) => c.because));

  check('no receipt is phrased as a verdict', !lines.some((l) => VERDICT.test(l)), lines.join(' | '));
  check('every line says something about the evidence', lines.every((l) => l.trim().length > 0));
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
