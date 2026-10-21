/**
 * Reading somebody.
 *
 * `src/lib/reading.ts` was always a placeholder: eleven problem names, about
 * thirty trigger words, and eight sentences it could ever say back to you. It
 * was honest about being a heuristic but it could not possibly be listening,
 * because there were eight possible answers. This route is the thing it was
 * written to be replaced by, and the shape of what comes out is deliberately
 * identical so that nothing downstream had to change.
 *
 * All the thinking is in `src/lib/reader.ts` - the prompt, the shape, and the
 * filter that drops anything phrased as a verdict about a person no matter
 * which company's model wrote it. This file only carries messages.
 *
 * The credential never leaves the server. With no key at all, the old word list
 * answers and every screen says so, in vermilion, along with the reason.
 */

import { cleanRead, providers, readIt, READING } from '@/lib/reader';
import { wordCount } from '@/lib/reading';
import { admit } from '@/lib/gate';

/** Under this there is nothing to read, and pretending otherwise costs trust. */
const TOO_SHORT = 4;

/** The transcript of one doubt. Anything longer is not a doubt. */
const TOO_LONG = 12_000;

/**
 * `?check=1` makes one real call and reports exactly what came back, raw.
 *
 * This exists because none of it can be tested from a terminal on this machine:
 * the shell has no outbound internet and the dev server does, so a third-party
 * API is diagnosed by asking the running app and reading the answer. It is also
 * the difference between "the model is not working" and knowing whether the key
 * is wrong, the model name is wrong, or the free tier is out of requests.
 */
export async function GET(request: Request) {
  const all = providers();
  if (!new URL(request.url).searchParams.has('check')) {
    return Response.json({ available: all.length > 0, keys: all.length });
  }
  // The check calls every key for real, so it costs what a read costs.
  const no = await admit(request, 'read');
  if (no) return no;

  // Two doubts in one breath, on purpose - the case he reported the reading
  // could not handle. A healthy key comes back with two asks.
  const sample =
    'I am doing coin change and I wrote a recursion that works but it times out, and honestly I do not get why the memo version is even correct. And the other thing is on grids I never know when to use BFS and when DFS';

  // Every configured key, one real call each, so a session that has run out of
  // one of them shows exactly which and why - and what the next one in line
  // does instead.
  const results = [];
  for (const which of all) {
    const began = Date.now();
    try {
      const raw = await which.ask(sample, READING, AbortSignal.timeout(30_000));
      results.push({
        by: which.by,
        ok: true,
        ms: Date.now() - began,
        raw,
        ...cleanRead(raw, sample),
      });
    } catch (error) {
      results.push({
        by: which.by,
        ok: false,
        ms: Date.now() - began,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return Response.json({ keys: all.length, results });
}

export async function POST(request: Request) {
  const no = await admit(request, 'read');
  if (no) return no;

  let transcript = '';
  let refused: string[] = [];
  let preview = false;

  try {
    const body = (await request.json()) as { transcript?: unknown; refused?: unknown; preview?: unknown };
    // A margin preview while they are still talking: answered by whatever is
    // free right now, or by the word list - never queued in front of somebody
    // who has pressed Read it back (21 Oct).
    preview = body.preview === true;
    transcript = typeof body.transcript === 'string' ? body.transcript.slice(0, TOO_LONG) : '';
    refused = Array.isArray(body.refused)
      ? body.refused.filter((r): r is string => typeof r === 'string').slice(0, 12)
      : [];
  } catch {
    return Response.json({ notices: [], source: 'words' }, { status: 400 });
  }

  if (wordCount(transcript) < TOO_SHORT) {
    return Response.json({ notices: [], source: 'words' });
  }

  const reading = await readIt(transcript, refused, preview);

  // Only what the screen needs. Which vendor answered, and what the ones before
  // it said, stay on this side - they are plumbing, they change between reads,
  // and they are nobody's business but ours. `file` is how the doubt is filed
  // for the engine: it goes back with the post and is never rendered.
  return Response.json({
    notices: reading.notices,
    asks: reading.asks,
    // The problem restated for their partner. They see it first and fix it.
    brief: reading.brief,
    file: reading.file,
    // What it builds on. Shown to them only when it looks like the real wall.
    leans: reading.leans,
    source: reading.reader.kind,
  });
}
