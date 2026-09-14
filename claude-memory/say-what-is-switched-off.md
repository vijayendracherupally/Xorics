---
name: say-what-is-switched-off
description: "14 Sep feedback - never report a feature as \"live\" when a load-bearing half of it cannot run (missing key, input never collected); he lost confidence over the rating seed"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 93addcb5-228e-4cb2-ba6a-1b4c66351777
  modified: 2026-09-14T13:03:55.136Z
---

On 14 Sep night he found that the hidden rating has no real starting point:
/hello never asks strengths directly (the model only infers level/strong/weak
from "where you are with it so far"), and production has NO model key, so on
xorics.com nobody is seeded, no doubt is filed, and the rating never moves.
I had reported "the matching engine is live". The caveat existed only deep in
CLAUDE.md. His reaction: "the most fundamental basic mistake... I just lost the
entire confidence".

**Why:** a feature whose core can't run is not live, and burying that in notes
reads to him as having not thought about it at all.

**How to apply:** when reporting anything as done or live, say in the first
lines what is OFF and why (no key, input never asked, table not run). For any
model-backed or number-backed feature, check: where does its input actually
come from, and does it work with no key? Prefer a pure fallback so the core
works keyless. See [[honest-room-build-state]], [[matching-hidden-rating]].
