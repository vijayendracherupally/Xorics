---
name: funding-pipeline
description: "21 Sep 2026 - his goal shifted to getting into an accelerator/grant/funding programme; the complete ranked list, his eligibility profile, and the four dates that matter"
metadata: 
  node_type: memory
  type: project
  originSessionId: 55397292-c65c-463a-8e13-9a9e9b8d4d0e
  modified: 2026-11-17T06:27:58.736Z
---

**21 Sep 2026, his direction:** the product still has technical and UX issues he can see,
but "our main motto for now" is an accelerator, incubator, grant or investment - "the more
days that we spend here, we just don't know what happens on the real launch". He asked for
EVERY programme, India or global, ranked, so he never has to ask "what else is there"
again, plus which ones he is actually eligible for. He does not care about the odds:
"doesn't matter if I get selected or not but you need to list everything".

**The deliverable**: https://claude.ai/artifact/AGgJ3Qo5LYFNV371URiRLY - 49 programmes
ranked in six tiers, 10 more ruled out with reasons, a status selector on every row
(db-backed: read `programs/<id>.status` with ArtifactData to see where each application
stands). Offline copy at `applications/README.md` in the repo.

**HIS ELIGIBILITY PROFILE, answered 21 Sep** (he picked all four fast, as usual):
**22 or under** · **Telangana / Hyderabad** · **will register a Pvt Ltd now** · **can travel
anywhere including the US**. Three of those are unusually strong - under-23 opens the
age-gated fellowship tier (the biggest per-person cheques), student opens a whole category
of funds, and Telangana domicile passes the filter most state-grant applicants fail.

**THE FOUR DATES** (YC and Thiel read from their own pages; the rest need a source check):
- **5 Oct 2026** - Entrepreneur First, Bangalore. **The best structural fit on the list**:
  the only major programme that admits an INDIVIDUAL rather than a team, so being solo is
  the entry condition instead of the objection. Caveat he must know: EF will try to pair
  him with a co-founder and may push him off Xorics.
- **31 Oct 2026** (opens 28 Sep) - WISE EdTech Accelerator, Qatar Foundation, international
  track. Equity-free, education-specific, explicitly pre-seed.
- **2 Nov 2026, 8pm PT** - YC W27. Also apply via **Early Decision**, the track for
  final-year students: funded now, deferred to a batch after graduation, which removes the
  drop-out question.
- **18 Nov 2026** - Techstars Spring 2027 (needs a US flip before it can invest).

**The fork only he can decide: the Thiel Fellowship.** $250,000, no equity, rolling - but
22-or-under AND no degree, and **accepting means dropping out**. It closes permanently the
day his degree is conferred. It is the largest cheque he is personally eligible for and the
one item that trades away the placement runway that [[vijayendra-founder]] records as his
actual safety net. Applying costs nothing; accepting is the decision.

**What I told him is the binding constraint**: every one of the 49 asks a version of "who
uses it and do they come back?", and the honest answer today is nobody. 20-30 real users
for two weeks improves all 49 applications at once and costs under ₹5,000. Stated in two
sentences, then the full list delivered anyway - he asked to apply regardless and that is
his call. Same pattern as [[launch-focus-pmf]].

**Six unlocks, in order**: @xorics.com email (published rejection reasons cite personal
addresses - see [[vendors-and-credits]]) → register the Pvt Ltd (₹8-15k, 10-15 days, a
one-person company is fine) → DPIIT recognition (free, gates the whole Indian government
tier) → 20-30 users → one deck + a 60-second demo → one reusable answers file.

**Best India-specific finds**: **CIE at IIIT Hyderabad** is the highest-value local move -
his city, holds a ₹5 Cr SISFS pool, explicitly incubates EdTech, same campus as T-Hub, and
SISFS (₹20 lakh grant + ₹50 lakh debt) is applied for THROUGH incubators, not the
government. **The Campus Fund** is India's only student-founder VC ($50-100k). **MeitY TIDE
2.0 names Education as a focus area.** NASSCOM 10,000 Startups remains the credits unlock.

**Ruled out, so it is never re-checked**: NIDHI PRAYAS (physical prototype only), Neo
Scholars (North America only), Hult Prize (teams of 2-4), T-Hub Lab32 (two full-time
founders), BIRAC (biotech), Anthropic/OpenAI credits (need institutional equity),
non-Telangana state schemes (domicile), Africa accelerators (residency).

**GSEA becomes eligible the moment any grant lands** (needs ₹45,000 revenue or ₹85,000
raised) - a concrete reason to send the small no-strings ones first: 1517 Medici (~$1,000,
a 5-minute Loom), Roddenberry Catalyst ($2.5-15k, no entity needed), Emergent Ventures
($5,000, draft already written and held for launch numbers).

