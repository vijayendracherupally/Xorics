---
name: matching-hidden-rating
description: "12 Sep 2026 matching direction he agreed - hidden Glicko-style ratings (never shown), person-vs-problem, gates+levels+score, low engagement gets MORE care; abuse is a separate strict track. Still under discussion, nothing built."
metadata: 
  node_type: memory
  type: project
  originSessionId: 14dc5f85-bf3e-4ac7-847b-3e6dbef9467e
  modified: 2026-09-13T17:40:48.923Z
---

Discussed 12 September 2026, after a measurement showed today's matcher
(`carried()` in `web/src/lib/matching.ts`) pairs unrelated doubts on the
"stuck" words (stuck / why / don't know are `key` in `reading.ts` WALLS):
graphs + DP matched instantly on four such words; coin change + house robber
did not match at all. The file header still says "two people stuck on the exact
same problem" - the sameness he rejected in [[matching-is-not-tags]].

**His thesis (his words, paraphrased):** we never promise the right match or a
solved doubt; we promise *talk*. You figure it out yourself, meet a better
person, or end up explaining and solving someone else's doubt. Learning is not a
straight curve.

**Agreed direction (he chose each):**
- **Hidden ratings, like chess.com, never shown to anyone** - "the user doesn't
  even know what is happening". Glicko-2 style: uncertainty high for new users,
  shrinks with rooms, grows back with absence.
- **Person vs problem, not person vs person** (my proposal, not objected to):
  level PER AREA rated against problem difficulty (stuck = lost to it, solved =
  beat it); plus an ENGAGEMENT number (turned up, partner's private "actually
  worked at it"); plus RECENT RUN (last ~3 rooms' "how it went").
- **Starting level read from `/hello`** by the model - no picker (he chose this
  over a chess-style one-tap).
- **Gates + levels + score** (he chose over strict cascade): L0 hard never
  (block, suspended, owes debrief, recent keep-no); L1 reciprocal (each stuck
  where the other is strong - "first priority", his words); L2 near peer ahead
  by a useful gap; L3 same area different wall; L4 same area same wall; L5 anyone
  reliable. Rank inside a level; waiting drops you down levels (today's ladder).
- **Streaks**: bad run -> safest partner; good run -> a stretch partner; new ->
  quality rooms.
- **Hidden ratings force a SERVER matchmaker** (a Supabase/Postgres function):
  presence is readable in dev tools, so secret numbers cannot travel in it. Also
  removes the per-browser clock-skew risk.

**His rule on low engagement (12 Sep, overrides my "order only" proposal):**
two different populations. Constantly reported / blocked / negative -> strict
action, a separate "big step" (safety track, not the rating). Low rating / low
engagement otherwise -> give them chances, focus MORE on them, match them BETTER,
"do everything to make them feel engaged". Low engagement is a reason for care,
never a penalty.

**Why:** the whole differentiation is understanding people; the number is only
ever ours, used to give each person a better next room.

**13 SEP 2026, NIGHT: HE SAID BUILD IT, AND DELEGATED EVERY DECISION** - "I'll
leave all the decisions to you... be smart... never forget that you always need
to care for the user... first let's start building our engine". Two rules he
added, verbatim in spirit:
- **A block or a report is an OPINION, never a verdict. WE judge**, like
  chess.com's fair-play team: dig the reported person's history, evaluate whether
  they are legit, then act. One person blocking somebody at random must not stop
  that somebody being matched with everyone else. Suspension is ours, temporary,
  and follows evidence (the no-show ladder is the model).
- **Owing feedback is reminded CONTINUOUSLY - "no feedback, no session" - but it
  is never a lasting mark**: not a penalty, not "never matched again". Read as:
  the gate lasts only until they answer; it never touches their hidden numbers.
  (Other reading - no gate at all, reminders only - was flagged to him.)

**How to apply:** BUILT 13 Sep night - `lib/engine.ts` + `lib/trust.ts` (spec,
pure), `supabase/engine.sql` (enforcement, NOT RUN yet), parity-tested by
`check-engine-sql.ts` on PGlite. Decisions taken and why are in CLAUDE.md's
"THE ENGINE" section. One of my own 13 Sep recommendations was revised while
building: "being helped never lowers you" became "asking can teach the number
downwards a little (placement is care), but a ROOM never counts against you".
Tell him that. See [[honest-room-build-state]].
Open tension I raised: reliable partners are scarce; if they always carry
newcomers and struggling users they become free tutors and leave - they need good
rooms too. See [[know-the-user]], [[humility-system-proposes]].
