/**
 * What may be put in front of people who did not choose to read it - the pure
 * half. Run it with:
 *   node server/check-moderation.ts
 *
 * What is protected:
 *
 *   a write-up with a flagged word, a number, an email, a handle or a stray
 *     link does not go up, and the screen is told which field and which word
 *   frustration at a question is not a flag; an insult at a person is
 *   links to where the problems live are fine, and code is not a link
 *   a model's concern is a proposal: checked against what was said, dropped
 *     once the words are edited out, never a gate
 *   a room note may carry a problem link but not a phone number
 *   anything arriving from another browser that is mostly abuse is not shown
 *   the report reasons and the numbers are the ones moderation.sql enforces
 */

import { readFileSync } from 'node:fs';
import {
  HIDE_AFTER,
  PER_DAY,
  WRITEUP_REPORTS,
  cleanConcerns,
  contactIn,
  fieldsOf,
  fitToShow,
  liveConcerns,
  problemLine,
  problemsIn,
  publishable,
  refusal,
  roomSendable,
  strayLink,
  doubtHeld,
  isMash,
  mashIn,
  mostlyMash,
} from '../src/lib/moderation.ts';

let failures = 0;
function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) console.log(`  ok    ${name}`);
  else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
  }
}

const clean = {
  company: 'Hyland Software',
  role: 'SDE',
  package: '14 LPA',
  happened: 'August 2025',
  advice: 'Say the approach out loud before you type a line.',
  rounds: [
    { what: 'online', howLong: '90 minutes', said: 'A graph problem pretending to be a grid. The second question was stupid, honestly.' },
    { what: 'technical', howLong: 'an hour', said: 'He asked me to explain why arr.length/2 was the midpoint and pushed on the edge cases.' },
  ],
};

console.log('\nwrite-ups');
check('a real one goes up', publishable(clean), problemsIn(fieldsOf(clean)));
check('frustration at a question is not a flag', publishable({ ...clean, advice: 'That round was stupid and I felt like an idiot.' }));
check('code that looks like a path is not a link', publishable({ ...clean, advice: 'Know why n.size/2 and System.out.println behave as they do.' }));
check('naming where you applied is not a link', publishable({ ...clean, happened: 'applied on naukri.com in August' }));
check('a link to the problem is fine', publishable({ ...clean, advice: 'It was https://leetcode.com/problems/course-schedule/ almost exactly.' }));
check('and on a subdomain of one', publishable({ ...clean, advice: 'See www.geeksforgeeks.org/topological-sorting and leetcode.com/problems/x' }));

{
  const bad = { ...clean, rounds: [{ what: 'HR', howLong: '', said: 'The HR lady was a total bitch about the notice period.' }] };
  const problems = problemsIn(fieldsOf(bad));
  check('a flagged word keeps it down', !publishable(bad));
  check('and says which field', problems[0]?.key === 'round-0-said' && problems[0]?.label === 'ROUND 1', problems);
  check('and which word, so a mis-hear can be seen', problems[0]?.kind === 'words' && problems[0].words.includes('bitch'), problems);
  check('the line under it names the word', problemLine(problems[0]).includes('“BITCH”'), problemLine(problems[0]));
}
check('an insult at a person is a flag', !publishable({ ...clean, advice: 'The interviewer told me you are an idiot, basically.' }));
check('the company name is screened too', !publishable({ ...clean, company: 'Chutiya Corp' }));
check('spelled out to get past it is still caught', !publishable({ ...clean, advice: 'what a f.u.c.k.i.n.g mess' }) || !publishable({ ...clean, advice: 'f u c k this round' }));

for (const [what, text] of [
  ['a phone number', 'Call me on 98765 43210 for the questions'],
  ['a phone number with +91', 'whatsapp +91-98765-43210'],
  ['an email', 'mail me at rahul.k@gmail.com'],
  ['a handle beside a platform', 'dm me @placement_help on insta'],
  ['a profile link', 'instagram.com/placementguru'],
  ['a telegram link', 'join t.me/offcampusjobs for referrals'],
  ['a shortened link', 'paid referrals here bit.ly/abc123'],
  ['any other link', 'full list at https://example.com/list'],
  ['a www address', 'see www.somesite.in/jobs'],
] as const) {
  check(`${what} does not go up`, !publishable({ ...clean, advice: text }), contactIn(text));
}
check('a handle on its own is Java, not a person', contactIn('@Override public int compare(a, b)') === null);
check('the contact line says anyone can read it', problemLine({ key: 'advice', label: 'X', kind: 'contact', contact: 'link' }).includes('ANYONE CAN READ THIS'));

console.log('\nlinks');
check('practice sites are not stray', strayLink('https://leetcode.com/problems/two-sum and codeforces.com/contest/1') === null);
check('a lookalike is stray', strayLink('https://leetcode.com.evil.io/x') !== null);
check('another site is stray', strayLink('https://evil.com/leetcode.com') !== null);

