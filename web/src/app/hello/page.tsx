'use client';

/**
 * Before you meet someone: Xorics' three questions.
 *
 * This was a screen of four questions and a review, asked straight after an
 * account was made (12 September, rebuilt 24 September). On 27 October he
 * recalled the demo - the sign-up layers were "making user too hard" - so the
 * questions moved into Xorics' first conversation (live-talk.ts `helloText`)
 * and the answers are kept from it (intros.ts `introFromTalk`). The same
 * evening, testing it: "how can we let in a person to a room without...
 * asking those basic questions?... That's just an ugly bug". So posting a
 * doubt and going into a room send an untold person here first (`?next=`),
 * and the end of that conversation takes them straight back.
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icons';
import { ScreenHead } from '@/components/ui';
import { startTalk } from '@/lib/talk-entry';
import { useUser } from '@/lib/use-user';

export default function HelloPage() {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (!user) return <main className="min-h-dvh" />;

  const go = () => {
    // Read at the press: the address is settled by then.
    const next = new URLSearchParams(window.location.search).get('next');
    router.push(startTalk({ about: 'open', hello: true, then: next ?? undefined }));
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="mx-auto w-full max-w-[720px] flex-1 px-5 pt-10 md:px-0 md:pt-16">
        <ScreenHead
          eyebrow="BEFORE YOU MEET SOMEONE"
          title="Three quick questions first."
          sub="Xorics asks them out loud: college or work, what you’re learning, and a problem you got stuck on recently. It takes a minute, and it’s how we find you the right person."
        />
      </div>
      <footer className="action-bar">
        <button type="button" className="btn btn-secondary" onClick={() => router.push('/home')}>
          Not now
        </button>
        <button type="button" className="btn btn-primary act-accent" onClick={go}>
          Answer them now
          <Icon name="mic" size={18} />
        </button>
      </footer>
    </main>
  );
}
