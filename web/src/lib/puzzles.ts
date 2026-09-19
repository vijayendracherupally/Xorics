/**
 * Small puzzles: the first minute of every room, and something to do alone.
 *
 * WHY THEY EXIST (17 September, his call). Two strangers who have just
 * connected sit in the most awkward minute the product has - and the whole
 * point of Xorics is that they talk. A small puzzle that both screens show at
 * once gives them something to say before either has to explain their own
 * doubt: two different answers are an argument waiting to happen, and an
 * argument about a loop is exactly how two people find out how the other
 * thinks. Alone - waiting for somebody, or after somebody has gone - the same
 * puzzles are something to do instead of an empty screen.
 *
 * WHAT THEY ARE NOT. Never a score, never a gate, never a label on anybody. A
 * puzzle answered wrong says nothing about the person, and nothing here writes
 * it anywhere. Inside a room even the answers travel only between the two
 * browsers, like everything else said there.
 *
 * A WRITTEN BANK, like the room's openers: it works with no model key, costs
 * nothing, and both screens can show the same one. His rule for it: many of
 * them, and never the same one to the same person twice - `choose` takes what
 * each of the two has seen and prefers what neither has. Only when a pair has
 * seen everything does anything repeat, and then the one seen longest ago.
 *
 * EVERY ANSWER IS PROVEN, not trusted. `server/check-puzzles.ts` RUNS every
 * code puzzle and requires the printed output to be exactly the marked option
 * and no other, and computes the answer to every thinking puzzle it can. A
 * wrong answer on a puzzle is the product being confidently wrong in front of
 * two people at once. Add a puzzle: add its proof.
 *
 * Code is written in a plain JavaScript that reads like any C-family language -
 * `print` for output, no destructuring swaps, lines of 40 characters or fewer
 * so a phone never scrolls sideways. Ids are stored in people's seen-lists, so
 * an id is never reused or renamed.
 *
 * Pure: no React, no storage. `puzzle-seen.ts` keeps the seen-lists.
 */

export type PuzzleKind = 'code' | 'think';

export type Puzzle = {
  /** Stable for ever: it lives in people's seen-lists. Never reuse one. */
  id: string;
  kind: PuzzleKind;
  /** The idea it exercises, shown on the card so somebody knows what they are practising. */
  topic: string;
  ask: string;
  /** Code puzzles only. Run by the check with `print` capturing output. */
  code?: string;
  /** Three or four, in a fixed order, so both screens match. */
  options: string[];
  /** Index into `options`. */
  answer: number;
  hint: string;
  /** Shown once the answer is. */
  why: string;
};

