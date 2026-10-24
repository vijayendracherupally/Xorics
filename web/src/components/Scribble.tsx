/**
 * A line drawn by hand under a word, drawing itself in (globals.css,
 * `.scribble`). The Notebook's one underline (24 October): under a name on
 * Home, under the word that matters in a headline. Put it inside a
 * `.scribbled` span with the word.
 */

const LINES = [
  'M3 12 C 60 4, 120 15, 170 8 S 230 6, 247 11',
  'M4 10 C 50 15, 110 3, 160 10 S 225 14, 246 7',
  'M2 9 C 70 3, 130 14, 190 8 S 236 9, 248 12',
];

export function Scribble({ variant = 0, delay }: { variant?: number; delay?: number }) {
  return (
    <svg className="scribble" viewBox="0 0 250 18" preserveAspectRatio="none" aria-hidden focusable={false}>
      <path
        d={LINES[variant % LINES.length]}
        pathLength={100}
        style={delay === undefined ? undefined : { animationDelay: `${delay}ms` }}
      />
    </svg>
  );
}

/** A ring drawn round a day, one of three hands so no two look stamped. */
export const RINGS = [
  'M6 18 C 4 6, 34 4, 35 17 C 36 30, 8 32, 6 20',
  'M5 16 C 6 4, 36 6, 34 19 C 32 31, 6 30, 6 18',
  'M6 17 C 5 5, 35 5, 35 18 C 35 31, 7 31, 6 19',
];
