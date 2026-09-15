---
name: safety-gaps-strangers
description: "15 Sep 2026 - the holes in letting two strangers meet, and his rule: checked phone + email + 18+ before anybody meets anybody. BUILT and DEPLOYED 15 Sep 16:17 (dpl_E4WPvhHs…); checks.sql RUN + probed (switch OFF); Twilio upgrade pending"
metadata: 
  node_type: memory
  type: project
  originSessionId: dfe24ba3-139a-4326-bfe8-83e0f75f935a
  modified: 2026-09-15T10:49:19.933Z
---

He asked (15 Sep): "we are just letting two people meet without knowing who
they are - that's the greatest risk ever". Holes found in the code: a new
account took seconds so suspensions meant nothing; the care rule steered every
throwaway to the steadiest users; the partner's screen share played at once;
no 18+ anywhere; no way to silence the other person.

**His rule, same day:** "basic username and password is allowed for writing
write-ups and exploring the platform, but for matching up and speaking with
other people we gotta definitely verify mobile number and email ID". He also
approved the four small builds (hide screen, 18+, silence, care only for
checked people).

**Built 15 Sep** (details in CLAUDE.md "15 September"): `supabase/checks.sql`
behind `meeting_rules.checks_required` (arrives OFF), `lib/contact.ts`,
`lib/checks.ts`, `/verify`, gates in Waiting/lobby/understood/room/Home/You,
their screen hidden until pressed, SILENCE THEM, 18+ tick, /privacy rewritten.
Deleting while suspended/watched keeps sha256 fingerprints of number + inbox.
The care rule needed no change (nobody unchecked is matched once on).

**Still open:** Realtime channels are public - a hand-made client with a room
id can join the signalling. Fix = Realtime Authorization (private channels),
not done. Real SMS/email never tested (no providers yet).

**How to apply:** don't call it live until he has run checks.sql, set up the
text-message provider (Twilio Verify in Supabase) and the email key (Resend in
Vault), done /verify himself and flipped the switch - see
[[say-what-is-switched-off]]. Probe after: `checks_on` must answer, `can_meet`
must refuse anon. See [[guard-every-surface]], [[the-chatgpt-question]].
