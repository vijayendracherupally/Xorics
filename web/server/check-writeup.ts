/**
 * Write-ups, tested without a database. Run it with:
 *   node server/check-writeup.ts
 *
 * This one matters more than usual, because the table does not exist yet: none
 * of it can be checked by using the app until somebody runs `writeups.sql`. So
 * everything that decides what a write-up IS is proved here.
 *
 * What is protected:
 *
 *   nothing ranks an offer above a rejection, ever
 *   nothing sorts by the package figure
 *   the unchecked line and the package warning exist and say what they say
 *   a write-up missing half its fields is still worth publishing
 *   nothing anywhere identifies who wrote it
 */

import {
  BLANK,
  OUTCOMES,
  PACKAGE_WARNING,
  UNCHECKED,
  companies,
  enough,
  known,
  matching,
  missing,
  newestFirst,
  readPackage,
  SHARE_LENGTH,
  shareOf,
  shortOf,
  summary,
  type Writeup,
} from '../src/lib/writeup.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

function one(over: Partial<Writeup> = {}): Writeup {
  return {
    ...BLANK,
    id: 'a',
    company: 'Hyland Software',
    role: 'SDE',
    package: '14 LPA',
    outcome: 'offered',
    how: 'on-campus',
    happened: 'August 2025',
    rounds: [
      { what: 'online', howLong: '90 minutes', said: 'a graph problem dressed up as a grid' },
      { what: 'technical', howLong: '60 minutes', said: 'made me say the approach out loud first' },
    ],
    advice: 'Practise saying the approach before you type it.',
    postedAt: NOW - 14 * DAY,
    authorDays: 330,
    authorWriteups: 3,
    ...over,
  };
}

console.log('\nwhat is still missing');
{
  check('a blank one is missing everything', missing(BLANK).length >= 6);
  check('a full one is missing nothing', missing(one()).length === 0);

  const half = one({ role: '', package: '', outcome: null });
  const gaps = missing(half);
  check('it names exactly what is gone', gaps.length === 3, gaps.join(', '));
  check('and in the order worth asking', gaps[0] === 'role', gaps.join(', '));

  const noRounds = one({ rounds: [] });
  check('no rounds counts as missing', missing(noRounds).includes('the rounds'));
}

console.log('\nwhat is enough to be worth publishing');
{
  // Not a required-field list. Somebody writing up an interview from six months
  // ago may genuinely not remember the package, and a form that insists is a
  // form people abandon - losing exactly the posts worth having.
  check('nothing at all is not enough', !enough(BLANK));
  check('a company on its own is not enough', !enough(one({ rounds: [], advice: '' })));
  check('a company and one round is enough', enough(one({ advice: '', role: '', package: '' })));
  check('a company and advice alone is enough', enough(one({ rounds: [] })));
  check('no company is never enough', !enough(one({ company: '   ' })));

  // The most important one: an unfinished write-up of a rejection, with no
  // package and no role, is publishable. Those are the ones almost nobody
  // posts and the ones somebody actually needs in November.
  const rejection = one({ outcome: 'rejected', package: '', role: '', advice: '' });
  check('a bare rejection is publishable', enough(rejection));
}

console.log('\nnothing ranks an offer above a rejection');
{
  const list = [
    one({ id: 'offer', outcome: 'offered', package: '44 LPA', postedAt: NOW - 30 * DAY }),
    one({ id: 'reject', outcome: 'rejected', package: '', postedAt: NOW - 1 * DAY }),
    one({ id: 'waiting', outcome: null, package: '6 LPA', postedAt: NOW - 10 * DAY }),
  ];
  const order = newestFirst(list).map((w) => w.id);
  check('newest first, and only newest first', JSON.stringify(order) === '["reject","waiting","offer"]', order.join(','));

  // The rejection is newest, has no package, and still leads. If ordering ever
  // learns about outcome or package this flips and the product quietly starts
  // burying the posts it exists to collect.
  check('the biggest package does not float', order[0] !== 'offer');

  const sameDay = [one({ id: 'b', postedAt: NOW }), one({ id: 'a', postedAt: NOW })];
  check('ties break stably rather than randomly', newestFirst(sameDay)[0].id === 'a');
  check('an empty list orders to nothing', newestFirst([]).length === 0);
}

