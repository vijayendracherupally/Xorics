---
name: cost-model
description: "12 Sep 2026 cost discussion - he called ₹840/user/month 'ridiculous' for a simple job; lean design is ~₹40-60/user/month; ChatGPT Plus cannot serve users; ALL /api AI routes have no sign-in check (fix before any paid key)"
metadata: 
  node_type: memory
  type: project
  originSessionId: 14dc5f85-bf3e-4ac7-847b-3e6dbef9467e
  modified: 2026-09-17T07:00:48.871Z
---

Worked through on 12 September 2026 (prices as of that week, volatile - recheck).

**His reaction is the rule:** the job is simple - hear a doubt, return it
structured, keep history, match - and ₹840-900 per user per month for it is
"ridiculous". He wants the cheapest design that still feels intelligent, not the
most expensive model everywhere. (Earlier the same day he said "cost no object /
the best" - that meant OUTCOME, and I over-read it as top model everywhere. Same
lesson as [[adapt-to-the-user]]: he owns the outcome, I own and state the
mechanism.)

**Where ₹840 came from (my choices, each a multiplier):** Opus 5 for every read
($25/M out vs Flash $3.75 vs gpt-oss-120b on Groq $0.60); heavy thinking (~3,000
output tokens vs ~800); extra calls (margin notes while speaking, separate nightly
rewrite, re-reads); speech twice (live streaming ₹0.88/min + accurate pass
₹0.43/min).

**Lean design, per typical user per month (AI only):** one accurate speech pass
when they stop (~₹0.43/min, how ChatGPT dictation behaves) with the free browser
engine for rough live words; ONE read per doubt/debrief that also updates the
person's file (no separate nightly call; a weekly tidy); light thinking.
Gemini 3.6 Flash paid ≈ ₹0.5/read -> ~₹60/user/month. gpt-oss-120b on Groq ≈
₹0.1/read -> ~₹40/user/month, and then speech is ~80% of it. Fixed platform
≈ ₹4,400/month (Vercel Pro $20, Supabase Pro $25); maintenance ≈ ₹11,300 (his
Claude plan + eval runs). Blind test on 15 real doubts decides the model.

**THE BUDGET HE ASKED FOR (12 Sep, "users in thousands, no revenue 4-6 months,
give it accurate")** - official prices + measured prompts (reader.ts system
prompts 471-1,495 tokens) + output budgets as hard CEILINGS. Per active user per
month, Gemini 3.6 Flash: ₹108 (Oct-Dec 2026) -> ₹174 from 1 Jan 2027, BECAUSE
GOOGLE DOUBLES 3.6 FLASH ($0.75/$3.75 -> $1.50/$7.50 per M) ON 1 JAN 2027. Speech
(Deepgram Nova-3 multilingual pre-recorded $0.0052/min) is ₹41 of it. 6-month
runway Oct-Mar at 5,000 MAU: ₹45.5 lakh Flash / ₹27.1 lakh Flash-Lite 3.5
($0.30/$2.50) / ₹18.2 lakh gpt-oss-120b on Groq; +18% GST. Supabase Pro hard
limits: 500 concurrent connections, 50 presence msgs/s (raise via support, maybe
Team $599). Deepgram PAYG: 50 concurrent pre-recorded, 150 streaming. Vercel
Hobby is non-commercial. Behaviour assumed: 30 doubts, 22 debriefs per active
user per month.