export const PUZZLES: Puzzle[] = [
  /* ---- code ---------------------------------------------------------- */
  {
    id: 'c-sum',
    kind: 'code',
    topic: 'Loops',
    ask: 'What does this print?',
    code: 'let s = 0;\nfor (let i = 1; i <= 5; i++) {\n  s += i;\n}\nprint(s);',
    options: ['10', '15', '5', '14'],
    answer: 1,
    hint: 'The loop runs for i = 1, 2, 3, 4 and 5.',
    why: 's collects 1 + 2 + 3 + 4 + 5, which is 15. The <= is what lets 5 in.',
  },
  {
    id: 'c-halve',
    kind: 'code',
    topic: 'Loops',
    ask: 'What does this print? Math.floor rounds down.',
    code: 'let x = 10;\nwhile (x > 1) {\n  x = Math.floor(x / 2);\n}\nprint(x);',
    options: ['0', '2', '1', '5'],
    answer: 2,
    hint: 'Write down x after every pass.',
    why: '10 becomes 5, then 2, then 1 - and the loop stops once x is no longer above 1.',
  },
  {
    id: 'c-double',
    kind: 'code',
    topic: 'Loops',
    ask: 'What does this print?',
    code: 'let c = 0;\nfor (let i = 1; i < 100; i *= 2) {\n  c++;\n}\nprint(c);',
    options: ['7', '6', '50', '8'],
    answer: 0,
    hint: 'List the values i takes before it reaches 100.',
    why: 'i is 1, 2, 4, 8, 16, 32 and 64 - seven values. Doubling each time is why loops like this are log n.',
  },
  {
    id: 'c-triangle',
    kind: 'code',
    topic: 'Nested loops',
    ask: 'How many times does c go up?',
    code: 'let c = 0;\nfor (let i = 0; i < 4; i++) {\n  for (let j = 0; j < i; j++) {\n    c++;\n  }\n}\nprint(c);',
    options: ['16', '10', '4', '6'],
    answer: 3,
    hint: 'For each i, the inner loop runs i times.',
    why: 'The inner loop runs 0, 1, 2 and 3 times: 6 in all.',
  },
  {
    id: 'c-fib',
    kind: 'code',
    topic: 'Dynamic programming',
    ask: 'What does this print?',
    code: 'let a = 0, b = 1;\nfor (let i = 0; i < 6; i++) {\n  const t = a + b;\n  a = b;\n  b = t;\n}\nprint(a);',
    options: ['13', '5', '8', '6'],
    answer: 2,
    hint: 'Track the pair (a, b) through each pass.',
    why: '(0,1) becomes (1,1), (1,2), (2,3), (3,5), (5,8), (8,13). After six passes a is 8 - Fibonacci.',
  },
  {
    id: 'c-reverse',
    kind: 'code',
    topic: 'Two pointers',
    ask: 'What does this print?',
    code: 'let a = [1, 2, 3, 4, 5];\nlet i = 0, j = 4;\nwhile (i < j) {\n  const t = a[i];\n  a[i] = a[j];\n  a[j] = t;\n  i++;\n  j--;\n}\nprint(a[1]);',
    options: ['2', '4', '5', '3'],
    answer: 1,
    hint: 'Two pointers walking towards each other, swapping as they go.',
    why: 'It reverses the array to [5, 4, 3, 2, 1], so position 1 holds 4.',
  },
  {
    id: 'c-window',
    kind: 'code',
    topic: 'Sliding window',
    ask: 'What does this print?',
    code: 'let a = [2, 1, 5, 1, 3, 2];\nlet best = 0;\nfor (let i = 0; i < 5; i++) {\n  const s = a[i] + a[i + 1];\n  best = Math.max(best, s);\n}\nprint(best);',
    options: ['5', '8', '7', '6'],
    answer: 3,
    hint: 'Add each pair of neighbours.',
    why: 'The neighbour sums are 3, 6, 6, 4 and 5. The largest is 6 - a sliding window of size 2.',
  },
  {
    id: 'c-stack',
    kind: 'code',
    topic: 'Stacks',
    ask: 'What does this print? pop takes from the end.',
    code: 'let st = [];\nst.push(1);\nst.push(2);\nst.pop();\nst.push(3);\nst.push(4);\nst.pop();\nprint(st.join(","));',
    options: ['1,3', '1,2', '3,4', '1'],
    answer: 0,
    hint: 'Keep the stack written out after every line.',
    why: '[1] then [1,2], pop gives [1], then [1,3], [1,3,4], pop gives [1,3]. Last in, first out.',
  },
  {
    id: 'c-queue',
    kind: 'code',
    topic: 'Queues',
    ask: 'What does this print? shift takes from the front.',
    code: 'let q = [1, 2, 3];\nq.shift();\nq.push(4);\nq.shift();\nprint(q[0]);',
    options: ['2', '4', '3', '1'],
    answer: 2,
    hint: 'Front of the queue is position 0.',
    why: '[2,3], then [2,3,4], then [3,4]. First in, first out, so the front is now 3.',
  },
  {
    id: 'c-xor',
    kind: 'code',
    topic: 'Bits',
    ask: 'What does this print? ^ is XOR.',
    code: 'let a = [4, 1, 2, 1, 2];\nlet x = 0;\nfor (const v of a) {\n  x ^= v;\n}\nprint(x);',
    options: ['0', '1', '4', '2'],
    answer: 2,
    hint: 'Any number XOR-ed with itself is 0.',
    why: 'The pairs cancel out (1^1 and 2^2 are both 0), so only the number that appears once is left: 4.',
  },
  {
    id: 'c-and',
    kind: 'code',
    topic: 'Bits',
    ask: 'What does this print? & is bitwise AND.',
    code: 'print(6 & 3);',
    options: ['2', '9', '7', '1'],
    answer: 0,
    hint: '6 is 110 in binary and 3 is 011.',
    why: '110 & 011 keeps only the bits set in both: 010, which is 2.',
  },
  {
    id: 'c-shift',
    kind: 'code',
    topic: 'Bits',
    ask: 'What does this print? << shifts bits left.',
    code: 'print(1 << 5);',
    options: ['6', '10', '32', '15'],
    answer: 2,
    hint: 'Each shift left doubles the number.',
    why: 'Shifting 1 left five times doubles it five times: 2, 4, 8, 16, 32.',
  },
  {
    id: 'c-bits',
    kind: 'code',
    topic: 'Bits',
    ask: 'What does this print?',
    code: 'let n = 13, c = 0;\nwhile (n > 0) {\n  c += n & 1;\n  n >>= 1;\n}\nprint(c);',
    options: ['4', '3', '2', '13'],
    answer: 1,
    hint: '13 in binary is 1101.',
    why: 'It adds up the lowest bit and shifts right until nothing is left. 1101 has three 1s.',
  },
  {
    id: 'c-gcd',
    kind: 'code',
    topic: 'Maths',
    ask: 'What does this print? % is the remainder.',
    code: 'let a = 48, b = 18;\nwhile (b !== 0) {\n  const t = a % b;\n  a = b;\n  b = t;\n}\nprint(a);',
    options: ['6', '3', '18', '2'],
    answer: 0,
    hint: 'Follow (a, b) until b is 0.',
    why: '(48,18) becomes (18,12), (12,6), (6,0). That is Euclid finding the greatest common divisor: 6.',
  },
  {
    id: 'c-recurse',
    kind: 'code',
    topic: 'Recursion',
    ask: 'What does this print?',
    code: 'function f(n) {\n  if (n <= 1) return 1;\n  return f(n - 1) + f(n - 2);\n}\nprint(f(5));',
    options: ['5', '13', '8', '10'],
    answer: 2,
    hint: 'Work up from the bottom: f(0) and f(1) are both 1.',
    why: 'f(2) = 2, f(3) = 3, f(4) = 5, f(5) = 8.',
  },
  {
    id: 'c-calls',
    kind: 'code',
    topic: 'Recursion',
    ask: 'How many times is f called?',
    code: 'let calls = 0;\nfunction f(n) {\n  calls++;\n  if (n <= 1) return n;\n  return f(n - 1) + f(n - 2);\n}\nf(4);\nprint(calls);',
    options: ['4', '5', '16', '9'],
    answer: 3,
    hint: 'Draw the tree of calls under f(4).',
    why: 'f(4) calls f(3) and f(2), which call again, and so on - 9 calls in all. It nearly doubles each step, which is why remembering answers (memoization) helps.',
  },
  {
    id: 'c-palindrome',
    kind: 'code',
    topic: 'Two pointers',
    ask: 'What does this print?',
    code: 'let s = "racecar";\nlet ok = true;\nlet i = 0, j = s.length - 1;\nwhile (i < j) {\n  if (s[i] !== s[j]) ok = false;\n  i++;\n  j--;\n}\nprint(ok);',
    options: ['false', 'true', 'undefined'],
    answer: 1,
    hint: 'Compare the letters from both ends inwards.',
    why: 'r-r, a-a, c-c all match, and the middle e needs no partner. It reads the same both ways.',
  },
  {
    id: 'c-pairsum',
    kind: 'code',
    topic: 'Hashing',
    ask: 'What does this print?',
    code: 'let a = [2, 7, 11, 15];\nlet seen = new Map();\nfor (let i = 0; i < a.length; i++) {\n  const need = 9 - a[i];\n  if (seen.has(need)) {\n    print(seen.get(need) + "," + i);\n  }\n  seen.set(a[i], i);\n}',
    options: ['1,2', '0,1', '2,7', '0,3'],
    answer: 1,
    hint: 'The map remembers each number and where it was.',
    why: 'At i = 1 the number is 7, it needs 2, and 2 was seen at position 0. One pass instead of checking every pair.',
  },
  {
    id: 'c-count',
    kind: 'code',
    topic: 'Hashing',
    ask: 'What does this print?',
    code: 'let count = {};\nfor (const ch of "banana") {\n  count[ch] = (count[ch] || 0) + 1;\n}\nprint(count["a"]);',
    options: ['2', '6', '1', '3'],
    answer: 3,
    hint: 'Count the a letters in banana.',
    why: 'b-a-n-a-n-a has three a letters. The object is a frequency table: one pass, one count per letter.',
  },
  {
    id: 'c-offbyone',
    kind: 'code',
    topic: 'Loops',
    ask: 'How many times does the loop run?',
    code: 'let c = 0;\nfor (let i = 0; i <= 3; i++) {\n  c++;\n}\nprint(c);',
    options: ['3', '5', '4', '0'],
    answer: 2,
    hint: 'List the values of i.',
    why: 'i is 0, 1, 2 and 3 - four values. Starting at 0 with <= is the classic off-by-one.',
  },
  {
    id: 'c-min',
    kind: 'code',
    topic: 'Arrays',
    ask: 'What does this print?',
    code: 'let a = [5, 3, 8, 1, 9];\nlet m = a[0];\nfor (const x of a) {\n  if (x < m) m = x;\n}\nprint(m);',
    options: ['5', '9', '1', '3'],
    answer: 2,
    hint: 'm only ever moves down.',
    why: 'm starts at 5 and takes every smaller value it meets: 3, then 1. The smallest is 1.',
  },
  {
    id: 'c-bubble',
    kind: 'code',
    topic: 'Sorting',
    ask: 'What does this print after one pass?',
    code: 'let a = [4, 3, 2, 1];\nfor (let i = 0; i < 3; i++) {\n  if (a[i] > a[i + 1]) {\n    const t = a[i];\n    a[i] = a[i + 1];\n    a[i + 1] = t;\n  }\n}\nprint(a.join(","));',
    options: ['1,2,3,4', '3,2,1,4', '4,3,2,1', '3,4,2,1'],
    answer: 1,
    hint: 'Swap neighbours that are out of order, left to right.',
    why: 'The 4 gets carried to the end: [3,4,2,1], [3,2,4,1], [3,2,1,4]. One pass of bubble sort places only the largest.',
  },
  {
    id: 'c-diagonal',
    kind: 'code',
    topic: 'Matrices',
    ask: 'What does this print?',
    code: 'let m = [\n  [1, 2, 3],\n  [4, 5, 6],\n  [7, 8, 9],\n];\nlet s = 0;\nfor (let i = 0; i < 3; i++) {\n  s += m[i][i];\n}\nprint(s);',
    options: ['15', '12', '45', '24'],
    answer: 0,
    hint: 'm[i][i] is the same row and column.',
    why: 'It adds the diagonal: 1 + 5 + 9 = 15.',
  },
  {
    id: 'c-compress',
    kind: 'code',
    topic: 'Strings',
    ask: 'What does this print?',
    code: 'let s = "aaabcc", out = "";\nlet i = 0;\nwhile (i < s.length) {\n  let j = i;\n  while (s[j] === s[i]) j++;\n  out += s[i] + (j - i);\n  i = j;\n}\nprint(out);',
    options: ['a3bc2', '3a1b2c', 'a3b1c2', 'abc'],
    answer: 2,
    hint: 'j runs to the end of each group of equal letters.',
    why: 'Each group becomes its letter and its length: aaa is a3, b is b1, cc is c2.',
  },
  {
    id: 'c-linked',
    kind: 'code',
    topic: 'Linked lists',
    ask: 'What does this print?',
    code: 'let next = [3, 0, -1, 2];\nlet node = 0, steps = 0;\nwhile (node !== -1) {\n  steps++;\n  node = next[node];\n}\nprint(steps);',
    options: ['4', '2', '3', '1'],
    answer: 2,
    hint: 'next[node] says where to go from node. -1 is the end.',
    why: 'It visits 0, then 3, then 2, and next[2] is -1. Three nodes - a linked list stored in an array.',
  },
  {
    id: 'c-firstdup',
    kind: 'code',
    topic: 'Hashing',
    ask: 'What does this print?',
    code: 'let seen = new Set();\nfor (const x of [3, 1, 4, 1, 5, 3]) {\n  if (seen.has(x)) {\n    print(x);\n    break;\n  }\n  seen.add(x);\n}',
    options: ['3', '1', '5', '4'],
    answer: 1,
    hint: 'Read left to right and stop at the first repeat.',
    why: '3, 1 and 4 are new; the next 1 has been seen. 3 repeats too, but later, and the loop has already stopped.',
  },
  {
    id: 'c-kadane',
    kind: 'code',
    topic: 'Dynamic programming',
    ask: 'What does this print?',
    code: 'let a = [-2, 1, -3, 4, -1, 2, 1, -5, 4];\nlet best = a[0], cur = a[0];\nfor (let i = 1; i < a.length; i++) {\n  cur = Math.max(a[i], cur + a[i]);\n  best = Math.max(best, cur);\n}\nprint(best);',
    options: ['4', '7', '5', '6'],
    answer: 3,
    hint: 'cur is the best sum of a run that ends right here.',
    why: 'The best run is 4, -1, 2, 1, which adds to 6. This is Kadane\'s algorithm: keep going or start fresh.',
  },
  {
    id: 'c-vowels',
    kind: 'code',
    topic: 'Strings',
    ask: 'What does this print?',
    code: 'let c = 0;\nfor (const ch of "algorithm") {\n  if ("aeiou".includes(ch)) c++;\n}\nprint(c);',
    options: ['2', '4', '9', '3'],
    answer: 3,
    hint: 'Spell it out: a-l-g-o-r-i-t-h-m.',
    why: 'The vowels are a, o and i: three.',
  },
  {
    id: 'c-alternate',
    kind: 'code',
    topic: 'Loops',
    ask: 'What does this print? % is the remainder.',
    code: 'let s = "";\nfor (let i = 0; s.length < 4; i++) {\n  s += i % 2;\n}\nprint(s);',
    options: ['0123', '1010', '0101', '0000'],
    answer: 2,
    hint: 'i % 2 is 0 for even i and 1 for odd i.',
    why: 'i = 0, 1, 2, 3 adds 0, 1, 0, 1, and the loop stops once s has four characters.',
  },
  {
    id: 'c-bsearch',
    kind: 'code',
    topic: 'Binary search',
    ask: 'How many steps to find 11?',
    code: 'let a = [1, 3, 5, 7, 9, 11, 13];\nlet lo = 0, hi = 6, steps = 0;\nwhile (lo <= hi) {\n  steps++;\n  const mid = Math.floor((lo + hi) / 2);\n  if (a[mid] === 11) break;\n  if (a[mid] < 11) lo = mid + 1;\n  else hi = mid - 1;\n}\nprint(steps);',
    options: ['2', '3', '6', '1'],
    answer: 0,
    hint: 'Look at the middle, then throw away half.',
    why: 'Step 1 looks at 7, which is too small, so the left half goes. Step 2 looks at 11. Binary search.',
  },
  {
    id: 'c-prefix',
    kind: 'code',
    topic: 'Prefix sums',
    ask: 'What does this print?',
    code: 'let a = [3, 1, 4, 1, 5];\nlet pre = [0];\nfor (const x of a) {\n  pre.push(pre[pre.length - 1] + x);\n}\nprint(pre[4] - pre[1]);',
    options: ['9', '6', '5', '8'],
    answer: 1,
    hint: 'pre[i] is the sum of the first i numbers.',
    why: 'pre is [0, 3, 4, 8, 9, 14]. pre[4] - pre[1] = 9 - 3 = 6, the sum of 1 + 4 + 1 - any range sum in one subtraction.',
  },
  {
    id: 'c-strrev',
    kind: 'code',
    topic: 'Strings',
    ask: 'What does this print?',
    code: 'let s = "code", r = "";\nfor (const ch of s) {\n  r = ch + r;\n}\nprint(r);',
    options: ['code', 'ecod', 'edoc', 'doce'],
    answer: 2,
    hint: 'Each new letter goes on the front.',
    why: 'c, then oc, then doc, then edoc. Putting each letter in front reverses the string.',
  },
  {
    id: 'c-inversions',
    kind: 'code',
    topic: 'Nested loops',
    ask: 'What does this print?',
    code: 'let a = [3, 1, 2], c = 0;\nfor (let i = 0; i < 3; i++) {\n  for (let j = i + 1; j < 3; j++) {\n    if (a[i] > a[j]) c++;\n  }\n}\nprint(c);',
    options: ['2', '1', '3', '0'],
    answer: 0,
    hint: 'Count the pairs where a bigger number comes first.',
    why: '(3,1) and (3,2) are out of order; (1,2) is not. Two inversions.',
  },
  {
    id: 'c-digits',
    kind: 'code',
    topic: 'Maths',
    ask: 'What does this print?',
    code: 'let n = 1234, s = 0;\nwhile (n > 0) {\n  s += n % 10;\n  n = Math.floor(n / 10);\n}\nprint(s);',
    options: ['4', '10', '1234', '24'],
    answer: 1,
    hint: 'n % 10 is the last digit; dividing by 10 drops it.',
    why: 'It adds 4, 3, 2 and 1: the digit sum, 10.',
  },
  {
    id: 'c-power',
    kind: 'code',
    topic: 'Maths',
    ask: 'What does this print?',
    code: 'let result = 1, base = 3, exp = 4;\nwhile (exp > 0) {\n  if (exp % 2 === 1) result *= base;\n  base *= base;\n  exp = Math.floor(exp / 2);\n}\nprint(result);',
    options: ['12', '27', '64', '81'],
    answer: 3,
    hint: 'This squares the base and halves the exponent each pass.',
    why: 'It computes 3 to the power 4 = 81 in three passes instead of four multiplications - fast exponentiation.',
  },
  {
    id: 'c-rotate',
    kind: 'code',
    topic: 'Arrays',
    ask: 'What does this print?',
    code: 'let a = [1, 2, 3, 4, 5];\nlet r = [];\nfor (let i = 0; i < 5; i++) {\n  r[(i + 2) % 5] = a[i];\n}\nprint(r[0]);',
    options: ['1', '3', '5', '4'],
    answer: 3,
    hint: 'Which i lands on position 0?',
    why: '(i + 2) % 5 is 0 when i is 3, so r[0] gets a[3] = 4. The array rotated right by two: [4, 5, 1, 2, 3].',
  },

  /* ---- thinking ------------------------------------------------------ */
  {
    id: 't-batball',
    kind: 'think',
    topic: 'Algebra',
    ask: 'A bat and a ball cost ₹110 together. The bat costs ₹100 more than the ball. How much is the ball?',
    options: ['₹10', '₹5', '₹1', '₹55'],
    answer: 1,
    hint: 'If the ball were ₹10, what would the bat cost?',
    why: 'Ball ₹5, bat ₹105, together ₹110. ₹10 is the answer that jumps out, but then the bat would be ₹110 and the total ₹120.',
  },
  {
    id: 't-machines',
    kind: 'think',
    topic: 'Rates',
    ask: '5 machines make 5 bolts in 5 minutes. How long do 100 machines take to make 100 bolts?',
    options: ['100 minutes', '20 minutes', '5 minutes', '1 minute'],
    answer: 2,
    hint: 'How long does one machine take for one bolt?',
    why: 'Each machine makes one bolt in 5 minutes, so 100 machines make 100 bolts in the same 5 minutes.',
  },
  {
    id: 't-lilies',
    kind: 'think',
    topic: 'Doubling',
    ask: 'A patch of lilies doubles in size every day. It covers the whole lake on day 48. On which day did it cover half?',
    options: ['Day 24', 'Day 47', 'Day 46', 'Day 36'],
    answer: 1,
    hint: 'Go one day backwards from full.',
    why: 'It doubles overnight, so the day before full it was half: day 47.',
  },
  {
    id: 't-socks',
    kind: 'think',
    topic: 'Pigeonhole',
    ask: 'A drawer has only black and white socks. In the dark, how many must be taken out to be sure of a matching pair?',
    options: ['2', '4', '3', 'Half the drawer'],
    answer: 2,
    hint: 'How many socks can be taken without a match?',
    why: 'Two socks can be one of each colour. A third has to match one of them. The pigeonhole principle.',
  },
  {
    id: 't-race',
    kind: 'think',
    topic: 'Logic',
    ask: 'In a race, somebody overtakes the runner in second place. What place are they in now?',
    options: ['First', 'Second', 'Third'],
    answer: 1,
    hint: 'Whose place did they take?',
    why: 'They took the second-place runner\'s spot, so they are second. First place is still ahead.',
  },
  {
    id: 't-handshakes',
    kind: 'think',
    topic: 'Counting',
    ask: '10 people meet, and every pair shakes hands exactly once. How many handshakes?',
    options: ['100', '90', '45', '50'],
    answer: 2,
    hint: 'Each person shakes 9 hands - but each handshake has two people.',
    why: '10 × 9 counts every handshake twice, so 90 / 2 = 45. The same count as pairs i < j in a double loop.',
  },
  {
    id: 't-knockout',
    kind: 'think',
    topic: 'Counting',
    ask: '64 players enter a knockout tournament. How many matches until there is one winner?',
    options: ['63', '32', '64', '6'],
    answer: 0,
    hint: 'Each match knocks out exactly one player.',
    why: '63 players have to be knocked out, one per match. No need to add up the rounds.',
  },
  {
    id: 't-snail',
    kind: 'think',
    topic: 'Logic',
    ask: 'A snail climbs 3 m up a 10 m wall each day and slides 2 m down each night. On which day does it reach the top?',
    options: ['Day 10', 'Day 7', 'Day 5', 'Day 8'],
    answer: 3,
    hint: 'Once it reaches the top, it does not slide back.',
    why: 'After 7 days and nights it is at 7 m. On day 8 it climbs 3 m and reaches 10 m before night comes.',
  },
  {
    id: 't-stairs',
    kind: 'think',
    topic: 'Counting',
    ask: 'Climbing 1 or 2 steps at a time, how many different ways are there to climb 4 steps?',
    options: ['4', '6', '5', '8'],
    answer: 2,
    hint: 'The last move was either 1 step or 2 steps.',
    why: 'Ways(4) = Ways(3) + Ways(2) = 3 + 2 = 5. The Fibonacci pattern again - and a classic first DP problem.',
  },
  {
    id: 't-coins',
    kind: 'think',
    topic: 'Logic',
    ask: '9 coins look the same, but one is heavier. With a balance scale, what is the fewest weighings that always finds it?',
    options: ['2', '1', '3', '4'],
    answer: 0,
    hint: 'A weighing has three outcomes, not two.',
    why: 'Weigh 3 against 3: the heavy one is on the heavier side, or in the 3 left out. Then weigh 1 against 1 from those 3. Each weighing splits the group into three.',
  },
  {
    id: 't-lockers',
    kind: 'think',
    topic: 'Maths',
    ask: '100 lockers start closed. Person 1 flips every locker, person 2 every 2nd, person 3 every 3rd, up to person 100. How many are open at the end?',
    options: ['50', '0', '10', '25'],
    answer: 2,
    hint: 'A locker is flipped once for every number that divides it.',
    why: 'Most numbers have divisors in pairs, so their lockers flip an even number of times and close. Perfect squares have an odd count: 1, 4, 9 ... 100. Ten of them.',
  },
  {
    id: 't-months',
    kind: 'think',
    topic: 'Pigeonhole',
    ask: 'How many people must be in a room to be sure that two were born in the same month?',
    options: ['12', '13', '24', '7'],
    answer: 1,
    hint: 'How many could all have different months?',
    why: '12 people could each have a different month. The 13th has to share. The pigeonhole principle again.',
  },
  {
    id: 't-birthday',
    kind: 'think',
    topic: 'Probability',
    ask: 'Roughly how many people need to be in a room for a better than even chance that two share a birthday?',
    options: ['183', '23', '365', '60'],
    answer: 1,
    hint: 'Count the pairs of people, not the people.',
    why: '23 people make 253 pairs, and the chance of some pair matching passes 50%. It surprises most people.',
  },
  {
    id: 't-guesses',
    kind: 'think',
    topic: 'Binary search',
    ask: 'Somebody picks a number from 1 to 100 and says "higher" or "lower" after each guess. What is the fewest guesses that always finds it?',
    options: ['10', '6', '50', '7'],
    answer: 3,
    hint: 'Halve what is left each time.',
    why: '100 numbers halve to 50, 25, 13, 7, 4, 2, 1. Seven guesses: binary search.',
  },
  {
    id: 't-montyhall',
    kind: 'think',
    topic: 'Probability',
    ask: 'Three doors, a prize behind one. You pick a door. The host, who knows where the prize is, opens another door with nothing behind it and offers a switch. Switch or stay?',
    options: ['Stay', 'Switch', 'It makes no difference'],
    answer: 1,
    hint: 'How often was the first pick right?',
    why: 'The first pick is right only 1 time in 3. The host never opens the prize, so the other 2 in 3 all move onto the one door left. Switching wins 2 times out of 3.',
  },
  {
    id: 't-clock',
    kind: 'think',
    topic: 'Maths',
    ask: 'What is the angle between the hour hand and the minute hand at 3:15?',
    options: ['0°', '7.5°', '15°', '90°'],
    answer: 1,
    hint: 'The hour hand moves too, not only the minute hand.',
    why: 'The minute hand is at 90°. The hour hand has moved a quarter of the way from 3 to 4, so it is at 97.5°. The gap is 7.5°.',
  },
  {
    id: 't-overlap',
    kind: 'think',
    topic: 'Maths',
    ask: 'In 12 hours, how many times do the hour and minute hands point in exactly the same direction?',
    options: ['12', '24', '11', '22'],
    answer: 2,
    hint: 'Think about what happens between 11 and 1.',
    why: 'They meet every 12/11 hours, so 11 times. There is no separate meeting between 11 and 12 - that one is at 12.',
  },
  {
    id: 't-weekday',
    kind: 'think',
    topic: 'Maths',
    ask: 'Today is Monday. What day is it 100 days from now?',
    options: ['Tuesday', 'Thursday', 'Monday', 'Wednesday'],
    answer: 3,
    hint: 'Every 7 days it is Monday again.',
    why: '100 = 14 weeks + 2 days, so two days after Monday: Wednesday. The same idea as 100 % 7.',
  },
  {
    id: 't-sheep',
    kind: 'think',
    topic: 'Logic',
    ask: 'A farmer has 17 sheep. All but 9 run away. How many are left?',
    options: ['8', '9', '17', '0'],
    answer: 1,
    hint: 'Read "all but 9" slowly.',
    why: '"All but 9" run away means 9 stay.',
  },
  {
    id: 't-sequence',
    kind: 'think',
    topic: 'Patterns',
    ask: 'What comes next: 2, 6, 12, 20, 30, ?',
    options: ['40', '42', '36', '44'],
    answer: 1,
    hint: 'Look at the gaps between the numbers.',
    why: 'The gaps are 4, 6, 8, 10, so the next is 12 more: 42. Each term is also n × (n + 1).',
  },
  {
    id: 't-chessboard',
    kind: 'think',
    topic: 'Counting',
    ask: 'How many squares of any size are on an 8 × 8 chessboard?',
    options: ['64', '204', '256', '100'],
    answer: 1,
    hint: 'Count 1×1 squares, then 2×2, then 3×3...',
    why: '64 of size 1, 49 of size 2, 36 of size 3, down to 1 of size 8: 64 + 49 + 36 + 25 + 16 + 9 + 4 + 1 = 204.',
  },
  {
    id: 't-twoflips',
    kind: 'think',
    topic: 'Probability',
    ask: 'A fair coin is flipped twice. What is the chance of at least one heads?',
    options: ['1/2', '1/4', '3/4', '2/3'],
    answer: 2,
    hint: 'Which outcome has no heads at all?',
    why: 'Of HH, HT, TH and TT, only TT misses. That is 1 in 4, so at least one heads is 3 in 4.',
  },
  {
    id: 't-missing',
    kind: 'think',
    topic: 'Maths',
    ask: 'The numbers 1 to 10 are written down, but one is missing. The rest add up to 50. Which one is missing?',
    options: ['4', '6', '10', '5'],
    answer: 3,
    hint: 'What do 1 to 10 add up to?',
    why: '1 to 10 add up to 55, so the missing one is 55 - 50 = 5. The same trick finds a missing number in an array in one pass.',
  },
  {
    id: 't-cake',
    kind: 'think',
    topic: 'Logic',
    ask: 'What is the fewest straight cuts that split a round cake into 8 equal pieces, without moving the pieces?',
    options: ['4', '3', '8', '2'],
    answer: 1,
    hint: 'Not every cut has to be from the top.',
    why: 'Two cuts from the top make 4 wedges. One cut straight across the middle, sideways, splits every wedge in two.',
  },
  {
    id: 't-ages',
    kind: 'think',
    topic: 'Algebra',
    ask: 'A father is 4 times as old as his son. In 20 years he will be twice as old. How old is the son now?',
    options: ['5', '15', '10', '20'],
    answer: 2,
    hint: 'Call the son\'s age s and write both facts down.',
    why: '4s + 20 = 2(s + 20), so 2s = 20 and s = 10. The father is 40; in 20 years, 60 and 30.',
  },
  {
    id: 't-train',
    kind: 'think',
    topic: 'Rates',
    ask: 'A 100 m train moving at 10 m per second crosses a 400 m bridge. How long from the front entering to the back leaving?',
    options: ['40 seconds', '50 seconds', '10 seconds', '45 seconds'],
    answer: 1,
    hint: 'How far does the front have to travel before the back is off?',
    why: 'The front travels the bridge plus the train\'s own length: 500 m at 10 m per second is 50 seconds.',
  },
  {
    id: 't-pages',
    kind: 'think',
    topic: 'Counting',
    ask: 'How many digits does it take to number the pages of a 100-page book?',
    options: ['192', '200', '189', '300'],
    answer: 0,
    hint: 'Split it into one-, two- and three-digit page numbers.',
    why: 'Pages 1-9 use 9 digits, 10-99 use 90 × 2 = 180, and page 100 uses 3. 9 + 180 + 3 = 192.',
  },
  {
    id: 't-weights',
    kind: 'think',
    topic: 'Logic',
    ask: 'With weights of 1, 3 and 9 kg and a two-pan balance, weights may go on either pan. What is the heaviest whole-kg load that can be weighed?',
    options: ['12', '13', '9', '27'],
    answer: 1,
    hint: 'A weight on the load\'s pan counts as minus.',
    why: 'All three on one side weigh 13 kg, and every whole kg from 1 to 13 can be made by putting some weights on the load\'s side - 2 kg is 3 on one side and 1 with the load.',
  },
  {
    id: 't-avgspeed',
    kind: 'think',
    topic: 'Rates',
    ask: 'A trip to a town is driven at 30 km/h, and the same road back at 60 km/h. What is the average speed for the whole trip?',
    options: ['45 km/h', '50 km/h', '35 km/h', '40 km/h'],
    answer: 3,
    hint: 'Pick a distance, like 60 km, and work out the total time.',
    why: '60 km there takes 2 hours, 60 km back takes 1 hour: 120 km in 3 hours is 40 km/h. More time is spent at the slower speed.',
  },
  {
    id: 't-oddone',
    kind: 'think',
    topic: 'Patterns',
    ask: 'Which number does not belong: 2, 3, 5, 9, 11?',
    options: ['2', '11', '9', '5'],
    answer: 2,
    hint: 'What do the other four have in common?',
    why: 'The others are all prime. 9 is 3 × 3.',
  },
  {
    id: 't-overathousand',
    kind: 'think',
    topic: 'Doubling',
    ask: 'A number starts at 1 and doubles every step. After how many steps is it first over 1,000?',
    options: ['9', '10', '100', '11'],
    answer: 1,
    hint: '2 to the power 10 is a number worth knowing.',
    why: '2^9 is 512 and 2^10 is 1,024. Ten doublings - the same reason a thousand items need about 10 steps of binary search.',
  },
  {
    id: 't-dice',
    kind: 'think',
    topic: 'Probability',
    ask: 'Two dice are rolled. Which total is most likely?',
    options: ['6', '8', '12', '7'],
    answer: 3,
    hint: 'Count the ways to make each total.',
    why: 'Six pairs make 7: 1+6, 2+5, 3+4, 4+3, 5+2, 6+1. No other total has that many.',
  },
];

