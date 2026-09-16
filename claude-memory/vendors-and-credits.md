---
name: vendors-and-credits
description: "16 Sep 2026 research - every provider Xorics could buy (LLM, speech, SMS, email), and which startup credit programmes a bootstrapped Indian founder is actually eligible for. NASSCOM is the unlock; Groq $10k is the biggest and expires in 90 days."
metadata: 
  node_type: memory
  type: project
  originSessionId: 0af883f0-2638-43b1-bc10-4e106ca47a03
  modified: 2026-09-16T06:49:50.869Z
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
Startups Cloud Start tier $2,000 (needs a working MVP - he has one - runs 2
years, apply today); Microsoft for Startups ~$5,000 Azure; AWS Activate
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

See [[cost-model]] for the per-action rupee figures and [[honest-room-build-state]].
Next concrete step offered and not yet done: **the blind test** - 15 real
doubts through Groq, Sarvam and Flash side by side, decided by reading.
