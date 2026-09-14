/**
 * /stats, pinned. Run it with:
 *   node server/check-insights.ts
 *
 * Two files in two languages describe the same thing: `insights()` in
 * supabase/admin.sql builds the numbers, `lib/insights.ts` reads them. Nothing
 * else keeps them agreeing, so this does - every key the reader expects must be
 * one the function returns.
 *
 * And the promises the page makes are checked where they are kept, in the SQL:
 * the login is its own (not a Xorics account), the password and the sessions
 * are only ever stored hashed, guessing is slowed, and insights() returns
 * counts - never a column holding somebody's words.
 */

import { readFileSync } from 'node:fs';
import { dayLabel, hourLabel, peak, readInsights, share } from '../src/lib/insights.ts';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const sql = readFileSync(new URL('../supabase/admin.sql', import.meta.url), 'utf8');
// Comments may say anything; only the code has to hold to the rules.
const bare = sql.replace(/--[^\n]*/g, '');

function between(from: string, to: string): string {
  const start = bare.indexOf(from);
  const end = bare.indexOf(to, start + 1);
  return start < 0 || end < 0 ? '' : bare.slice(start, end);
}

const setup = between('do $$', 'create or replace function public.stats_login');
const login = between('create or replace function public.stats_login', 'create or replace function public.stats_logout');
const insights = between('create or replace function public.insights(token text)', 'revoke all on function');
// The body only - the signature's own `text` is not somebody's words.
const code = insights.slice(insights.indexOf('\nbegin'));

console.log('\nthe reply, read leniently');

check('not an answer is null', readInsights(null) === null && readInsights([]) === null && readInsights('x') === null);
const empty = readInsights({});
check(
  'an empty object is all zeros, not a crash',
  empty !== null &&
    empty.people.accounts === 0 &&
    empty.hours.length === 24 &&
    empty.weekdays.length === 7 &&
    empty.daily.length === 0 &&
    empty.rooms.medianMin === null,
);
const some = readInsights({
  people: { accounts: '12', cameBack: 3 },
  hours: [1, 2],
  cohorts: [{ week: '2026-09-07', size: 4, w1: 2, w2: null }],
  doubts: { medianWaitMin: 2.5 },
});
check('a number sent as a string still counts', some?.people.accounts === 12);
check('a short hours list is padded to 24', some?.hours.length === 24 && some.hours[1] === 2 && some.hours[23] === 0);
check(
  'a week that has not come yet stays null, not 0%',
  some?.cohorts[0].later[0] === 2 && some.cohorts[0].later[1] === null && some.cohorts[0].later[3] === null,
);
check('a median is kept as it came', some?.doubts.medianWaitMin === 2.5);

console.log('\nthe arithmetic');

check('share rounds to a whole percent', share(1, 3) === 33 && share(2, 3) === 67);
check('a share of nothing is null, not 0%', share(0, 0) === null);
check('a peak of nothing is no peak', peak([0, 0, 0]) === null && peak([]) === null);
check('peak finds the busiest', peak([1, 5, 2]) === 1);
check('hours read the way they are said', hourLabel(0) === '12 AM' && hourLabel(12) === '12 PM' && hourLabel(21) === '9 PM');
check('a day label needs no time zone', dayLabel('2026-09-13') === '13 Sep' && dayLabel('2026-01-01') === '1 Jan');

console.log('\nthe function and the reader agree');

const GROUPS = {
  people: ['accounts', 'new7', 'newPrev7', 'activeToday', 'active7', 'active30', 'cameBack'],
  funnel: ['signedUp', 'introduced', 'asked', 'sat', 'answered', 'cameBack'],
  doubts: ['total', 'open', 'solved', 'sat', 'withdrew', 'medianWaitMin'],
  rooms: [
    'total',
    'medianMin',
    'answered',
    'happened',
    'dropped',
    'helpedYes',
    'helpedSome',
    'helpedNo',
    'again',
    'kept',
    'notes',
  ],
  writeups: ['total', 'offered', 'rejected', 'ghosted', 'withdrew', 'waiting'],
  safety: ['reports', 'blocks', 'noShows'],
} as const;
const TOP = ['at', 'daily', 'hours', 'weekdays', 'cohorts', ...Object.keys(GROUPS)];
const DAY = ['day', 'accounts', 'joined', 'active', 'doubts', 'rooms', 'writeups'];

const missing = [...TOP, ...DAY, ...Object.values(GROUPS).flat()].filter((k) => !code.includes(`'${k}'`));
check('every key the page reads is one the function returns', missing.length === 0, missing.join(', '));
check(
  'every cohort column is returned',
  ['as size', 'as w1', 'as w2', 'as w3', 'as w4'].every((k) => code.includes(k)) && code.includes('cu.week'),
);