/* ---- choosing ---------------------------------------------------------- */

const BY_ID = new Map(PUZZLES.map((p) => [p.id, p]));

export function puzzleById(id: string): Puzzle | null {
  return BY_ID.get(id) ?? null;
}

/** How long anybody can go without the answer: both have answered, or this. */
export const REVEAL_AFTER_MS = 60_000;

/** How long a room waits for the other browser to agree a puzzle before going on without one. */
export const PUZZLE_WAIT_MS = 8_000;

/** Kept per person, oldest first. More than the bank will ever hold. */
export const SEEN_CAP = 500;

/** What travels in a room: fewer than this, so the message always fits the channel. */
export const SEEN_SENT = 150;

/**
 * A seen-list as it should be: known ids only, each once at the place it was
 * LAST seen, oldest first. Storage and the other browser are both untrusted,
 * so everything that reads a list goes through here.
 */
export function cleanSeen(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const value of raw) {
    if (typeof value !== 'string' || !BY_ID.has(value)) continue;
    const at = out.indexOf(value);
    if (at >= 0) out.splice(at, 1);
    out.push(value);
  }
  return out.slice(-SEEN_CAP);
}

export function rememberSeen(list: string[], id: string): string[] {
  return cleanSeen([...list, id]);
}

/** Two copies of one person's list - this device and their account. */
export function mergeSeen(older: string[], newer: string[]): string[] {
  return cleanSeen([...older, ...newer]);
}

