import type { Metadata } from 'next';

// The page is a client component, so its title lives here.
export const metadata: Metadata = {
  title: 'Write-ups — Xorics',
  description: 'What they actually asked: interview rounds, written up by the people who sat them. Unchecked, and every one says so.',
};

export default function ExperiencesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
