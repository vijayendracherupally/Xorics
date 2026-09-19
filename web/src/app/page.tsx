import type { Metadata } from 'next';
import HomePage from './home-page';

/**
 * `/` - the landing signed out, Home signed in (all of it in home-page.tsx).
 *
 * This file exists only so the front door can carry its own title and
 * canonical address, which a client page cannot export (19 September: Google
 * had never shown xorics.com, and every tab's title was one word).
 */
export const metadata: Metadata = {
  title: { absolute: 'Xorics — Talk your coding doubt through, live' },
  alternates: { canonical: '/' },
};

export default function Page() {
  return <HomePage />;
}
