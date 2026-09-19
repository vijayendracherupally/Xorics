import type { Metadata } from 'next';
import { FrontDoor } from '@/components/Landing';

/**
 * `/` - the front page, for everybody (19 September). Home is /home.
 *
 * A server file so the front door carries its own title and canonical
 * address, which a client page cannot export.
 */
export const metadata: Metadata = {
  title: { absolute: 'Xorics — Talk your coding doubt through, live' },
  alternates: { canonical: '/' },
};

export default function Page() {
  return <FrontDoor />;
}
