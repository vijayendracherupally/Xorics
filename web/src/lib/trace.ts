/**
 * Watching a code puzzle run, a line at a time (19 September).
 *
 * HIS WORDS about the puzzles: the questions are fine, but the playfulness,
 * the interactivity and the pull of them were "way too less" - and whatever
 * somebody does here, they should come away having learned something, not
 * just tapped a letter. A code puzzle's answer is a fact about what a machine
 * does, so the best explanation is the machine doing it: after the answer,
 * the code runs in front of them - the line that just ran lit, every variable
 * beside it, what it printed so far - and they can step it back and forth.
 *
 * HOW. The puzzle's own code, with one call added after each statement and at
 * the top of each block, run by the browser. Every puzzle is small, plain,
 * C-like JavaScript of our own writing (puzzles.ts), which is what makes a
 * line-by-line rewrite safe; `check-puzzles.ts` traces all of them and
 * requires each to print exactly what running it untouched prints.
 *
 * Pure: no React. The only thing it runs is code from our own bank.
 */

export type Step = {
  /** Zero-based line of the puzzle's code that just ran, or whose block was entered. */
  line: number;
  /** Every variable in reach at that moment, formatted, in the order the code names them. */
  vars: [string, string][];
  /** How many lines had been printed by then. */
  printed: number;
};

export type Trace = {
  steps: Step[];
  out: string[];
  /** Stopped at MAX_STEPS rather than finishing. Never true for a puzzle in the bank. */
  cut: boolean;
  error: string | null;
};

/** More than any puzzle takes; a runaway loop stops here instead of hanging a tab. */
export const MAX_STEPS = 400;
/** A value wider than this is cut, so the panel never scrolls sideways on a phone. */
const VALUE_MAX = 48;

const NAME = /^[A-Za-z_$][\w$]*$/;
const RESERVED = new Set(['print', 'Math', 'undefined', 'NaN', 'Infinity', 'true', 'false', 'null']);

/** A line that opens a block worth stopping at the top of. */
const HEADER = /^\s*(?:\}\s*)?(?:for|while|if|else|function|do)\b.*\{\s*$/;

/** The variables the code declares, and the parameters of its functions, in order. */
export function names(code: string): string[] {
  const found: string[] = [];
  const add = (n: string) => {
    if (NAME.test(n) && !RESERVED.has(n) && !found.includes(n)) found.push(n);
  };
  for (const line of code.split('\n')) {
    const decl = line.match(/\b(?:let|const|var)\s+(.*)/);
    if (decl) {
      const first = decl[1].match(/^([A-Za-z_$][\w$]*)/);
      if (first) add(first[1]);
      for (const m of decl[1].matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=(?!=)/g)) add(m[1]);
    }
    const fn = line.match(/\bfunction\s+[A-Za-z_$][\w$]*\s*\(([^)]*)\)/);
    if (fn) fn[1].split(',').map((s) => s.trim()).forEach(add);
  }
  return found;
}

/**
 * The code with a snapshot after every statement and at the top of every
 * block. Never between an `if` and its `else` - that would split them.
 */
export function instrument(code: string, vars: string[] = names(code)): string {
  const lines = code.split('\n');
  const getters = `[${vars.map((n) => `() => ${n}`).join(', ')}]`;
  return lines
    .map((line, i) => {
      const t = line.trim();
      const next = (lines.slice(i + 1).find((l) => l.trim()) ?? '').trim();
      if (t.endsWith(';') && /^else\b/.test(next)) return line;
      if (t.endsWith(';') || HEADER.test(line)) return `${line} __s(${i}, ${getters});`;
      return line;
    })
    .join('\n');
}

function cut(text: string): string {
  return text.length > VALUE_MAX ? `${text.slice(0, VALUE_MAX - 1)}…` : text;
}

/** A value the way somebody writing it on paper would. */
export function format(value: unknown, depth = 0): string {
  if (typeof value === 'string') return cut(JSON.stringify(value));
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return String(value);
  if (depth > 2) return '…';
  if (Array.isArray(value)) {
    return cut(`[${Array.from(value, (x) => (x === undefined ? '_' : format(x, depth + 1))).join(', ')}]`);
  }
  if (value instanceof Map) {
    return cut(`{${[...value].map(([k, v]) => `${format(k, depth + 1)} → ${format(v, depth + 1)}`).join(', ')}}`);
  }
  if (value instanceof Set) return cut(`{${[...value].map((v) => format(v, depth + 1)).join(', ')}}`);
  if (typeof value === 'object') {
    return cut(`{${Object.entries(value as object).map(([k, v]) => `${k}: ${format(v, depth + 1)}`).join(', ')}}`);
  }
  return cut(String(value));
}

const STOP = Symbol('stop');

/** Run a puzzle's code and keep every step. Never throws. */
export function trace(code: string): Trace {
  const vars = names(code);
  const steps: Step[] = [];
  const out: string[] = [];
  const g = globalThis as Record<string, unknown>;

  const print = (...values: unknown[]) => {
    out.push(values.map(String).join(' '));
  };
  const snap = (line: number, getters: (() => unknown)[]) => {
    if (steps.length >= MAX_STEPS) throw STOP;
    const seen: [string, string][] = [];
    getters.forEach((get, k) => {
      try {
        const value = get();
        const name = vars[k];
        // Not declared where this line can see it, and a global of the same
        // name answered instead (a browser has `name`, `top`, `next`...).
        if (value === undefined || typeof value === 'function') return;
        if (name in g && g[name] === value) return;
        seen.push([name, format(value)]);
      } catch {
        // Not declared yet, or not in reach from this line. Not shown.
      }
    });
    steps.push({ line, vars: seen, printed: out.length });
  };

  try {
    const run = new Function('print', '__s', instrument(code, vars)) as (
      p: typeof print,
      s: typeof snap,
    ) => void;
    run(print, snap);
    return { steps, out, cut: false, error: null };
  } catch (error) {
    if (error === STOP) return { steps, out, cut: true, error: null };
    return { steps, out, cut: false, error: error instanceof Error ? error.message : String(error) };
  }
}
