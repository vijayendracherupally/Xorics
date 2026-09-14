---
name: design-direction-black-and-paper
description: "The confirmed visual direction — black while you speak, paper when the system does"
metadata: 
  node_type: memory
  type: project
  originSessionId: 38e839af-d709-4e28-861e-bf8dcca56e4c
  modified: 2026-09-09T10:08:04.654Z
---

Approved 7 September 2026, after two rejected directions. Vijayendra:
*"I really like the overall design... this could be an absolute identity of our
platform."*

**The idea.** The product is a conversation, so the interface is one column of
speech and the system speaks in it too. **Black ground while the user talks.
The whole screen turns to paper when the system says something.** That is the
entire rhythm and it is sayable in one sentence. Never use a paper surface for
a panel that is merely decorative — it means "the system is speaking".

**The waveform is dead.** The words are the meter: what the person said appears
at full size and the system dims what it discarded and holds what it took, live.
Watching your own sentence get distilled is the thing that says "listening", not
"recording". The margin carries only what was *inferred* and never said.

**Type: four sizes, nothing between.** Display / statement / read (21px) /
label (12px mono). The mistake that made an earlier set feel ordinary was
drifting to fifteen sizes. And the mistake he caught after that: there was no
reading size at all, so sentences got crammed into 10px labels. **Nothing below
12px anywhere, nothing meant to be read below 15px.**

Bricolage Grotesque + JetBrains Mono. Vermilion `#FF4A1C` on near-black
`#0B0B0C`, paper `#EFEBE3`. Hard 1px rules, no cards, no rounded corners.
All tokens live in `web/src/app/globals.css`, with the reasoning in comments.

**Nav frame on every screen:** top-left where you are, top-right what is true
right now, bottom an action bar on the inverted ground.

**Animation only where it carries meaning** — words settling as they are heard,
the turn from black to paper, confidence visibly decaying. He asked for these
specifically: *"quality animations... a great psychological impact."*

**9 September 2026: he said it still had no professional touch, and the cause
was measurable.** The build had **no interaction layer at all** — 61 buttons and
not one hover state, no `:focus-visible` anywhere, browser-default blue on text
selection. Every artboard carries `a:hover` in `#FF7A52` (37 uses) and that
colour did not exist anywhere in the code. A screen whose primary action does
not answer a cursor reads as a mockup however carefully the type is set, and no
amount of copy or layout work fixes that feeling.

**How to look for this class of gap:** compare the artboards' CSS against
`globals.css`, not the artboards' pixels against the screens. The layout had
been copied faithfully and the *behaviour* had been dropped silently, because
behaviour is the part a static artboard cannot show you.

It is built now, in one block in `globals.css`, using `filter` and `transform` —
the screens set background and colour inline, so a stylesheet rule for either
loses to every call site.

Supersedes [[design-direction-rejected-generic-dark]].
