import { BRACKETS, STROKE, THEM, TIGHT, YOU } from '@/lib/mark';

/**
 * The mark inside the product, beside the name.
 *
 * Until 14 September it existed only as the browser-tab icon; every screen
 * said "Xorics" in type and nothing else. His words: show the logo wherever it
 * is necessary, "that kind of gives a good touch".
 *
 * The brackets and YOUR dot take the text colour, so on a paper frame the mark
 * turns ink with everything around it; the OTHER person's dot is always the
 * accent, which is the role that colour has everywhere in Black and Paper.
 * Cropped to the drawing itself, so it lines up with the type beside it.
 *
 * `motion` (his ask the same day, "a few quality and suitable animations"):
 *  - `meet`: the room is drawn, you arrive, then they do. Once, on mount.
 *  - `wait`: their dot breathes - a room waiting for somebody to arrive.
 * Both are CSS in globals.css and switch off under reduced motion.
 */
export function Mark({
  size = 24,
  className,
  motion,
}: {
  size?: number;
  className?: string;
  motion?: 'meet' | 'wait';
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={TIGHT}
      aria-hidden
      focusable={false}
      className={className}
      style={{ flexShrink: 0 }}
    >
      <path
        d={BRACKETS}
        pathLength={100}
        className={motion === 'meet' ? 'mark-draw' : undefined}
        fill="none"
        stroke="currentColor"
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle {...YOU} fill="currentColor" className={motion === 'meet' ? 'mark-you' : undefined} />
      <circle
        {...THEM}
        fill="var(--accent)"
        className={motion === 'meet' ? 'mark-them' : motion === 'wait' ? 'mark-wait' : undefined}
      />
    </svg>
  );
}

/** The mark and the name together - the lockup every header uses. */
export function Lockup({ size = 22, caps = false }: { size?: number; caps?: boolean }) {
  return (
    <span className="lockup">
      <Mark size={size} />
      <span>{caps ? 'XORICS' : 'Xorics'}</span>
    </span>
  );
}
