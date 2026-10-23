# The voice partner — design, 22 October 2026 (rebuilt 23 October)

Status: **built 22 Oct, rebuilt 23 Oct after his first real try.** His idea (22
Oct): when somebody comes with a doubt, they talk it through with a voice agent
that behaves like a patient peer. Talking only: no code editor, no live coding,
"maybe in future, not now". The reference he gave is the AI voice interviewer at
Ethos, for its patience and the time it gives people.

**How I read "whatever the doubt shows up, it's completely on the voice agents":**
every doubt can be talked through with the agent, by voice, from the first word.
People stay as a second choice unless he says otherwise (decision 1 below).

## 00. Rebuilt again, 23 October evening - read this first

Sections 0 to 6 describe a pipeline (Whisper phrase by phrase, a turn check,
a reply model, smallest.ai voices) that is now ONLY the fallback
(`app/talk/legacy.tsx`). His test of it: it stopped "for every minute sound"
(7 of 13 turns answered one word), the voice sounded "illiterate" next to
Ethos's, nothing was kept, it was nowhere on Home, and there was a Start
button after saying a doubt. What runs now is ONE model that hears and
speaks - Gemini Live (`gemini-3.8-live`, free key) - called Xorics, the
centre tab, starting the moment it is opened, keeping every conversation
(`/talks`) and remembering the notes. Measured numbers, the gate that stops a
"yeah" from interrupting it, and what is not yet verified: CLAUDE.md, "23
October, evening - Xorics, live". Decision 1 below (agent first, people
second) is what put it in the centre of the tab bar.

## 0. Rebuilt 23 October — read this before sections 4 to 6

His verdict on the first version: "pathetic... it won't even listen to me. Even
if I say I don't know, it just keeps on asking me a question... what type of an
agent really starts right away asking questions?" and "you got to calculate it
properly. You simply can't live in assumptions." Every one of those was a rule
in this document, not the model:

