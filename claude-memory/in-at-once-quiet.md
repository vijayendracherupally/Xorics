---
name: in-at-once-quiet
description: "27 Oct, his rule: no layers between sign-up and the product (Ethos: a ready voice welcomes you and asks a few basic questions); knowing the user stays mandatory but happens IN the conversation; and the voice must work without sound or an open mic (bus, library, no headset)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: a2324547-828d-4ab0-a638-ed8b2719a5c9
  modified: 2026-10-27T14:08:46.568Z
---

27 Oct 2026, recalling the product demo: the sign-up layers added to "know the user" (the /hello screens, review, set-up rows) were "making user too hard" to get in, "not acceptable because of the amount of latency that it produces to introduce the platform". His standard is Ethos: "it just doesn't ask for anything" - right after sign-up a ready voice gives a warm welcome and asks a few basic questions. But "I can't really say we can neglect it": knowing the user is still mandatory, as few crisp questions. Same message: a student travelling "can't simply let the mic open", the voice out loud is a nuisance, "everyone won't have a ready headset". And: "these are all the small things that I shouldn't be telling to you... think through it... any other these type of cases... do it."

**SAME DAY, HIS CORRECTION (after testing with users), "Remember that":**
- **Sign-up lands on HOME, never straight into a live voice.** "Straight away it's like, voice mode activated... not so cool actually... first we need to redirect it to the homepage." Home's Xorics bubble says the questions come first; one press on the mic starts them.
- **Spoken questions must be concrete and meaningful.** I handed Xorics the screen's "Where are you right now?" (it relied on a hint under it) and it said exactly that: "What kind of shit is that, man?... What does that even mean?" Now (`SPOKEN` in intro.ts): "Are you in college or working? If you're in college, which year and branch?" / "What are you learning these days? DSA, development, a college subject - anything counts." / "What's a problem you got stuck on recently, and what did you do about it?" - and Xorics says why ("so I can explain things at your level and connect you with others"). Before shipping any spoken line, HEAR the exact words the model says (hello-live script) and ask: would a stranger know what to answer?

- **Nobody meets a person without the questions** (his "ugly bug", same night): posting a doubt and Go in send an untold person to /hello (BEFORE YOU MEET SOMEONE), and the conversation's end goes back there. Going through them counts, answered or skipped - never a wall.

**Why:** first impressions decide; every screen before the product is a reason to leave, and a voice product that can only be used out loud fails half the places students are.

**How to apply:**
- Count the screens and waits from sign-up to the first moment of value before adding anything to the path; a new gate needs a reason that beats that cost (the /hello gate bought about one rated game's worth of information).
- Get to know people inside the conversation, by the agent, not by a screen. Built 27 Oct: Xorics asks three questions out loud ([[ask-with-psychology]], [[know-the-user]]).
- Every voice feature needs a quiet path (type and read) and must survive a refused or missing microphone.
- Find these small cases yourself before he does (phone in a pocket, mic blocked, things pushed below the fold) - he expects it, like [[guard-every-surface]] and [[think-from-every-seat]].
- Never test audio out loud ([[voice-partner-idea]]): on 27 Oct I pressed Quiet before a conversation started and its voice was on for ~8s in the pane.
