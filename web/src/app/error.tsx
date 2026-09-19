'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Mark } from '@/components/Mark';

/**
 * Something on a screen threw.
 *
 * Until 14 September this was the framework's default, which on a production
 * build is a white page saying an application error occurred - on a black
 * product, with no name and no way back. Ours to own, in the words the
 * product already uses when a failure is ours ("that one is on us"), with the
 * two things somebody can actually do about it.
 */
export default function Broken({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col justify-between gap-16">
      <div className="px-5 pt-16 md:px-16 md:pt-24" style={{ color: 'var(--on-ink)' }}>
        <Mark size={56} motion="meet" />
        <h1 className="t-display mt-10 max-w-[16ch]">Something broke on our side.</h1>
        <p className="t-label mt-6" style={{ color: 'var(--on-ink-faint)' }}>
          THAT ONE IS ON US.
        </p>
      </div>
      <div className="action-bar">
        <Link href="/home" className="btn btn-secondary">
          Go home
        </Link>
        <button type="button" onClick={() => retry()} className="btn btn-primary act-accent">
          Try again
        </button>
      </div>
    </main>
  );
}
