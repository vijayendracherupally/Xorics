---
name: honest-room-project
description: "What the Honest Room platform is, why it exists, and the thesis behind it"
metadata: 
  node_type: memory
  type: project
  originSessionId: 5fe69f2c-4f48-449c-b92e-94141f4264fa
  modified: 2026-09-05T13:20:11.838Z
---

Building an anonymous live peer-matching platform for Indian students preparing
for DSA / coding interviews. Working name "The Honest Room" — a placeholder the
user has not yet replaced. Started 5 September 2026.

The thesis, arrived at by interrogating the user's own behaviour rather than
assumption: **when they get stuck they ask an AI, not a person.** So
doubt-solving is a dead business — ChatGPT already won it. What AI cannot do is
notice you stopped showing up, or let you hear how someone at your exact level
actually thinks. The positioning that came out of that: *the one thing in your
prep that doesn't lie to you.* Everything else (LeetCode green squares, streaks,
tutorials) makes you feel productive; this is meant to tell the truth.

The user is a student in this exact cohort, so they are their own first user.

Brand rules that fall out of the thesis and should be treated as constraints,
not preferences:
- No streaks, leaderboards, profiles, followers, feeds, or badges — all of it is
  status machinery and the user rejected it explicitly ("this is not another
  social platform").
- Reality checks are brutal about **numbers**, never about the person's worth.
  "You did 4, the median is 11" — never "you're in the bottom 20%".
- Never assert something the system hasn't established yet. Being confidently
  wrong is itself a lie, and it breaks the only promise the product has.
- Nothing is recorded. Calls are peer-to-peer so there is nothing to store.

See [[honest-room-build-state]], [[matching-is-not-tags]],
[[design-direction-rejected-generic-dark]].
