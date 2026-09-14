import Link from 'next/link';
import { Mark } from '@/components/Mark';

/**
 * A link that goes nowhere.
 *
 * Until 14 September this was the framework's own page - a bare "404 | This
 * page could not be found" in somebody else's type, on the product whose
 * write-ups are shared as links and so are the first thing a stranger opens.
 * A mistyped write-up link was the one screen with no name on it at all.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col justify-between gap-16">
      <div className="px-5 pt-16 md:px-16 md:pt-24" style={{ color: 'var(--on-ink)' }}>
        <Mark size={56} motion="meet" />
        <h1 className="t-display mt-10 max-w-[16ch]">That page isn&rsquo;t here.</h1>
      </div>
      <div className="action-bar">
        <Link href="/experiences" className="btn btn-secondary">
          Read the write-ups
        </Link>
        <Link href="/" className="btn btn-primary act-accent">
          Go home
        </Link>
      </div>
    </main>
  );
}
