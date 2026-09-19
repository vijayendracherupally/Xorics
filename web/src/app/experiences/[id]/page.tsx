import { cache } from 'react';
import type { Metadata } from 'next';
import { shareOf } from '@/lib/writeup';
import { publicWriteup } from '@/lib/writeups-public';
import { WriteupView } from './view';

/**
 * One write-up, drawn by the server (19 September).
 *
 * The page used to be a client component that asked Supabase from the browser,
 * so its HTML was an empty <main> and every write-up shared one title. This
 * reads the write-up from the public view first, gives it its own title and
 * description (`shareOf` - the company and role, unchecked, never the package),
 * and hands it to the same screen as before (view.tsx), which still loads the
 * browser's shelf and the report control.
 *
 * What a search engine is told: a write-up anybody may read is indexed under
 * its own address; one that is not in the public view (hidden after reports,
 * deleted, never existed) or not fit to show is `noindex`; and when we could
 * not ask at all, nothing is claimed either way - the page falls back to the
 * browser's own read, exactly as it worked before.
 */

// A write-up changes rarely. Five minutes also bounds how long one that has
// been taken down (three reports, or /stats) can still be served from cache.
export const revalidate = 300;

// None is drawn at build time: each is drawn on its first visit and kept for
// `revalidate` seconds (ISR for paths at runtime needs this empty list).
export function generateStaticParams() {
  return [];
}

/**
 * The site's own preview picture (app/opengraph-image.tsx). A page that sets
 * its own `openGraph` replaces the inherited one whole, picture included, so
 * a write-up pasted into WhatsApp would arrive with none.
 */
const PICTURE = { url: '/opengraph-image', width: 1200, height: 630, alt: 'Xorics' };

/** One read for the metadata and the page together. */
const load = cache((id: string) => publicWriteup(id, 300));

export async function generateMetadata({ params }: PageProps<'/experiences/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const found = await load(id);
  if (found.state === 'unreached') return {};
  if (found.state === 'gone') {
    return { title: 'Write-up — Xorics', robots: { index: false, follow: true } };
  }
  const { title, description } = shareOf(found.writeup);
  const url = `/experiences/${found.writeup.id}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: 'article',
      siteName: 'Xorics',
      images: [PICTURE],
      ...(found.writeup.postedAt ? { publishedTime: new Date(found.writeup.postedAt).toISOString() } : {}),
    },
    twitter: { card: 'summary_large_image', title, description, images: [PICTURE] },
  };
}

export default async function ExperiencePage({ params }: PageProps<'/experiences/[id]'>) {
  const { id } = await params;
  const found = await load(id);
  return (
    <WriteupView
      id={id}
      initial={found.state === 'found' ? found.writeup : null}
      gone={found.state === 'gone'}
    />
  );
}
