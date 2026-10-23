---
name: honest-room-craft-debt
description: "Why the build keeps feeling unprofessional to Vijayendra, what was fixed on 9 September 2026, and the root cause still outstanding"
metadata: 
  node_type: memory
  type: project
  originSessionId: 38e839af-d709-4e28-861e-bf8dcca56e4c
  modified: 2026-09-14T13:36:14.608Z
---

Vijayendra has said three times in one day that the product is "not up to the
mark" and that it "never gives a professional touch". He is not talking about
bugs — typecheck, lint, eleven suites and the build are all green. He is
describing craft, and on 9 September 2026 the cause turned out to be measurable
rather than a matter of taste.

## What was actually wrong, and is now fixed

**There was no interaction layer at all.** 61 buttons and not one hover state,
no `:focus-visible` anywhere, browser-default blue on text selection. The
approved artboards carry `a:hover` in `#FF7A52` — 37 uses — and that colour
existed nowhere in the code. Built now as one block in `globals.css`, using
`filter` and `transform` because the screens set background and colour inline
and a stylesheet rule for either loses to all 61 call sites. See
[[design-direction-black-and-paper]].

**The claim was rendered bigger than the evidence.** `/record` set our noticing
at up to 36px in the brightest ink and the person's own quoted words at 15px in
the label grey. Their words are at the reading size now. See
[[humility-system-proposes]].

**Panels were essays.** The door screen's "what we do not know" was ~90 words of
us explaining our data model to somebody with a twelve-second countdown. Three
short lines now, 30 words; the screen went 1315px → 1210px.

## What is still outstanding, worst first

1. **Styling lives in inline `style={{}}` instead of a system** — 510 style
   attributes, not 61 (61 was the button count). **Partly addressed 9 September,
   and the measurement reframed it.** The colours are NOT hardcoded hex; they
   are already tokens (`var(--on-ink-faint)` ×108, `var(--accent)` ×68, and so
   on). So this was never "sweep 510 hardcoded values" — the problem is only
   that inline wins over any stylesheet rule, which matters exactly where a
   state needs to override a colour.
   **Both places that mattered are fixed, and both were arithmetic**:
   `brightness(1.14)` on #ff4a1c lands near rgb(255,84,32) while the drawn hover
   is #ff7a52, rgb(255,122,82) — unreachable by a filter; and `brightness(1.14)`
   on #0b0b0c computes **#0c0d0d**, so two ink buttons had had NO hover at all
   since the interaction layer shipped. 16 actions carry `.act-accent` now
   (hover → the drawn colour, verified visually) and 2 carry `.act-ink`, which
   lifts its TYPE not its ground because the artboards draw only one hover, 37
   times: `a:hover { color:#FF7A52 }`.
   **15 conditional grounds stay inline and should** — a button that is accent
   only when ready is state, not a role.
   Still outstanding: the remaining inline styles are mostly layout and one-off
   colour with no state to override them, so the payoff from here is much
   smaller than it looked. Do NOT sweep them for tidiness.
