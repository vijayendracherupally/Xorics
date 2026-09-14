/**
 * The mark, "two in a room": code brackets with two people inside - which is
 * literally the product. Cream for you, accent for the other person, the same
 * roles Black and Paper gives those two colours everywhere else. He chose it on
 * 13 September out of five directions, after rejecting a plain X.
 *
 * Drawn on a 32-unit grid as SVG rather than set in a font, so `ImageResponse`
 * renders it identically everywhere and it needs no font file. Strokes and dots
 * are a touch heavier than they would be at a large size, because the size
 * that matters is 16px in a browser tab.
 */
export function mark(side: number, rounded: boolean) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: '#0b0b0c',
        borderRadius: rounded ? side * 0.22 : 0,
      }}
    >
      <svg width={side} height={side} viewBox="0 0 32 32">
        <path
          d="M11.5 7.5H7.5V24.5H11.5M20.5 7.5H24.5V24.5H20.5"
          fill="none"
          stroke="#efebe3"
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={13} cy={16} r={2.8} fill="#efebe3" />
        <circle cx={19} cy={16} r={2.8} fill="#ff4a1c" />
      </svg>
    </div>
  );
}
