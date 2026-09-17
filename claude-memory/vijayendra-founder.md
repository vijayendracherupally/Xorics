---
name: vijayendra-founder
description: "Who Vijayendra is, how he works, and how he wants to be communicated with"
metadata: 
  node_type: memory
  type: user
  originSessionId: 5fe69f2c-4f48-449c-b92e-94141f4264fa
  modified: 2026-09-17T12:44:40.808Z
---

Vijayendra Cherupally (vijayendracherupally@gmail.com). Solo founder of
[[honest-room-project]], bootstrapped, going all in — around five hours a day,
with his own placement prep taking the hit.

He is a student in the exact cohort he is building for: Indian, preparing for
DSA / coding interviews. He can program but has never built for the web —
HTTP, databases, auth, browsers, deployment and WebRTC are all new. He asked me
to own the code and write it so anyone can debug it later, while he owns every
product decision: *"if anything comes up with taking decisions or product design
or anything, as a CEO it is my responsibility — and just say it."*

How he works:
- He talks rather than types. Long spoken prompts, punctuation from
  transcription. Read for intent, not literal phrasing.
- He explicitly asked for brutal honesty and facts, and for questions — many of
  them — because he is spending his own time and money and does not want it
  wasted.
- He responds well to structured multiple-choice questions and answers fast.
- He will reject work that is merely competent. He rejected a full design set as
  too ordinary and said he had expected me to take the safe path.
- He gets impatient with large deliverables that miss. Prefer a small direction
  check over a big finished artefact when the direction is uncertain.

What the 7 September 2026 session added:

- **He rejects merely competent work, repeatedly.** Three full design
  directions were thrown out before one was approved. Do not treat the first
  polished version as finished; expect at least one "we can do better" and
  come back with a genuinely new idea rather than a refinement.
- **He sends short corrections mid-turn.** One or two lines, often while work
  is still running. They are high signal and usually right. Examples that all
  turned out to be real bugs: the type was too small to read, you could not fix
  a mis-heard word without stopping the microphone, the microphone stayed on
  in an empty room, and copy implying somebody had "said enough" contradicted
  the product's own thesis.
- **He will not judge the product until he has used it himself.** *"You try it
  out loud before saying your word."* So the highest-value thing is nearly
  always making something he can actually run, not another artefact to look at.
- **He notices when copy contradicts the model.** Check every user-facing line
  against the thesis before shipping it.
- **He answers structured multiple-choice questions fast and well**, and will
  often answer outside the options with something better than what was offered.
  Read the free-text answer carefully; it is usually a design improvement.

What the 9 September 2026 session added:

- **"Not up to the mark" is a real signal, not a mood, and it is usually about
  craft rather than correctness.** He said it three times in one day while
  typecheck, lint, eleven suites and the build were all green. Each time there
  was a measurable cause underneath it — no hover states anywhere, a verdict at
  76px, panels three times longer than they needed to be. **Go and measure
  something rather than asking him what he means**; he is describing a feeling
  that has a fact under it, and finding the fact is the job. See
  [[honest-room-craft-debt]].
- **"Keep building" means keep building.** He said it four separate times, and
  twice while going out. Do not stop to report after every step and do not send
  blocking questions; do the work, flag genuine forks in the report, and keep
  moving. When something is genuinely his to decide, note it and carry on with
  everything else.
- **He skips his own blockers rather than holding up the work** — "if there is
  anything from my side, skip for now and continue building". So never leave a
  session idling on something only he can do.
- **He speaks through transcription and the text arrives garbled.** "no matter
  how much above it, I never give a professional touch" meant *however much we
  work on it, it never feels professional*. Read for intent; if a sentence has
  two readings and they lead to different work, say which one you acted on
  rather than guessing silently.

What the 9 September 2026 sessions added:

- **When he lists faults, they are real and they are usually a CLASS, not
  instances.** He gave five in one message and called them "very tiny bugs that
  you are missing this is what makes it worst design". Two of the five turned
  out to be the same mistake in two places (a pending state rendering as a
  finding; a gate rendering as a wall). Look for the pattern before fixing the
  instance.
- **"Imagine yourself as a user, founder, engineer, product designer" is his
  most repeated instruction and he means it literally.** Both of the worst bugs
  found on 9 September were invisible from a code review and obvious the moment
  you imagine one real person on a real network doing the obvious thing.
- **He answers a design question with a reference, and the reference is exact.**
  "Take chess.com as standard example" first read as a visual note; when asked,
  he meant the RULES - matched or told there is no match, abort if you do not
  turn up, suspension for repeats, and go do your own work while you wait. Ask
  what a reference means before building to it. See [[honest-room-minimalism]].
- **He delegates real decisions and expects them taken.** Asked to settle the
  type scale he said "i'll leave this to you choose what makes the platform
  better". Take it, decide on measurement, and write down the reasoning - do not
  hand it back.
- **He rules things OUT as clearly as he rules them in.** On detecting silent or
  bot-like users: "we can never judge", it would come from feedback instead. A
  refusal to build is as much an instruction as a request.

What the 9 September 2026 late sessions added:

- **A one-line bug report from him is always real, and never where he points.**
  "screen share is not working" was a React effect keyed on an object that never
  changes identity. "i could only see if i say all reqirments i could post else
  not" was a disabled button with no copy on it. **Take the report as evidence
  that something is wrong, then go and find what.** He is describing the symptom
  he can see, not diagnosing it, and he is not expected to.
- **He reports several things in one message and they are usually one instinct.**
  Editable round columns, understanding "12" as 12 LPA, and the blocked publish
  button read as three requests; all three are *the product should meet the
  person where they are rather than make them learn its format*. Find the
  instinct and the fixes fall out together. Same pattern as his five faults.
- **"Don't think about cost" is about ambition, not about mechanism.** He said
  *"i always say infuse AI at any stage required don't think about cost we need
  to make it intelligent enough to understand user and same to all features"*.
  He owns the outcome; the engineering call is still mine to make and to STATE.
  A pure function was right for package-reading and he was told exactly why, with
  the offer to add a model behind it. Do not silently pick the cheap answer, and
  do not add a model call just to look responsive to the instruction.
  See [[adapt-to-the-user]].
- **He asks "how?" when a step is his to do, and he means the literal steps.**
  Answer with the actual clicks, name the dead ends first (the password-reset
  email that goes to a domain with no mailbox), and do not hand back a plan.

What the 10 September 2026 session added:

- **"No professionalism" was, again, four measurable faults under one feeling.**
  He said routes "break", you must go home to reach anything, sizes are "way too
  high / way too low", and the mic "doesn't seem to be placed at the right
  place". Measured first: no navigation at all, 1.0-1.7s between screens, nine
  button heights (20-175px), five microphones. All fixed the same day. See
  [[big-tech-navigation]].
- **He names products as the standard and means their conventions literally**:
  Reddit, Instagram, WhatsApp, Apple, Uber - tab bars, full-width buttons on a
  phone, a close on compose, the mic dead centre. Not "polish".
- **Asked one structured question with ASCII previews, he took the recommended
  option at once** (five tabs, mic in the middle). One question on the genuinely
  structural fork, everything else decided and stated, was the right balance.
- **"Keep building" covered a structural change without a second question.**
  Offered the lobby-across-tabs fix as the next step, he said "yeah keep
  building"; it was done, proven on a private topic, and reported.
- **"Save everything into memory" at the end of a session** - he expects the
  next session to pick up without re-deriving anything.

What the 10 September evening added:

- **Six faults in one message again: four real bugs, two copy.** "The cursor
  won't go where I tap" was words-still-being-transcribed not being in the
  textarea. "Go in makes the doubt disappear" was a protocol path (a knocker
  with no doubt of their own) that no test had ever exercised. Reproduce first,
  show the old behaviour failing, then fix - he gets the mechanism in the report.
