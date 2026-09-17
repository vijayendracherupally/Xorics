---
name: the-chatgpt-question
description: "15 Sep 2026 - reviewers (people and other LLMs) told him 'why not just use ChatGPT', two confused people, no users; my honest answer and recommendation; his decision still open"
metadata: 
  node_type: memory
  type: project
  originSessionId: dfe24ba3-139a-4326-bfe8-83e0f75f935a
  modified: 2026-09-17T06:33:08.808Z
---

On 15 Sep he relayed criticism he had collected from people and other LLMs: why
come here when ChatGPT answers instantly with no social pressure; two confused
people talking it out; no guaranteed solution; a new platform with no users, so
you wait; an unknown system that ranks you. He ended "no one would even come
here". He was asking for a view, not a build.

My answer: the critics are right about doubt-solving - his own 5 Sep thesis
said ChatGPT already won it ([[honest-room-project]]) - but the front door
drifted back to it (Home: "What are you stuck on?", matching on the same doubt),
which invites exactly that comparison. They are also right that cold start is
the bigger risk: doubt-matching needs two people, the same minute, the same kind
of stuck. They are wrong that social pressure is a drawback for interview prep:
the interview IS a person watching you explain, and peer mock interviews are a
proven category (Pramp). The hidden rating is never shown, so "trusting a
ranking" misreads it. I owned that a lot of machinery (engine, trust, relay) was
built before one real session between two strangers.

Recommended, NOT decided: move the promise from "get unstuck" to "practise
saying it out loud to a real person" - mock rounds, one asks, one answers, swap
at the half hour - so any two people who are present can pair; fixed nightly
times instead of on-demand; and before building more, a one-week test with ~15
classmates in a WhatsApp group on Google Meet. Doubles as his own placement prep.

**15 Sep, later: he has NOBODY to test with** ("i can't do test with cause i
have none") - no friends or classmates to ask, so the classmates week and the
friend test are not available. Plan given instead: (1) test alone with his two
accounts on two networks - phone on mobile data with wifi OFF, laptop on home
wifi - which is the Phase 0 network test; (2) find first people where Indian DSA
students already look for practice partners (r/leetcode, r/developersIndia,
LeetCode Discuss, Discord/Telegram prep groups, his college placement group),
asking for a mock-interview partner at a fixed time rather than "try my app";
(3) be the other person in every room for the first weeks. Strangers means the
checks must be ON first, so the Twilio upgrade becomes the one real cost then.
Do not keep suggesting "ask a friend/classmates" - he said he has none.

**17 Sep - his problem statement, restated by voice, confused and apologising
for asking about APIs/models again.** Alone, prep gives answers but no reality
check; two people on the same path end differently; so explain your intuition
to a real stranger (maybe behind you) and let the product remember HOW you
think (doubts asked, approach, how you explain) - memory unlike ChatGPT's,
personalised over time. He misread my RAG remark as "a year of doubts before
personalisation" (I meant even a year of one person's history fits in a
prompt, so no RAG system is needed). He said the AI/cost question keeps him
occupied and he does not know where to put effort.
My answer: two halves on two clocks - the practice (day one, needs two people
at once) and the memory (after sessions, needs return); memory is the reward
not the reason, so effort goes to the first session and cold start.
Recommended again: "explain your approach, then swap" so any two can pair,
ONE fixed time (9pm) not a 7-10pm window, first ~20 strangers by hand with him
as the other person, watch only "came back a second night"; AI cost settled
(free Groq key in Vercel), design fixes only if they block night one. Two real
blockers named: no reading key in prod; checks switch off with Twilio paused.
Asked him ONE decision: same-doubt matching vs explain-and-swap at a fixed time.

**17 Sep, later - HE CORRECTED ME, and he was right.** I had said matching
needs "the same doubt at the same minute" - that describes the old lobby, not
the engine I built (levels 1-6 down to "anybody", patience loosening with a
small crowd, doubts persisting, watchers can Go in). The real requirement is
only: the room's owner has the site open in some tab, and one other signed-in
person is online. "Explain and swap" as a STRUCTURAL fix was withdrawn. Still
stands: a start time to concentrate people, first people by hand, second-night
return. His new point: Rooms should show a room only to ELIGIBLE people. Code
today (`roomsFor` in engine.ts / `engine_rooms_for`): every open room shown,
best fit first; only a blocked pair is removed; refused / lapsed / not-again /
**watch-new** go LAST but stay visible - so a newcomer can knock on the room of
somebody watched after reports (and the door defaults to yes), which the
matcher itself never allows. Proposed: hard rules HIDE, soft fit ORDERS and
narrows only as the crowd grows (like `allowed(waited, crowd)`). Awaiting his go.

**Why:** the question "would anyone come" is answerable in a week without code,
and every build so far has been ahead of that answer.

**How to apply:** it is his call as CEO; do not rebuild the front door until he
chooses. Next session, ask what he decided or whether the WhatsApp week ran.
