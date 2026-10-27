---
name: why-xorics-exists
description: "17 Sep, in his own words: Xorics came from 'talk instead of thinking alone' and Reddit's honest peers - it was NEVER built as coding-interview or placement prep"
metadata: 
  node_type: memory
  type: project
  originSessionId: aec5d883-5e75-4fce-b8fc-09db4a150d9f
  modified: 2026-10-26T07:39:50.392Z
---

On 17 Sep 2026 he corrected the framing, and asked me to remember it. I had
been pitching Xorics as coding-interview / placement prep (the first pitch
deck, the 15 Sep "mock rounds" recommendation, CLAUDE.md's first line). His
words: "this platform wasn't really evolved for a preparation of coding
interview".

**Where it came from:**
- **Speak up instead of sitting alone in a room.** Brainstorming alone, or
  thinking you are a superhero, never shows you how things work outside.
  "Talking just changes your mind entirely."
- **Talk to someone at your level, on the same goal and topic, who thinks
  differently.** Two people keep discovering things no mentor explains,
  because that is how minds of a similar age work. You see what you are doing
  wrong next to a peer who tackles it differently.
- **Or you are the one explaining.** You have to move a person and persuade
  them with your intuition, and that builds your own thinking.
- **Reddit was the inspiration.** Genuine users give proper advice and correct
  your thinking. But you spend about 30 minutes typing a post, then wait and
  hope someone replies. So why not talk to them directly, with voice and
  screen share?

Interview usefulness is a side effect he accepts ("it might be useful"). It is
not the reason the product exists.

**My opinion, which he asked for before the deck was redone (17 Sep):** the
origin is stronger and more distinctive than interview prep. It matches
well-known learning ideas: learning by explaining, and peer instruction.
"Reddit, but live" is understood in seconds, and it answers "why not ChatGPT"
better. The hard question moves elsewhere: Reddit works because it is
asynchronous (a helper gives 5 minutes when they like, and one answer helps
thousands), while live talk needs both people online and gives a whole room to
one person. So why the second person shows up is what the first users must
test. Voice with a stranger is also hardest for the introverts it most wants
to help. Keep one path (DSA/coding) for launch, for density. Parts of the
build carry the interview framing I added and are his to review: the /hello
prompts ("which companies or roles", page head YOUR CODING INTERVIEW PREP) and
write-ups being interview write-ups. The revised deck (v3) was written locally
and NOT published, waiting on his reaction.

**His point, same day, answering my "Reddit works because one answer helps
thousands" risk:** on Reddit the first detailed reply takes the upvotes, and
the next person who would have explained it their own way loses the chance
and the motivation. On Xorics no question is ever a duplicate: Two Sum can be
asked a thousand times, each asker gets a conversation, and each repeat is a
new chance for someone to explain. **This is INTUITION, NOT A SPEC.** He
illustrated it with "someone who explained Two Sum twice gets it less often";
I turned that into an engine rule and a pending build item, and he stopped me:
"just a basic example, never consider it as an engine". Keep the idea for
pitching ("on Reddit the first answer wins; here every repeat is a new chance
to explain"). Build nothing from it.

**The deeper view he asked for (17 Sep, "best case vs worst case"):**
- What the interview framing had cost: the seasonal, crowded interview-prep
  category, the "mock rounds" advice, deck v1, and the /hello and write-ups
  wording.
- What the origin changes: the conversation is the product, and AI is support.
  Rooms are P2P and cost ~₹0, which answers his cost fear.
- The real risk is the second person (the helper) and being online at the same
  time, not scale.
- The helper's reward is barely visible in the product today. Karma and
  leaderboards are banned by the brand rules.
- The public, searchable surface is interview write-ups, which is off-thesis.
- The best thesis signals are already built: the "sit with them again" keep
  rate, rooms lasting past the first minutes, and helpers returning.
- Best case: evenings busy, kept pairs become study partners, other paths
  after DSA, colleges.
- Worst case: empty rooms, askers with no helpers ("two confused people"),
  awkward voice with strangers, one safety incident screenshot, the AI reading
  used instead of rooms, over-building, and burnout in his placement year.
- Advice: test the conversation with 20-50 people on the product as it is; he
  sits in rooms; watch those signals; decide copy and features after.

**17 Sep idea (his, thinking out loud, NOT a decision):** an interactive
personality / critical-thinking / intuition test, like a game or playground,
to understand users on day one, draw new users "at least to play", and answer
an investor's "why wait for 20 doubts?".
My view: the instinct is right on two real problems: we know nothing about a
person on day one, and there is nothing to do when nobody is online. A TEST is
the wrong form of the answer:
- it breaks his own rules (never ask how good anybody is, 14 Sep; "we don't do
  skill assessment", 17 Sep; matching is not tags; no verdicts);
- it drags Xorics back into the placement-aptitude category (AMCAT, eLitmus);
- a solo test is "thinking alone";
- it can be answered with ChatGPT in another tab;
- it measures answering alone, not thinking out loud with a person.
Suggested answer to investors: a test shows how you answer alone; we care how
you think out loud with a peer, and learning starts at the first doubt.
A form that could fit: a playground of puzzles meant to be TALKED through.
Play it alone while waiting, or together as a room's first minute. Never
scored, never a gate, never a label. Not before the first real conversations,
unless empty rooms prove to be the failure. Asked him which pull matters more
to him: understanding people faster, or giving people a reason to come.

**26 Oct, after we analysed Filo (instant paid tutors, K-12/JEE/NEET, ~$25M raised):** he imagined being Filo's CEO and arrived at a loop: learn a concept from a tutor or mentor, then immediately "put it back up with a student". Explain it to someone on the same path, play, compete, study together, let students speak for themselves. "You need to explain, they need to explain... a common playground." He said integrating Xorics and Filo "would be crucial", and that Filo's network is "way too powerful". Even so, Filo feels traditional to him (courses), and he HATES Indian edtech's turn to selling courses that "suck away the money": "Indian students deserve way more better... the world is way too ahead of them." His mission "stands really still and strong". He said it to get it out, not as a request.
My additions:
- Filo's audience is under 18. That makes anonymous peer rooms close to impossible for Filo, which is a concrete, checkable reason Filo can't easily copy us (unlike my assumption that OpenAI and Google won't).
- The playground and competition parts are mostly unbuilt; the room puzzle is the only seed.

**Why:** a pitch or a screen built on "placement prep" describes a different
product from the one he started, and he will reject it.

**How to apply:** start every pitch, deck, landing line and product
recommendation from talking a doubt through with a peer on the same path,
instead of thinking alone or waiting on a post. The audience is students on
the same path learning the same topic (DSA and coding, as built today). Use
his Reddit comparison. Do not reframe it as mock interviews or placement prep.
See [[honest-room-project]], [[the-chatgpt-question]].
