---
name: adapt-to-the-user
description: "Vijayendra's 9 Sep 2026 rule — the product adapts to how people actually write, and cost is never the reason not to be intelligent"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: b5dcbf03-b62f-4aaf-8164-76a43f255d44
  modified: 2026-09-09T17:46:21.398Z
---

**"I always say infuse AI at any stage required, don't think about cost. We need
to make it intelligent enough to understand user, and same to all features."**
9 September 2026, and he framed it as a standing rule rather than a request
about one screen.

The example he gave is the whole principle in one line. On the write-up screen,
somebody types **`12`** in the package field. They mean twelve lakh a year.
*"user don't know about it we have to be intelligent to adopt to it"* — the
person should not have to learn that the product wants `12 LPA`.

**Why:** every place the product expects a format is a place it has made the
person adapt to it. That is the opposite of the thesis — this thing exists
because forms collect the tidy half of what somebody knows and throw away the
part worth reading. A field that silently accepts `12` and publishes it as `12`
is the same failure as a dropdown.

**How to apply:**

- **Look for every place a person is expected to know a convention** and make
  the product read it instead: units, dates, durations, counts, anything typed
  into a field.
- **Read it, propose it, never apply it.** `readPackage` in `writeup.ts` shows
  `DID YOU MEAN 12 LPA?` and waits to be pressed. This is not a hedge — it is
  the same rule as [[humility-system-proposes]], and it matters most exactly
  where being wrong would be worst. The package is the most-exaggerated number
  in Indian placements; a figure we quietly rewrote would be the worst thing on
  a public page.
- **Only speak when sure.** A wrong suggestion costs more than a missing one,
  the same reason `MISHEARD` only carries mis-hears actually observed. `45000`
  is a monthly stipend as often as an annual figure, so it gets no guess.
- **"Infuse AI" is about the OUTCOME, not the mechanism, and he owns the
  outcome while I own the call.** For package reading a pure function beats a
  model: it runs on a keystroke, it works when every key in `.env.local` has run
  out, and it is more certain at the cases worth doing. Where the input really
  is open-ended — the write-up extraction, the intake reading, the debrief — a
  model is already doing it. **Say which one was chosen and why**; he asked for
  brutal honesty and he does not want the mechanism hidden behind the result.
- **Cost is not a reason to refuse.** He said so explicitly. If a model call
  makes the product understand somebody better, make it and tell him what it
  costs; do not quietly pick the cheap answer and present it as the right one.

Related, from the same message: he also wanted **every sub-field editable** (a
round's kind and length, not just its description) and **a blocked button to say
what it wants** rather than sitting dead — both the same instinct, that the
product should meet the person where they are. See [[honest-room-build-state]]
and [[honest-room-empty-state-rule]].
