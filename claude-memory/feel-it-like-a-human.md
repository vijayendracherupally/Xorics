---
name: feel-it-like-a-human
description: "23 Oct feedback: he is not an engineer and judges by FEEL against the best products (Ethos); don't take his small examples literally; zero extra steps; keep what users make; highlight the core"
metadata:
  type: feedback
---

His words, 23 Oct, after the voice partner "sucked" a second time: "I'm not
an engineer. In the end I'm a human who's testing this out, you just gotta
have to be feel good... I'm comparing with many other platforms", "a tiny bit
of example doesn't necessarily mean just to go and start implementing that
tiny button", "before designing anything... be yourself as a user... many
use cases, many different mindsets", "it just looks so static... some college
products would be far better than this". He gave me the founder/engineer
role outright: "you are the founder, you are that critical thinker".

**Why:** two rebuilds failed his feel test because I tuned parts (timings,
rules) instead of choosing the architecture the best products use
(speech-to-speech), and I shipped the core feature hidden behind extra
screens and a Start button.

**How to apply:**
- Bench every core experience against the best real product he names (Ethos
  for voice) and pick the architecture they would, not a patch on mine.
- Read the production logs of HIS test before anything else (30 min window).
- An example he gives ("a small circle") is a direction, not a spec - design
  the real thing and make it prominent.
- No step that is not the thing itself: no Start screens, no "press to
  begin" after the user already pressed something.
- Whatever a user makes (a conversation, a doubt) is kept and findable.
- Walk it as 4-5 different users (cracked a problem, stuck, venting,
  planning, returning) with simulated voices before calling it done.
- I cannot hear audio: anything that is taste (voices) goes to him with
  samples to pick from. See [[voice-partner-idea]], [[think-from-every-seat]].

23 Oct night, his second round: "never be static like other 1,000 websites",
Home "looks like a 1980s page", "think deep" on small daily features
(Conversations), sign-up inside the front page is "dumb", and he can't test
every edge case himself ("two" as an answer was ignored). How to apply, added:
walk each core flow with the smallest real inputs (a one-word answer, a cough,
an answer said the instant the question ends) and MEASURE at real levels
before shipping; when he says "home page" he may mean xorics.com itself, so
fix both; answer doubts directly - he rejects being asked back.
