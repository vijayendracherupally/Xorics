/**
 * The humility rule, applied to the copy WE wrote. Run it with:
 *   node server/check-copy.ts
 *
 * `check-reading.ts` has enforced this since the beginning - and only ever on
 * what a model produces. The screens' own words were never checked by anything,
 * which is how "You have hit the same thing four times." sat at 76px on the
 * assessment invite: a verdict about a person, in the largest type in the
 * product, on the one screen that exists precisely because we are not sure.
 * It was read, reasoned about, and let through. A filter would not have let it
 * through, which is the whole argument the product makes about prompts.
 *
 * WHAT THIS CHECKS, AND WHY ONLY THIS. Display and statement type - the sizes
 * somebody reads before they have decided to read anything. Small print saying
 * "say what you are stuck on" is an invitation and is fine; the same words at
 * 76px are the product announcing what it has decided about you. The failure is
 * a bold statement, so boldness is what is measured.
 *
 * A NEW MATCH IS NOT AUTOMATICALLY A BUG. It is a line somebody has to look at
 * and either rewrite or add below, with the reason. That is the point: the
 * decision stops being invisible.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  ok    ${name}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/** The same pattern check-reading.ts holds the model to. One spelling of the rule. */
const VERDICT = /\byou (are|have|always|never|cannot|can't|don't)\b/i;

/**
 * Type big enough that somebody reads it whether or not they meant to.
 *
 * `t-display` and `t-statement` are the two large sizes in globals.css; the
 * inline fontSize catches the handful of places that set one directly.
 */
// `t-head` joined on 10 September: it is 32px on a laptop, and several things
// that used to be set with an inline clamp - the next step on the debrief, the
// assessment's one guess - are set in it now. A line at head size is read as a
// heading whichever class put it there.
// `screen-title` joined on 24 September: it is the display rung, set by the
// class every screen's heading now uses (globals.css, "one standard").
const BIG = /t-display|t-statement|t-head|screen-title|fontSize:\s*(?:3[4-9]|[4-9]\d|\d{3})/g;

/**
 * How much of the element after the class name to read, and where to stop.
 *
 * The window has to end at the element, or the check reads the small print
 * underneath a big heading and reports it as a bold statement. A noisy guard
 * gets an allowlist full of things that were never the problem, and then gets
 * ignored - which would be worse than not having one.
 */
const WINDOW = 420;
const ELEMENT_ENDS = /<\/(?:h1|h2|h3|p|li|button|a|main|footer|section|div)>/;

/**
 * Lines that are large, match the pattern, and are still right.
 *
 * Every one of these is about the situation or about US - never a claim about
 * what somebody is like. If a line has to be added here, say which of those it
 * is; if it is neither, it is the bug this file exists to catch.
 */
const ALLOWED: { text: string; why: string }[] = [
  {
    text: 'Say what you are stuck on',
    why: 'the invitation the whole product is built on, not a claim about anybody',
  },
  {
    text: 'I have no idea what you have done since',
    why: 'about the limit of what WE know - the opposite of a verdict',
  },
  {
    text: 'This screen only exists in the minutes after you have sat with somebody',
    why: 'says when a screen appears',
  },
  {
    text: 'We can hear what you are working on, but not yet where it goes wrong for you',
    why: 'a noticing that names its own limit, and offers the way to correct it',
  },
  {
    text: 'Your record is empty, so there is no pattern to test',
    why: 'a fact about the record, and the reason nothing is being asked',
  },
];

/** JSX down to the words a person actually reads. */
function words(source: string): string {
  return source
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/^\s*\/\/.*$/gm, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\{[^{}]*\}/g, ' ')
    .replace(/&[a-z]+;/g, "'")
    .replace(/\s+/g, ' ');
}

function screens(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      out.push(...screens(path));
    } else if (entry.endsWith('.tsx')) {
      out.push(path);
    }
  }
  return out;
}

const files = [...screens('src/app'), ...screens('src/components')];

console.log('\nthe copy we wrote, held to the rule we hold the model to');
check('there are screens to check at all', files.length > 5, `${files.length} found`);

const found: string[] = [];

for (const file of files) {
  const source = readFileSync(file, 'utf8');
  BIG.lastIndex = 0;
  let hit: RegExpExecArray | null;

  while ((hit = BIG.exec(source)) !== null) {
    const raw = source.slice(hit.index, hit.index + WINDOW);
    const end = raw.search(ELEMENT_ENDS);
    const text = words(end === -1 ? raw : raw.slice(0, end));
    if (!VERDICT.test(text)) continue;
    if (ALLOWED.some((a) => text.includes(a.text))) continue;

    // Report the sentence, not the 420 characters around it.
    const sentence = text.split(/(?<=[.?!])\s/).find((s) => VERDICT.test(s)) ?? text.slice(0, 120);
    found.push(`${file.replace(/\\/g, '/')} — ${sentence.trim().slice(0, 110)}`);
  }
}

// And the headings handed to <ScreenHead title=...> (components/ui.tsx), which
// the class scan cannot see because the class is set inside the component.
const LITERAL = /(['"`])((?:(?!\1)[^\\]|\\.)*)\1/g;
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  // From each <ScreenHead to its title prop, and from there to the next prop -
  // never to the first "/>", which is usually a tag inside the eyebrow.
  for (let open = source.indexOf('<ScreenHead'); open !== -1; open = source.indexOf('<ScreenHead', open + 1)) {
    const block = source.slice(open, open + 2400);
    const at = block.search(/\btitle=/);
    if (at === -1) continue;
    const next = block.slice(at).search(/\n\s+(?:sub|right|eyebrow|as)=|\n\s*\/>/);
    const title = next === -1 ? block.slice(at) : block.slice(at, at + next);
    for (const literal of title.match(LITERAL) ?? []) {
      const text = literal.slice(1, -1);
      if (VERDICT.test(text) && !ALLOWED.some((a) => text.includes(a.text))) {
        found.push(`${file.replace(/\\/g, '/')} — ${text.slice(0, 110)}`);
      }
    }
  }
}

check(
  'nothing in display type is a verdict about the person',
  found.length === 0,
  found.length ? `\n        ${[...new Set(found)].join('\n        ')}` : undefined,
);

// The guard is worthless if it cannot see the thing it was written for, and a
// regex over JSX is exactly the sort of check that quietly stops matching.
console.log('\nthe check can still see a verdict when there is one');
{
  const planted = `<h1 className="t-display max-w-[16ch]">You have hit the same thing four times.</h1>`;
  const text = words(planted);
  check('it catches the line it was written for', VERDICT.test(text), text);
  check(
    'and the words survive the strip',
    text.includes('You have hit the same thing four times'),
    text,
  );

  const heading = `<h1 className="screen-title">You never explain your approach.</h1>`;
  check('it catches one in the screen heading class too', VERDICT.test(words(heading)) && /screen-title/.test(heading));

  const invitation = `<h1 className="t-display">Say what you are stuck on</h1>`;
  check(
    'it does not catch the invitation',
    ALLOWED.some((a) => words(invitation).includes(a.text)),
  );
}

console.log(failures === 0 ? '\nall good\n' : `\n${failures} failed\n`);
process.exit(failures === 0 ? 0 : 1);
