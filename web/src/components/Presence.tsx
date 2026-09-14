/**
 * Who is here, drawn: one square per person with a room open, the same square
 * as the live dot everywhere else. It is the real count and nothing else - no
 * placeholder people to make the lobby look busier. Nobody draws nothing: the
 * sentence beside it already says "nobody" out loud, and a lone empty square
 * under it read as a stray glyph.
 *
 * The squares breathe because the people they stand for are waiting, which is
 * the one thing the motion rule lets loop (globals.css, `.presence`).
 */
export function Presence({ count, max = 14 }: { count: number | null; max?: number }) {
  if (!count) return null;
  return (
    <span className="presence" aria-hidden>
      {Array.from({ length: Math.min(count, max) }, (_, i) => (
        <i key={i} />
      ))}
      {count > max && (
        <span className="t-label" style={{ color: 'var(--on-ink-label)' }}>
          +{count - max}
        </span>
      )}
    </span>
  );
}
