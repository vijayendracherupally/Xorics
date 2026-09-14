import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The development badge sat bottom-left, which since 10 September is exactly
  // where the You tab lives on a laptop, the Home tab on a phone, and the
  // left-hand slot of the microphone dock - so every screen he tested on looked
  // broken in the one corner nobody else would ever see. Off. Compile and
  // runtime errors still surface exactly as before; this only hides the badge.
  devIndicators: false,
};

export default nextConfig;
