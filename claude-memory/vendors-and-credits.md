---
name: vendors-and-credits
description: "16 Sep 2026 research - every provider Xorics could buy (LLM, speech, SMS, email), and which startup credit programmes a bootstrapped Indian founder is actually eligible for. NASSCOM is the unlock; Groq $10k is the biggest and expires in 90 days."
metadata: 
  node_type: memory
  type: project
  originSessionId: 0af883f0-2638-43b1-bc10-4e106ca47a03
  modified: 2026-09-18T06:34:32.257Z
---

Researched 16 Sep 2026 after he asked for "a list of providers and which give
grants". Two live artifacts hold the detail:
**Vendor stack + credits**: https://claude.ai/artifact/HUWxNF2v9ZiCSUakxgZCGC
(db-backed tracker - read `programmes/<id>.status` with ArtifactData to see
where each application stands)
**Launch cash calculator**: https://claude.ai/artifact/B82SN2uCMyLr9zYPJHT8cS

**THE CATEGORY ERROR HE KEEPS MAKING, worth catching early.** He has now
evaluated ChatGPT Plus (12 Sep), Smallest AI and Wispr Flow as infrastructure.
All three are priced **per seat** - products for one person. Wispr Flow has no
developer API at all (checked their pricing page); at 10k users it would be
$120k/month. The test to give him: **does the price say "/user"?** Then it is a
product you can use yourself, not something that can serve your users. Per
minute / per token / per 1,000 requests = infrastructure. Smallest AI is also
text-to-speech-first, and **Xorics never speaks aloud** - no TTS anywhere in
the product, by design.

**THE BIG FIND: NASSCOM 10,000 Startups is the unlock.** Indian, zero equity,
admits bootstrapped founders. Brings ~$25k of partner credits (AWS $5k/2yr,
GCP up to $100k, DigitalOcean $1k) AND makes him accelerator-affiliated -
which is the exact gate blocking Vercel ($30k), Supabase ($3k) and Google's
AI-first tier ($350k). One application converts three "no"s to "maybe".

**Open to him now** (bootstrapped, no partner needed): Groq for Startups
**up to $10,000 - but credits expire 90 days after award and review takes
3-14 business days, so apply ~2 weeks BEFORE launch, not now**; Google for
Startups Cloud Start tier $2,000 (CORRECTED 18 Sep from Google's own page:
the credits last ONE year, not two; see the 18 Sep section); Microsoft for Startups ~$5,000 Azure; AWS Activate
Founders $1,000; NVIDIA Inception free; Deepgram $200 no card. Published
rejection reasons: **a personal email address and a weak company site** - so
he must create an **@xorics.com address before applying to anything**.
**Closed to him**: Anthropic and OpenAI startup credits both require equity
funding from institutional investors. Community/events are open; credits are not.

**SARVAM AI is the genuine find for this product** (Indian, INR billing, no
forex or import GST). Saaras v3 speech-to-text **₹30/hour = ₹0.50/min, same as
Deepgram, and it STREAMS** (so it drops into listen.ts the way Deepgram does,
unlike Groq Whisper which is batch-only) - trained on 1M+ hours of real Indian
audio with explicit Hinglish/code-mixing support. That directly answers the
Indian-English accuracy risk. Their GLM 5.3 Flash is ₹13.5/₹45 per 1M tokens
≈ ₹0.14 a doubt, about the same as Groq. ₹100 free on signup.
Cheapest speech overall is Groq Whisper large-v3-turbo at ₹0.06/min (batch).
Cheapest LLM tokens: DeepInfra, then Sarvam/Groq ~₹0.15 a doubt.

**SMS: ₹0.10-0.15 on Indian gateways (Fast2SMS, MSG91) vs ~₹4.40 on Twilio
Verify** - 35x, and at 10k users that is ₹1,500 vs ₹55,000. Supabase Auth takes
a custom hook for an Indian gateway. **DLT registration is ~₹11,800 one-time**
(₹5,900 principal entity + ₹5,900 header) - a TRAI requirement, payable
whatever gateway he picks, and NOT in any earlier budget. Email: Amazon SES
₹0.009 and Zoho ZeptoMail ₹0.022 both beat Resend; Brevo's free tier (300/day)
is 3x Resend's.

