import { About } from '@/components/Landing';

export const metadata = {
  title: 'About — Xorics',
};

/**
 * What Xorics is, for anybody - the landing at its own address, so somebody
 * signed in can still reach it (19 September). See components/Landing.tsx.
 */
export default function AboutPage() {
  return <About />;
}
