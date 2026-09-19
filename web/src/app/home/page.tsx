import type { Metadata } from 'next';
import { HomeView } from './view';

/**
 * Home, at its own address since 19 September - `/` is the front page for
 * everybody. The screen is view.tsx; this file exists for its title, and to
 * keep a signed-in page out of search results.
 */
export const metadata: Metadata = {
  title: 'Home — Xorics',
  robots: { index: false, follow: false },
};

export default function HomePage() {
  return <HomeView />;
}