- **He proposes an architecture when the real cause is operational.** He asked
  whether to run a local LLM because the reading "is not capable of
  understanding" multiple doubts. The causes were our prompt (one wall only)
  and the free Gemini tier running out so a canned word list answered. Answer
  with what was actually wrong and say plainly why his proposal would not help
  (weaker, slower, no hosting) - then do the fix.
- **"Don't be so detailist" is the minimalism rule again, and it recurs.** Any
  sentence explaining our own mechanism, on any screen, is a candidate. He
  noticed "go anywhere, we will make a sound" specifically: no professional
  product narrates its notifications.
- **He tests on his own machine with a real mic**, via his own `npm run dev`,
  and posts real content (a write-up on 10 Sep).

What the 12 September session added:

- **"Recall and tell me what is going on" wants a status report, not work.**
  Read memory, check what changed since (nothing had, that time), and answer.
- **A long spoken wish list is several features with product forks inside.**
  Four structured questions with a recommended option each, asked once, and he
  took all four recommendations - then corrected two mid-turn ("the 20 sec is not
  optional", "give them a text option"). Fold mid-turn corrections in at once.
- **He is willing to trade a stated promise for a better product** (rooms now
  keep who you sat with). Name the promise that changes and change the copy with
  it - never let the old sentence stay on screen. See [[know-the-user]].

What the 13 September session added:

- **Cost explanations as tables, formulas and even an interactive calculator did
  not land** - "I still don't understand" three times running. Answer his literal
  question FIRST with the one number he asked for, then explain with a plain
  analogy and named example people (Riya with 30 doubts, Arjun with 2). Keep one
  setup in the story; three columns of providers lost him.
- **He pictures the system as always watching and re-analysing every user.** The
  framing that answers it: always ON the user, only WORKS when something new
  happens (event-driven), plus a weekly whole-file study. See [[cost-model]].
- **He wants the name changed** - see [[platform-name]].
- **The cost deep-dive overwhelmed him** - after 12,000-user budgets, crore-scale
  numbers and four architecture diagrams in one session he said he was "stuck",
  had lost the clear vision, and asked what to do, "be genuine". Scale
  projections for a product with zero users made a small next step look like a
  mountain. Answer at the size of the NEXT step unless he asks for the far view;
  own the part of it that was mine. Advice given: fix one-read-per-doubt + sign-in
  on AI routes + deploy, then 10-20 classmates for 2-3 weeks, decide from real
  usage; protect his placements (final year, mid-September = placement season).

What 17 September added:

- **The 13 Sep pattern recurred.** A day of free tiers, credit programmes, a
  500-user capacity plan and "₹2,400 a night" ended with him at "rock bottom",
  concluding the concept is clear and real but "eventually we need VC funding".
  I had again answered at launch scale for a product with zero users. Told him:
  VCs fund proof (people who come back), not ideas; proof is cheap (free setup
  holds ~20-30 an evening, first 100 ~₹4k/month); the order is list -> small
  launch -> second-week return -> company + incubator -> investors with numbers;
  and his placements are runway, not a distraction. **Default to the size of
  the next step; give the far view only when he asks, and say what it does NOT
  change about the next step.**
- Xorics is not a registered company; he will register once users are
  consistent (see [[vendors-and-credits]]).
- **An example he gives while explaining his thinking is NOT a feature
  request.** He described the Reddit "first answer wins" problem with a Two Sum
  rotation example; I made it an engine rule with safeguards and a build item.
  He stopped me: "never consider it as an engine... I was just to mention my
  thought process." When he is sharing intuition, reflect it back and use it
  in the story; ask before turning it into work. See [[why-xorics-exists]].

Accounts and environment facts he confirmed: the Vercel and Supabase projects
are on his main account (`vijayendracherupally`, team `temp-7820`); an older
experimental Vercel account exists and should not be used.
