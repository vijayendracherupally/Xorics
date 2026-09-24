---
name: mic-on-chrome-engine
description: "24 Sep evening - HIS CALL while recording the demo: every mic uses Chrome's own speech engine; Pulse/Deepgram switched off (MODEL_SPEECH=false in listen.ts) until the live drop is found. Remind him."
metadata:
  node_type: memory
  type: project
  originSessionId: 0cde59d4-6ee8-444f-9ce0-446eda2e773b
  modified: 2026-09-24T13:29:38.923Z
---

Since 24 Sep 2026 evening (deploy `dpl_JDvu1YkAoJXcjuxXkYxyWs3gCH6B`), **every microphone on xorics.com uses the browser's own engine (Chrome's Web Speech)**. `MODEL_SPEECH` in `web/src/lib/listen.ts` is `false`; Pulse, Deepgram and the failure report are all still in the code, one flag away.

**Why:** he was recording the accelerator product demo, and on xorics.com the Pulse line kept dropping ("the service is dropped and unreachable") right after a good token, cause unknown. His words: "just go change it to Chrome's mic, I just want it to be working... later we'll make few changes... remember me that we're still on the Chrome's mic, it's very important."

**How to apply:**
- Bring this up at the start of the next working session on speech or the demo. Chrome's engine is weak on technical words (DSA terms) and works only in Chrome/Edge.
- To go back: find why Pulse drops live first. With the flag off, the failure report never fires. So set `MODEL_SPEECH = true`, have him try once, then read `vercel logs --since 1h --environment production --json` for `[listen] a session failed in the browser`.
- /speak's header says "NOTHING YOU SAY LEAVES THIS BROWSER" when the engine isn't the model. That's untrue for Chrome's engine, which sends audio to Google. Fix the copy when this is revisited.

Related: [[honest-room-build-state]], [[cost-smart-not-stingy]].
