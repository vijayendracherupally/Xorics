---
name: big-tech-navigation
description: His UX standard since 10 Sep 2026 - every feature one press away like Reddit/Instagram/WhatsApp/Uber/Apple; he picked five tabs with the mic dead centre
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 8a1075b3-1d34-453b-873d-1802cc1c2c63
  modified: 2026-09-10T07:58:22.530Z
---

On 10 September 2026 he said the product had "no professionalism": moving between
routes "breaks", you had to go back to the home page to reach anything, font and
button sizes were "sometimes way too high, sometimes way too low", and even the
microphone button "doesn't seem to be placed at the right place". His bar: take
Reddit, Instagram, WhatsApp, Apple, Uber as the example - "every component is
designed", "traverse to any feature within milliseconds", "one click away for
everything".

**He chose the navigation himself** (multiple choice, recommended option): five
tabs - Home, Rooms, SPEAK, Write-ups, You - bottom bar on a phone, left rail on a
laptop, microphone dead centre. Home became "your status" (your room, your
reminder, who is here), You is the record plus sign out.

**Why:** every one of his complaints was measurable. No navigation at all (one
15px wordmark, 20px tap target, per screen); 1.0-1.7s between screens because
every screen asked the auth server who was signed in; nine button heights from
20 to 175px; five different microphones.

**How to apply:**
- Before adding a screen, decide whether it is a TAB (gets the bar), a FLOW
  (phone: bar hidden, close top-left; laptop: rail stays) or BARE (a room). See
  `web/src/components/Shell.tsx`.
- Never add a primary action that is not `.btn-primary`, a second choice that is
  not `.btn-secondary`, or a small action that is not `.btn-quiet`. Never inline
  a colour on a `.btn`.
- Anywhere somebody talks gets `Dock` - microphone bottom centre - never a new mic.
- Measure against 1440x900 AND 390x844 after any layout change; he tests both.
- When he names big-tech products he means their conventions literally (tab bars,
  full-width buttons on phones, close on compose), not a vague "polish".

Related: [[honest-room-minimalism]], [[honest-room-craft-debt]], [[vijayendra-founder]].