**Still true and unbudgeted**: Vercel Pro (~₹1,800/mo, Hobby is
non-commercial), Turnstile on sign-up (free, and the only thing between a bot
farm and his SMS balance - the 6,000/day `EVERYONE` cap protects model spend
only), and the 95/day email cap in checks.sql which makes 10,000 sign-ups
arithmetically impossible as coded.

## 17 Sep - verdict given: what he is GENUINELY eligible for

Facts used: Indian, full-time final-year student, solo, no company, live
product, zero real users, @xorics.com mail set up on Zoho 17 Sep (MX + DKIM
confirmed live; SPF in Hostinger, not yet visible publicly).
Apply now: Emergent Ventures India, college incubator/E-Cell, TIDE 2.0 EiR (if
an incubator has a call open), AI Grants India. Eligible but wait for users:
Campus Fund, Y Combinator (Winter 2027 deadline ~early Nov). Near launch
(credits expire): Groq for Startups, Microsoft $1,000, Deepgram $200; Google
Start / AWS Founders only if the form accepts no company and only if we use
them. Not now: Antler (full-time), Accel Atoms (long shot), NIDHI-EIR (after
graduating), Startup India Seed Fund / NASSCOM / NVIDIA Inception / Microsoft
+$4,000 (need a company), Vercel/Supabase credits (partner-gated),
Anthropic/OpenAI (institutional funding).

## 17 Sep - business email: he needs one to apply

Most applications ask for a business email. Recommended Zoho Mail Forever
Free (5 users, 5 GB each, one custom domain, web + app only, no IMAP; still
offered in India per 2026 reviews) with an address in his own name at
xorics.com. DNS at Hostinger: ADD Zoho's TXT verification, MX, SPF and DKIM,
never touch A @ 76.76.21.21 or CNAME www; one SPF record on the root (Resend
later uses the send. subdomain, no clash). Hostinger's free email is only for
.ai/.io/.net/.org bought for 2+ years; Business Email ~₹69/month otherwise.
Offered to check the records with dns.google once added, and to put the
address on /privacy (the missing contact address).

## 17 Sep - money, not credits: grants and idea-stage investors (he asked)

For a final-year student, solo, no company, live product, no users. Checked
17 Sep (mostly aggregators - confirm on each official page before applying):
- **Emergent Ventures India** (Mercatus): $1k-$50k grants, no equity, rolling,
  individuals (2026 cohort had 16-18 year olds). Best first try.
- **MeitY TIDE 2.0 EiR**: up to ₹4 lakh stipend + 1 yr pre-incubation for
  idea-stage individuals/students, via listed incubators (IIT Hyderabad's ITIC
  is one); ₹7 lakh grant for MVP stage. 2026 status of the scheme unclear -
  ask an incubator if a call is open.
- **College incubator / E-Cell / IIC**: ask which college; incubation is also
  the "partner" that unlocks gated credits.
- **AI Grants India** (aigrants.in): free AI model keys for Indian builders
  incl. students; amounts NOT published; treat with care.
- **Campus Fund** (VC for student founders: current students, grads within 3
  years, dropouts; reportedly $50k-$100k; Fund III). WARNING: campus.fund is an
  unrelated trading site - do not link it.
- **Y Combinator**: $500k standard ($125k for 7% + $375k SAFE); solo and
  idea-stage accepted; next deadline reportedly early Nov for Winter 2027 -
  check ycombinator.com/apply.
- **Antler India**: pre-product, reported ~₹4 Cr for 11%; wants full-time.
- **Accel Atoms**: pre-seed cohorts, up to $1-2M in the AI cohort; competitive.
- After graduating: **NIDHI-EIR** up to ₹30,000/month x 12 (full-time students
  NOT eligible). After registering: **Startup India Seed Fund** up to ₹20 lakh
  via incubators, DPIIT + under 2 years; last window closed 31 May 2026.
Asked his state + college (state schemes depend on it; do not assume Telangana).
Offered to draft Emergent Ventures / incubator / Campus Fund applications.

## 17 Sep - XORICS IS NOT A REGISTERED COMPANY (his words)

