---
name: honest-room-empty-state-rule
description: "Vijayendra's 9 Sep 2026 rule — a pending or failed state must never render as a finding about the person, and a gate must never be a wall"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 70cb1306-37c1-4d7f-ac7c-0389f65615b4
  modified: 2026-09-09T12:57:54.704Z
---

On 9 September 2026 Vijayendra listed five faults and called them "very tiny
bugs that you are missing... this is what makes it worst design". Two of the
five were the same mistake in two places, and it is a mistake worth naming.

**PENDING IS NOT A FINDING.** `/understood` said "We have not got the line yet"
— a statement about how legible somebody's problem is — whenever the read had
not come back. `useReading`'s `.catch()` swallowed failures and never set an
answer, so `settled` stayed false for ever: no timeout, no retry, and a dropped
request left the screen reading with no way out. Under four words it never
fetched at all and hung the same way.
Fixed: `failed` is now a state distinct from `settled`, there is a 30s deadline
via AbortController, one silent retry, and the screen says **"That one is on us"**
with a working *Read it again* rather than blaming the person's sentence.
Same fix applied to `useDebrief`, which had the identical swallow.

**A GATE MUST NOT BE A WALL.** `/lobby` refused to subscribe at all unless the
browser already had a sentence in `sessionStorage`, and rendered a full-screen
"There is nothing to post yet." So anybody who signed in and came to look
joined nothing — invisible to everyone, seeing an empty list — and since
sessionStorage dies with the tab, closing it and returning did the same. **It
also killed one of the two ways a room closes**: the person who comes to READ
other people's doubts is exactly the person who has not written one.
Fixed with a `watching` mode in `lobby.ts`: subscribe and read presence, never
`track`, and **never auto-match** — a watcher gets in only by choosing, which
keeps the door screen's consent model intact. Proved over the real network by
the new `server/check-watching.ts`.

**A DOUBT OUTLIVES THE TAB.** Asked what should happen, he said: it sits in the
lobby until the person marks it solved, or they found a room and got it sorted.
So `supabase/doubts.sql` + `src/lib/doubts.ts` persist it, `solved` / `sat` /
`withdrew` are recorded apart, and one open doubt per person is enforced by a
partial unique index. The table says what is OPEN, presence says who is HERE
NOW, and only a live room can be entered — rows for absent people show
`NOT HERE NOW` and are disabled, because a knock at an empty house is a dead
click. **`/speak` stopped saying "NOTHING IS KEPT"** the same day, because the
posted sentence now is kept; the claim had to go rather than quietly go false.
**doubts.sql WAS RUN on 9 Sep**, so a posted doubt now persists for real.

**THE CLASS RECURRED IN THREE MORE PLACES, found by sweeping for it on 9 Sep
rather than by anybody reporting it.** Same two mistakes every time - a pending
or failed state phrased as a fact, and a gate that had become a wall:

- **`/write-up`**: a failed extraction said "it fills in once you have said
  enough for a shape" and left the way on inert at "Say the company and at least
  one round". The way on is gated on `enough(shape)`, and the extraction is the
  only thing that ever produces a shape - so our dropped request told somebody
  who had just narrated their whole interview that they had not spoken, and left
  them unable to publish at all. **This is the distribution screen.**
- **`/assessment`**: a conclude that never came back rendered as "We watched,
  and we still do not know" - a real answer after ten minutes, a lie when the
  call died - and, with no deadline, as a breathing dot with no end.
- **`/experiences`**: a failed query rendered as "There is nothing in here yet.
  Somebody has to be first.", hiding whatever was actually in the table, on the
  one screen reachable without an account. The header printed `0 WRITE-UPS` for
  a count it could not read.

All three now: a 30s `AbortController` deadline, a `failed` state distinct from
empty, our own words for it ("That one is on us"), a working retry, and the way
on left open. The gate that must hold - publishing - holds where it belongs.

**Why: he asked repeatedly to be imagined as user, founder, engineer and product
designer at once.** Both bugs are invisible on the happy path and obvious the
first time a real person uses it on a real network with a slow model.

**How to apply:** before shipping any screen, ask what it renders while a
request is in flight, when the request fails, and when the person arrives
without the state a previous screen would have left. Never let any of those
three render as a claim about the person, and never let one replace the whole
screen. See [[humility-system-proposes]], [[honest-room-craft-debt]].