| What he hit | The rule that caused it | Now |
|---|---|---|
| It cut in while he was thinking | "A finished thought + 1.5s → reply", and the speech model puts a full stop on EVERY phrase, so every pause was a finished thought | Whose turn it is comes from the words (our guess, or a small model when the words can't say) AND from **his own measured pauses** (`waitFor` in talk.ts): a person who pauses 4s mid-thought is waited for longer. If they start again while the reply is being made, the reply is dropped, their words are put back together, and that pause is learned. |
| "I don't know" got another question | Rung 0 was questions only, three "I don't know"s were needed before a hint, and a judge swapped helpful replies for canned questions | No ladder, no judge. The reply model is told to think about the person first; after "I don't know" it changes what it is doing (a concrete piece, "which part is fuzzy?", or an offer to explain), and after two it explains plainly. |
| No proper start | It introduced itself and went straight into the doubt | "Hey! I'm your Xorics study partner. I'm an AI... What are you working on?" Then it listens fully, says the doubt back, and asks once how they want to go: together, a hint, or just explain. Their choice is followed (and the screen has A HINT / JUST EXPLAIN IT). |
| Shallow replies | Lowest thinking, 900 tokens | gpt-oss-120b at medium thinking (1.0–1.2s, measured), the notes made once at medium, smallest models last. Free tier only, his call 23 Oct. |
| "Assumptions" | Turn timing was never measured on a person | Every turn's numbers (never words) are logged: verdict, who decided, how long the check took, their pauses, how long we waited, cut-ins, interruptions, reply and first-sound times. `/talk?debug` shows the table on the last screen with a COPY button. |

Tested before he touches it: `server/sim-talk.ts` (a model plays students who
pause, say "I don't know", ramble, want it explained, chat first) through the
shipping turn rules and the real models; and in the browser with a fake,
muted microphone. A model judging its own answer-giving is gone; correctness
rests on the notes and the instruction to say "I'm not sure".

---

## 1. What Ethos gets right, and what to avoid

Ethos (London, an expert network) onboards people with a 15–20 minute AI voice
interview: it asks follow-ups, it is not a test, and **that one call is the input
to its matching engine.**

- **Take:** patience, follow-up questions instead of a script, and the
  conversation as the way the system learns the person. Our engine has wanted
  that input since 13 Sep. Rooms can never give it, because rooms are never heard.
- **Avoid:** reviewers call Ethos's interview "pushy". There, the agent is the
  one with a goal. Here, the student has the goal and the agent serves it.

## 2. Measured on 22 Oct, before designing

| Step | Measured | Note |
|---|---|---|
| Hearing a phrase (Whisper on Groq) | 0.23–0.53s | 21 Oct, real Indian-accent clips |
| Thinking a two-sentence reply (gpt-oss-120b, low effort) | 0.76s total, 0.40s of it queueing | free tier |
| Speaking one short sentence (smallest.ai lightning-v3.1) | 0.82s to first audio | three runs, same each time |
| Speaking two sentences in one request | 1.8s to first audio | **so speak sentence by sentence**; a streaming endpoint exists |
| Indian voices available | 144 of 234 | Telugu, Tamil, Hindi and others; male and female |

**The finding that shapes the design:** told only "never give the answer",
the model gave away the key idea in its first reply ("the fast pointer would
have to skip over the slow one forever, which can't happen"). A prompt is a
request. Not giving the answer away has to be enforced in code (section 6),
the same way the humility rule already is.

## 3. Who it is

- **A peer, not a teacher, not an assistant.** It sounds like a student a little
  ahead of you who is curious about how you're thinking. It never lectures.
- **Short turns: one to three sentences, one question at a time.** Never a
  monologue. Shorter is better teaching *and* cheaper, since the voice is paid
  per word.
- **No empty praise.** No "Great question!" or "Excellent!". It acknowledges
  what is actually right ("yes, that's exactly the part that matters").
- **The humility rule applies to every spoken word.** Nothing it says about
  the person is a verdict ("you don't understand recursion"). The same filter
  (`judges()` in answer.ts) runs on every sentence before it is spoken.
- **Voice:** Indian English, warm, unhurried. A male and a female voice to
  choose from (default picked in the test).
- **Language:** it understands Hinglish. It replies in English for v1;
  Hindi and Telugu later (the voices already speak them).
- **It is always an AI.** It says so in its first line, and it says yes if
  asked "are you a real person?". "Human behaviour" means how it talks, never
  pretending to be human.

## 4. Patience: when it speaks and when it waits (22 Oct — SUPERSEDED by section 0)

This is the Ethos quality, and it is the opposite of how voice assistants are
tuned. Assistants answer after half a second of quiet. A student working
something out goes quiet for five.

- **A finished thought + 1.5s of quiet → it replies.** A finished thought is
  a question, "that's where I'm stuck", "right?", or a complete sentence.
- **An unfinished thought → it waits up to 8s.** Unfinished means it trails
  off: "so then I…", "and", "but", "like".
- **After it has asked a question, it waits up to 60s and says nothing.**
  Then it says one soft line, once: "Take your time — or say 'nudge' and I'll
  give you a hint."
- **Two minutes with nothing said → the microphone pauses.** One tap carries
  on. Tab hidden for 60s → pause (the existing rule).
- **Two buttons, for people who want control:** *Your turn* (it replies now)
  and *I'm thinking* (it holds until they speak). Plus *Nudge* and *End*.
- **They can interrupt it at any moment.** Their voice stops it within about
  0.2s; the local voice gate (`voice.ts`) already detects speech for free. It
  does not repeat what it was cut off saying unless asked.
- **It covers its own thinking time.** A short "mm" or "okay" from cached
  audio plays at once (₹0) while the real reply is being made.
- **Turn detection:** v1 uses the silence rules above plus word rules on the
  last phrase. v2 can add a tiny fast model call that judges "finished or not".

## 5. How a session goes (22 Oct — the ladder in step 5 is GONE, see section 0)

1. **Opening.** "Hi, I'm an AI study partner — tell me what's bugging you,
   take as long as you like." If they came from /speak, it already has the
   doubt: it says the problem back in one or two sentences (the existing
   brief) and asks "did I get that right?".
2. **It listens to the whole thing** without interrupting.
3. **It finds where it breaks.** "Walk me through it with a tiny example —
   say the list goes 1, 2, 3 and back to 2." Small numbers, said out loud.
4. **One question at a time**, each pointing at the gap.
5. **The ladder, spoken, when asked or after about three stuck tries:** a
   nudge, then the approach, then the full idea in words. "Just tell me" is
   always honoured. Their choice beats our method.
6. **Explain it back. This is the signature move.** "Okay, now explain it to
   me like I'm a friend who's never seen it." The agent plays the confused
   friend and asks the friend's questions. That puts his founding idea ("or
   you are the one explaining") into every session. ChatGPT doesn't do it.
7. **Close.** A *Solved / Not yet* tap; one line on what moved, in their own
   words; record lines offered as guesses (keep or drop). Not solved → it stays
   open (no doubt left hanging) and the agent picks it up next time.

**Code:** they never write any. Code is never read aloud: hearing
`for (int i = 0; i < n; i++)` teaches nothing. If they ask to see code, a
short snippet appears on screen as text (decision 3).

## 6. Not giving the answer away: enforced, not asked for (22 Oct — the judge is GONE, see section 0)

- **A hidden plan per doubt, made once at the start and never spoken.** It
  holds the key idea, three hints from weak to strong, the usual wrong turns
  and a tiny example. This call uses medium effort, because correctness
  matters most here.
- **The talker gets the plan plus its current rung on the ladder.**
- **Every drafted sentence is checked before it is spoken:** does it state the
  key idea before the rung allows it? If so, it is dropped and redrawn.
- **Wrong explanations are the other danger.** A confident voice saying
  something false is worse than silence. The plan names the problem only when
  certain; the agent says "I'm not sure" when it isn't. v2: worked examples
  with numbers are checked by running them, invisibly.

## 7. What's on screen (talking only)

- **Black while they talk, paper while it talks.** That is the design system's
  own rule, turned literal.
- **Big captions of what it says,** for noisy hostels, accents and hearing.
  Their own words are weighed as they are on /speak today.
- **The one dock** (`Dock.tsx`), with *Your turn*, *I'm thinking*, *Nudge* and
  *End*.
- **A way to type** when they can't talk (a library, a roommate asleep).
  Typing is a route, not a repair.

## 8. What it knows, and what it keeps

- **Reads:** the doubt said back, their /hello answers, their record, and
  their recent doubts. "Last week it was also *when to move the left pointer*."
- **Keeps:** a short summary of the session, plus record lines proposed with
  their own quoted words (`quoted()` checks them). Everything is deletable.
  **Audio is never kept.** The full transcript stays in their browser.
- **The engine** gets how they got stuck and where it clicked. That is the
  Ethos point: better matches with people later.

## 9. Engineering

**The pipeline:** mic → local voice gate (free) → phrase cutter (`phrases.ts`) →
`/api/hear` (Whisper, Deepgram behind it) → turn decision (browser) → **`/api/talk`
(new)**: the reply streams from the model pool, sentence by sentence, with the
conversation state → each sentence passes the humility and answer-away checks →
smallest.ai speaks it (key stays on the server) → the browser plays it, and can
stop it at any moment.

**Why not one all-in-one speech-to-speech model** (the kind that hears and
speaks directly): it speaks before we can read the words, so the humility
filter and the answer-away check could never run. It is also tuned for
assistants, not for patience. Revisit once those checks can run another way.

**Speed:** about 1.5–2s from when they finish to its first word: hearing
0.3–0.5s, the first sentence 0.4–0.8s, its voice about 0.8s. The cached "mm"
covers the gap. For a partner who is thinking, that is natural; a reply in
0.3s would feel like a machine.

**Capacity, the hard limit:**
- Groq's free tier allows 8,000 tokens a minute per model and Whisper 20 requests a minute.
- One conversation uses about 4 turns a minute, each carrying 2–4k tokens of context.
- **So free tiers carry one or two conversations at once.** Groq's pay-as-you-go
  tier is required before any testers (his).
- Older turns are summarised after about 10, to keep context small.

**Hosting:** Vercel functions can't hold websockets, so each turn is an HTTP
stream. That is fine.

**Phones and other edge cases:**
- **iOS** needs a tap before audio can play: the session starts with a press.
- **Reddit and Instagram in-app browsers** often block the microphone. Testers
  arrive from Reddit DMs, so we detect it and say "open this in Chrome / Safari".
- **A locked screen** stops audio: pause, and resume where it was.
- **Laptop speakers** let the mic hear the agent, which looks like an
  interruption. Echo cancellation is on, the interrupt bar is higher while it
  speaks, and earphones are suggested once.
- **Bluetooth headsets at 8 kHz:** already handled by the capture code.

**When a part fails:**
- hearing down → the browser's engine, or typing;
- thinking down → the next model in the pool;
- voice down → captions only, and the conversation carries on;
- everything down → it says so plainly. Never a dead screen.

## 10. Safety and law

- **18+** as before.
- **Distress (v1, not later).** Placement season plus 20 minutes of talking
  means someone will say "I can't do this anymore" or worse. The agent stops
  the coding talk, answers with care, gives **Tele-MANAS 14416** (free, 24×7,
  government of India) and stays. It never diagnoses. Every session checks for
  this.
- **Abuse aimed at the agent:** it stays calm, warns once, then ends the session.
- **Off-topic** (essays, chit-chat, "write my assignment"): it's for coding and
  CS doubts, and it steers back kindly. That's scope, and it's cost.
- **Privacy, said on /privacy:**
  - audio passes our server and is never stored;
  - the words go to model companies, and free tiers may train on them, so paid
    tiers before testers;
  - we keep the summary and record lines, nothing else.
  - Consent is asked once, at the first session.

## 11. Cost

- A room between two people costs about ₹0 (browser to browser).
- **An AI session costs roughly ₹5–20 per 20 minutes, mostly the voice.** That
  is a rough guess; the test measures it.
- **Keeping it down without hurting the experience:**
  - never pay for silence (the voice gate);
  - short replies;
  - a summarised memory;
  - cached acknowledgements.
- **A daily allowance per person** (decision 4), said plainly when it is
  reached, plus a ceiling for the whole product (like `spend()`).

## 12. How we know it works

Saved on the server, so /stats can see it:
- sessions and minutes;
- the *Solved* tap;
- whether they reached the explain-back;
- whether they came back within 7 days;
- the turn where people quit;
- AI or person, when both are offered.

For the first testers he reads (with consent) where sessions went wrong.

## 13. Why this isn't ChatGPT's voice mode

- **ChatGPT and Gemini already have learning modes** (ChatGPT's study mode,
  Gemini's guided learning), and both have free voice. A reviewer will say so.
- **Our differences have to be felt in the first minute:**
  - it waits while you think;
  - it never hands over the answer first (enforced, not prompted);
  - it makes you explain it back;
  - it remembers how you got stuck last time;
  - it speaks in your accent;
  - a real person is there when you want one.
- Without those, it is a weaker copy of a free product.

## 14. His decisions (my default in bold)

1. **People:** **rooms stay as the second choice** / the agent only.
2. **Identity:** **clearly an AI, a short name, male + female Indian voice to
   choose** / a different identity.
3. **Code:** **only when asked, shown on screen as text, never spoken** / never.
4. **Daily allowance:** **60 minutes a day per person** / unlimited for now.

## 15. Build order

1. **The test (2–3 days), on a hidden route.** Voice only; the patience
   rules; the hidden plan + answer-away check; explain-back; captions; the
   distress line. He tries it out loud first. **It passes when:**
   - it replies within 2s;
   - it never cuts in while he is thinking;
   - it doesn't give the key idea before he asks or is stuck;
   - it sounds like a peer.
2. **Into the flow:** "Talk it through now" after the problem is said back
   (later, /speak itself becomes the start of the conversation). Then memory,
   the server-side measures and /privacy.
3. **5–10 testers.** Read where it broke; one change at a time.

**Before any tester (his):** Groq pay-as-you-go; check smallest.ai's plan
limits; the paperwork from 22 Oct (terms, grievance officer, 18+ before a
session, the bad-day plan, now with the distress line).

## 16. The voice everywhere it helps (his direction, 22 Oct, mid-build)

His words: use the voice agent "wherever it is possible... as long as it
doesn't affect the user experience and we get to know the user properly". This
is Ethos's real point: its intake *is* one voice conversation, and that call is
what its engine learns from. In order, each reusing what the test builds
(`talk.ts`, `talking.ts`, `/api/talk`, `/api/say`):

1. **/hello becomes a conversation.** Today it is four questions, answered one
   at a time. As a voice conversation it can follow up ("which part of DP?")
   the way Ethos does. It must stay easiest-first, and never ask how good
   anybody is or which companies they want (his rules). The model still files
   the hidden start (`start.story`) for the engine.
2. **The debrief after a room.** "Talk me through it - how did it go?" asked
   by the voice, with one follow-up, instead of a stage to talk into alone. It
   must still never assign a role (no-roles rule); the taps stay first.
3. **The spoken check (/assessment?picked=).** It is already turns with a
   watcher. The voice replaces reading the question off a screen. The ending
   that teaches stays on paper.
4. **Doubts nobody picked up.** "Talk it through now" from Rooms, Home and the
   still-open cards, where today the only offer is a worked answer to read.

**What each one must not do:** slow anybody down who would rather type (typing
stays a route on every one), speak over somebody thinking (the patience rules
are shared), or keep audio (never).
**What each one adds to knowing the person:** a summary and record lines in
their own quoted words, proposed and deletable. That part is step 2 of the
build order above, and nothing in section 16 ships before it.
