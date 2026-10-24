---
name: one-way-in
description: "24 Oct feedback - every element must earn its place; one way in to each place, no screen repeats a tab; audit before he finds it (\"you really messed up the engineering\")"
metadata:
  node_type: memory
  type: feedback
  originSessionId: c1eae148-aea1-43b1-bda7-325543be4c5c
  modified: 2026-10-24T12:46:37.065Z
---

24 Oct 2026, night. He found Home's "Start talking" and the Talk tab opened
the same screen ("why are there two separate routes?"), the four starter
buttons all opened it too with only a different first line ("there should be a
thoughtful process behind it... you simply can't keep everything into the
platform"), and conversations had no place ("we just have to scroll"). His
words: "the design part went really good, but in the engineering you really
messed up... basic principles that I don't really have to say... be the first
person to recognize that. It might be anything... be like a proper engineer,
proper founder, proper user, proper student."

When counted, Home had 17 buttons and links, 9 of them a tab's own. He picked
Home · Rooms · Talk · Chats · You, and a Home holding only what is his right
now (CLAUDE.md "24 October, night").

**Why:** I kept adding entry points with each request, such as the doors, the
starters, the recent cards and the week, and never checked the whole map.
Each addition looked fine on its own, but together they made sprawl, and he
found it before I did.

**How to apply:**
- Before adding any button or section, ask two things. What does it open, and
  does the frame (tab, rail, logo) already open it from this screen? What job
  does it do for this person right now?
- One way in to each place. A screen may show live STATUS that links somewhere
  (e.g. "3 rooms open"), but never a second button for a tab's own action.
- A destination that a tab "owns" but cannot open is a bug. So is the same
  content drawn in two places.
- Before a deploy, run the link map: `grep -rnoE "href=|router.push"` across
  `src/app` and `src/components`, grouped by destination. Look for anything
  reachable 3+ ways from one screen.
- After any feature request, re-audit the whole flow it touches, not just
  that screen. Say what I found before he does.
- Related: [[think-from-every-seat]], [[people-stay-the-core]],
  [[big-tech-navigation]], [[no-ai-slop-look]].
