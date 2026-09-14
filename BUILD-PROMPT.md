# Build brief: The Honest Room

You are building a complete, production-ready web app from this brief. Read all of it before writing any code. Build it in the phases listed at the end, and do not start a phase until the previous one works in a real browser. Where this brief says "never", it means never — these rules are the product, not preferences.

---

## 1. What it is

**The Honest Room** — anonymous, live, one-to-one rooms for Indian students preparing for DSA / coding interviews.

You say out loud what you're stuck on. The app understands *where* you're actually stuck (not just which problem). You end up in a half-hour room — voice, screen share and text notes — with one other student, either because the matcher paired you or because they read your doubt and walked in. Audio goes straight between the two browsers; the server never hears a room.

The second half of the product is **interview write-ups**: first-hand accounts of what companies actually asked, public and searchable, including the rejections almost nobody posts.

**Audience:** Indian final-year and job-seeking students. Mostly on phones, often on college or hostel wifi, often on shared machines that block the microphone. They speak Indian English and Hinglish, and speech engines mangle their technical terms.

**The thesis:** everything else in interview prep flatters you — streaks, green squares, tutorials you nod along to. Explaining your thinking out loud to one stranger who is exactly as stuck as you does not. So the product must never flatter, never judge, and never pretend to know more than it does.

---

## 2. Rules that are never broken

1. **No topic or level pickers.** No tags, dropdowns or categories anywhere, on any screen. People are matched on what they actually said, understood from their speech.
2. **The system proposes, the person disposes.** Anything the app believes about a person is phrased as a guess ("reads like…", "sounds like…", "looks like…"), is labelled as a guess, and has a visible way to say "that's not it" that is the same size as the way to accept it.
3. **Never a verdict about a person.** Enforce it in code, not only in prompts: drop any model output matching `/\byou (are|have|always|never|cannot|can't|don't|dont)\b/i`. Run the same check in tests over the app's own headline-size copy.
4. **The claim is never bigger than the evidence.** Our guess is never set in larger type than the person's own words it came from.
5. **Nothing said in a room ever reaches the server.** Rooms are peer-to-peer WebRTC: no recording, no room transcripts. Say this on screen, and make it true by construction.
6. **Pending is never a finding, and a gate is never a wall.** A slow or failed request is our failure. Say "That one is on us" with a retry. Never show it as a fact about the person or the world. For example:
   - never show "nothing here yet" because a query failed;
   - never show a canned fallback reading as if a model had read them.

   Every network call gets a 30-second deadline and one silent retry.
7. **Minimalism, with chess.com as the standard.** The product does not explain itself — no paragraphs narrating our own mechanism. A short caps label is usually the whole message. If text feels too small, cut it; don't enlarge it.
8. **No vendor names** (AI model or speech provider) anywhere in the UI.
9. **Anonymous.** Never show a username or college to anyone else.
10. **Adapt to the user, not the reverse.** Understand a bare "12" as 12 LPA, a mis-heard technical term, or several doubts said in one breath. Propose the interpretation; never apply it silently.
11. **No limit on how long someone may talk**, and never imply they have "said enough". Silence detection exists only to stop paying for dead air.
12. **The talking share is the only number shown about anyone.** It appears only inside a room and is never stored or compared.
13. **Silence inside a room is never used to judge anyone.** No bot or shyness detection.

---

## 3. Stack and services

- **Next.js** (App Router), React, TypeScript, Tailwind.
- **Supabase**:
  - auth (username + password);
  - Postgres with row-level security;
  - Realtime: presence for the lobby, broadcast for the door protocol and WebRTC signalling.
- **WebRTC** for rooms: STUN now; a TURN relay later if real users on different networks cannot connect directly.
- **Speech to text**:
  - preferred: a streaming model, Deepgram `nova-2` with `language=en-IN`, reached through a short-lived browser token;
  - fallback: the browser's Web Speech API with `lang = 'en-IN'`.