**24 Sep - two claims I had drafted into his applications that must not stand:**
- "I wrote every line" / "I built all of it alone" (500 Global team + "who writes the code", Alliance evidence, Z Fellows expertise, Thiel, Techstars video). In this project the CODE IS WRITTEN BY CLAUDE (an AI coding agent) at his direction; he owns every product decision and tests every build (his one-line bug reports found real bugs: screen share black for real users, Go in making a doubt vanish). Honest framing: "one founder making every product decision, with an AI coding agent doing the engineering" - a strength in 2026; a technical interview would expose the other version. Never claim he architected or hand-wrote it.
- "The AI never answers" - see [[one-stop-positioning]].
**PearX W27 drafted 24 Sep** (deadline 4 Oct 11:59pm PT). Market bottom-up used sourced counts: AICTE 12.53 lakh B.Tech admissions 2024-25; GitHub Octoverse 2025 180M+ devs, 36M new, India +5.2M. Assumptions stated: 40% practise, 3% pay, Rs 2,000/yr India, $80/yr global -> ~$23M/yr from one year's inflow.

**6 Nov: GOOGLE AI STARTUP BUILDATHON INDIA 2026 - he found it, I had missed it** (opened 23 Oct, after the 21 Sep list; see [[recheck-new-programmes]]). startupbuildathon.com, Google DeepMind + Google Cloud with Hack2skill, NASSCOM, HeadStart. Free. Apply by **13 Nov** (idea, solution, architecture, pitch deck); shortlist by 18 Nov; city rounds 20-21 Nov incl. **Hyderabad**; regional showcase Hyderabad 27 Nov; finale 2 Dec, Google Bengaluru. Solo founders allowed; "existing early-stage startups with a new product idea" allowed; build a NEW product on Google AI and deploy on Google Cloud in two days (Gemini Live is on their list). Judged: founder, product potential, market, architecture, use of Google AI; "initial customer validation and traction" wanted. Top 10 nationally: $5k cash (TDS, paid within 60 days) + $5k Google AI/Cloud credits. Hack2skill T&C (a generic template, "(Client Name)" placeholders left in): 6-month RIGHT OF FIRST REFUSAL on an exclusive licence of everything SUBMITTED - so submit only the new piece, not Xorics' existing code; building on an existing application is contemplated in the copyright clause; photo/video use 10 years; in person at checkpoints; travel not stated. Support: support+Buildathon-GDMxGCS@hack2skill.com.

**9 Nov: FRESH CHECK after YC W27 went in** (searched that day). Open and fitting: Buildathon 13 Nov (Fri) - BUT `applications/buildathon-2026.md` is still the "Xorics Board" draft he rejected 6 Nov ([[core-not-sidekick]]); Techstars Spring 2027 18 Nov ($220k, US flip before investing, solo allowed but teams favoured); Accel Atoms (rolling, Indian founders, pre-product/pre-revenue OK, up to $2M, Atoms X says solo OK, incorporate only once selected). Closed, do not chase: MIT Solve 2027 Global Learning (6 Nov - a real fit, never on the 21 Sep list), Google x Antler Immersion (22 May), Build with Gemini XPRIZE (Aug), Campus Fund Grand Challenge (10 Oct), PearX W27 (4 Oct), EF Bangalore Winter 2027 early deadline (5 Oct). Ruled out: Startup Karnataka ELEVATE (domicile). The tracker artifact's statuses were last touched 22 Sep (EF, Emergent Ventures, Thiel, Z Fellows "applied"; Techstars, Accel Atoms "drafting"; WISE "todo").

**17 Nov: TECHSTARS SPRING 2027 SUBMITTED** (Complete; primary London - "all verticals, founders from all over the world"; alternate Anywhere - AI across any industry but American time zones). Chicago wants Midwest founders, USC needs USC affiliation, Northwestern/Baltimore are healthcare. Deck: https://claude.ai/artifact/LRkfrSPkcJg91p5d8rac3T (11 slides, real screenshots incl. a live xorics.com room and a real Xorics conversation; [N] came-back and [your email] were his to fill). Tracker row techstars-s27 set to applied. Fresh check same day: Startup India NSA 6.0 Student Innovator route closes 20 Nov (pool Rs 25 lakh, per-winner ~Rs 3-6 lakh by age group); IndiaAI Fellowship 2026-27 (MeitY, up to Rs 1 lakh for B.Tech 2023-27 batch, AI project, ~30 Nov, eligibility rules unconfirmed); EF Bangalore Feb 2027 round 2 on 4 Dec; Accel Atoms rolling; Pitch Karo India 28 Nov (Rs 3 lakh pool).

**21 Oct: THE BASIS FELLOWSHIP** (he brought it, a PDF of the form): $50k to the person, no equity, no reporting; Orbit (orbit.engineering, neuroscience) founders Khrapko/Green/Pang; always open, applications never expire and can be UPDATED ("Update mine"); no age/degree/nationality limit published; first named fellow a Rhodes Scholar - very high bar. Advice given: apply now, update once real users exist. Draft answers: applications/basis-fellowship.md ("obsessed with, unrelated" and "how did you hear" left for him). Not yet in the pipeline artifact's rows.
