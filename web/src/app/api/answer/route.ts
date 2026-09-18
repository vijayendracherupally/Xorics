/**
 * A worked answer, or what to learn first, for a doubt a room did not solve.
 * See `lib/answer.ts` and `lib/follow.ts` (18 September).
 *
 * The same machinery as every other reading - the key order, the resting, the
 * silence about which vendor answered - lives once in `src/lib/reader.ts`.
 *
 * WHAT IS SENT: their doubt, and what they said after the room when there is
 * any. No account, no record, no username.
 *
 * COUNTED AS A READ. It wants a signed-in person like every model route and
 * spends from the same daily `read` allowance (150 a person), so it needed no
 * new kind in the database and no SQL file to run. One ladder or one check is
 * one read.
 *
 * WITH NO KEY there is nothing to show - no word list can write an answer - so
 * the GET says so and the screens do not offer it at all.
 */

import { answerIt, firstIt, providers } from '@/lib/reader';
import { admit } from '@/lib/gate';

/** Their doubt can be as long as they like; this bounds one request. */
const TOO_LONG = 12_000;

/** Below this there is no doubt to answer. */
const TOO_SHORT = 12;

type Kind = 'ladder' | 'first';

export async function GET(request: Request) {
  const all = providers();
  if (!new URL(request.url).searchParams.has('check')) {
    return Response.json({ available: all.length > 0 });
  }
  const no = await admit(request, 'read');
  if (no) return no;

  const began = Date.now();
  const doubt =
    'so its the longest substring without repeating characters, I did the two loops and it gives TLE, someone told me sliding window but I dont get when the left side moves, like do I move it one by one or jump';
  const [ladder, first] = await Promise.all([answerIt({ doubt }), firstIt({ doubt })]);
  return Response.json({ keys: all.length, ms: Date.now() - began, ladder, first });
}

export async function POST(request: Request) {
  const no = await admit(request, 'read');
  if (no) return no;

  let kind: Kind = 'ladder';
  let doubt = '';
  let after = '';
  let named: string[] = [];
  try {
    const body = (await request.json()) as { kind?: unknown; doubt?: unknown; after?: unknown; named?: unknown };
    kind = body.kind === 'first' ? 'first' : 'ladder';
    doubt = typeof body.doubt === 'string' ? body.doubt.slice(0, TOO_LONG) : '';
    after = typeof body.after === 'string' ? body.after.slice(0, TOO_LONG) : '';
    // What the read-back already said it builds on, so this names the same.
    named = Array.isArray(body.named)
      ? body.named.filter((n): n is string => typeof n === 'string').map((n) => n.slice(0, 48)).slice(0, 3)
      : [];
  } catch {
    return Response.json({ error: 'unreadable' }, { status: 400 });
  }

  if (doubt.trim().length < TOO_SHORT) return Response.json({ source: 'none' });

  // Which vendor answered stays here, as everywhere else.
  if (kind === 'first') {
    const { first, reader } = await firstIt({ doubt, after, named });
    return Response.json({ first, source: reader.kind === 'model' ? 'model' : 'none' });
  }
  const { ladder, reader } = await answerIt({ doubt, after });
  return Response.json({ ladder, source: reader.kind === 'model' ? 'model' : 'none' });
}
