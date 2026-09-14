/**
 * Two letters for who is signed in.
 *
 *     node server/check-initials.ts
 */

import { initials } from '../src/lib/initials.ts';

let failed = 0;
function ok(name: string, got: string, want: string) {
  const pass = got === want;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}: ${got}${pass ? '' : ` (wanted ${want})`}`);
  if (!pass) failed += 1;
}

console.log('\nthe two letters');
ok('one word', initials('vijay'), 'VI');
ok('two words with an underscore', initials('vijay_cherupally'), 'VC');
ok('two words with a dot', initials('rahul.k'), 'RK');
ok('two words in camel case', initials('vijayCherupally'), 'VC');
ok('digits after a name are not a word', initials('vijay123'), 'VI');
ok('a numbers-only part is not a word', initials('vijay_123'), 'VI');
ok('a real test account', initials('bcgghvg'), 'BC');
ok('one letter', initials('x'), 'X');
ok('no letters at all', initials('9999'), '99');
ok('nothing', initials('  '), '?');

console.log(failed === 0 ? '\nall good\n' : `\n${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
