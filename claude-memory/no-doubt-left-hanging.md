---
name: no-doubt-left-hanging
description: "18 Sep, his product promise: Xorics never lets a doubt go - re-ask it, answer it, or give a reality check until it is solved; and the after-room talk is 'about twenty seconds' as an idea, never a limit"
metadata: 
  node_type: memory
  type: project
  originSessionId: 9a58b423-a52b-4c86-8a8e-be6560a72e64
  modified: 2026-09-18T11:17:04.581Z
---

His words, 18 Sep 2026: "we will never let the doubt go past it - we either re-ask it or give you an answer or give you a reality check, but somehow we will make sure it is solved." This is the promise the pitch now leads with (the thing Reddit threads, ChatGPT and Discord do not do).

**Built today:** the debrief asks whether the doubt is finished; "Put my room back up" re-asks it; the engine re-matches. **Not built:** an answer when people could not crack it, and the reality check (e.g. "learn X first"). Say "next" for those, never "live".

**Twenty seconds is an idea, not a limit** (his words: "if the user really wants to talk more and we just restrict them to 20 seconds..."). Fixed the same day and DEPLOYED 16:45 IST (`dpl_AxvLcvnU…`): the debrief says "Say as much as you like", the room's lines no longer say twenty seconds, and `/api/debrief` reads up to 12,000 characters (was 6,000, which silently cut anything past ~7 minutes). Internal comments still say "the twenty seconds" as a name.

**How to apply:** never cap how long anybody talks, in copy or in code; treat an unresolved doubt as the product's open task, not the user's. Ask him before building the answer / reality-check paths - they change what Xorics is next to ChatGPT. See [[why-xorics-exists]], [[pitch-deck-rules]].