/** A number from a string, the same in every browser. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * The puzzle for two people - or one, with an empty second list.
 *
 * Prefers one neither has seen; then one only one of them has seen; and only
 * when both have seen everything, the one seen longest ago. The same answer
 * whichever way round the two lists are given, so two browsers that each run
 * it arrive at the same puzzle.
 */
export function choose(a: string[], b: string[], seed: number): Puzzle {
  const place = (list: string[]) => new Map(list.map((id, i) => [id, (i + 1) / list.length]));
  const inA = place(a);
  const inB = place(b);

  const ranked = PUZZLES.map((p) => ({
    p,
    tier: (inA.has(p.id) ? 1 : 0) + (inB.has(p.id) ? 1 : 0),
    // How recently either of them saw it, as a share of their own list - so a
    // long list and a short one compare fairly. 0 for never.
    recent: Math.max(inA.get(p.id) ?? 0, inB.get(p.id) ?? 0),
  }));
  const tier = Math.min(...ranked.map((r) => r.tier));
  let pool = ranked.filter((r) => r.tier === tier);
  if (tier > 0) {
    const oldest = Math.min(...pool.map((r) => r.recent));
    pool = pool.filter((r) => r.recent === oldest);
  }
  return pool[seed % pool.length].p;
}

/* ---- a puzzle shared by two ------------------------------------------- */

export type Together = {
  id: string;
  /** Each answer is locked on the first tap. */
  mine: number | null;
  theirs: number | null;
  revealed: boolean;
  /** When this browser started it, ms. */
  at: number;
};

/**
 * Whether the answer may be shown. Once both have answered - so neither is
 * handed it before saying what they think - or after a minute, so somebody who
 * never answers cannot hold the other one there.
 */
export function mayReveal(t: Together, now: number): boolean {
  return t.revealed || (t.mine !== null && t.theirs !== null) || now - t.at >= REVEAL_AFTER_MS;
}

export function letter(index: number): string {
  return 'ABCD'[index] ?? '?';
}
