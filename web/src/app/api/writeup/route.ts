/**
 * Pulling the shape of an interview out of somebody talking about it.
 *
 * The same machinery as every other reading in this product - the key order,
 * the resting, the silence about which vendor answered - all of which lives
 * once in `src/lib/reader.ts`. This file only carries messages.
 *
 * WHAT IS SENT: what they said about an interview they sat, and nothing else.
 * No account, no record, no username. A write-up is the one public thing in the
 * product and this route does not know or care who is writing it.
 *
 * WITH NO KEY the structure simply does not form, and the screen says so and
 * offers the fields directly. That is a worse experience and an honest one -
 * unlike the intake, there is no word list that could stand in here, because
 * pulling four rounds out of five minutes of speech is not something a
 * heuristic can pretend to do.
 */

import { providers, writeItUp } from '@/lib/reader';
import { admit } from '@/lib/gate';

/** Five minutes of somebody talking about an interview, with room to spare. */
const TOO_LONG = 20_000;

/** Below this there is not enough said for a shape to form. */
const TOO_SHORT = 20;

export async function GET(request: Request) {
  const all = providers();
  if (!new URL(request.url).searchParams.has('check')) {
    return Response.json({ available: all.length > 0, keys: all.length });
  }
  const no = await admit(request, 'writeup');
  if (no) return no;

  const began = Date.now();
  const said =
    'so this was Hyland, they came to campus in August, four rounds in one day, the first one was online with two questions and honestly the second question was a graph problem pretending to be a grid which I did not spot for twenty minutes. second round was technical, he made me say the whole approach out loud before writing a line and cut me off twice to ask why. then a short system design one about notifications, and HR at the end. I got the offer, fourteen LPA, SDE. honestly the thing I would tell anybody is practise saying the approach before you type it.';

  const result = await writeItUp(said);
  return Response.json({ keys: all.length, ms: Date.now() - began, ...result });
}

export async function POST(request: Request) {
  // Posting one needs an account anyway; so, since 14 September, does having
  // one read. The route still never learns WHO - only that somebody is signed in.
  const no = await admit(request, 'writeup');
  if (no) return no;

  let said = '';
  try {
    const body = (await request.json()) as { said?: unknown };
    said = typeof body.said === 'string' ? body.said.slice(0, TOO_LONG) : '';
  } catch {
    return Response.json({ error: 'unreadable' }, { status: 400 });
  }

  if (said.trim().length < TOO_SHORT) {
    return Response.json({ source: 'none' });
  }

  const result = await writeItUp(said);

  // Which vendor answered stays here, as everywhere else.
  const { reader, ...shape } = result;
  return Response.json({ ...shape, source: reader.kind === 'model' ? 'model' : 'none' });
}
