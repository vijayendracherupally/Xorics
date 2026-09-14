---
name: matching-is-not-tags
description: "The user rejected topic/level tag matching outright — match on thinking and failure mode, extracted from speech"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 5fe69f2c-4f48-449c-b92e-94141f4264fa
  modified: 2026-09-05T13:20:26.012Z
---

On 5 September 2026 the user rejected the matching model I had built and
shipped — free-text problem, topic dropdown, level radio, "same problem plus
same topic equals match". They called it "too plain" and "the old fashioned
thing we need to outsmart".

What they want instead:

- **The user never picks a tag.** Not topic, not level. Making someone choose
  from a dropdown is the failure. They speak; the system structures it.
- **Speaking is the primary input, typing is the fallback** — everywhere, not
  just at intake.
- Deep honest questions at onboarding: what they're preparing for, what they've
  been doing, what they want, where it keeps going wrong.
- At intake: how did you approach this, what have you already tried, where
  exactly are you failing.
- Match on **how someone thinks and where they are stuck**, not on the problem
  name. Sameness is not a match: two people stuck on the same problem for
  different reasons is a bad pairing; someone who got past that exact wall days
  ago, or who thinks the opposite way (tables vs recursion), is a good one.
- Feedback after **every** session is mandatory, and spoken: did it land, what
  made it land, are you coming back to it.
- Recommend the next thing off the back of it — "you just used the same state
  definition that solves house robber, do it tonight while it's warm".

**Why:** the user's whole differentiation is understanding the user better than
anyone else does. A dropdown proves the opposite — it makes the human do the
structuring work the product is supposed to do.

**How to apply:** never reintroduce a tag picker, a topic selector, or a level
radio as a primary input. If structure is needed, infer it from what the person
said and show it back for correction. Design matching around approach, failure
mode and complementarity — never around string equality of a problem name.
