import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign in — Xorics',
  description: 'Start with a username. No real name, no camera, no college - and only you can see your conversations.',
  alternates: { canonical: '/signin' },
};

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
