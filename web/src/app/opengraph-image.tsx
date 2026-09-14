import { ImageResponse } from 'next/og';
import { ACCENT, BRACKETS, CREAM, INK, STROKE, THEM, TIGHT, YOU } from '@/lib/mark';

/**
 * The picture a link to Xorics shows when it is pasted into WhatsApp.
 *
 * `layout.tsx` already sent the name and the description, so a link previewed
 * as two lines of grey text and no image - and a write-up link sent to a
 * friend is how most people will first arrive. The mark, the name, and the one
 * sentence the product is.
 */

export const alt = 'Xorics — stuck on a problem? Say it out loud.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: INK,
          padding: 84,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
          <svg width={112} height={112} viewBox={TIGHT}>
            <path d={BRACKETS} fill="none" stroke={CREAM} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" />
            <circle {...YOU} fill={CREAM} />
            <circle {...THEM} fill={ACCENT} />
          </svg>
          <div style={{ display: 'flex', fontSize: 96, fontWeight: 700, color: CREAM, letterSpacing: -3 }}>Xorics</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 60, fontWeight: 700, color: CREAM, letterSpacing: -1.5, lineHeight: 1.1 }}>
            Stuck on a problem? Say it out loud.
          </div>
          <div style={{ display: 'flex', fontSize: 36, color: ACCENT }}>
            Get matched live with somebody stuck on the same kind of thing.
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
