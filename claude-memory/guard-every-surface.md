---
name: guard-every-surface
description: "14 Sep 2026 feedback - he was disappointed I had not found that public write-ups were unscreened; dig for user-safety gaps proactively, on every surface where one person's words reach another, at both ends"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 93addcb5-228e-4cb2-ba6a-1b4c66351777
  modified: 2026-09-14T18:40:06.304Z
---

On 14 Sep he asked for abuse detection on write-ups (public, anyone reads, anyone
writes) and said it was "disappointing" that he had to point it out: "these are
our very minute and small test cases... you haven't even discovered it yet...
dig through these type of cases and correct them. So keep exploring and building."

**Why:** the product's promise is care for the user; an unscreened public page,
or a stranger's hand-made client sending raw text into somebody's room, is the
product "giving up our user". He expects me to find these before he does.

**How to apply:** whenever a feature lets one person's words, links or contact
details reach another person, check ALL of: the writer's browser (screen, show
the word), the table (a floor a hand-made request cannot skip, proven equal to
the TS on PGlite), the receiving browser (the far end is untrusted - `fitToShow`),
and a way for people to report plus a way for us to judge. Public > stranger >
kept person in strictness. Also sweep for phone numbers / handles / scam links,
not only swear words. Built for write-ups, doubts, room notes, kept threads and
the partner's read on 14 Sep - see [[honest-room-build-state]], CLAUDE.md "14
September". Apply the same checklist to anything new.

**Also check who can READ the table, not only what goes in** (found 14 Sep late,
from his Supabase advisor export): `writeups_public` hid the author, but the
`writeups` table under it had "anyone may read" plus Supabase's default grants,
so the public key read `author` directly - and the room URL hands your partner
your id. Supabase grants every table to anon/authenticated; a view is not a
privacy boundary unless the base table's column grants are too. Probe live with
`select=<column>&limit=0` (answers readable-or-not, returns no rows).
