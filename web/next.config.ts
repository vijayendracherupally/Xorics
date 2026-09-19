import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The development badge sat bottom-left, which since 10 September is exactly
  // where the You tab lives on a laptop, the Home tab on a phone, and the
  // left-hand slot of the microphone dock - so every screen he tested on looked
  // broken in the one corner nobody else would ever see. Off. Compile and
  // runtime errors still surface exactly as before; this only hides the badge.
  devIndicators: false,
  // honest-room.vercel.app serves the same deployment as xorics.com and has
  // to keep resolving (every login is username@ that domain), so it stays up -
  // but out of search results, where it would be a second copy of every page.
  // /about was the front page's second address while `/` showed Home to
  // anybody signed in. `/` is the front page for everybody now (19 September).
  async redirects() {
    return [{ source: '/about', destination: '/', permanent: true }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'honest-room.vercel.app' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
    ];
  },
};

export default nextConfig;
