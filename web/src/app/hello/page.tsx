'use client';

/**
 * Who you are, here - now asked by Xorics, out loud.
 *
 * This was a screen of four questions and a review, asked straight after an
 * account was made (12 September, rebuilt 24 September). On 27 October he
 * recalled the demo: the sign-up layers were "making user too hard" and added
 * "the amount of latency" before anybody met the product, while the platform
 * he holds it to "just doesn't ask for anything" - a ready voice welcomes you
 * and asks a few basic questions. Knowing the person stays mandatory, so the
 * questions moved into Xorics' first conversation (live-talk.ts `helloText`)
 * and the answers are kept from it (intros.ts `introFromTalk`).
 *
 * The address stays so old links and bookmarks still work: it starts that
 * conversation.
 */

import { useEffect } from 'react';
import { startTalk } from '@/lib/talk-entry';

export default function HelloPage() {
  useEffect(() => {
    // A plain browser move, not the router's: found 27 Oct, a router.replace
    // made on this page's first render fetched /talk and never showed it.
    // The start note is in sessionStorage, which survives the move.
    window.location.replace(startTalk({ about: 'open', hello: true }));
  }, []);
  return <main className="min-h-screen" />;
}