2. ~~**The type scale has drifted.**~~ **SETTLED 9 September, and he delegated
   the call**: *"i'll leave this to you choose what makes the platform better"*.
   The premise of the question was wrong and measuring showed it — the rule said
   four sizes, the build used twelve, and the **artboards use thirty-eight**, so
   "codify the artboards" was never viable either.
   **The twelve were not drift.** 34px appeared 20 times, 28px 19 and 26px 18:
   57 of 86 inline sizes were three numbers each doing one job. They were roles
   with no names. **The cause was `t-statement`'s clamp** — `clamp(26px, 3vw,
   44px)` spans nearly two rungs and computes 43px at 1440, so every screen
   pinned it back down to reach a rung that had never been defined.
   Named now as `t-head` (34), `t-act` (28), `t-lede` (26); 51 call sites moved
   by a codemod. **They set size and nothing else on purpose** — the call sites
   disagree on leading and tracking, so a fuller class would have silently
   changed screens whose fold was measured by hand. Identical by construction,
   and proved: `/speak` still lands on exactly 900px and `/experiences` on
   exactly the 904 recorded before the change.
   **35 inline sizes remain and must not be swept blindly** — 13 are the reading
   rung at a non-reading colour, 6 are in style objects outside JSX, 16 are the
   real tail. The tail changes heights, so it is per-site judgement.
   **The lesson repeated itself**: both my framings of the question were wrong
   until something was counted. Measure before offering him options, or the
   options themselves are guesses.
3. ~~**Loading and empty states.**~~ **`/understood` DONE, 9 September.** It sat
   on "One moment." at display size for **four to nine seconds** — measured off
   the dev server, not the three I had assumed — which is the product buying
   time with a word, in the largest type on the screen, on the screen whose
   whole argument is that a claim must never be set bigger than its evidence.
   It renders the person's own sentence now, weighed by the same `weigh()` they
   watched while talking, each word arriving into its weight (`.settling`).
   More honest as well as better: what somebody is anxious about in those
   seconds is whether we heard them, and their own words on paper answer that.
   **The stagger is `animation-delay`, not a timer** — nothing to tear down when
   the read lands mid-sentence, and reduced motion handled where the rest is.
   Two real bugs came out of building it, both found by measuring rather than
   looking: at `fitBeside` the sentence set at 40px and pushed everything under
   it off a 900px screen, and our one explanatory line sat *under* the words, so
   it was off the bottom for exactly the people who had said the most. The line
   is above them now and the ramp is entered a rung lower — 900px exactly on
   desktop, 24px and no sideways scroll on a phone.
   **`fit()` moved to `src/lib/fitting.ts`** so a screen with no microphone can
   set type without importing the speech engine; `Saying` re-exports it and the
   four screens already using it did not change.
   ~~Still outstanding: the other empty and loading states have not been
   swept.~~ **SWEPT, later the same day.** Three more screens were reporting our
   own network as a fact - `/write-up` (a dead end: the way on is gated on a
   shape only the extraction produces), `/assessment` (a failed conclude told as
   "we watched, and we still do not know") and `/experiences` (a failed query
   told as "there is nothing in here yet", on the one public screen). All three
   have a 30s deadline, a `failed` state distinct from empty, and a way back.
   The second **"One moment."** was on `/assessment` and is gone. See
   [[honest-room-empty-state-rule]] and [[honest-room-build-state]].

4. **A CSS FINDING THAT IS THE SAME LESSON AGAIN.** `globals.css` said in prose
   that the speech textarea opts out of the focus outline and shows focus with
   the accent caret instead. It did not: `outline-none` is a Tailwind utility so
   it sits in a cascade layer, and an UNLAYERED rule beats a layered one at any
   specificity - so `:focus-visible` won and every speaking surface drew a 2px
   accent BOX round itself when focused, in a design whose only shape for a
   boundary is a rule. The comment had been true of the intent and never of the
   build, for as long as the interaction layer had existed. **Read the computed
   style, not the class list.**

## 10 September — the frame, which was most of what was left

He said it again, harder: no professionalism, routes break, sizes too big and
too small, the mic in the wrong place, "take Reddit, Instagram, WhatsApp, Apple,
Uber". Measured before touching anything:

- **No navigation at all.** One 15px wordmark per screen, 20px tap target;
  everything went through `/`, whose way in started at 812px of 900.
- **1.0–1.7s between screens**, most of it `useUser` calling the auth server on
  every mount while screens rendered empty.
- **Nine button heights** (20, 25, 45, 78, 92, 106, 161, 164, 175) and primary
  actions from 15px caps to 44px.
- **Five microphones** in five places.

All four are done — see [[honest-room-build-state]] and [[big-tech-navigation]].
The "35 inline sizes" item above is also essentially closed: the tail became
`var(--fs-*)` when the scale went to two tiers.

**A CSS TRAP FROM THIS PASS:** `.btn`, `.page-head`, `.action-bar` and `.dock`
are UNLAYERED on purpose (so the generic hover filter cannot beat them) — which
means Tailwind utilities cannot override their alignment, padding or colour. Add
a modifier class; do not reach for a utility, and never inline a colour on a
`.btn`. Utilities for margin and width are fine because those classes do not set
them.

## 14 September, evening — "standard and boring", and the logo "not placed"

He said it again before going public: standard, boring, "straightforward",
the logo and the home button not properly placed. Measured first, and the
placement half was real:
- **The name existed only on Home.** On a phone, Rooms / Write-ups / You opened
  on a grey mono caption; the landing's SIGN IN dropped onto its own line under
  the logo. The brand itself was a 15px tracked mono caption - the receipt
  voice - so it read as a label, not a name.
- **The laptop rail was a phone tab bar turned sideways** (88px, 13px labels),
  and every screen hugged the left with two thirds of a wide monitor empty.
Fixed: `.app-top` on every phone tab (mark + tab name, mark goes home), a real
244px sidebar from 1200px (lockup top left, rows, SPEAK as the filled action,
username under You), `.brand` (mark + "Xorics" in Bricolage 800) everywhere the
name stands for the product, content capped at 1360px.
**The vibe half was a genuine fork, so it was ONE question with three
directions; he took "Alive, same identity"**: grain + an orange glow on the
ground, sharp-edged `.card`s for anything you can open, a glow on the primary
action, `Presence` dots for who is here, a landing hero that SHOWS the product
(an example sentence weighed by the real `weigh()`, marked AN EXAMPLE), Home
with a greeting and the newest write-ups beside your status, Rooms' empty state
as the waiting mark. **Lesson: "boring" on this product meant a text document -
flat ground, rules instead of surfaces, and the core mechanic described instead
of shown.** Keep the identity, add depth and show the thing.

## 14 September, late night — "careful what text we show", and congestion

Same night, three notes: text on Home "or anywhere", the sidebar too wide, You
congested. **The text note was a real fault I had created and flagged twice
without fixing:** adding "newest write-ups" to Home put a junk post ("sdfkf")
in front of every user. Lesson: when a new surface shows user-generated text,
check what is actually in the table first - and a flagged junk item is a bug
to fix in code (a quality filter), not a chore to hand him. Also: every page I
add a section to gets its height measured before and after (You had grown to
1,310px / 1,843px for an EMPTY record), and our own copy is read aloud once as
a first-time user would - a gloomy count as a display headline and fragments
like "WHO YOU ARE, HERE" are the "not professional" feeling in words.

## 14 September, later — "congested at 100%, proper at 90%"

He found the missing size step by zooming: two tiers (phone / 768px+) gave a
14-inch laptop (1536 wide, ~730 tall under the browser bars) the same 48px
heads and 64px margins as a 27-inch monitor. Fixed as a laptop tier: from 768px
the root is 90% (every rem margin shrinks with it), rungs 43/29/22/17, 48px
controls, `--type-scale` 0.9 for `fit()`; full sizes only from 2200px. Also:
the dock's `nowrap` (my own fix the night before) put "Say a little more" 24px
under the mic on a 375px phone - **re-measure a phone after every CSS rule
that stops wrapping.** Lesson: when he reports a zoom level that "looks
right", treat it as a measurement of the scale he wants.

## The lesson for finding this class of thing

**Compare the artboards' CSS against `globals.css`, not the artboards' pixels
against the screens.** The layout had been copied faithfully and the *behaviour*
dropped silently, because behaviour is the part a static artboard cannot show
you. Measuring beats looking: 61 buttons with no hover is a fact, "it feels
flat" is not something you can act on.

See [[honest-room-build-state]], [[vijayendra-founder]],
[[content-before-container]].

**23 Oct 2026, his note: "that sidebar of sliding... you gotta be better at
design."** A speaking box with a native scrollbar whose thumb slid with every
phrase, type that stepped down in jumps, and most words drawn near-black (the
`drop` weight) - each a screen that moves or hides while somebody uses it.
**How to apply:** before shipping any surface that fills while someone talks
or types, watch it fill (fake mic in the browser): no scrollbar inside it
(fade the edge instead), no size jumps (ease them, size by settled content),
every word the person said readable, and measure the page height at 1440x900
and 390x844 after the change - a bigger box once made /hello 949px tall.
