/** Their conversations are theirs: a title for the tab, and never in a search index. */
export const metadata = {
  title: 'Your conversations — Xorics',
  robots: { index: false, follow: false },
};

export default function TalksLayout({ children }: { children: React.ReactNode }) {
  return children;
}