console.log('\nwhat we say we know');
{
  const lines = known(one(), NOW);
  check('it says when it was posted', lines[0] === 'posted 14 days ago', lines[0]);
  check('and how old the account is', lines[1].includes('months ago'), lines[1]);
  check('and how many others they wrote', lines[2].includes('2 other write-ups'), lines[2]);

  check('today is today', known(one({ postedAt: NOW }), NOW)[0] === 'posted today');
  check('yesterday is yesterday', known(one({ postedAt: NOW - DAY }), NOW)[0] === 'posted yesterday');
  check('a new account says so', known(one({ authorDays: 0 }), NOW)[1].includes('today'));
  check('a day-old account counts days', known(one({ authorDays: 9 }), NOW)[1].includes('9 days'));
  check('a year-old account counts years', known(one({ authorDays: 400 }), NOW)[1].includes('1 year'));
  check('two years is plural', known(one({ authorDays: 800 }), NOW)[1].includes('2 years'));
  check(
    'a first write-up says so rather than counting zero others',
    known(one({ authorWriteups: 1 }), NOW)[2] === 'their only write-up',
  );

  // NONE of it may be verification, a score, or anything about the person.
  const scoring = /\b(?:verified|trusted|reliable|score|rating|rank|credible|reputation)\b/i;
  const everything = [
    ...known(one(), NOW),
    ...known(one({ authorDays: 0, authorWriteups: 1, postedAt: NOW }), NOW),
    UNCHECKED,
    PACKAGE_WARNING,
  ];
  check('nothing claims verification', !everything.some((l) => scoring.test(l)), everything.join(' | '));

  // And nothing anywhere may identify who wrote it.
  check(
    'nothing identifies the author',
    !everything.some((l) => /\b(?:username|name|college|email|@)\b/i.test(l)),
    everything.join(' | '),
  );
}

console.log('\nthe two things every one of them carries');
{
  check('the unchecked line exists', UNCHECKED.length > 40);
  check('and says we have not checked it', /have not checked/i.test(UNCHECKED));
  check('and says the interview may not have happened', /happened at all/i.test(UNCHECKED));

  check('the package warning exists', PACKAGE_WARNING.length > 40);
  check('and is not hedged', /most-exaggerated/i.test(PACKAGE_WARNING));
  check(
    'and does not tell anybody what to conclude',
    !/\b(?:ignore|do not believe|is a lie|fake)\b/i.test(PACKAGE_WARNING),
  );
}

console.log('\nfinding one');
{
  const list = [
    one({ id: 'hy', company: 'Hyland Software' }),
    one({
      id: 'zo',
      company: 'Zoho',
      rounds: [{ what: 'aptitude', howLong: '', said: 'aptitude on paper, then a long argument about my own project' }],
      advice: '',
    }),
  ];

  check('by company', matching(list, 'zoho').map((w) => w.id).join() === 'zo');
  check('case does not matter', matching(list, 'ZOHO').length === 1);
  check('an empty search is everything', matching(list, '   ').length === 2);
  check('no match is nothing', matching(list, 'google').length === 0);

  // The reason search exists at all: somebody the night before searching for
  // the shape of a round, which no company name would ever surface.
  check('by what happened in a round', matching(list, 'graph grid').map((w) => w.id).join() === 'hy');
  check('by the advice', matching(list, 'approach before you type').map((w) => w.id).join() === 'hy');
  check('every word has to match', matching(list, 'zoho graph').length === 0);

  check('counting companies', companies(list) === 2);
  check('the same company twice is one', companies([one(), one({ id: 'b' })]) === 1);
  check('nothing is no companies', companies([]) === 0);
}

console.log('\nsaying it back in a line');
{
  check(
    'everything it has',
    summary(one()).join(' / ') === 'SDE / 14 LPA / 2 rounds / offered',
    summary(one()).join(' / '),
  );
  check('and nothing it does not', summary(one({ package: '', role: '' })).join(' / ') === '2 rounds / offered');
  check('one round is singular', summary(one({ rounds: [one().rounds[0]] })).includes('1 round'));
  check('a bare number is not a package in a summary', !summary(one({ package: '12' })).includes('12'));
  check('a package with its unit is', summary(one({ package: '6.5 LPA' })).includes('6.5 LPA'));
  check('a blank one says nothing at all', summary(BLANK).length === 0);

  // Every outcome renders, and none of them is dressed up as good or bad news.
  for (const outcome of OUTCOMES) {
    check(`${outcome} renders plainly`, summary(one({ outcome })).includes(outcome));
  }
}

