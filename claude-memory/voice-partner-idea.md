---
name: voice-partner-idea
description: "22 Oct 2026, his idea: when no person is free, a VOICE AI partner that talks it through like a peer (and later live-codes with you) instead of a ChatGPT-style text answer. In discussion, nothing built; he rejected fixed 'doubt hours'"
metadata:
  node_type: memory
  type: project
  originSessionId: e3a31906-176a-44e4-9c91-60aa55b44eca
  modified: 2026-10-23T06:10:20.066Z
---

**22 Oct 2026.** After I named "the empty room" as Xorics' biggest problem and
recommended fixed doubt hours, he rejected time windows ("we can't simply stick to
9 to 10"; reach will come from ads/outreach, and for applications he will say he is
testing with demo users). His idea: when nobody is there, why hand the person a
ChatGPT-style text ladder? Give them a **voice agent with human-like behaviour** to
talk it through, live coding, "never the traditional way". He asked for pros, cons
and a proper plan BEFORE building: "we simply can't go on implementing anything
that came to mind".

**My view given 22 Oct:** strong idea - it kills the empty room for user #1 and
keeps the product's core (talking, not reading); it is the landing's own line ("a
duck that asks back") made real; and it is "come for the tool, stay for the network"
- single-player value first, peers later. Risks: free ChatGPT/Gemini voice already
exist (difference must be behaviour + your code on screen + memory of how you get
stuck + a person when it's not enough); it can eat the peer network; it costs per
minute (rooms are P2P, ~0) - rough guess Rs 5-20 per 20-min session on a cheap
pipeline, unmeasured; turn-taking (never cut in while someone thinks) and ~1-1.5s
replies are hard; code cannot be spoken, it needs a screen; the privacy promise
changes (AI sessions are heard, rooms still never); it must always say it is an AI.
Parts already in hand: /api/hear (listening), the reading pool (thinking), the
SMALLEST key (smallest.ai voice).

**Plan proposed (not started):** decide where it sits -> 2-3 day spike, voice only,
he tries it himself -> into the flow with a hand-off (a person who arrives gets the
brief + where the AI conversation got to) -> shared editor + run code -> measure
AI vs person choice, solved, came back.

**Open, his:** where it sits (my pick: a choice right after the problem is said
back, with hand-off to a person; alternatives: only when nobody comes, or AI first);
live coding in v1 or later (my pick: later). See [[one-stop-positioning]],
[[why-xorics-exists]], [[positioning-and-yc-oct-21]], [[reraise-blockers-when-users-arrive]].

**Later 22 Oct, his decision:** talking ONLY - no code editor, no live coding ("maybe
in near future, not now"; "why ask him to code"). Reference: Ethos's AI voice
interviewer, for its patience and the time it gives. He was disappointed I was "so
calm" and he was finding the parameters himself - bring every parameter, decided,
unasked. **Full design written: `VOICE-PARTNER.md` at the repo root** (patience
rules with numbers, the session arc with explain-back as the signature move, the
hidden plan + answer-away check, captions, memory, pipeline + why not
speech-to-speech, capacity, phones, safety incl. Tele-MANAS 14416, cost, measures,
4 decisions with defaults, build order). **Measured 22 Oct:** Groq gpt-oss-120b low
2-sentence reply 0.76s (0.40 queue); smallest.ai lightning-v3.1 one short sentence
0.82s to first audio, two sentences 1.8s (so speak per sentence; a /stream endpoint
answers 200); lightning-v2 is RETIRED (410); 144 Indian voices of 234. **A plain
"never give the answer" prompt leaked the key idea on the first reply** - it must
be enforced in code. Nothing built; next is the 2-3 day voice-only test on a hidden
route, on his yes.

**22 Oct, BUILT (same day, his "start implementation"; then "build it, deploy and
back it up"):** `/talk` (hidden, signed in, noindex) with lib/talk.ts (pure,
check-talk.ts), reader.ts planIt/talkIt/judgeIt, lib/speaking.ts, /api/talk,
/api/say, lib/talking.ts - details in CLAUDE.md "22 October - the voice partner".
His four defaults taken (rooms stay second, AI with her/his Indian voice, code only
on request - not built, 60 min/day - NOT enforced yet; the per-ticket ceiling is).
Measured: ~3.5s from the student stopping to the first word when Groq's free
allowance has room; 8.5-12s once it is spent -> Groq pay-as-you-go is HIS to add.
**I played the test voice out of his speakers** - always mute test audio.
**Mid-build he widened it:** the voice agent "wherever it is possible" to know the
user - VOICE-PARTNER.md section 16 (/hello, debrief, spoken check, unpicked doubts),
NOT built.

**22 Oct 23:05, his first walk-through: "it went straight into lobby and I just
can't see the voice agent".** Hiding it behind a URL he never used was my call
and it read as "not built". DEPLOYED dpl_5Eyp9RSJ...: Rooms offers it while your
room is up (first when nobody is here), /doubt as option 02, and it starts from
the doubt already said (never "say it again"). Lesson: when something new ships
hidden, say WHERE it is in the first line, and wire it into the flow he will
actually walk.

**23 Oct, his verdict on it: "pathetic... won't even listen... keeps asking
me a question after I say I don't know... no proper way of starting... you
can't live in assumptions."** All of it was MY rules (punctuation-based turn
end, questions-only ladder + judge swaps, no greeting) and my testing (typed
scripted lines). He chose to stay on FREE models ("no money right now").
REBUILT + DEPLOYED dpl_7iiXJT9N... the same day: turn end from words + qwen
check + his measured pauses; no ladder/judge; hello -> say it back -> "together,
a hint, or explain?"; TurnLog timing, /talk?debug. Lesson: test a
conversational product with simulated PEOPLE (server/sim-talk.ts: pauses, "I
don't know", rambling) and a fake mic with real pauses before he touches it,
and measure every timing - never pick a number like 1.5s unmeasured.
Real-mic test on xorics.com is his next step; the "companion" vision below
waits until he is happy with the core.

**23 Oct, HIS BIGGER VISION (the Apple/Microsoft-ad framing):** the voice agent as a
daily companion "infused in day-to-day activity" - available everywhere (on the road,
travelling), friendly enough that people share anything: a small win, solving 5-6
problems a day and wanting to talk the thought process through to revise it, their
feelings about a problem. It "optimizes, saves, personalizes"; skill assessment
happens inside these conversations; "a proper one-stop solution for coding"; "goddamn
intelligence, goddamn patience". His words: "collect as much data as possible".
My take given: right, and it fixes the cold start (useful at zero other users);
first version = "Solved one? Tell me how" + a note in their words + a revisit days
later; reframe data as consented, visible, deletable memory (DPDP; text never audio);
18+ must be ON before it remembers anything (AI-companion regulation: Replika fined
in Italy 2025, FTC companion inquiry Sep 2025); paid tiers (free ones train on users'
words); person first - it routes to Rooms. Awaiting his go on the first version.

**23 Oct evening, his second verdict: "it sucks"** - stops for every minute
sound, the accent "illiterate" next to Ethos, nothing kept, not on Home, not
highlighted, "not even like a study partner... we can talk anything through
it", and a Start button after saying a doubt. The production log proved the
first one (7 of 13 turns answered ONE word). REBUILT on Gemini Live
(speech-to-speech, free key, measured 0.85-1.8s, four sessions at once) and
called **Xorics**: the centre tab, starts on arrival, six voices to pick by
ear, a gate so "yeah"/coughs never stop it, every conversation kept (/talks)
with a note it remembers next time, distress -> Tele-MANAS card. DEPLOYED
dpl_A7jxELmH. **supabase/talks.sql RUN by him 23 Oct, probed (anon refused).** The old pipeline is only a
fallback now (app/talk/legacy.tsx). The companion vision is partly here
(talk about anything, remembers); "Solved one? Tell me how" = the "A problem I
solved" starter. Not verified: real mic, laptop-speaker echo, phone, signed in
on xorics.com. See [[feel-it-like-a-human]].
