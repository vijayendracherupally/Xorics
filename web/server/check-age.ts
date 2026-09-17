/**
 * The birthday check: who is 18 or over, to the day.
 *
 *     node server/check-age.ts
 */

import { ADULT, ageOn, judgeBirthday, localDay, parseDay } from '../src/lib/age.ts';

let failed = 0;
function ok(name: string, got: unknown, want: unknown) {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${pass ? '' : `: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`}`);
  if (!pass) failed += 1;
}

const today = { y: 2026, m: 9, d: 17 };

console.log('\nreading a date');
ok('a date input value', parseDay('2004-07-19'), { y: 2004, m: 7, d: 19 });
ok('nothing', parseDay(''), null);
ok('not the input format', parseDay('19/07/2004'), null);
ok('month 13', parseDay('2004-13-01'), null);
ok('day 0', parseDay('2004-07-00'), null);
ok('31 April', parseDay('2004-04-31'), null);
ok('29 February in a leap year', parseDay('2004-02-29'), { y: 2004, m: 2, d: 29 });
ok('29 February in a year without one', parseDay('2005-02-29'), null);
ok('29 February 1900 (not a leap year)', parseDay('1900-02-29'), null);
ok('29 February 2000 (a leap year)', parseDay('2000-02-29'), { y: 2000, m: 2, d: 29 });

console.log('\n18 to the day');
ok(`the rule is ${ADULT}`, ADULT, 18);
ok('18th birthday today: adult', judgeBirthday('2008-09-17', today), 'adult');
ok('18th birthday tomorrow: not yet', judgeBirthday('2008-09-18', today), 'under');
ok('18th birthday yesterday: adult', judgeBirthday('2008-09-16', today), 'adult');
ok('18th birthday next month: not yet', judgeBirthday('2008-10-01', today), 'under');
ok('turned 18 last month: adult', judgeBirthday('2008-08-31', today), 'adult');
ok('a final-year student: adult', judgeBirthday('2004-03-02', today), 'adult');
ok('fifteen: under', judgeBirthday('2011-01-01', today), 'under');

console.log('\nleap-day birthdays');
ok('born 29 Feb 2008, on 28 Feb 2026: still 17', ageOn({ y: 2008, m: 2, d: 29 }, { y: 2026, m: 2, d: 28 }), 17);
ok('born 29 Feb 2008, on 1 Mar 2026: 18', ageOn({ y: 2008, m: 2, d: 29 }, { y: 2026, m: 3, d: 1 }), 18);

console.log('\nwhat is not a birthday');
ok('a day in the future', judgeBirthday('2027-01-01', today), 'future');
ok('later today is not possible - today itself is age 0', judgeBirthday('2026-09-17', today), 'under');
ok('150 years ago', judgeBirthday('1876-01-01', today), 'too-old');
ok('120 exactly is still a birthday', judgeBirthday('1906-09-17', today), 'adult');
ok('garbage', judgeBirthday('eighteen', today), 'not-a-date');

console.log('\ntoday, from the browser clock');
ok('a local date, not UTC', localDay(new Date(2026, 8, 17, 23, 59)), { y: 2026, m: 9, d: 17 });
ok('just after midnight', localDay(new Date(2026, 8, 18, 0, 1)), { y: 2026, m: 9, d: 18 });

console.log(failed === 0 ? '\nall good\n' : `\n${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
