'use client';

/**
 * Visitors, counted by Vercel Web Analytics - the one number the database
 * cannot give, because somebody who opens xorics.com and leaves without an
 * account does nothing we store. No cookies, no IP address kept, aggregated
 * only; the dashboard lives on vercel.com. His ask, 13 September.
 *
 * A client component only because `beforeSend` is a function, and a function
 * cannot be passed from the server layout.
 *
 * WHAT NEVER LEAVES: a room code is a way into a room and a person id is who
 * somebody kept, so both are cut out of the address before it is sent, along
 * with every query string (`?with=` carries the other person).
 */

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';

function redact(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const url = new URL(event.url);
    // His own look at the numbers is not a visitor.
    if (url.pathname === '/stats') return null;
    url.search = '';
    url.hash = '';
    url.pathname = url.pathname
      .replace(/^\/room\/[^/]+/, '/room/[id]')
      .replace(/^\/people\/[^/]+/, '/people/[id]');
    return { ...event, url: url.toString() };
  } catch {
    // An address we cannot parse is one we cannot promise to have cleaned.
    return null;
  }
}

export function Visits() {
  return <Analytics beforeSend={redact} />;
}
