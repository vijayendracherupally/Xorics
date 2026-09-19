import type { Metadata } from 'next';

// The page is a client component, so its title lives here.
export const metadata: Metadata = {
  title: 'Write-ups — Xorics',
  description: 'What companies actually asked, told by the people who sat the rounds. Unchecked, and every one says so.',
};

export default function ExperiencesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
