import type { MetadataRoute } from 'next';
import { publicWriteups } from '@/lib/writeups-public';

/**
 * The pages a stranger can read. `/about` is the same page as `/` signed out
 * (it names `/` as its canonical), and everything else asks you to sign in.
 *
 * Plus every write-up anybody may read (19 September) - the same public view
 * and the same `publishable` floor the shelf uses, so nothing hidden or held
 * back is ever handed to a search engine. If the shelf cannot be read, the
 * fixed pages still go out: a sitemap missing the write-ups for an hour is
 * better than no sitemap.
 */

// Re-read the shelf at most once an hour.
export const revalidate = 3600;

const SITE = 'https://xorics.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE}/experiences`, changeFrequency: 'daily', priority: 0.6 },
    { url: `${SITE}/privacy`, changeFrequency: 'monthly', priority: 0.3 },
  ];
  try {
    const shelf = (await publicWriteups(3600)) ?? [];
    return [
      ...fixed,
      ...shelf.map((w) => ({
        url: `${SITE}/experiences/${w.id}`,
        ...(w.postedAt ? { lastModified: new Date(w.postedAt) } : {}),
        changeFrequency: 'monthly' as const,
        priority: 0.5,
      })),
    ];
  } catch {
    return fixed;
  }
}