He has only bought the domain; he will register a company "if after launch
users are consistent". The 16 Sep vendor page was written as if a company
existed and never asked - so "Microsoft ~$5,000" is really $1,000 for him,
and NVIDIA Inception (must be incorporated) and NASSCOM (DPIIT recognition
often needed = Pvt Ltd/LLP/partnership) are NOT open, though the page listed
them as "open to you right now". He asked, confused, why Azure had not been
explained before and whether we are missing programmes. Answer: it was on the
page, but sorted by money instead of by (a) no company needed and (b) what it
would pay for in Xorics - fix that framing everywhere. Groq for Startups
publishes no eligibility; Google Start tier: see the 18 Sep section (founded
within 5 years per Google's page, not 24 months); AWS Activate Founders wants a
company website. Offered to correct the page; not done yet.

## 17 Sep - Azure (Microsoft for Startups), checked on Microsoft Learn

No investor needed: **$1,000 for 90 days** on sign-up, then **+$4,000 for 180
days after business verification** (registered legal business, address,
registration details; up to 7 business days; within 90 days of redeeming).
Must activate within 90 days of accepting the agreement - so, like Groq, apply
close to launch. Credit card required. "Already redeemed" if that Microsoft
account took Azure credits from another programme (e.g. the $200 free trial) -
use a fresh one. Up to $150K later needs sustained Azure usage; the $100K
investor offer needs a partner referral code. **Credits cover only what
Microsoft bills itself**: Azure OpenAI GPT models, Phi, Azure Speech (F0 free
tier 5 audio hours/month on top). NOT Claude, Marketplace/partner models, and
of course not Groq, Vercel or Supabase. Whether gpt-oss on Azure counts was not
confirmed. Using it = an Azure OpenAI adapter in reader.ts and possibly Azure
Speech as a listen engine (token-based, direct from the browser like Deepgram).

## 17 Sep - the FREE tiers, checked on the providers' own pages

He felt we were "on the costliest, traditional path", circling three models,
while YouTube runs agents/RAG "for free". Checked that day:
- **Groq free**: gpt-oss-120b and gpt-oss-20b each 30 RPM, 1K RPD, **8K TPM**,
  200K TPD (qwen3.8-27b the same); whisper-large-v3(-turbo) 20 RPM, 2K RPD,
  7.2K audio s/hour, **28.8K audio s/day = 8 hours of speech a day free**.
  Groq does NOT train on inputs, account-wide, free tier included (their data
  page + services agreement); Zero Data Retention is a switch.
- **Cerebras "Free Trial"** (name suggests it may not last): gpt-oss-120b and
  qwen-3.8-27b each 5 RPM, 30K uncached TPM, 1M TPD.
- **Cloudflare Workers AI**: 10,000 neurons/day free on both plans, then
  $0.011/1,000. gpt-oss-20b 18,182 in / 27,273 out neurons per M tokens;
  gpt-oss-120b 31,818 / 68,182; Whisper large-v3-turbo 46.63 neurons/min
  (~214 min/day if spent only on speech).
- **Gemini free tier: "Used to improve our products: Yes"** on every model
  (paid: No). So a free Gemini key trains on users' words - and GEMINI is FIRST
  in reader.ts's chain. Flash-Lite 2.5 paid $0.10/$0.40.
- **OpenRouter :free**: 20 RPM, 50/day without credits, 1,000/day after $10.
- **Zapier Chatbots**: free = 2 chatbots (trial: 500KB knowledge each) - a
  help-desk bot answering from a business's documents, the wrong shape for
  Xorics. Not a missed shortcut.
My rough estimate: a doubt's 4 reads ~15-20K tokens, so ~a dozen doubts/day per
Groq model; stacked free tiers maybe ~150 doubts/day, but per-minute limits
(8K TPM, 5 RPM) mean a busy minute falls through to a paid key.

See [[cost-model]] for the per-action rupee figures and [[honest-room-build-state]].
Next concrete step offered and not yet done: **the blind test** - 15 real
doubts through Groq, Sarvam and Flash side by side, decided by reading.

## 18 Sep - "can the Google Cloud startup program help with API cost?"

Checked on Google's own pages (startup.google.com/cloud, ai.google.dev billing
+ google-ai-plans, developers.google.com/program):
- **Start tier**: up to $2,000, "to use over a year"; for startups without
  equity funding; founded within 5 years; public company website; company
  email on the same domain; a GCP account + billing ID. Incorporation is not
  on Google's page, but third-party guides say papers are asked for - he has
  no company, so a refusal is possible. Scale ($200k) / AI ($350k) need
  institutional funding - closed to him.
- **It pays for exactly one line of Xorics' bill: the reading, and only if
  Gemini does it.** Not Deepgram, Groq, Sarvam, Supabase, Vercel, Twilio,
  Resend or Cloudflare. Google's own speech-to-text would count, but it can't
  take audio straight from a browser the way Deepgram does, so audio would
  pass through our server (weakens the "cannot keep it" promise).
