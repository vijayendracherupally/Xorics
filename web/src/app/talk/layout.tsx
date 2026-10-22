import type { Metadata } from 'next';

/**
 * The voice partner (22 Oct), on a hidden address while he tries it out
 * loud: linked from nowhere, signed in only, kept out of search results.
 */
export const metadata: Metadata = {
  title: 'Talk it through — Xorics',
  robots: { index: false, follow: false },
};

export default function TalkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
