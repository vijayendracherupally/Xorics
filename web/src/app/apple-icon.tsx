import { ImageResponse } from 'next/og';
import { mark } from '@/lib/mark';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

// Square: iOS rounds a home-screen icon itself.
export default function AppleIcon() {
  return new ImageResponse(mark(size.width, false), { ...size });
}