**"Run everything locally = free?" (12 Sep) - NO.** Models are free; GPUs are
not. Self-hosting gpt-oss-120b needs an 80GB GPU: 2x H100 (redundancy) = ~₹2.8
lakh/month on RunPod ($1.99/hr) or ~₹3.2-5.3 lakh on E2E India (₹362/hr, up to
40% off committed) vs ~₹58k/month for the same model on Groq API at 5,000 MAU.
Home PC: RTX 4090 ₹1.63-1.92 lakh (can't fit 120b), RTX 5090 ~₹5.2-6 lakh; one
machine = one power cut takes the product down. **BIGGEST FINDING: Groq Whisper
large-v3-turbo is $0.04/hour of audio (official) = ₹0.064/min vs Deepgram
₹0.50/min** - speech drops from ₹41 to ₹5.3 per user. Cheapest stack (Groq
gpt-oss-120b $0.15/$0.60 official + Groq Whisper turbo): ~₹23/user/month all-in
at 5,000 MAU, ~₹7 lakh for 6 months (+GST) vs ₹45.5 lakh on Flash+Deepgram.
Whisper accuracy on Indian English/Hinglish UNTESTED - must be in the benchmark.

**ChatGPT Plus per user is not an option**: OpenAI terms forbid sharing an
account, reselling access and programmatic extraction; no API; per-account
memory; message caps. Plus is ₹1,999/month in India - even the Opus design was
under half that per user. The API IS "give ChatGPT the text, get structure back".

**Own GPU / on-device**: self-hosting is a fixed ~tens of thousands ₹/month and
only wins at thousands of users; Chrome's built-in Gemini Nano is desktop-only
(4 GB VRAM, 22 GB disk), not on phones where his users are.

**FIXED IN CODE 14 Sep night (not deployed until he says; needs launch.sql
run for the database count):** `lib/gate.ts` on every route below, daily limits
in `spend()`, and the /speak margin reads at most 6 times per doubt instead of
every pause. The paragraph below is the history.

**SECURITY, found 12 Sep:** no `/api` route checks sign-in and there is
no middleware/proxy (`/api/read`, `/debrief`, `/assess`, `/writeup`, `/intro`,
`/listen` - the last mints Deepgram session tokens for anyone). Harmless on free
tiers; with paid keys anyone can script spend. Sign-up has no email check, so
per-user limits also need bot protection (Turnstile). Offered to fix before any
paid key; he had not answered yet.

**Launch at 5,000 users** also hits: Anthropic tier spend caps (~$500-1,000/month
on low tiers per third-party summaries), Deepgram pay-as-you-go concurrency that
cannot be raised, and the one-channel presence lobby (every join/leave to every
client, each entry carrying the whole doubt) - needs the server matchmaker.
See [[matching-hidden-rating]], [[honest-room-build-state]].

## 13 Sep - his "clickbait" worry, and what the CURRENT build really spends

His framing: usage is drive-by - thousands come, try the mic a few sessions,
leave. Answer given: nearly every cost is PER USE (speech minutes, readings);
rooms are P2P; Supabase Pro includes 100k auth MAU. A trier costs only what they
did; somebody who never returns costs ₹0. Per action, same token envelope as the
12 Sep budget (implied inputs doubt ~5,360 tok, debrief ~5,720, intro ~3,490;
outputs = `Task.budget` 1400/2200/1800; prompts measured 471-1,495 tok):

| ₹ per use | Flash+Deepgram to Dec | from 1 Jan 2027 | Groq gpt-oss + Whisper turbo |
|---|---|---|---|
| intro | 1.89 | 2.79 | 0.28 |
| doubt | 1.88 | 2.78 | 0.28 |
| debrief | 1.53 | 2.74 | 0.25 |

Claude, official 13 Sep (Claude 4.7+ tokenizer counts ~1.3x tokens for the same
text - included), with Deepgram speech: Sonnet 5 $2/$10 -> intro 3.58, doubt
3.67, debrief 3.86, tidy 1.21; Opus 5 $5/$25 -> 7.46 / 7.67 / 9.14 / 3.04. Haiku
4.5 $1/$5; Fable 5.1 $10/$50. Supabase Pro (official 13 Sep): 100k MAU, 8 GB DB,
500 peak connections then $10/1,000, 5M messages then $2.50/M.
**His launch story** (1k then 10k sign up; 50% / 70% leave after ~2.5 doubts;
stayers 20 doubts a month; each doubt = room + required debrief; fixed ~₹17,240):
₹3.88 lakh with Sonnet 5 first impression + Flash after; ₹1.42 lakh Sonnet
first + Groq after; ₹2.29 lakh Opus first + Groq after; ₹3.49 lakh all Flash;
~₹69k all Groq. **The stayers dominate, not the leavers** - the "after" model
is the biggest lever; the first impression is ₹7.25 (Sonnet) / ₹15.13 (Opus) per
person, once. He was shown this as an inline interactive widget (journey +
calculator) because tables and formulas had not landed with him.

**"10,000 testers, intro + 2 doubts, ~₹30k?" (13 Sep)** - answered: ₹8,400 Groq /
₹56,500 Flash / ₹91,300 Sonnet-first; with each doubt's room + debrief ₹14,100 /
₹91,200 / ₹1,26,000. You pay because they SPOKE, not because they appeared.
**His "always studying every user / knowledge graph / tweak parameters" worry**
- answered as event-driven: the AI reads each new thing once when it arrives and
writes structured rows (the graph); ratings, thresholds (assessment offer =
`worthAsking`), matching are arithmetic/rules, instant and ₹0; one whole-file
synthesis a week only if something changed (₹0.17 Groq - ₹1 Flash); global
parameter tuning is ours, from aggregate queries, ₹0. The studying is ~4% on top
of what the talking costs. Analogy used: a doctor's patient file.

**First-year growth scenario shown him as a chart (13 Sep, "rough idea")**: MAU
1.5k (Oct 2026) -> 5k (Mar) -> 12k (Sep 2027); each month 50% new tryers, 30%
light (6 doubts), 20% ideal (30 doubts + rooms + debriefs, assessment every
other month); Sonnet 5 first impression in both; fixed ₹15k -> ₹45k/month.
Per user per month: Flash-after ₹37 (to Dec) / ₹59 (from Jan); open-model-after
₹8.9. Bills: Mar ₹3.20 lakh vs ₹69k; Sep ₹7.53 lakh vs ₹1.52 lakh; YEAR ₹43.9
lakh vs ₹9.6 lakh (+18% GST). Ideal users = ~2/3 of the AI bill. 5,000 MAU ≈
130 online at the busiest hour; 5,000 ONLINE AT ONCE ≈ 190k MAU. Not included:
salaries (support, moderation, an engineer), marketing.

Trier (intro + 2 doubts + 1 debrief): ₹7.18 / ₹11.09 / ₹1.11. Regular (12 Sep
usage mix): ₹108 / ₹174 / ~₹17 a month. Worked month told to him: 10k triers +
1k regulars = ~₹1.96 lakh / ~₹3.01 lakh / ~₹44k incl. ~₹16k fixed (₹9,740 of it
his Claude plan); +18% GST on foreign bills without a GSTIN.

**THE CURRENT BUILD IS NOT LEAN, and every budget so far assumed it was.**
`useReading` on /speak (quiet 1200ms), `useIntro` on /hello and `useDebrief` on
/debrief (1400ms) fire a model read every time the text stops changing - about
one per spoken phrase - and the effect cleanup sets `dropped` WITHOUT aborting
the fetch, so superseded reads are still billed. Estimated from the code, not
measured (no mic here): ~15-25 reads per 2-minute doubt plus one more on
/understood, so up to ~₹13 of readings per doubt on Flash instead of ₹0.89. That
alone explains Gemini's 20 free reads/day vanishing on 10 Sep.

**Two scale traps in code**: `crowd.ts` opens a Realtime connection per
signed-out visitor to `/` just to show a count; `Waiting.tsx` puts every
signed-in Home/Rooms viewer on the lobby channel, and lobby presence carries each
whole doubt, so every change is delivered to everyone (1,000 watchers x 1
change/s = over Pro's 500 msg/s cap; uncapped ~₹1 lakh/month at 4 busy hours).

**Supabase Realtime, verified 13 Sep from the official docs**: Free 200 conns /
100 msg/s / 20 presence/s; Pro 500 / 500 / 50; Pro with spend cap OFF 10,000 /
2,500 / 1,000. Billing counts 1 sent + 1 per receiving client; Pro includes 5M a
month, then $2.50 per million.

## 17 Sep - "500 users, 250 rooms at 7-10pm: will it hold?" (his launch target)

His plan: 100-500 users from his evening marketing, him taking doubts himself,
never saying "7-10pm" out loud; "we only get one chance", servers must never
go down or run out. Answer given: NOT AS BUILT at 500 online; realistic peak
for 500 sign-ups is maybe 20-50 online, but design for 500 and prove it with a
load test. Breakpoints found (limits checked on official docs 17 Sep):
1. Realtime connections: every open tab holds one, INCLUDING signed-out
   landing visitors (`crowd.ts` subscribes to the lobby just for a count).
   Free 200 / Pro 500 / Pro no spend cap 10,000.
2. Lobby presence fan-out: whole doubt cards in presence, every change
   delivered to every Home/Rooms viewer and landing visitor; "an event is a
   message delivered to or sent from a client"; presence/s Free 20, Pro 50, no
   cap 1,000; over the throughput limit Supabase DISCONNECTS connections, and
   room signalling shares the socket.
3. DB CPU: `ASK_EVERY_MS = 4000` in lobby.ts (each waiting browser calls
   match_me every 4s, pairing everybody under an advisory lock) +
   `REFRESH_MS = 20_000` in Waiting.tsx (open doubts + rooms_for_me per
   viewer). Free = Nano, Pro includes Micro. Break point unknown -> load test.
4. AI: Groq free 8K TPM per model (~2 reads/min); AND our own `EVERYONE` =
   6,000 calls/day would be hit by ~500 people doing 2 doubts + a debrief, so
   the money guard itself would stop reading mid-launch. Groq's paid-tier
   numbers could not be read off their page.
5. Supabase Auth: sign-up/sign-in 30 per 5 min PER IP, token refresh 150/5min
   per IP (configurable) - Jio/Airtel CGNAT and college wifi share IPs.
6. Vercel Hobby: over included usage = wait 30 days; non-commercial only.
   Pro charges overage instead.
7. No TURN key = some pairs cannot connect (first impression, not load).
Proposed: my code fixes (landing without a socket, lobby off whole-card
presence, matcher asks less / pairs centrally, reading provider order + budget
ceiling, Rooms eligibility) then a node load test of 500 fake people against a
SEPARATE test Supabase project; his: Vercel Pro, Supabase Pro + cap off (bigger
compute on launch nights if the test says), raise auth rate limits, paid Groq,
TURN key. Asked him which Supabase plan he is on (unknown).

**Then he asked: how many users on the CURRENT plans, code unchanged?**
Answered (estimate, assuming Supabase Free + Vercel Hobby, unconfirmed):
~20-30 people in an evening. Model used: each online person changes lobby
presence ~once per 90s, every change delivered to everyone watching, so
deliveries/s ~ N^2/90. Free 20/s -> ~40 online at once; Pro 50/s -> ~65; Pro
no cap 1,000/s -> ~300. Free 2M Realtime messages/month runs out at ~20-25
regular nightly users (Pro 5M then $2.50/M). At 300 online with the cap off
the lobby alone is ~10.8M messages a night = ~$27 (~₹2,400) a night - the
code fix is also a cost fix. Hard ceilings: 200 connections Free / 500 Pro.
AI: 0 in production (no key); a free Groq key ~6-10 people a day (200K
tokens/day, 8K/min; reader.ts uses ONE model per provider). Vercel Hobby is not
the first to break (hundreds a night) but non-commercial. DB CPU unknown.

## 17 Sep - "why can't it all run on my system?" (asked again, by voice)

His case: traffic is unknown, the jobs are simple, a big model is not needed -
so cheapest / free / local. **His laptop, measured 17 Sep**: Intel i3-1005G1
(2 cores, 4 threads), 7.8 GB RAM, Intel UHD integrated graphics, NO graphics
card, no Ollama. That settles "on my system": even a small model there
would take minutes per read (estimated, not timed) and serve one person at a time, and the product
would stop whenever the laptop sleeps or his internet drops (it was down while
he asked). **His instinct that a small model may be enough is right** and is
what the blind test should now decide: include small hosted open models
(gpt-oss-20b / an 8B) next to gpt-oss-120b, per task. Already true in code:
`GROQ_MODEL` defaults to `openai/gpt-oss-120b` (swapping it is an env var),
and `EVERYONE` = 6,000 calls/day caps the unknown-traffic bill.

**Matching costs nothing per match** (told him 13 Sep): the one reading per
doubt also returns hidden fields (area, kind of wall, difficulty); pairing is
arithmetic in a Postgres function over the people waiting AT THAT MINUTE.
Little's law: waiting = doubts/hour x minutes waited / 60 -> ~12 at the busiest
minute for 10k triers + 1k regulars, 0-3 off-peak. The real matching problem is
too few people at once, not too many.