// Feed the reader a reply with every key set to 7, and every field must come out 7.
const sevens = Object.fromEntries(
  Object.entries(GROUPS).map(([g, keys]) => [g, Object.fromEntries(keys.map((k) => [k, 7]))]),
);
const read = readInsights(sevens) as unknown as Record<string, Record<string, unknown>>;
const unread = Object.entries(GROUPS).flatMap(([g, keys]) =>
  keys.filter((k) => read[g]?.[k] !== 7).map((k) => `${g}.${k}`),
);
check('the reader reads every key the function sends', unread.length === 0, unread.join(', '));

console.log('\nthe one login');

check('the setup block and all three functions are there', Boolean(setup && login && insights));
check(
  'the password is kept only as a bcrypt hash',
  /extensions\.crypt\(chosen_password, extensions\.gen_salt\('bf'/.test(setup) &&
    !/create table[^;]*stats_login[^;]*\bpassword\s+text/.test(bare),
);
check(
  'it will not run with the placeholders left in',
  /like 'CHANGE ME%'/.test(setup) && /raise exception 'Put your own username and password/.test(setup),
);
check('a password under 12 characters is refused', /length\(chosen_password\) < 12/.test(setup));
check('a new password signs every device out', /delete from public\.stats_sessions/.test(setup));
check(
  'sessions are kept only as hashes of their tokens',
  /insert into public\.stats_sessions \(token_hash/.test(login) && !/stats_sessions \([^)]*\btoken text/.test(bare),
);
check(
  'guessing is slowed: 10 wrong in 15 minutes and it stops',
  /not ok and "at" > now\(\) - interval '15 minutes'\) >= 10/.test(login),
);
check(
  'the password is checked even when the username is wrong',
  login.indexOf('right_password :=') > -1 && login.indexOf('right_password :=') < login.indexOf('right_user :='),
);
check('it is not a Xorics account', !/auth\.uid\(\)/.test(bare) && !/public\.admins/.test(bare));
check('the database honours a session for 12 hours at most', /now\(\) \+ interval '12 hours'/.test(login));

console.log('\nclosing the tab ends it');

// His rule, 13 September. The comments in the page are allowed to name the
// storage it refuses to use; the code is not allowed to use it.
const page = readFileSync(new URL('../src/app/stats/page.tsx', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
  '',
);
check('the token is never written anywhere that outlives the tab', !/localStorage|document\.cookie/.test(page));
check(
  'it is set down only as the page goes away',
  /addEventListener\('pagehide'/.test(page) && (page.match(/sessionStorage\.setItem/g) ?? []).length === 1,
);
// ...and a reload keeps it: his second rule, the same day.
check(
  'only a reload, within a minute, takes it back',
  /nav\?\.type === 'reload'/.test(page) && /RELOAD_MS = 60_000/.test(page) && /Date\.now\(\) - left < RELOAD_MS/.test(page),
);
check('taking it back removes it, so a duplicated tab finds nothing', /getItem\(KEY\);\s*sessionStorage\.removeItem\(KEY\)/.test(page));
check(
  'a token found any other way is refused and forgotten by the database',
  /forget\(token\);\s*return null;/.test(page) && /keepalive: true/.test(page) && /rpc\/stats_logout/.test(page),
);

console.log('\nwho may look');

const gate = code.indexOf('if token is null or not exists');
check('insights() refuses before it counts anything', gate > -1 && gate < code.indexOf('jsonb_build_object'));
check(
  'it looks the session up by hash, and only a live one',
  /token_hash = encode\(extensions\.digest\(token, 'sha256'\), 'hex'\)\s+and expires_at > now\(\)/.test(code),
);
check(
  'nobody can read the login, sessions or attempts over the API',
  /revoke all on public\.stats_login, public\.stats_sessions, public\.stats_attempts from anon, authenticated;/.test(bare) &&
    !/create policy/i.test(bare),
);
check(
  'all three functions run as the owner with a fixed search path',
  (bare.match(/security definer\s+set search_path = public/g) ?? []).length === 3,
);
check(
  'PUBLIC loses the default grant on all three',
  ['stats_login(text, text)', 'stats_logout(text)', 'insights(text)'].every((f) =>
    bare.includes(`revoke all on function public.${f} from public;`),
  ),
);

console.log('\nonly counts');

const WORDS =
  /\b(said|about|a_about|b_about|advice|reason|beliefs|lines|company|role|package|rounds|text|username|email|raw_user_meta_data)\b/;
check("no column holding somebody's words is read", !WORDS.test(code), code.match(WORDS)?.[0]);
check('people are only ever counted', (code.match(/auth\.users/g) ?? []).length === 1);

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
