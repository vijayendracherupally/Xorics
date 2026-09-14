import { ImageResponse } from 'next/og';
import { mark } from '@/lib/mark';

/**
 * The mark at 512px, for the home screen (`manifest.ts`) and for the icon a
 * notification carries. `icon.tsx` is 32px for a tab and `apple-icon.tsx` is
 * 180px for an iPhone; an Android home screen wants 512.
 */
export const dynamic = 'force-static';

export function GET() {
  return new ImageResponse(mark(512, false), { width: 512, height: 512 });
}