console.log('\nwhat a model noticed');
{
  const said = 'The interviewer Priya Sharma asked me about heaps. I am from VIT Vellore.';
  const concerns = cleanConcerns(
    [
      { kind: 'person', quote: 'Priya Sharma' },
      { kind: 'college', quote: 'VIT Vellore' },
      { kind: 'person', quote: 'Somebody Never Said' },
      { kind: 'verdict', quote: 'heaps' },
      { kind: 'person', quote: 'priya sharma' },
      'nonsense',
    ],
    said,
  );
  check('a concern must quote what was said', concerns.length === 2, concerns);
  check('unknown kinds and duplicates are dropped', concerns.every((c) => c.kind === 'person' || c.kind === 'college'), concerns);
  const fields = fieldsOf({ ...clean, rounds: [{ what: 'technical', howLong: '', said: 'The interviewer asked me about heaps. I am from VIT Vellore.' }] });
  const live = liveConcerns(concerns, fields);
  check('editing the name out answers that concern', live.length === 1 && live[0].kind === 'college', live);
  check('and a concern never blocks publishing', publishable({ ...clean, advice: 'Priya Sharma was kind.' }));
}
check('garbage from a model is nothing', cleanConcerns('lol', 'x').length === 0 && cleanConcerns(null, 'x').length === 0);

console.log('\ninside a room');
check('a problem link goes', roomSendable('try leetcode.com/problems/two-sum').ok);
check('code goes', roomSendable('for (int i = 0; i < n; i++) sum += a[i];').ok);
check('a phone number does not', !roomSendable('my number 9876543210').ok);
check('an email does not', !roomSendable('rahul@gmail.com').ok);
check('mostly abuse does not', !roomSendable('fuck you').ok);
{
  const r = roomSendable('this fucking recursion is killing me, why does the base case not stop it');
  check('a swear inside a real question goes, with a warning', r.ok && r.warn, r);
}

console.log('\nfrom somebody else\'s browser');
check('a real doubt is shown', fitToShow('Why does my BFS visit a node twice when there is a cycle?'));
check('a slur is not', !fitToShow('you are a retard'));
check('an insult with nothing under it is not', !fitToShow('fuck you bro'));
check('frustration is', fitToShow('this dp problem is stupid, I cannot see the recurrence for coin change'));

console.log('\na doubt');
check('a number in a doubt is held', doubtHeld('stuck on graphs, call 9876543210') === 'phone');
check('a doubt is not held for code', doubtHeld('why does @Override break my compareTo') === null);

console.log('\ntext that is not words');
{
  const mash = ['sdfkf', 'Sdfkf', 'asdfgh', 'jjjjj', 'zxcvb', 'hjkl', 'lkjh', 'dfghjk', 'qwerty', 'ASDF'];
  const words = [
    'property', 'liberty', 'strengths', 'rhythm', 'Tomato', 'Jetta', 'engineer', 'aptitude',
    'KPMG', 'HDFC', 'kpmg', 'SDE', 'SDET', 'html', 'hmmm', 'Bangalore', 'Thiruvananthapuram',
    'Visakhapatnam', 'Tiruchirappalli', 'Chennai', 'Zomato', 'Swiggy', 'Flipkart', 'Myntra',
    'Nykaa', 'Zscaler', 'Birlasoft', 'LTIMindtree', 'Mphasis', 'offcampus', 'ghosted',
  ];
  const caught = mash.filter(isMash);
  const passed = words.filter((w) => !isMash(w));
  check('a hand across the keyboard is caught', caught.length === mash.length, mash.filter((m) => !isMash(m)));
  check('and real words, names and acronyms are not', passed.length === words.length, words.filter(isMash));
  check('the first one is named', mashIn('role: sdfkf engineer') === 'sdfkf');
  check('one variable name in a long account is not mash', !mostlyMash('my two ptrs cross over when the array is empty'));
  check('most of it being mash is', mostlyMash('asdf asdf') && mostlyMash('sdfsdf sdfsdf hi'));

  // The write-up he found on the shelf, and the real one beside it.
  const tomato = {
    company: 'Tomato',
    role: 'sdfkf',
    package: '12 LPA',
    happened: '',
    advice: '',
    rounds: [
      { what: '', howLong: '', said: 'basic aptitude and the logical reasoning test' },
      { what: '', howLong: '', said: 'technical interview' },
    ],
  };
  const jetta = {
    company: 'Jetta Global',
    role: 'ai engineer',
    package: '12',
    happened: '12/09/2025',
    advice: '',
    rounds: [{ what: 'online', howLong: '', said: 'Anything that will test your logical skills and, mostly under analytical.' }],
  };
  const why = problemsIn(fieldsOf(tomato));
  check('"sdfkf" as a role keeps it off the shelf', !publishable(tomato), why);
  check('and the line names it', why[0]?.kind === 'mash' && problemLine(why[0]).includes('“SDFKF”'), why.map(problemLine));
  check('a real write-up is untouched', publishable(jetta), problemsIn(fieldsOf(jetta)));
}

console.log('\nwhat the table says back');
check('each refusal has words', ['writeup:words', 'writeup:contact', 'writeup:too-many', 'doubt:words', 'doubt:contact', 'note:words'].every((c) => refusal(`ERROR: ${c}`)));
check('anything else is not ours to phrase', refusal('duplicate key value') === null);

console.log('\nthe same numbers as the table');
{
  const sql = readFileSync(new URL('../supabase/moderation.sql', import.meta.url), 'utf8');
  const ids = WRITEUP_REPORTS.map((r) => `'${r.id}'`).join(', ');
  check('the report reasons are the ones the table accepts', sql.includes(`why in (${ids})`), ids);
  check(`${HIDE_AFTER} reports take it down`, sql.includes(`if n >= ${HIDE_AFTER} then`));
  // advisor.sql split the count out into writeups_by_me_today() on 15 September,
  // so the guard reads the function rather than counting inline. The limit did
  // not move; this assertion had simply gone stale against its own file.
  check(`${PER_DAY} a day`, sql.includes(`writeups_by_me_today() >= ${PER_DAY} then`));
  check('and it counts only your own', sql.includes('where author = auth.uid()'));
}

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
