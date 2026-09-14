---
name: humility-system-proposes
description: "The system proposes, the user disposes — never state a belief about a person as a finding"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: ce360cf0-c64d-4c04-bc44-c33cc2a711c7
  modified: 2026-09-09T09:52:02.521Z
---

On 7 September 2026 Vijayendra approved the "Black and Paper" design direction
and then said we were **too bold in judging the user**: *"the more humble we
are, the better we can understand the user... we always need to give a user a
choice."*

The screens had been writing verdicts. "You define states as steps, not as
answers" at 96px is the system telling somebody who they are, from a keyhole
view of their prep.

**Why:** being confidently wrong about a person is the one failure that breaks
the only promise the product makes. Humility is not softness here — it is the
accuracy claim.

**How to apply:**
- Anything the system believes about a person is phrased as something it
  *noticed and is asking about*, never as a finding. "Reads like an explanation
  gap" — not "you have an explanation gap."
- Every screen that says something about somebody carries a way to say no, at
  the same visual weight as the way to say yes. Not a grey link beside an
  orange button.
- Guesses are marked as guesses in the data model, not just the copy. See
  `Notice.confident` in `web/src/lib/reading.ts`; `server/check-reading.ts` has
  a regex test that fails the build if verdict language reappears.
- Give the choice back everywhere it was quietly removed: skip the assessment,
  keep your room out of the lobby, type instead of speaking.
- **Our reading of a person is never handed to a THIRD person as a fact.**
  `Notice.confident` is about how sure we are; it is not permission to tell a
  stranger. `known()` in `web/src/lib/joining.ts` stamps every notice crossing
  the consent screen as a guess whatever `confident` says, and
  `check-joining.ts` fails if that stops being true.

**A corollary found on 8 September 2026, building the consent screen.** An
approved artboard asked for a line the code cannot back — "41 sessions here,
nobody has ever reported them". We keep no session count on purpose and the
reports table is not live, so that number would have been a zero dressed as a
clean record, on the screen where somebody decides whether to be alone with a
stranger. **The design is the reference, but it does not outrank the truth.**
Where an artboard asks for a claim we cannot make, build the panel of what we
do not know instead — the `/record` pattern — and say plainly in the handover
which drawn element was not built and why. Do not build the number, and do not
silently drop the line either.

**9 September 2026: he said we were STILL giving bold statements, and he was
right.** The humility filter had only ever run on what a model produces. The
copy we wrote ourselves was checked by nothing, and *"You have hit the same
thing four times."* was sitting at 76px on the assessment invite — the exact
banned pattern, in the largest type in the product, on the screen that exists
because we are not sure. I had read that line earlier the same day, reasoned
that the count was evidence rather than a verdict, and moved on.

**The lesson is the product's own argument turned on me: a prompt is a request,
a filter is a guarantee — and so is a check.** `server/check-copy.ts` now holds
our copy to the same regex, on display and statement type only (small print
saying "say what you are stuck on" is an invitation; the same words at 76px are
a finding). It was verified by planting the old headline back and watching it
fail.

**A second form of the same failure, found the same day: the claim was rendered
bigger than the evidence for it.** `/record` set our noticing at up to 36px in
the brightest ink and the person's own quoted words underneath at 15px in the
label grey. And on the assessment invite the strongest thing somebody can say
to us — YOU HAVE THIS WRONG, DROP IT — was the faintest pixel in the footer,
dimmer than NOT NOW, which does nothing. **Visual weight is part of this rule,
not decoration.** When auditing humility, measure type size and colour, not just
wording.

**AND SINCE 9 SEPTEMBER THE DISPOSING IS NOT ONLY A REFUSAL.** His rule:
whatever the person says should just stand, and anything WE assumed should be
CORRECTABLE rather than only deletable. Deleting was the only answer `/record`
had, and it is the wrong one most of the time - a noticing is usually not wrong
so much as beside the point, so somebody whose only option is to erase it either
erases something half true or leaves something half wrong standing. `correct()`
in `ledger.ts` turns our line into theirs: `said`, once, dated today, our
wording deleted with its fingerprint so no other device can push it back. The
number of times WE noticed our sentence does not carry over to theirs, because
that would make the product more confident because somebody disagreed with it.
**Only `agreed` and `partner` are correctable** - editing what somebody said
themselves would be the exact failure this rule exists to prevent.

See [[matching-is-not-tags]], [[design-direction-black-and-paper]],
[[vijayendra-founder]].
