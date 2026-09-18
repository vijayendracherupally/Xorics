'use client';

/**
 * The one reminder about a doubt still open (18 September; rules in follow.ts).
 *
 * His pick: the doubt stays on Home, and a reminder comes the next morning if
 * they allowed notifications. ONE per doubt, never a daily nag, and never once
 * it is four days old - past that it would read as a reproach, which this
 * product does not do (nudge.ts has the same rule).
 *
 * WHAT IT CAN AND CANNOT DO, said plainly: a notification from a web page can
 * only be shown while a Xorics tab is open somewhere. Reaching somebody whose
 * browser is closed needs a push service behind it, which is not built. Until
 * then the reminder lands the first time they have Xorics open after it is
 * due - and Home carries the doubt either way.
 *
 * Lives in the frame, so it runs on every screen; renders nothing.
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { canNotify } from '@/lib/alarm';
import { due, keyOf } from '@/lib/follow';
import { reminded, useStillOpen } from '@/lib/following';

/** How often an open tab looks. The reminder is a morning, not a minute. */
const LOOK_EVERY_MS = 10 * 60 * 1000;

export function FollowUp({ userId }: { userId: string }) {
  const list = useStillOpen(userId);
  const router = useRouter();

  useEffect(() => {
    if (!list || list.length === 0) return;
    const look = () => {
      const now = Date.now();
      const open = due(list, now);
      // Without permission there is nothing to show, and it stays due: if they
      // allow notifications later, the one reminder still comes (inside the
      // four days). Home shows the doubt regardless.
      if (!open || !canNotify()) return;
      const key = keyOf(open);
      try {
        const title = open.asks[0] ?? open.said.slice(0, 80);
        const n = new Notification('Still open on Xorics', {
          body: title,
          icon: '/pwa-icon',
          tag: `xorics-open-${key}`,
        });
        n.onclick = () => {
          window.focus();
          router.push(`/doubt?key=${encodeURIComponent(key)}`);
          n.close();
        };
      } catch {
        // Some browsers only allow notifications from a service worker. Home
        // still has it.
      }
      reminded(userId, key);
    };
    look();
    const id = setInterval(look, LOOK_EVERY_MS);
    return () => clearInterval(id);
  }, [list, userId, router]);

  return null;
}
