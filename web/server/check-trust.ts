/**
 * What happens to somebody who is reported or blocked - decided by us.
 *
 *     node server/check-trust.ts
 *
 * His rule, 13 September: a report or a block is an opinion, never a verdict.
 * We look at the whole history and decide. These checks are that rule, case by
 * case - above all the ones that protect somebody from a single person's say.
 */

import { credibility, judge, severityOf, wellKnown, type Evidence, type Report } from '../src/lib/trust.ts';
import { REPORT_REASONS } from '../src/lib/safety.ts';

let failures = 0;
function check(label: string, condition: boolean, detail?: unknown) {
  if (!condition) failures += 1;
  console.log(`  [${condition ? 'PASS' : 'FAIL'}] ${label}${condition || detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
}

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

function evidence(over: Partial<Evidence> = {}): Evidence {
  return { reports: [], blockers: 0, rooms: 10, answered: 10, good: 5, strikes: 0, lastStrikeAt: null, ...over };
}
function reports(n: number, severity: Report['severity'], credible = 1, at = NOW - DAY): Report[] {
  return Array.from({ length: n }, (_, i) => ({ reporter: `r${severity}${i}`, severity, credible, at }));
}

console.log('Reading a report\n');
const [abusive, sexual, selling, wasting, other] = REPORT_REASONS;
check('abuse is about somebody\'s safety', severityOf(abusive) === 'severe');
check('so is something sexual', severityOf(sexual) === 'severe');
check('selling is spam', severityOf(selling) === 'spam');
check('"wasting my time" is about engagement, not safety', severityOf(wasting) === 'time');
check('"something else" is taken seriously, not as seriously', severityOf(other) === 'other');
check('the detail somebody wrote after it changes nothing', severityOf(`${abusive} - kept swearing at me`) === 'severe');
check('an older free-text reason is "other"', severityOf('he was weird') === 'other');
check('somebody who reports most of the people they sit with counts at half', credibility(4, 5) === 0.5);
check('somebody who reported once counts fully', credibility(1, 1) === 1 && credibility(3, 20) === 1);

console.log('\nOne person\'s say is never enough:');
check('ONE BLOCK DOES NOTHING TO THE BLOCKED PERSON', judge(evidence({ blockers: 1 })).state === 'clear');
check('two people blocking does nothing either', judge(evidence({ blockers: 2 })).state === 'clear');
check('three different people blocking: we watch', judge(evidence({ blockers: 3 })).state === 'watch');
check('one serious report: we watch, nothing more', judge(evidence({ reports: reports(1, 'severe') })).state === 'watch');
check('one "something else": nothing', judge(evidence({ reports: reports(1, 'other') })).state === 'clear');
check('two of them: we watch', judge(evidence({ reports: reports(2, 'other') })).state === 'watch');

console.log('\nEngagement is not a safety matter:');
check('"wasting my time", five times over, costs nothing here', judge(evidence({ reports: reports(5, 'time'), rooms: 6 })).state === 'clear');

console.log('\nWhen we act:');
const three = judge(evidence({ reports: reports(3, 'severe'), rooms: 20 }));
check('three different people reporting abuse: suspended for a day', three.state === 'suspend' && three.days === 1, three);
const fewRooms = judge(evidence({ reports: reports(2, 'severe'), rooms: 4 }));
check('two out of very few rooms is a rate, and it is acted on', fewRooms.state === 'suspend', fewRooms);
check('the same two out of many rooms is watched, not suspended', judge(evidence({ reports: reports(2, 'severe'), rooms: 30 })).state === 'watch');
check('four "something else" out of ten rooms: suspended', judge(evidence({ reports: reports(4, 'other'), rooms: 10 })).state === 'suspend');
check('four out of thirty rooms: watched', judge(evidence({ reports: reports(4, 'other'), rooms: 30 })).state === 'watch');
check('reporters who report everybody count at half - three of them is not three', judge(evidence({ reports: reports(3, 'severe', 0.5), rooms: 20 })).state === 'watch');

console.log('\nHistory counts, the way he said it should:');
const known = evidence({ rooms: 20, answered: 20, good: 18 });
check('twenty rooms, nearly all of them said they worked at it: well known', wellKnown(known));
check('then three reports is watched rather than suspended', judge({ ...known, reports: reports(3, 'severe') }).state === 'watch');
check('but a fourth is still acted on - history raises the bar, never removes it', judge({ ...known, reports: reports(4, 'severe') }).state === 'suspend');
check('few rooms is not a history', !wellKnown(evidence({ rooms: 5, answered: 5, good: 5 })));

console.log('\nIt escalates, and only on fresh evidence:');
const second = judge(evidence({ reports: reports(3, 'severe'), rooms: 20, strikes: 1, lastStrikeAt: NOW - 3 * DAY }));
check('a second suspension, on new reports, is a week', second.state === 'suspend' && second.days === 7, second);
const third = judge(evidence({ reports: reports(3, 'severe'), rooms: 20, strikes: 2, lastStrikeAt: NOW - 3 * DAY }));
check('a third is a month', third.state === 'suspend' && third.days === 30, third);
const paid = judge(evidence({ reports: reports(3, 'severe', 1, NOW - 5 * DAY), rooms: 20, strikes: 1, lastStrikeAt: NOW - 2 * DAY }));
check('reports that were already paid for with a suspension do not earn another', paid.state === 'watch', paid);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
