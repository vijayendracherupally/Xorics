---
name: every-screen-front-page-standard
description: "24 Sep feedback: every screen must carry the front page's craft (panels, eyebrows, hover, motion) - he judges from a product-demo recording; loose caps on black read as unfinished"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 0cde59d4-6ee8-444f-9ce0-446eda2e773b
  modified: 2026-09-24T04:15:40.482Z
---

24 Sep 2026, recording a product demo for accelerators, his words: only the
front page felt professional - "put in that amount of creativity... to every
feature", "quality animation like hover when you touch those... minor details
that I shouldn't be explaining", and "think in many aspects... which can go
wrong". He named /hello, /speak's mic vs margin ("basic UI manners"), the
room, the debrief, /understood, You, write-ups.

**Why:** a demo video shows every screen; one polished page next to screens of
floating mono caps and hairline columns reads as an unfinished product, and he
is proud of the depth built.

**How to apply:** build every screen from the shared vocabulary in
globals.css "one standard, every screen" + `components/ui.tsx` (ScreenHead,
Panel, Steps, Stage for speaking): eyebrow over a heading, side content in
panels with a header row, designed empty states (never "nothing yet" in dim
caps), hover on everything pressable, one easing curve. Show debug/dev output
(diagnostics, raw states) only behind a press. Check 1440x900 and 390px after.
Related: [[honest-room-minimalism]] (still cut words, do not enlarge them),
[[landing-professional-findable]], [[playful-and-teaching]].
