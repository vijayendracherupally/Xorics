---
name: honest-room-minimalism
description: "Vijayendra's 9 Sep 2026 standard — chess.com; be like other platforms but extra careful; stop explaining ourselves on screen"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 70cb1306-37c1-4d7f-ac7c-0389f65615b4
  modified: 2026-09-09T15:04:50.467Z
---

Said twice on 9 September 2026, then a third time with a reference:

> "we are being way too honest with just be like other platforms but extra
> careful" ... "we have to be minimalist of what we are showing on screen" ...
> "i would always say that take chess.com as standard example"

**chess.com is the standard, and the thing to copy is its confidence.** It never
explains itself. You land, you click Play, you are in a game. State is shown as
compact data - ratings, clocks, counts - never as prose. Every control does what
it says on it. It does not justify its design decisions to the person using it.

**What this replaced.** The build was explaining itself constantly. Measured:
**72 elements in `t-label` held 55+ characters, the longest 283** - full
paragraphs of why-we-built-it-this-way, on nearly every screen, at 12px. An
essay next to the half-hour limit on why there is a limit. A paragraph next to
the quiet state on how we know it is quiet. Three sentences under the microphone
about which speech engine it is and why it is bad.

**The trap I fell into first:** he said the font was "sometimes way too small",
so I started making the small print BIGGER. That is exactly wrong - it makes 72
paragraphs louder instead of removing them. **The minimalist fix and the
"too honest" fix are the same fix: cut them.** Down to 42 blocks, longest 62
characters. `/experiences` went 908px to 900px purely from deletion.

**Why:** he is a founder shipping to students, competing for attention with
polished products. Copy that argues with the reader reads as insecure, and
insecurity is most of what "not professional" meant. The honesty rule survives
where it is load-bearing (never state a guess about a person as a fact - see
[[humility-system-proposes]]); what went is us narrating our own mechanism.

**HE THEN CLARIFIED WHAT HE ACTUALLY MEANT BY chess.com, and it is the RULES,
not the visuals**: you click play and are either matched or told there is no
match; if you are matched and never turn up, the game ABORTS; repeated aborts
earn a temporary suspension. Built 9 September as `standing.ts` + `standing.sql`
+ an abort clock in the room. **The one rule that must never be traded away:
an abort is only recorded when the peer NEVER ARRIVED (status stuck on
`waiting`), never when a connection came up and dropped** — the audience is on
college and hostel wifi, and suspending people for bad connections would punish
exactly the people this exists for. See [[honest-room-empty-state-rule]].

**AND THE WAITING MODEL, which is the other half of his chess.com reading:**
you check in and are either matched at that moment or you wait — and while
waiting you go and do your own work in another tab, with a sound or notification
bringing you back. Built as `src/lib/alarm.ts` (sound, notification, flashing
tab title; none relied on).
**That feature and the door's 12-second default-yes were a trap together**: a
knock arrives while you are away, the clock runs out against an empty chair, the
room opens, and the abort rule records a no-show AGAINST THE PERSON WHO WAS
WAITING AS DESIGNED. So the auto-accept does not run while the tab is hidden.
**Watch for this class**: a feature that lets somebody step away plus any clock
that assumes they are watching.
**He also ruled OUT silence detection** — somebody who joins and says nothing
might be a bot or might be stuck, "we can never judge", and it would come from
feedback instead. Do not build it.

**How to apply.** Before any user-facing line: would chess.com print this? State
what is happening and stop. A caps lead-in usually IS the whole message - the
sentences after it are almost always us talking about ourselves. And when a cut
leaves a lead-in dangling on a colon or a dash, that is a bug, not a style: scan
for it (it happened once, at the room's quiet state).

See [[honest-room-empty-state-rule]], [[honest-room-craft-debt]],
[[vijayendra-founder]].