- **LLM "reading" layer**:
  - provider-agnostic, returning JSON;
  - tries every configured key in order (for example Gemini Flash, Groq, OpenRouter, Anthropic Claude);
  - **use a paid key in production** — free tiers (Gemini's is about 20 requests a day) run out mid-session and silently degrade the product.
- **Vercel** for hosting.

**Environment variables:**
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_AUTH_DOMAIN` — a real domain that resolves
- `DEEPGRAM_API_KEY` — must have permission to mint session tokens
- at least one of `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`

---

## 4. Design system: "Black and Paper"

**Rhythm.** Black ground while the user speaks. The **whole screen turns to paper when the system speaks**. A paper surface always means "the system is saying something" and is never decoration. Screens that are paper: the reading-back screen, both door screens, and the panels where we state what we don't know.

**Colour tokens:**

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0b0b0c` | black ground |
| `--on-ink` | `#efebe3` | primary text on black |
| `--on-ink-read` | `#c9c3b6` | sentences |
| `--on-ink-label` | `#8a8578` | state, source, receipts |
| `--on-ink-faint` | `#5c5850` | legible floor |
| `--on-ink-drop` | `#3e3c40` | words the system discarded |
| `--ink-rule` | `#1e1e21` | 1px rules on black |
| `--ink-raised` | `#111012` | the only allowed surface shift on black |
| `--paper` | `#efebe3` | paper ground |
| `--on-paper` | `#14130f` | primary text on paper |
| `--on-paper-read` | `#3e3a32` | sentences on paper |
| `--on-paper-label` | `#6e675c` | labels on paper |
| `--on-paper-faint` | `#a39b8c` | faint on paper |
| `--paper-rule` | `#d6d0c3` | 1px rules on paper |
| `--accent` | `#ff4a1c` | vermilion: the one colour |
| `--accent-lit` | `#ff7a52` | hover on accent |
| `--on-accent` | `#0b0b0c` | text on accent |

**Fonts:**
- **Bricolage Grotesque** for sentences and headings.
- **JetBrains Mono** for labels, caps and receipts.

**Type scale** — two tiers, phone / `md` and up. Seven named roles and nothing in between:

| Role | Phone | md+ |
|---|---|---|
| display | 32 | 48 |
| head | 26 | 32 |
| lede | 20 | 24 |
| read | 17 | 19 |
| label (mono caps; the floor) | 15 | 15 |
| button | 17 | 17 |
| tab caption | 13 | 13 |

Nothing below 12px, ever.

**Buttons — exactly three kinds:**
- **Primary**: accent fill, 52px tall, one per screen — "the way on".
- **Secondary**: the same size as primary. A refusal is never smaller than what it refuses.
- **Quiet**: caps text with a 44px tap target, for "not now".

Hover on accent goes to `#ff7a52`. The focus ring is 2px accent and shows for keyboard only. Text selection is accent. Never inline a colour on a button.

**Action bar** (the foot of a screen):
- On phones: buttons stacked full width, with the primary **last**, under the thumb.
- From `md` up: a row, with the primary on the right.
- Pin it (`sticky bottom-0`, with its own ground) when the action is the point of the screen and the screen grows while it's used.
- Never pin a destructive action.

**Microphone dock** — on every screen where someone talks:
- One 64px mic button, bottom centre.
- The quiet action on its left; the way on to its right.
- Its top edge is a thin line that grows with words said (`1 − e^(−words/45)`) and never reaches full width. It is not a progress bar.

**Shapes and motion:**
- Boundaries are 1px rules. No cards, boxes, shadows or pills.
- No spinners. Waiting is the person's own words fading in to their weight.
- No waveform.

**Words are weighed as they're spoken.** A pure local function colours each word `drop` / `soft` / `kept` / `key` (key = accent), so people watch their sentence distil while they talk. It runs on every keystroke and never calls a model.

**Measurements that must hold:**
- Every laptop screen fits 1440×900 with its primary action visible.
- At 390×844: zero horizontal scroll, and no tap target under 40px.

---

## 5. Frame and navigation

**Five tabs:** Home, Rooms, **Speak** (centre, accent), Write-ups, You.
- Phones: a bottom tab bar.
- Laptops: an 88px left rail, with the product name "Honest Room" at the top as two stacked words. Never initials — "HR" reads as the HR round.
- Every feature is one press away.

**Every route is one of three kinds:**
- **Tab** — `/`, `/lobby`, `/experiences*`, `/record`. Shows the bar.
- **Flow** — `/speak`, `/understood`, `/write-up`, `/debrief`, `/assessment`, `/return`. On phones the bar hides and a close (×) sits top-left, returning to the last tab. The rail stays on laptops.
- **Bare** — `/room/*`. The call is the whole screen.

**Signed out:** `/` is the landing page with no frame. Every other page gets a slim strip with the name and SIGN IN.

**Instant tab switches.** Read the session from local storage once, into a shared store. Do not make a network auth call on every screen mount. Aim for under 100ms between tabs.

**Screens that are states, not routes** (the door overlays) take over the frame: they turn it paper and hide the tab bar.

---

## 6. Screens

**Landing (signed out)**
- Headline: "Everything else in your prep is *flattering you.*" (the last two words in accent), one short paragraph, then **Get in** and **Read what companies asked**.
- Three steps:
  1. Say what you're stuck on.
  2. One person, live.
  3. Voice, screen, half an hour, browser to browser.
- A section "And here is what we can't do", listing:
  - we can't see what you do on LeetCode;
  - we can't hear your call, so we can't police it — block and report work;
  - we can't promise your problem gets solved.
- The sign-up form on paper. SIGN IN top right.

**Auth**
- Username + password; email optional.
- Register internally as `username@<AUTH_DOMAIN>`. It must be a real, resolving domain, because Supabase rejects invented ones.
- Email confirmation is off.

**Home (signed in)** — "your status", not a menu:
- The live count: "3 people have a room open right now", or "Nobody has a room open right now". Show it only after 4 seconds of presence — no data yet is not zero.
- If your room is up: the room card, with **Go to the rooms** and **Say it differently**.
- Otherwise: **Say what you're stuck on** and **See the rooms**.
- One reminder if one is due.
- A folded "JOIN BY ROOM CODE".
- The name at the top, on phones only.

**Speak**
- The one editable surface (see §7).
- Header: a status dot with LISTENING or PAUSED and a clock, plus one line — "NOTHING SAID IN A ROOM EVER LEAVES", or "NOTHING YOU SAY LEAVES THIS BROWSER" when the browser engine is hearing them.
- Margin, "WHAT WE ARE PICKING UP": live notes from the model, debounced 1.2 seconds after they pause. Every guess has "that is not it".
- Known mis-hears offered as a question: "HEARD 'going chains' — DID YOU MEAN 'coin change'?" Never applied silently.
- Abuse screening: warn and quote the flagged word. If the passage is mostly abuse, it cannot be posted.
- Dock: CLEAR IT / mic / **Read it back**.
- The draft auto-saves to sessionStorage after 600ms, so a reload never loses the sentence.

**Understood (paper)**
- While reading: "● READING WHAT YOU SAID", with their own words fading in to their weights.
- Then, in order:
  - "WHAT YOU'RE ASKING", or "YOU'RE ASKING 2 THINGS" — each ask as a title; each removable when there is more than one.
  - "WHERE IT SEEMS TO GO WRONG — A GUESS" — the wall as a sentence, with the 2–3 words that carry it in accent — and a **That's not it** button. That button returns to Speak with the line struck through and removed from the record.
  - "ALSO PICKED UP" — each note with "take it out".
- If only the fallback answered: "WE COULDN'T READ THIS PROPERLY — THAT'S ON US", with **Read it again**.
- Footer: **Let me say it again** / **Put it in the lobby**. Posting:
  - puts the doubt up;
  - writes the notes they let stand to their record;
  - goes to Rooms.

**Rooms (the lobby)**
- Header: "● 3 OPEN — 1 HERE NOW" and "LONGEST WAIT FIRST". The order is longest wait first, always.
- **Each card**:
  - how long ago ("12 MIN AGO");
  - the asks as title lines;
  - their words clamped to two lines, with READ ALL;
  - a visible **Go in →** button, only when the owner is present. Otherwise "NOT HERE NOW" and no button.
- **Your own room** sits at the bottom, on an accent rule:
  - "YOURS — 5 MIN AGO" and your card;
  - **I have this sorted** / TAKE IT DOWN / NOTIFY ME.
- No room of your own: "YOU HAVEN'T POSTED A DOUBT" + **Say what you're stuck on**.
- Nobody here: "Nobody else is here right now."
- After a door that didn't open: "THAT ROOM DIDN'T OPEN." Never say whether it was a refusal or no answer.

**Door overlays** (paper, over whatever screen they're on)
- **Owner's view**: "SOMEBODY WANTS TO JOIN YOUR ROOM".
  - Their card, or: "They haven't posted a doubt of their own. They read yours."
  - "OPENS BY ITSELF IN 0:12".
  - **Not this one** / **Let them in**.
- **Knocker's view**: "● WAITING FOR THEM TO LET YOU IN", their room's card, **Cancel**. No countdown on this side.
- Claim nothing about the stranger: no session counts, no "never reported", no reading of them.

**Room**
- Voice, text notes over the data channel, and screen share.
- The screen shows:
  - both people's carried line (what each is stuck on);
  - who has the floor;
  - the talking share, after 20 seconds of audio, with "there is no right number";
  - a suggested opener from a written bank;
  - a quiet state after a minute of silence.
- **At the half hour**: the screen says so, and nothing is cut off. Another fifteen minutes needs both people to press.
- Report, block, leave.
- **Blocked microphone**: join anyway and take part by typing. Never send it to the connection-failure screen.
- Phones cannot screen-share — say so.
- An ended screen, and a could-not-connect screen that says a relay would cost money.
- A small diagnostics strip showing whether the path is direct or relayed.

**Debrief** (after a room of at least 90 seconds; never after reporting someone)
- Asks for twenty seconds on what happened.
- The model returns:
  - notes: what moved, and what's still in the way;
  - **one** suggested next thing, with its reason. It is refusable, and refusing gives a different one;
  - rarely, what they said about the other person. This is shown to them first, each line droppable, and sent to the partner only if the partner is still on their own debrief — never queued, never retried.
- Before anything is written, show what it changes on the record: NEW / STRONGER / UNCHANGED. Unchanged lines are never written.
- "Remind me tomorrow" holds exactly one reminder, which expires after 4 days. No streaks, no counts.

**You (the record)**
- **Beliefs** about the person. Each shows:
  - its source: said / agreed / partner / signup;
  - its dates;
  - up to three of the person's own quoted sentences.
- **Weight**: type size and colour follow confidence, which decays by itself.
- **Editing**:
  - NOT QUITE? edits a line in place. Only for things we inferred (agreed, partner) — never the person's own words.
  - WRONG? deletes it.
- An "AND WHAT WE DO NOT KNOW" panel.
- **DELETE ALL OF IT** at the very bottom, behind one confirm. Not pinned: you should reach the end of your own record before you can erase it.
- Account: username and sign out.

**Return** (away 3 days or more, with beliefs on the record)
- Opens with the gap: "Eleven days. I have no idea what you have done since."
- Asks what has happened.
- Each held belief gets an 8-segment bar: STILL LIKELY / NEEDS CHECKING / STALE / UNKNOWN.
- What they say goes in as `said` and outranks anything we guessed.

**Assessment** — the only place the product watches rather than reads.
- Offered only with evidence: the same belief on three separate occasions, with their own sentences for at least two, shown before anything is asked.
- Ten minutes thinking aloud through a problem written in plain English.
- The model mostly stays silent. It asks one short question when they stop or go round in circles. If it has asked nothing for a few turns, the next written question for that problem is asked.
- Only timestamped facts are recorded. Nothing is scored.
- At the end: **one** guess, with reasoning that points at the timestamps, plus their best supporting quote.
- "That's wrong" deletes the theory.
- Watching and concluding are separate model calls.

**Write-ups list** (public; no account needed)
- "What companies actually asked", with **Write one up**.
- Search by company or kind of round.
- Newest first **only** — never sorted by package, never offers above rejections.
- Each row: when and how (only if given), company, a summary line (role / package / N rounds / outcome), the first round clamped to two lines, and age.

**Write-up detail**
- Company and summary.
- Directly under the company, one short line: "WE HAVE NOT CHECKED A WORD OF THIS, OR THAT IT HAPPENED AT ALL." If a package is given, add: "PACKAGE FIGURES ARE THE MOST-EXAGGERATED NUMBER IN INDIAN PLACEMENTS."
- The rounds in order, in their words, then their advice.
- **All write-ups** / **Add yours**.
- Never the author's name or college.

**Write-up compose**
- Spoken, like everything else: "Just tell it like you would tell a friend."
- The structure (company, when, rounds, role) forms beside the speech after 5-second pauses, and is editable. If extraction fails, the fields open anyway.
- **Read it back** screen — every field editable, including each round's kind, length and description:
  - add or remove rounds;
  - package, with "DID YOU MEAN 12 LPA? TAP TO USE IT";
  - outcome: offered / rejected / ghosted / withdrew / waiting;
  - how: on-campus / off-campus / referral.
- The publish button says exactly what is missing ("Add the company and this goes up"). Only the company plus one round (or advice) is required.
- One line: "NEVER YOUR NAME, NEVER YOUR COLLEGE".

---

## 7. Hearing people

- **One surface, always editable.** A transparent `<textarea>` sits over a mirror `<div>` with identical font metrics; the mirror renders the same text with each word weighed. Speaking and typing are the same surface, not two modes.
- **Engines emit finished phrases and forget them; the page owns the text.** A finished phrase appends at the end. The caret follows only if it was already at the end. Never drag a caret someone has placed mid-text.
- **Claim unfinished words on touch.** Words still being transcribed are drawn faint after the text but are not in the textarea yet, so tapping one would put the caret on the wrong word. So, on pointer-down on the surface:
  - commit the unfinished words into the text immediately, before the browser places the caret for that press;
  - tell the engine to drop that many words from the front of whatever it sends next (the rest of the unfinished tail, then the finished phrase);
  - with Deepgram, also send `{"type":"Finalize"}`.
  
  Also track the caret with `selectionchange` (a phone keyboard moves it without firing click or keyup).
- **Deepgram setup:**
  - URL: `wss://api.deepgram.com/v1/listen?model=nova-2&language=en-IN&smart_format=true&punctuate=true&interim_results=true&endpointing=400`
  - send MediaRecorder `audio/webm;codecs=opus` in 250ms slices;
  - send `KeepAlive` every 7 seconds;
  - measure loudness locally and close after 20 seconds of silence (RMS below 0.008), with: "NOTHING FOR TWENTY SECONDS, SO WE STOPPED THE MICROPHONE."
- **The real API key never reaches the browser.** A server route mints a 120-second token. If the key can't mint tokens, fall back to a server relay or to the browser engine, and the screen says which one is hearing them — without naming vendors.
- **Web Speech fallback:**
  - `en-IN`, continuous, with interim results;
  - Chrome ends the session after pauses — restart with a backoff;
  - stop after two stretches of no speech;
  - states: reconnecting, denied, no mic, unsupported. None is a wall; all offer typing.
- **Esc** toggles the mic on speaking screens.

---

## 8. Reading people (the model layer)

**Structure**
- One server-only file holds every prompt and output shape. Which provider answers is plumbing.
- Try each configured key in order. A key that refuses rests for 15–20 minutes. Log failures on the server; never show them on screen.
- Give each task its own token budget. Reasoning models spend the budget thinking; too small a budget truncates the JSON, which looks exactly like a broken key.
- Keep reply schemas lenient: everything nullable except `text`.
- Every route has `?check=1`, which calls every key and returns the raw replies.

**Five readings:**
1. **Intake** — what they are stuck on.
2. **Debrief** — after a room.
3. **Watch** — each turn of the assessment.
4. **Conclude** — the end of the assessment.
5. **Write-up extraction.**

**Intake returns** `{ asks: string[], notices: [{ text, detail, stress, quote, wall, confident }] }`.

**Intake prompt rules:**
- `asks`: each separate doubt as its own short title line — 6 to 12 words, in their vocabulary, no "I", no "you", no full stop. Several doubts said in one breath become several asks, in order, at most three. A single doubt told at length is one ask. Never invent one.
- `notices`, most valuable first:
  1. **The wall** — the one thing actually in the way. At most one; none is fine. It is almost never the problem name. It must begin with "reads like", "sounds like" or "looks like".
  2. The problem's shape, if you recognise it and they didn't name it.
  3. How far they got.
  4. Which approach they reach for first.
  5. What they want out of it.
- Notes are lowercase fragments of about six words. At most four.
- `confident: false` for anything inferred about how the person thinks.
- `quote`: a run of their own words, copied exactly.
- No advice, no praise, no restating their sentence. British English. Their vocabulary beats yours.
- Saying nothing is always allowed.

**Enforced in code after every model reply:**
- drop anything matching the verdict regex;
- at most four notices, and at most one wall;
- walls are forced to `confident: false`, whatever the model says;
- `stress` must be literally inside the note's text;
- `quote` must literally appear in the transcript: compare with punctuation flattened, then return the **transcript's** own characters — or drop it;
- asks: at most three, each 140 characters or fewer, de-duplicated, verdict-filtered.

**The fallback.** If no model answers, a local word-list heuristic may fill the live margin on Speak. It must **never** be shown on Understood as a reading, and it is never written to the record.

**The other readings:**
- **Debrief** is given the record's existing lines and told to reuse one character for character when the same thing has happened again, so repetitions strengthen instead of forking into near-duplicates. No coaching language ("reinforce", "solidify", "master", "level up").
- **Write-up extraction** — take, don't invent: every field may be empty; the package exactly as they said it, as text; an outcome only if they said it.
- **Watch** — silence is the default; one short spoken question; never praise (drop "good", "great", "nice", "correct", "exactly"); record facts only. "Named the value" counts only when they state a VALUE, not describe a process.
- **Conclude** — one guess or nothing. Its reasoning points at the timestamped observations. Never simply restate the earlier guess.

---

## 9. Lobby, matching and the door

**Two sources, merged.**
- A `doubts` table — the room card. It stays up until the person marks it solved, sat, or withdrew.
- Supabase presence — who is here right now. Only an owner who is present can be walked into.

**The lobby lives in the root layout, not the page.** Three modes:
- **WAITING** (tracked in presence) on every screen except a room, whenever the person has an open doubt.
- **WATCHING** (subscribed, never tracked, never auto-matched) on Home and Rooms without one.
- **OFF** otherwise.

Moving between tabs never reconnects.

**Presence payload:** `{ id, said, asks, notices, joinedAt, avoid[] }`. `joinedAt` is the doubt's `opened_at`, so rejoining never costs anyone their place.

**Presence traps:**
- enable presence explicitly in the channel config (`presence: { enabled: true, key: userId }`);
- it takes 2–3 seconds to converge — only say "nobody" after 4 seconds;
- remove any existing channel on the same topic before creating one, because Supabase caches channels by topic and React mounts effects twice in development.

**Matching** — a pure function that every browser runs over the same list:
- Overlap = the weighed `key`/`kept` words two sentences share.
- Rungs: two or more shared words, then one, then anyone.
- Patience scales with the crowd:

  | People waiting | "Anyone" opens after |
  |---|---|
  | 2 | 6s |
  | up to 5 | 30s |
  | up to 12 | 90s |
  | more | 150s |

- The room id is derived from both ids, sorted.
- The browser that decides also sends `let` to its partner.
- Blocks and refusals travel in presence (`avoid` pair keys), so both sides compute the same answer.

**The door (consent for walk-ins).** Three addressed broadcasts, each `{ from, to }`:
- `enter` — carries the knocker's card. A knocker who is only watching isn't in the owner's presence list; without the card the owner can't see who is knocking and would bounce them. This exact bug shipped once.
- `let`
- `no`

**Door rules:**
- Both sides untrack immediately.
- The owner gets 12 seconds and the default is yes — but the auto-accept does NOT run while the owner's tab is hidden.
- The knocker gives up after 20 seconds.
- An owner already at a door, or only watching, replies `no` at once.
- A refusal writes the pair key into the refuser's `avoid`: the room disappears for the knocker, and the matcher never pairs them.
- Walking off or cancelling writes nothing.
- A watcher who is turned away goes back to watching and is never tracked.

**Waiting away from the tab.** Three signals, none relied on:
- a sound — two sine notes generated in code, not an audio file;
- a notification — asked for on a real click, never on page load;
- the tab title flashing.

**Aborts and suspension:**
- If the partner never arrives within 90 seconds, the room aborts ("Nobody came") and the waiting person's doubt goes back up in the same place in the queue.
- An abort only fires if the peer NEVER connected — never for a connection that came up and dropped.
- The ladder:
  - 3 aborts within 24 hours → suspended 1 hour;
  - 4th → 4 hours;
  - 5th → 24 hours;
  - forgotten after 24 hours.
- Enforce it in the database (the insert policy on `doubts` checks `not_suspended()`), and mirror it in the UI.

---

## 10. The room (WebRTC)

- **Perfect negotiation.** The polite side is the lower session id.
- **Signalling** goes over Supabase broadcast on `room:<id>` (a local WebSocket server in development).
- **Tracks.** Add local tracks only once signalling is connected and a peer is present. An offer produced before that is an offer nobody receives.
- **Rebuild** the connection when a partner leaves.
- **Data channel** carries JSON envelopes: `{ k: 'note' | 'carried' | 'more' }`. Drop anything unrecognised — the far end is a stranger's browser.
- **Remote `<video>`** gets its `srcObject` through a **callback ref**. The same `MediaStream` object is mutated as tracks arrive, so an effect keyed on it never re-runs — that left screen share black for anyone who had a working microphone.
- **`getDisplayMedia` returns** `ok` / `cancelled` / `unsupported` / `failed`. Cancelled stays silent; unsupported (every phone browser) says so.
- **Loudness** is measured locally from both streams, for who has the floor, the talking share and the quiet state.
- **After the room**, the partner's read travels on a separate `after:<room>` topic — never `room:<id>`, which would look like a peer arriving.

---

## 11. The record (ledger)

- **Belief:** `{ id (slug of text), text, source: 'said' | 'agreed' | 'partner' | 'signup', confident, first, last, times, said: up to 3 quotes }`.
- **Confidence** is computed from age (21-day half-life) and repetition. It is never stored.
- **Wrong means gone** — delete, never down-weight.
- **`correct()`** = forget our line, then note theirs as `said`, with `times: 1`. The quotes don't carry over.
- **Local storage is the copy screens read** (instant, works signed out). The Supabase mirror is reconciled once per sign-in by a pure merge:
  - a deletion on either side wins (`forgotten` holds hashed fingerprints, never the raw text);
  - `times` takes the larger value, never the sum;
  - a guess anywhere stays a guess;
  - a `wipedAt` timestamp makes delete-all travel between devices.
- **Nothing from a room ever enters the record.**

---

## 12. Data model (Supabase SQL — equivalent to this)

```sql
-- The lobby's open rooms. One open doubt per person.
create table doubts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  said text not null,                           -- their words: the room card
  notices jsonb not null default '[]',          -- the reading; asks stored here marked {ask:true}
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_why text check (closed_why in ('solved','sat','withdrew'))
);
create unique index doubts_one_open_per_person on doubts(user_id) where closed_at is null;
-- RLS: signed-in users select open rows (or their own); insert own only when not_suspended();
-- update/delete own. Revising a doubt updates it and never resets opened_at.

create table writeups (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references auth.users(id) on delete cascade,
  company text not null check (char_length(company) between 1 and 120),
  role text, package text,                      -- package is TEXT, never a number
  outcome text, how text, happened text,
  rounds jsonb not null default '[]',           -- [{what, howLong, said}]
  advice text,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  hidden boolean not null default false
);
-- Public read through a view that excludes `author`: writeups_public (where not hidden).
-- The view may expose the account's age and its count of write-ups, never the name.

create table ledger (
  user_id uuid primary key references auth.users(id) on delete cascade,
  beliefs jsonb not null default '[]',
  sessions integer not null default 0,
  forgotten jsonb not null default '[]',        -- fingerprints of deleted beliefs
  updated_at timestamptz not null default now()
);  -- RLS: own row only.

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id),
  reported_id uuid not null references auth.users(id),
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz default now()
);  -- Write-only through report_user(target, reason) (security definer). No select policy.

create table blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  pair_key text not null,                       -- the two ids sorted and joined
  created_at timestamptz default now()
);  -- block_user(target) writes the pair key for both people; each selects their own.

create table standing (
  user_id uuid primary key references auth.users(id),
  aborts jsonb not null default '[]',           -- timestamps of no-shows
  updated_at timestamptz default now()
);
create table no_shows (
  room_id text not null,
  reported_by uuid not null references auth.users(id),
  missing uuid not null references auth.users(id),
  at timestamptz default now()
);
-- record_abort(room, missing): security definer; validates, appends to standing.aborts.
-- not_suspended(): true unless the ladder (3 in 24h -> 1h, 4th -> 4h, 5th -> 24h) says otherwise.
-- Revoke EXECUTE from public/anon; grant it to authenticated.
```

---

## 13. Traps (each one cost real time)

- **Presence stays empty for ever** unless the channel config enables it — while broadcast keeps working, so it looks exactly like broken WebRTC.
- **Registering `.on()` on an already-subscribed channel throws.** Supabase returns the cached channel for a topic, so always remove the old one first.
- **Tapping a still-transcribing word** lands the caret somewhere else. Claim those words on pointer-down (§7).
- **A knocker who hasn't posted is invisible to the owner** unless the knock carries their card (§9).
- **Screen share appears black** unless the remote `<video>` gets its stream through a callback ref (§10).
- **A blocked mic is not a network failure.** Join without audio.
- **Free LLM tiers run out.** When they do, the canned fallback must not pose as understanding.
- **Some Deepgram keys can transcribe but can't mint browser tokens** — they return 403 on `/auth/grant`. Check the key before building on it.
- **On Gemini, `thinkingConfig: { thinkingLevel: 'low' }`** is the difference between about 3 seconds and 27.
- **React 19 lint:** no setState inside effects, and no writing refs during render. Use `useSyncExternalStore` for environment facts.
- **An unlayered CSS rule beats a Tailwind utility**, whatever the specificity (for example `outline-none` loses to a global `:focus-visible` rule).
- **Mobile browsers have no `getDisplayMedia`.** Say so instead of showing a button that does nothing.
- **Nobody has hover on a phone.** Never hide the only label of an action behind hover.

---

## 14. What "done" means

**Pure unit tests** (no network) for:
- word weighing and noticing, plus the verdict regex;
- abuse screening;
- the caret rule, including claiming unfinished words;
- the ledger, including merge;
- what a debrief changes on the record;
- the assessment;
- the room's maths;
- write-ups: newest-first ordering, reading "12" as LPA, and "what's missing" agreeing with "enough";
- matching;
- the door rules;
- lobby modes;
- asks;
- **our own headline copy** run through the verdict regex;
- the suspension ladder.

**A network test** that drives the real lobby class from Node — one Supabase client per fake person, each scenario on its own random private topic, **never the real lobby** — covering:
- knock → door → let: both land in the same room;
- nothing pairs while a door is open;
- a refusal is real on both sides, and the matcher never pairs them afterwards;
- a door nobody answers ends and writes no refusal;
- when the matcher pairs two people, both are told;
- two people knocking at one door: the second is answered at once;
- a knocker who hasn't posted still gets a door;
- a watcher who is refused goes back to watching.

**Browser checks:**
- every screen at 1440×900 has its primary action visible;
- no horizontal scroll at 390×844;
- media tested with faked devices: an `AudioContext` destination stream for the mic, `canvas.captureStream()` for the screen;
- the caret tested with a faked speech socket that emits Deepgram-shaped results.

---

## 15. Build order

1. **Foundation.** Next.js + Tailwind with the Black and Paper tokens, fonts and type scale; the three buttons, action bar and dock; the five-tab frame (tab / flow / bare); Supabase auth (username + password); Landing and an empty Home.
2. **Speaking.** The editable surface with the weighed mirror; the browser speech engine; the caret rules including claiming; the draft autosave; abuse screening; mis-hear suggestions.
3. **Reading.** The multi-provider LLM layer, the intake prompt and filters, asks; the Understood screen with every state (reading, failed, fallback, several asks, the refusal loop).
4. **Streaming speech.** The Deepgram token route, a relay fallback, silence cut-off, `Finalize` on claim.
5. **Lobby.** The `doubts` table + presence in the root layout; waiting / watching / off; the Rooms screen with cards; matching; the door protocol with the card in `enter`; the door overlays; the three waiting signals. Write the Node network test here.
6. **Room.** WebRTC with perfect negotiation, notes, screen share, the half-hour fence, the talking share, openers, report / block, blocked-mic handling, ended and could-not-connect screens; aborts and the suspension ladder.
7. **Record and after the room.** The ledger with merge and fingerprints; You; Return; Debrief with the partner's read and the one next step; the reminder.
8. **Write-ups.** List, detail, and the spoken compose flow with extraction, read-back and the package reader; the public view.
9. **Assessment.** The evidence gate, watch and conclude, and deleting the theory on "no".
10. **Polish pass.** Measure every screen at 1440×900 and 390×844, cut every sentence that explains our own mechanism, and check every failure state says "that's on us" with a way on.
