/**
 * Reading the twenty seconds after a room.
 *
 * A second route rather than a flag on `/api/read`, because it is a different
 * question with a different answer shape and a different set of things it is
 * allowed to say. Everything it shares with the intake read - the key order,
 * the resting, the humility filter, the silence about which vendor answered -
 * lives once in `src/lib/reader.ts`. This file only carries messages.
 *
 * WHAT IS SENT, AND WHAT IS NOT. The twenty seconds goes, and so does what they
 * said at intake, because reading the second without the first produces notes
 * about a conversation with no subject. The lines already on their record go
 * too - text only, no dates, no counts, no sources - and that is the one piece
 * of somebody's history this product ever sends anywhere. It is sent for a
 * concrete reason: without it the same observation comes back in fresh words
 * every session, never matches, and the record never learns that anything is a
 * pattern. NOTHING SAID INSIDE THE ROOM IS SENT, because nothing said inside a
 * room is ever heard by us at all - those calls are peer to peer.
 */

import { debriefIt, providers } from '@/lib/reader';
import { ENOUGH_WORDS } from '@/lib/debrief';
import { wordCount } from '@/lib/reading';
import { admit } from '@/lib/gate';

/**
 * What they said after the room, as long as they like. "Twenty seconds" was
 * only ever the idea, never a limit (his words, 18 September): this used to
 * be 6,000 characters, so anything past about seven minutes of talking was
 * cut off the reading without a word. It now bounds one request the same as
 * the doubt itself.
 */
const TOO_LONG = 12_000;

/** Their intake sentence, which can be as long as they like. */
const DOUBT_TOO_LONG = 12_000;

/**
 * `?check=1` runs one real debrief through every configured key and dumps what
 * came back, raw. Same reason as `/api/read`: this machine's shell has no
 * outbound internet and the dev server does, so a third-party API is diagnosed
 * by asking the running app.
 */
export async function GET(request: Request) {
  const all = providers();
  if (!new URL(request.url).searchParams.has('check')) {
    return Response.json({ available: all.length > 0, keys: all.length });
  }
  const no = await admit(request, 'debrief');
  if (no) return no;

  const began = Date.now();
  const result = await debriefIt({
    doubt:
      'I am doing coin change and I wrote a recursion that works but it times out, and honestly I do not get why the memo version is even correct',
    said: 'yeah it clicked when they said dp of seven just means the answer for seven, I had been thinking about it as steps instead of answers the whole time',
    minutes: 31,
    held: ['reads like an explanation gap rather than a coding one'],
    refused: [],
  });

  return Response.json({ keys: all.length, ms: Date.now() - began, ...result });
}

export async function POST(request: Request) {
  const no = await admit(request, 'debrief');
  if (no) return no;

  let doubt = '';
  let said = '';
  let minutes = 0;
  let held: string[] = [];
  let refused: string[] = [];

  try {
    const body = (await request.json()) as Record<string, unknown>;
    doubt = typeof body.doubt === 'string' ? body.doubt.slice(0, DOUBT_TOO_LONG) : '';
    said = typeof body.said === 'string' ? body.said.slice(0, TOO_LONG) : '';
    minutes = typeof body.minutes === 'number' && body.minutes > 0 ? Math.round(body.minutes) : 0;
    held = Array.isArray(body.held)
      ? body.held.filter((h): h is string => typeof h === 'string').slice(0, 12)
      : [];
    refused = Array.isArray(body.refused)
      ? body.refused.filter((r): r is string => typeof r === 'string').slice(0, 8)
      : [];
  } catch {
    return Response.json({ notices: [], step: null, aboutThem: [], source: 'none' }, { status: 400 });
  }

  // Below this there is nothing to read. Saying so is better than reaching, and
  // this is the screen where reaching would be most expensive: it writes to the
  // only durable thing in the product.
  if (wordCount(said) < ENOUGH_WORDS) {
    return Response.json({ notices: [], step: null, aboutThem: [], source: 'none' });
  }

  const result = await debriefIt({ doubt, said, minutes, held, refused });

  // Which vendor answered, and what the ones before it said, stay on this side.
  // `aboutThem` goes back to the person who said it, never onward from here -
  // this route does not know who the other person is and must not: handing it
  // straight on would make us the thing carrying opinions between strangers.
  // The browser shows it to them first and they decide whether it goes.
  return Response.json({
    notices: result.notices,
    step: result.step,
    aboutThem: result.aboutThem,
    source: result.reader.kind === 'model' ? 'model' : 'none',
  });
}
