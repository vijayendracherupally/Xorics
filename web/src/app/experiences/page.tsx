import { publicWriteups } from '@/lib/writeups-public';
import { ExperiencesView } from './view';

/**
 * The shelf, drawn by the server (19 September), so its HTML carries every
 * card and every link to a write-up - the way a search engine finds them.
 * The screen itself is view.tsx, unchanged in what it does.
 */

// Re-read at most every five minutes; a new write-up reaches the HTML within that.
export const revalidate = 300;

export default async function ExperiencesPage() {
  return <ExperiencesView initial={await publicWriteups(300)} />;
}