- reader.ts calls the AI Studio endpoint (`generativelanguage.googleapis.com`,
  `GEMINI_API_KEY`, model via `GEMINI_MODEL`, Gemini first in the chain) - so
  credits = a billed key in Vercel, no code change.
- **Gotchas**: the $300 welcome/free-trial credit does NOT pay for the Gemini
  API on accounts opened after 2 Mar 2026. New accounts are on Prepay: buy at
  least $5 of prepaid credit first, then "eligible" Cloud credits are used
  before it; if the prepay balance hits $0, credits stop being used. Google's
  Gemini page never names which credits are eligible; third-party guides say
  startup credits are. If not, Gemini on Vertex AI is plainly a Cloud service
  (a small reader.ts adapter).
- **Bonus: the paid tier does not train on users' words** (the free Gemini
  tier does) - credits fix /privacy's "free plans may train on it" for Gemini.
- **No-company route**: Google AI Pro carries Developer Program premium, $10
  of Cloud credit a month, usable on the Gemini API (same $5 prepay dance).
  Whether free AI Pro via partner/student offers counts: Google doesn't say.
- Advice given: apply once the launch date is fixed (1-year clock), alongside
  Groq for Startups; only worth it if Gemini reads well in the blind test.
  $2,000 ~ Rs 1.7 lakh ~ tens of thousands of doubts on Flash at today's price
  (halved from 1 Jan 2027 when 3.6 Flash doubles).

## 20 Sep - EMERGENT VENTURES INDIA: DRAFTED, HELD UNTIL LAUNCH (his decision)

He sent the form (https://mercatus.tfaforms.net/5099527) and said "we are gonna apply
and select for it at any cost". Draft lives in `applications/emergent-ventures-india.md`
(in the repo, so it backs up).

**THE CONSTRAINT THAT DECIDED EVERYTHING: "only one application per applicant and
project."** One shot with Xorics, ever. So the version Tyler reads must have real rooms
behind it. **He chose: submit AFTER a real launch**, not now. Rolling admissions, so
nothing is lost by waiting 2-4 weeks. **Ask: US$5,000** (he picked it over my
recommended $10,000 - so it is inference + infrastructure + DLT/SMS + load testing, with
NO personal runway line; EV's own words are "change the trajectory of your life", so if
he ever wants a stronger story, moving ~$2,000 of it to runway is one number to change).
**Consensus view he chose: "teaching is the best way to learn"** - a poster cliche he
takes literally enough to have built on, with the twist that the explainer gets the
better end, so peer help is not charity needing incentives.

**Form facts (read off the live form, not guessed)**: "India" is its OWN region option -
picking "Asia (outside of India)" routes out of the EV India pool. 1500 words, must
stand alone. **NO PDFs** (doc/docx/png/jpg/xlsx only). There is a **Multimedia URL**
field - a 60-90s unlisted recording of a real room is the strongest supplement and
almost nobody does it. Four required parts: your story ("we probably don't care much
about your formal education, credentials, or awards"), ONE consensus view you agree with
(their reverse-contrarian trick question), the idea + what is new/unusual, then
budget/timeline/supporters. Use the @xorics.com address (Email Type: Work) - a personal
gmail is a published rejection reason.

**Calibration from cohort 19 (Sep 2026)**: heavily deep tech (reusable rockets,
lithography sensors, point-of-care diagnostics, Ramanujan-tau). Software DOES win
though - Delhi courts tracker, AltShows ticketing, Flake AI (winner aged 14), Artemis,
Sakshya. Many winners are 13-17 with prototypes; his edge over them is a SHIPPED live
product, which is exactly why zero users had to be fixed first.

**The positioning that works** (not "a study app"): content is infinite and free, AI
answers anything instantly, so the scarce thing is a peer at your level to think out
loud with - and that is a COORDINATION problem, which software solves. The four
"unusual" points are all real code: the AI refuses to answer (it restates your problem
for the stranger, then gets out of the way), rating against the PROBLEM not other
people, matching on HOW you are stuck not the topic tag, and humility enforced in code
(the "you are / you have" filter) rather than asked for in a prompt.

**The launch gate blocking submission** (all already on the build list): model keys into
Vercel + redeploy + verify live, TURN key, the two-network call test, launch to even
30-50 people, record one room. See [[honest-room-build-state]] and [[cost-model]].
