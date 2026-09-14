'use client';

import Link from 'next/link';
import { ACCENT, BRACKETS, CREAM, INK, STROKE, THEM, TIGHT, YOU } from '@/lib/mark';

/**
 * The frame itself threw - the root layout, the lobby or the people it owns.
 *
 * This replaces the whole document, so none of the stylesheet or the fonts
 * reach it; everything is inline and the colours are the mark's own. Rare, and
 * worth having for the one reason `error.tsx` exists: a white framework page
 * with no name on it is the worst version of our failure to show anybody.
 */
export default function GlobalBroken({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          background: INK,
          color: CREAM,
          fontFamily: 'system-ui, sans-serif',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '0 24px',
        }}
      >
        <title>Xorics</title>
        <svg width={56} height={56} viewBox={TIGHT} aria-hidden>
          <path d={BRACKETS} fill="none" stroke={CREAM} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" />
          <circle {...YOU} fill={CREAM} />
          <circle {...THEM} fill={ACCENT} />
        </svg>
        <h1 style={{ fontSize: 36, fontWeight: 700, letterSpacing: '-0.02em', margin: '40px 0 12px' }}>
          Something broke on our side.
        </h1>
        <p style={{ fontFamily: 'ui-monospace, monospace', fontSize: 15, opacity: 0.6, margin: '0 0 40px' }}>
          THAT ONE IS ON US.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => retry()}
            style={{ height: 52, padding: '0 28px', border: 0, background: ACCENT, color: INK, fontSize: 17, fontWeight: 600, cursor: 'pointer' }}
          >
            Try again
          </button>
          <Link
            href="/"
            style={{ height: 52, padding: '0 28px', display: 'inline-flex', alignItems: 'center', border: `1px solid ${CREAM}`, color: CREAM, fontSize: 17, textDecoration: 'none' }}
          >
            Go home
          </Link>
        </div>
      </body>
    </html>
  );
}
