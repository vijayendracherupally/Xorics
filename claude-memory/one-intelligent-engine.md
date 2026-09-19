---
name: one-intelligent-engine
description: "19 Sep, his core principle restated: one intelligent AI engine knows each person and decides everything (when to check in, who to meet, what next); 'skill assessment' is only an investor word for knowing the user"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 49481557-69ca-43bc-b9ae-f545452fca85
  modified: 2026-09-19T04:29:23.259Z
---

His words, 19 Sep 2026, after I turned his "skill assessment" into a fixed rule
("after a few doubts, or when you mark one solved"): skill assessment "is just
a technical word"; internally we want to KNOW THE USER - how they think, how far
they've come, how well they explain a problem or their thinking. It's for us
(matching, next steps) AND for them: keep them attached and coming back, and
show care ("we really understand you"). WHEN a spoken check happens - after 2
doubts, 3, or 10 - is for the AI engine to decide, not a hard-coded count.
"That's the core of it... we gotta have that one intelligent system in order to
handle everything." He has said this many times ([[adapt-to-the-user]],
[[rating-from-a-story]] "use AI like hell").

**Why:** the product's whole differentiation is understanding people; fixed
thresholds are the product being dumb about the one thing it claims to be smart
at.

**How to apply:** don't design person-facing timing or judgement as fixed
numbers (like `PATTERN_TIMES = 3` in assessment.ts); let the model decide from
the person's whole history, with code holding only the guardrails (the humility
filter, no nagging, "not now" always works, a no-key fallback). Never call it a
test or a score in product copy. Deck slide 7 says it this way ("We learn how
you think. You feel understood."). BUILT + DEPLOYED 19 Sep 10:04 IST, dpl_3oR3ScpT… ("we'll build
that"): lib/checkin.ts + use-checkin.ts, pickIt/wrapIt, Home PICKED FOR YOU
card, /assessment?picked=, an ending that teaches - verified on the real models
in dev. Needs the model key in production to run at all; details in CLAUDE.md
"19 September". See [[pitch-deck-rules]], [[launch-focus-pmf]],
[[playful-and-teaching]].