console.log('');
console.log('reading what somebody meant by a package');
{
  // His rule: somebody types 12 and means twelve lakh. Expecting them to know
  // to write "12 LPA" is the product asking the person to adapt to it.
  check('a bare number reads as lakh a year', readPackage('12') === '12 LPA', String(readPackage('12')));
  check('and keeps their decimal', readPackage('6.5') === '6.5 LPA', String(readPackage('6.5')));
  check('without inventing one', readPackage('12.0') === '12 LPA', String(readPackage('12.0')));
  check('a short form is read', readPackage('12l') === '12 LPA', String(readPackage('12l')));
  check('however it is spelled', readPackage('12 lakhs') === '12 LPA', String(readPackage('12 lakhs')));
  check('and with the unit spaced out', readPackage('6.5 lpa') === null, 'already what we would say');
  check('a written-out annual figure', readPackage('1200000') === '12 LPA', String(readPackage('1200000')));
  check('with the commas people type', readPackage('12,00,000') === '12 LPA', String(readPackage('12,00,000')));
  check('and a rupee sign in front', readPackage('Rs 650000') === '6.5 LPA', String(readPackage('Rs 650000')));

  check('a monthly stipend stays monthly', readPackage('25k per month') === '25,000 a month', String(readPackage('25k per month')));
  check('however it is written', readPackage('25000/month') === '25,000 a month', String(readPackage('25000/month')));

  // Nothing is offered where we would be guessing. A wrong suggestion costs
  // more than a missing one - the same rule as MISHEARD in reading.ts.
  check('a bare mid-range number gets no guess', readPackage('45000') === null, String(readPackage('45000')));
  check('nor does a bare k', readPackage('25k') === null, String(readPackage('25k')));
  check('words are left alone', readPackage('not disclosed') === null);
  check('so is a stipend nobody put a number on', readPackage('stipend only') === null);
  check('and an empty field says nothing', readPackage('   ') === null);

  // Never a no-op suggestion: if they wrote what we would have written, quiet.
  check('nothing to say when it is already clear', readPackage('12 LPA') === null, String(readPackage('12 LPA')));
  check('whatever case they used', readPackage('12 lpa') === null, String(readPackage('12 lpa')));

  // RULE TWO: it stays TEXT. Reading it must never hand back a number, or
  // something upstream sorts by it and the rejections sink.
  check(
    'every reading is a string, never a number',
    ['12', '1200000', '25k per month'].every((v) => typeof readPackage(v) === 'string'),
  );
}

console.log('');
console.log('what is actually standing in the way');
{
  check('an empty one is short of the company', shortOf(BLANK) === 'the company');

  const named = one({ company: 'Zoho', rounds: [], advice: '' });
  check(
    'with a company it wants one real thing',
    shortOf(named) === 'one round, or the one thing you would tell somebody',
    String(shortOf(named)),
  );

  check('a round is enough', shortOf(one({ company: 'Zoho' })) === null);
  check(
    'and so is advice on its own',
    shortOf(one({ company: 'Zoho', rounds: [], advice: 'ask about constraints first' })) === null,
  );
  check(
    'it agrees with enough(), always',
    [BLANK, named, one({ company: 'Zoho' })].every((w) => (shortOf(w) === null) === enough(w)),
  );
}

console.log('\nin a search result: the company and role, unchecked, never the package');
{
  const full = shareOf(one());
  check('the title is the company and the role', full.title === 'Hyland Software — SDE interview write-up — Xorics', full.title);
  check(
    'no role, no dangling dash',
    shareOf(one({ role: '  ' })).title === 'Hyland Software interview write-up — Xorics',
    shareOf(one({ role: '  ' })).title,
  );
  check('it leads with the shape', full.description.startsWith('2 rounds, offered — '), full.description);
  check(
    'it says unchecked before a word of theirs',
    full.description.indexOf('unchecked') < full.description.indexOf('graph'),
  );
  check('then their own words', full.description.includes('a graph problem dressed up as a grid'));
  check('never the package', !full.description.includes('14') && !full.title.includes('14'), full.description);
  check(
    'a rejection reads the same way as an offer',
    shareOf(one({ outcome: 'rejected' })).description.startsWith('2 rounds, rejected — '),
  );

  const advised = shareOf(one({ rounds: [], outcome: null }));
  check(
    'no rounds: their advice instead',
    advised.description === 'Told by someone who sat it, unchecked. Practise saying the approach before you type it.',
    advised.description,
  );
  check(
    'nothing at all: still says what it is',
    shareOf(one({ rounds: [], advice: '', outcome: null })).description === 'Told by someone who sat it, unchecked.',
  );

  const long =
    'they asked me to design a parking lot and then kept changing the constraints every few minutes until the whole thing was a different problem entirely and I ran out of time';
  const cut = shareOf(one({ rounds: [{ what: 'design', howLong: '', said: long }] })).description;
  check('a long one fits a search result', cut.length <= SHARE_LENGTH, `${cut.length}`);
  check('and is marked as cut', cut.endsWith('…'), cut);
  const kept = cut.slice(0, -1);
  const whole = `1 round, offered — told by someone who sat it, unchecked. ${long}`;
  check('at a word, never mid-word', whole.startsWith(kept) && /[\s,]/.test(whole[kept.length] ?? ' '), cut);
  check(
    'spaces and line breaks collapse',
    !shareOf(one({ rounds: [{ what: '', howLong: '', said: 'two\n\n  lines' }] })).description.includes('\n'),
  );
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
