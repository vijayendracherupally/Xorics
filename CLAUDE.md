# Xorics (formerly The Honest Room)

Anonymous live rooms where students on the same path talk a doubt through with
a peer instead of thinking alone (DSA and coding today). Two people, voice,
screen share and chat, straight between browsers. **Why it exists, in his words
(17 Sep): talking to someone at your level who thinks differently, or
explaining your own intuition until it lands, changes how you think; Reddit's
honest peer advice, without typing a post for half an hour and hoping for a
reply. It was never built as coding-interview or placement prep** - do not
pitch or design it as that.

Live: **https://xorics.com** (www redirects to it; https://honest-room.vercel.app
still serves the same deployment)

**RENAMED 13 SEPTEMBER 2026.** Every name a user can see says Xorics: the rail
mark, the signed-out strip, the caps page labels, notification titles, the tab
title and the link-preview tags (`metadataBase` + `openGraph` in `layout.tsx`).
**The icon is "two in a room"** - code brackets with two dots inside, cream
(you) and accent (the other person), on ink. Drawn in `lib/mark.tsx`, rendered to
PNG by `app/icon.tsx` (32px, rounded) and `app/apple-icon.tsx` (180px, square).
He chose it on 13 Sep from five directions (two halves, XOR gate, XOR sign, two
in a room, orbit) after rejecting a plain orange X - do not swap it unasked. **Deliberately NOT renamed, and must stay**:
the `honest-room.*` localStorage/sessionStorage keys (renaming them wipes every
person's record, drafts and seen-state), `NEXT_PUBLIC_AUTH_DOMAIN` /
`honest-room.vercel.app` (every login is `username@` that domain), the Vercel
project `honest-room`, the npm package name, and the word "honest" in comments
and prompts, where it is English rather than the brand. The domain is on
Hostinger (his account): A `@` 216.198.79.1, CNAME `www` ->
c310b7739779537f.vercel-dns-017.com.
**27 OCT, NIGHT - DEPLOYED `dpl_CWaWboanoGzTx1MC5BMAd6ns86jY`: THE LINE
STOPS DROPPING, A REAL CONVERSATION, NO PERSON WITHOUT THE QUESTIONS.** His
report: "the line is constantly getting dropped", "I ask a simple question, it
keep on explaining and explaining", and a newcomer could post a doubt for a
person without Xorics' questions ("an ugly bug"). (1) THE DROPS, REPRODUCED
from node the browser's way (`hold-live.mts` in the scratchpad: ephemeral
token, constrained socket, 100ms audio): the service closed the line 1011
"Internal error encountered." 6 times in 6, 3-68s in, and the resumption
handle was then dead (1008 "session not found or expired") so every
reconnect failed. The cause: `inputAudioTranscription: { languageCodes:
['en-IN'] }` (23 Oct). Without it: 0 drops in 3 x 90s and 2 x 120s. Also: a
reconnect that cannot resume now opens a FRESH line told the conversation so
far (`carryOn` in live-talking.ts `tokenFor`). (2) PACING rewritten
("back and forth, never a lecture"): 2-3 sentences, ONE follow-up that makes
them think, "okay"/"yeah" is listening not "more please", never a hollow
check in any words, long only when asked. MEASURED (`pace.mts`): "okay" after
Dijkstra 42 -> 18 words; replies 18-49 words, 7-16s, ending on questions like
"How many times do you think you can halve a list of eight?". (3) /speak and
Rooms' Go in send an untold person to /hello (now the screen BEFORE YOU MEET
SOMEONE -> Answer them now), the conversation's end goes back
(`TalkStart.then`); going through the questions in the tab counts
(`markAsked`, `mustIntroduce` in intros.ts), answered or skipped. Checked: all
34 suites, build, live pages 200, token 401 signed out. NOT verified: a real
mic through the fixed line on xorics.com, the fresh-line carry-on (no drop
could be forced after the fix).
**27 OCT, LATER - DEPLOYED `dpl_BJQVYD5k1MMNR125oKbnJNAq6SBA`: HIS
CORRECTION AFTER TESTING WITH USERS.** Sign-up lands on HOME again, never
straight into a live voice ("voice mode activated... not so cool"); and the
spoken questions were vague - "Where are you right now?... What does that even
mean?" - so they are concrete now (`SPOKEN` in intro.ts): college or working
and which year and branch / what you're learning (DSA, development, a college
subject) / a problem you got stuck on recently and what you did. HEARD on
Gemini Live: said in those words, with why ("so I can explain things at your
level and connect you with others"). Live checked: pages 200, /privacy wording,
token 401 signed out.
**27 OCT - DEPLOYED `dpl_AtTHLgBkg2JcSP1BCU5yJTh5J8H1` (19:28 IST, first try): IN AT ONCE, AND QUIET.** His notes, recalling
the demo: the sign-up layers made getting in "too hard", with too much
"latency... to introduce the platform"; the standard is a ready voice that
welcomes you and asks a few basic questions, and knowing the person stays
mandatory. And a student travelling "can't simply let the mic open". Now:
sign-up goes straight to /talk, where Xorics asks THREE questions out loud
(no /hello screens, no review); the answers are read from the conversation
and kept; Quiet (no sound, mic never opened, type and read) on /talk and
Home, remembered per device; a blocked or missing mic no longer ends the
conversation. See "27 October". Checked: every pure suite, a production
build with a `useUser` stub + gate bypass (both restored from git), the
three questions MEASURED on Gemini Live, the intro read on the real models.
**NOT verified: a real account saving the intro (RLS), a real mic, his phone.**
**24 OCT, LATE NIGHT - DEPLOYED `dpl_ECwW9BttrfDPEoVbk7AYgbUcxioL`: HOME
OPENS ON A CONVERSATION ALREADY UNDER WAY.** The night's "only what is
yours" Home was WRONG and he said so: "right after the sign up... the blank
home screen... how does the user even know that there is a voice agent
present?... you just destroyed the entire look of the platform... be more
creative than me." Now: Xorics talks first in its own bubble (a line that
fits where you are), a big mic answers it, "or say..." lines in your own
bubbles each START that conversation, "other ideas" deals more; the person's
door beside it; then waiting-on-you, conversation cards, week, people,
write-ups (restored). See "24 October, late night". Checked: every suite,
newcomer + returning Home at 1440x900 and 390x844 (both doors above the
fold on a phone), a line pressed carries into /talk, three lines' openings
measured on Gemini Live. **NOT verified: his phone.**
**24 OCT, NIGHT - DEPLOYED `dpl_GdjMmgq9GSrUg3x2tBpjAVhhG44M`: ONE WAY IN TO
EACH PLACE. TABS ARE HOME · ROOMS · TALK · CHATS · YOU; HOME HOLDS ONLY WHAT
IS YOURS RIGHT NOW; XORICS EXPLAINS IN ONE GO.** His notes: "Start talking"
and the Talk tab open the same screen ("why are there two separate routes?"),
the four starters need "a thoughtful process behind it", conversations had no
place ("we just have to scroll"), and "in the engineering you really messed
up... be the first person to recognize that". And Xorics: "I have to ask to
keep continuing... sometimes it feels annoying". He picked both structural
options (Chats tab, Write-ups under Rooms; Home = only what is yours). See
"24 October, night". Checked: tsc, eslint, every pure suite, a production
build with a `useUser` stub (restored from git) at 1440x900 and 390x844, live
pages 200. Pacing MEASURED on Gemini Live. **NOT verified: his phone, a real
voice through the new pacing.**
**24 OCT, EVENING - DEPLOYED `dpl_AUWWDxo96dxJeb2iXYcSg3CS2dbY`: THE FRONT
PAGE REBUILT AND CUT, TALK AS ONE THREAD, CONVERSATIONS LIST-FIRST, THE LOGO
GOES TO `/`.** His notes: the logo and Home both went to /home; the front
page "decides everything" and was "not so cool... a lot of content"; on
/talk Xorics "opening its mouth damages the entire perspective of that
logo", the screen moved while talking, a white scrollbar slid down the
conversation; /talk and /talks "messy" - to see the conversation "I have to
travel through the end of the website". All done; see "24 October, evening".
Checked live: pages 200, the new front page in the server HTML, the thread
CSS, no mouth. **NOT verified: /talk with a real voice (the thread was driven
with a faked conversation), his phone.**
**24 OCT, LATER - DEPLOYED `dpl_DcBu4oNcZuDqQHaw4znpVX59TtZr`: THE NOTEBOOK,
DARK - HIS PICK (B) OF THE THREE DIRECTIONS, ON EVERY ROUTE.** "Dark theme by
default... mandatory, there is no option." The glass/glow/pill/orb/typed
layer ("the AI era", 23 Oct) is GONE from globals.css, replaced whole by "THE
NOTEBOOK, DARK" at its end: a dotted dark desk, everything pressable drawn in
one cream line on a hard shadow that sinks when pressed, Caveat for small
side notes (a third font, `--font-caveat`), underlines that draw themselves
(`Scribble.tsx`), and the mark's two dots as characters with eyes
(`Living.tsx`: follow the cursor, blink, Xorics hops / a person peeks on
Home; calm on /talk - looks at you, looks up while thinking, mouth moves
with its voice, eyes shut when the mic is off). PAPER IS A DARK RULED PAGE
NOW, never a light screen. Home and the front page rebuilt (tilts and tape
ONLY there). Checked: tsc, eslint, 34 pure suites, every route 1440x900 and
0 sideways at 375/390 (a `useUser` stub, restored from git), live: every page
200, the new CSS + font served, bom1. **NOT verified: the live /talk screen
with a real mic (characters' talk states checked in isolation), his phone.**
See "24 October, later - the Notebook, dark".
**24 OCT - DEPLOYED `dpl_GxXQGefEk5spbpkGddkBgdLPBBcD`: HOME'S PICKED FOR YOU
OPENS XORICS.** His report: Home's "Think it through", then "Let's go",
opened the older watched check (a microphone and a box to type in) - "we
thought that we're gonna replace with the voice agent". Now the press starts
a live conversation with the problem carried in (`pickedOf` / `pickedText` in
live-talk.ts, `TalkStart.picked` in talk-entry.ts; source saved as `open`, so
talks.sql's check is untouched). MEASURED on Gemini Live with spoken student
lines: it opens with why this one and the problem, no giveaway; the first
version asked a question after "I don't know" - the rule now forces a plain
nudge, and "just explain it" gets the explanation. `/assessment` still exists
(You's older pattern check links to it). **His other note: the look reads as
"AI slop" and Home is "static... like a PDF"** - three directions for Home
(A Ink & Paper, B Notebook, C Console), interactive, laptop + phone, on
https://claude.ai/artifact/37ZaEPJAqtXsWDKLZmZ9mx, HIS PICK PENDING; then it
goes to every route (memory `no-ai-slop-look`). **Trap, 24 Oct: `next dev`
answered 404 for every route but `/`** (cause unknown, after a fresh build);
a local production build on 3005 (`honest-room-prod`) worked.
**23 OCT, LATE NIGHT - DEPLOYED `dpl_EMwrq56CzJsZHBqNbkAHM1UABmaw`: PEOPLE
BESIDE XORICS, ENGLISH ONLY, XORICS KNOWS WHO YOU ARE, YOU + ACCOUNT
REBUILT.** His notes after using the night's build: transcription must be
English only ("English is the only way out"); "our first priority is still
talking to people" - Home showed no "post a doubt, talk to a person"; You and
Account kept "the same old fashioned look"; the voice agent should know what
people said about themselves at sign-up; and the ended conversation offered
only "Read it back / Talk again" with no way home. All five done and checked
in the browser (1440x900 and 390x844, a `useUser` stub, restored from git).
Checked live: every page 200, the new styles served, /api/live 401 signed out,
/privacy's new sentence, bom1. **A real voice, a phone and a signed-in account
are still NOT verified.** See "23 October, late night".
**23 OCT, NIGHT - DEPLOYED `dpl_CBSkyTUpUyb5maXJf26gyvxYmrLh`: THE AI ERA,
A ONE-WORD ANSWER HEARD, CONVERSATIONS AS A DAILY TOOL, SIGN-IN ON ITS OWN
PAGE.** His test of Xorics: it would not take "two" as an answer (only a few
words), it jumped topics and asked "which part should we tackle", Home "looks
like a 1980s page", Conversations needs real depth, and "we included signup
and login page in our home page". Root cause of "two" MEASURED: low start
sensitivity ignored a short word at speaking level; our gate also threw away
a reply said as it finished. Fixed and measured in the browser ("two" said as
the question ended -> "Exactly, two"). New look product-wide (rounded glass,
pills, moving light, the orb); Home rebuilt; /talks searchable with "left
open"; `/signin` replaces `/#get-in` everywhere. Checked live: every page
200, front page has no form, new CSS served, /api/live 401 signed out, bom1.
**A real voice, laptop speakers and a phone are still NOT verified.** See
"23 October, night - the AI era".
**23 OCT, EVENING - DEPLOYED `dpl_A7jxELmHPxtJWqE9b9vaF65Avg8x`: XORICS,
LIVE - ONE MODEL THAT HEARS AND SPEAKS (Gemini Live, free key), at the heart
of the product.** His verdict on the partner: "stops for every minute sound"
(the log: 7 of 13 turns answered ONE word), "the accent seems illiterate",
nothing kept, nowhere on Home, and a Start button after saying a doubt. Now:
the centre tab is TALK (one press, it greets you - no start screen), Home
leads with the living mark, "Talk it through now" on /understood, six voices
picked by ear, every conversation KEPT (/talks) with a note it remembers.
**`supabase/talks.sql` WAS RUN BY HIM 23 Oct and probed**: anon `talks?select=id,owner,title,summary,open,lines,seconds` and an anon insert both 401 42501 "permission denied for table talks"; a made-up table 404 PGRST205 (so the table exists and anon is shut out).
Conversations now go to the account (a tab open before the run says "on
this device" until reloaded - the check is once per page load). Checked live: /api/live available, token +
note POST 401 signed out, voices served, bom1. **A real mic, real speakers
(echo), a phone and a signed-in xorics.com are NOT verified.** See "23
October, evening - Xorics, live".
**23 OCT, LATER - DEPLOYED `dpl_F1BhJCKPjhYYSdyCCsC6s2Y7siSW`: LIVE WORDS
WHILE YOU SPEAK** (the phrase so far heard every 1.2s, on every browser),
sentences paused over stay one sentence, every heard word readable, and no
scrollbar sliding in the speaking box - his notes on /speak and /hello.
Checked live: /api/hear 401 without a ticket (live and final), /privacy
dated 23 Oct with the new sentence, the new styles served. **A real voice
in Brave is NOT verified** - his test. See "23 October, later - live words".
**23 OCT - DEPLOYED `dpl_7iiXJT9NtuHtZ34DXMVMH1jwdDec`: THE VOICE PARTNER,
REBUILT** after his first try ("won't listen", "keeps asking questions after
I don't know", no proper start). Turn-taking from the words + a small model +
HIS OWN measured pauses; no ladder or judge; hello / say it back / how do you
want to go; every turn's timing logged (`/talk?debug`). Free models only (his
call). Checked live: /api/talk available, turn and check POSTs 401 without a
ticket, the new greeting clips served, bom1. **A real microphone on
xorics.com is NOT verified** - his test, with `?debug`. See "23 October - the
voice partner, rebuilt".
**22 OCT 23:05 IST - DEPLOYED `dpl_5Eyp9RSJfPv8JQKUYPBysTytE5XQ`: THE VOICE
PARTNER IS NOW OFFERED IN THE FLOW** (his report: he put a doubt up, landed in
Rooms, and the partner was nowhere). Rooms offers "Talk it through" while your
room is up (first on screen when nobody is here), `/doubt` offers it as 02, and
it starts from the doubt already said - says it back instead of asking again.
Checked live: /api/talk available, the hello clips served, POST 401 without a
ticket. See "22 October, later - offered where nobody is free".
**22 OCT 19:24 IST - DEPLOYED `dpl_DgAPW1wXBE24Wn7WmBAVYH3dLQgC`: THE VOICE
PARTNER, AT `/talk` (HIDDEN: linked from nowhere, signed in, noindex).** His
idea: a voice agent that talks a doubt through like a patient peer, talking
only. Checked live signed out: `/api/talk` `{"available":true}`, `/api/talk`
and `/api/say` 401 without a ticket, the mint 401, /talk 200 noindex, robots
disallows it, bom1. **A real microphone, signed in, on xorics.com/talk is NOT
verified** - his first try. Groq's free allowance runs out inside about one
conversation (turns then take 8-12s): pay-as-you-go is his. See "22 October -
the voice partner" and VOICE-PARTNER.md.
**21 OCT, LATER - DEPLOYED `dpl_55DCrz6WCWWtKsi8zxmn4GdwmoJg`: READY FOR TWO
HUNDRED AT ONCE.** His ask: real users are coming, "at max 200 concurrent".
The lobby was one live presence channel everybody joined (waiters, Rooms,
Home, every stranger on the front page) - Supabase's free plan allows 100
messages a second for the whole project and DISCONNECTS EVERYBODY past it, and
the matchmaker took 1.2s a call at 40 waiting, under one lock. Now: who is here
is the database (`rooms_now`, `lobby_count`), knocks go to a per-person inbox
(`lib/inbox.ts`), the matchmaker is cheap and paces itself, functions run in
Mumbai (`web/vercel.json`, `bom1` - the database is ap-south-1; they were in
iad1). **`supabase/scale.sql` WAS RUN BY HIM 21 Oct and probed**: anon
`lobby_count` 200 `0`; `rooms_now`, `match_me`, `engine_histories`, `spend`,
`engine_clock` 401 42501; xorics.com's front page asks `lobby_count` (79ms).
**The probe found the engine's 17 pure helpers (engine_fit, engine_pair_up,
engine_rooms_for...) callable by ANYBODY since 14 Sep** - Postgres grants
PUBLIC execute and engine.sql only closed the ones that read tables. Closed at
the end of scale.sql (every caller is a definer); **he pasted the 17 revoke
lines 21 Oct and they were probed**: anon engine_fit_with, engine_fit,
engine_pair_up, engine_rooms_for, engine_key, engine_severity, engine_g all
401 42501; lobby_count still 200. See "21 October, later". Checked live: `bom1::bom1`, /api/relay ~110ms from India
(was ~310), every page 200, mint and /api/hear 401 signed out.
**21 OCT 12:22 IST - DEPLOYED `dpl_91sVWKit7PfuPUCjdpq6VLdMBopm`: THE MICROPHONE
AND THE READING, REBUILT.** His report after a month away: the mic "holds for
5-6 seconds" then "0% accuracy", and five or six doubts at once "still fail".
Both reproduced and fixed - see "21 October". Speech is now phrase by phrase
through `/api/hear` (Whisper on Groq, Deepgram behind it), measured 98% on
Indian-accented doubts; the Pulse/Deepgram streaming code and
`MODEL_SPEECH` are GONE (the Chrome-engine stopgap of 24 Sep is over). The
reading is a pool of 7 free models with real retry times: 0/6 -> 24/24 under
load. **THE OPENAI KEY IS DEAD** ("Incorrect API key", checked locally; prod
almost certainly the same key) - his to replace or remove. Checked live:
/api/hear 401 without a ticket, mint 401 signed out, /privacy 21 Oct.
**A signed-in mic on xorics.com with a REAL microphone is NOT verified** -
his first check.
**24 SEP 18:21 IST - DEPLOYED `dpl_BYN41714km35E8bbf1Csve9eADKS` WITH KEYS.**
He added GEMINI, GROQ, OPENAI, SMALLEST and DEEPGRAM keys to Vercel
(Production only, not Preview; `vercel env ls` checked, names only). The
deploy carries the whole 24 Sep redesign and Pulse. Checked live (signed
out): /api/listen available, /api/read, /api/assess, /api/intro,
/api/writeup "available, keys 3", /api/answer available, the mint and
`?check=1` still 401 signed-out, /pcm-capture.js served, /, /experiences,
/privacy, /speak, /hello 200. **A signed-in read or a real microphone on
xorics.com is NOT verified** (nothing here signs in) - his first check.
(First upload "fetch failed", plain retry.)
**~18:45 HE REPORTED A FAILURE, and `dpl_FEMyjwy6by17QABKH8MuZxVucZdT` (~19:10,
first try) answers it** - see "24 September, later - Pulse", "His first live
try". A Pulse line that dies now falls back to the browser engine and REPORTS
WHY to the Vercel log (`[listen] a session failed in the browser`): read
that with `vercel logs --since 1h --environment production --json` after he
tries again.
**The matching engine is live** (engine.sql run by him 14 Sep; client deployed
14 Sep 00:08 IST, `dpl_FzNoq4MeZ7gSfbwESYkAVZoiJ1vR` - the first upload died
with "fetch failed" halfway and a plain retry worked). With no reading key
nothing gets filed, so production pairs on reliability and topic words only
until a key is added; the safety judgement needs no key and is fully on.
**`supabase/moderation.sql` WAS RUN by him 14 Sep** and probed anonymously:
`report_writeup`, the `mod_*` functions and `stats_allowed` answer 401 42501,
`writeups_waiting`/`decide_writeup` refuse a made-up token with "not allowed",
`writeup_reports` refuses, and the new write-up columns answer. The screens
that use it and the 14 Sep animations were **DEPLOYED 14 Sep 12:23 IST**
(`dpl_7ExBsf8gv2C9kpaBj7bF3hdGEgP1`, aliased to xorics.com) and checked live.
**14 Sep NIGHT - GOING PUBLIC, DEPLOYED (`dpl_3eju6U4tWDHeWXhJ3HAmd9VsCMgY`,
aliased to xorics.com; checked live: signed-out `/api/read`, `?check=1` and
the listen mint all 401 `signed-out`, Tomato off the shelf, /privacy up,
/account sends a signed-out visitor home) - together with the late-night
batch below. `supabase/launch.sql` WAS RUN BY HIM the same night** and probed
anonymously: `spend`,
`keep_recovery_code`, `delete_my_account`, `recovery_norm` answer 401 42501;
`reset_with_code` answers anon with its own word (`"short-password"` for a
one-character password - the probe that touches nothing); `spend_counts`,
`recovery_codes`, `recovery_tries` refuse; a made-up function 404 PGRST202.
Every `/api` model route wants a signed-in person and counts a daily limit;
password reset by recovery code; delete my account; `/privacy`. See "14
September, night" and "late night" below.
**24 SEP - DEPLOYED 18:21 (see above): EVERY SCREEN BROUGHT UP TO THE FRONT PAGE'S STANDARD,
/hello REBUILT AS FOUR QUESTIONS, THE /understood SPACE BAR FIXED.** For his
product-demo recording. The keys are in production since 18:21. See "24
September".
**24 SEP, LATER - PULSE (smallest.ai) IS THE SPEECH ENGINE WHEN
`SMALLEST_API_KEY` IS SET** (his: "why aren't we using it?"), Deepgram after
it, the browser's own engine last. Verified here with a fake microphone
playing real speech. OpenAI is already the 5th reader (all three free-tier
reading keys answered 24 Sep). He added the keys and it is DEPLOYED (18:21). See "24 September, later - Pulse".
**19 SEP, NIGHT, DEPLOYED (`dpl_TL69BxfWcGyz9VxYEipJjdcfrzpG`, first try; checked live: title, h1, og title, the example, the new third beat, no old claims, no console errors): THE HEADLINE AND THE EXAMPLE, HIS PICK (A + 1).**
"Talk it through till it clicks." and the linked-list "why do they have to
meet?" example; no "coder", no language, nothing scripted in the room, and
"never recorded" off the first screen. See "19 September, night".
**19 SEP, LATE EVENING, DEPLOYED ~20:30 IST (`dpl_BBC5mfMW3kMJgJMbUAH6kC4U649D`;
first try "fetch failed", plain retry; checked live: WebFetch reads the new
headline, the C++ example, the duck section and 8 FAQs; /about redirects to
/; /home titled and noindex; manifest start_url /home; no console errors):
`/` IS THE FRONT PAGE FOR EVERYBODY,
HOME MOVED TO `/home`, AND THE FRONT PAGE REBUILT A THIRD TIME** (his:
"whenever I click the URL I need to get it"; the Goa example "not at all
related to coding"; "thinking alone cancels out is way too vague"). See
"19 September, late evening".
**19 SEP EVENING, DEPLOYED 18:31 IST (`dpl_51ECNJqFEzEUxUXAYigu8NS5y57G`; first
try "Not authorized", GIT_DIR route "fetch failed", plain retry of that went
through): THE LANDING REWRITTEN + FINDABLE, WRITE-UPS SERVER-DRAWN.** Checked
live with WebFetch (what an assistant sees): xorics.com is described
correctly (was the one word "Xorics"), a write-up gives its title, rounds and
the unchecked line, sitemap lists the write-up, robots.txt served; raw HTML
has the description, canonical and JSON-LD; honest-room.vercel.app answers
`X-Robots-Tag: noindex`; a made-up write-up says noindex + not here.
**GOOGLE SEARCH CONSOLE VERIFIED BY HIM, 19 Sep ~19:46** (Domain property;
TXT `google-site-verification=...` at `@` on Hostinger, beside his Zoho mail
records - SPF, zoho-verification, three MX - which must stay). Left for him:
submit the sitemap, request indexing of `/`, Bing Webmaster Tools (import). His
report: "if I ask ChatGPT or Claude to visit xorics.com they can't, and when I
google xorics I can't see our site at all"; and "be more professional on home
page, the way you convey our message is very poor"; and an example "everyone
can relate to, not the standard". See "19 September, evening".
**19 SEP AFTERNOON, DEPLOYED 15:01 IST (`dpl_AXvtwWS7GYKSm4JUQutJUXzD9cVU`, first
try "fetch failed", plain retry) and again ~15:25 with the off states
(`dpl_7kfamvKoSQGxMgBaFmok92A2AYpC`), both on xorics.com + www, checked live:
the hero, /about 200, /privacy lines, /api/read 401 signed out, two tabs in a
xorics.com room each saw THEIR PROBLEM over a direct line. HE IS ADDING THE FREE
GEMINI + GROQ KEYS TO VERCEL (his choice, 19 Sep); after he does, REDEPLOY and
check every model feature live. THE PROBLEM, SAID BACK + `a ^ a = 0`.** The
intake read rebuilds the problem for a stranger (brief.ts), shown on the
read-back to fix, carried to the card, the door and the room; the landing leads
with `a ^ a = 0` (his pick), and is reachable signed in at `/about` (Account ->
About Xorics); the after-room question never assumes who explained. Two older room bugs fixed on the way: nothing a
person carried had reached the other side since 15 Sep, and the side whose
notes channel opened first lost its first messages. No SQL. See "19
September, afternoon".
**19 SEP, LATEST DEPLOY 10:04 IST, `dpl_3oR3ScpTXg9bJF7nGQ3eMLyWrFf6`** (xorics.com + www; first try "Not authorized", the GIT_DIR route went through): the new puzzles + Watch it run, and the engine-picked spoken check (off live: no model key - `/api/assess` says available:false, pick refuses signed-out 401). Checked live: two tabs in a room got the same puzzle over a direct line with the new card and topic chip, /privacy dated 19 Sep, 0 sideways. See "19 September".
**EARLIER DEPLOY: 15 Sep 16:17 IST, `dpl_E4WPvhHsEHp8uG2RyuBJkeGVAFis`** (aliased
to xorics.com and www) - the checks before meeting anybody (switch OFF), their
screen hidden until pressed, SILENCE THEM, 18+ at sign-up. Checked live:
/privacy dated 15 Sep with the checks part, the landing's 18+ tick and the
switched-off sign-up line, /verify sends a signed-out visitor home, 0 sideways,
no console errors. Before it: 15 Sep 00:13 IST, `dpl_BFXFWt6g5P1CJMohGf4BR4pHGooD` (aliased
to xorics.com and www; the first upload died "fetch failed", a plain retry
worked) - the relay for calls and the advisor's site half, below. Before that:
14 Sep 22:15 IST, `dpl_FjCpUNvhBvoeK2pMjtpEUthEBAmi` (aliased
to xorics.com) - the intro's last-problem story feeding the hidden rating, the
laptop size step, write-ups as a grid, the microphone that only sends speech,
your initials, ChatGPT's sidebar toggle. See "14 September, later still".
**DEPLOYED 15 Sep 00:13: a relay for calls** (`/api/relay`, Cloudflare's
TURN). Switched off until `TURN_KEY_ID` + `TURN_KEY_API_TOKEN` are in Vercel -
his. Until then calls are exactly what they were. See "14 September, last".
**18 SEP, DEPLOYED 16:45 IST (`dpl_AxvLcvnUhoZCC9b6KatWixWEbcWR`, aliased to
xorics.com and www): a call that drops reconnects instead of ending, the
failure screen was rewritten, and the debrief no longer says "twenty
seconds"** - he hit COULD NOT OPEN A LINE live. Checked live: two tabs on a
xorics.com room LIVE, DIRECT 1ms; `?relay=only` shows THE CALL DIDN'T CONNECT
with Try again; no console errors. The relay key is still missing (his, "later")
and is the other half; adding it needs one more deploy. See "18 September".
**18 SEP EVENING, LATEST DEPLOY `dpl_H1yES4yBZuMajQqZXBmvsB5LgeDQ`: NO DOUBT
LEFT HANGING** - Solved / Not yet after every room, unsolved doubts kept open
on Home with one reminder, /doubt (re-ask, worked answer, what to learn
first), /answer (the ladder), the builds-on check before a room. The answer
and the check switch on with a model key; with none they are not offered. No
SQL. See "18 September, evening".
**AND THE ADVISOR'S FIXES, LIVE**: anybody with the public key could read
`writeups.author` (probed, 200). **`supabase/advisor.sql` WAS RUN by him 15 Sep
and probed anonymously**: `author`, the moderation columns and `select=*` on
`writeups` answer 401 42501; the public columns and `writeups_public` (with
account age) answer 200; report_user, not_suspended, block_user and
writeups_by_me_today refuse anon; writeup_about and reset_with_code answer it;
/experiences renders with no console errors. A real post through the site is
still unproven (nothing here signs in). See "what Supabase's advisor found".
**15 SEP - CHECKS BEFORE MEETING ANYBODY: DEPLOYED 16:17 IST; `checks.sql`
RUN BY HIM 15 SEP AND PROBED; SWITCH OFF.** Twilio: account made, it asked
him to upgrade before a Verify service, paused ("i'll do that later"); the
Supabase Phone provider was not saved. His rule: a username + password to read and write; a checked
mobile number, a checked email and 18+ to be put with a person. Enforced in
the database behind a switch that arrives OFF. Also: their shared screen
hidden until pressed, SILENCE THEM, 18+ at sign-up. Probed after his run:
`checks_on` 200 `false` (switch off, nothing gated); can_meet, my_checks,
send/confirm_email_code, confirm_adult, delete_my_account and the four new
tables all 401 42501 to anon. He was setting up Twilio in Supabase next. His steps (text-message provider in
Supabase, email key in Vault, flip the switch) are in "15 September".

Read this before doing anything. The environment has several traps that cost
real time to rediscover.

---

## Layout

```
D:\1New_Attempt\Claude1
├─ web/                 Next.js 16 app (React 19, TypeScript, Tailwind 4)
│  ├─ src/lib/          signaling, webrtc, matching, lobby, auth, safety,
│  │                    speech + listen (hearing), reader + understand
│  │                    (reading, model-backed), reading/language/caret/
│  │                    ledger/debrief/assessment/room/writeup/session/sat/
│  │                    nudge/joining/fitting (pure, testable), doubts (the
│  │                    lobby's persistence), use-ledger (the
│  │                    record's storage + hook), across/loudness/crowd/
│  │                    watching/writeups (browser-side), chrome (claims on
│  │                    the frame, and the last tab a close returns to),
│  │                    waiting (when the lobby connection opens, pure),
│  │                    after/intro (what a room owes, who you are — pure),
│  │                    sittings/kept/intros (their storage, 12 Sep),
│  │                    engine/trust/filing (the engine's rules, pure,
│  │                    13 Sep) + matchmaker (its browser half),
│  │                    relay (pure) + relays (browser): a call's relay,
│                    brief (pure): the problem said back (19 Sep),
│                    contact (pure) + checks (browser): the checks
│                    before meeting anybody (15 Sep)
│  ├─ src/components/   Shell.tsx — the frame: five tabs, rail/bar/close,
│  │                    in the root layout. Dock.tsx — the one microphone.
│  │                    Icons.tsx. Waiting.tsx — the lobby itself, owned by
│  │                    the root layout. Saying.tsx — the one editable surface, shared by
│  │                    /speak, /debrief and /assessment. Never write a
│  │                    second copy. AuthForm.tsx — sign up, on paper.
│  │                    Joining.tsx — consent at the door, and `Knocking`,
│  │                    the other half of the same moment. Same file on
│  │                    purpose; see the note in it. DoubtCard.tsx — a
│  │                    doubt as a list shows one: title + two lines.
│  │                    People.tsx — the room you owe an answer on and
│  │                    the people you kept; root layout, wraps Waiting.
│  ├─ src/app/          routes: / (landing + home), /about (the landing for
│  │                    everybody, 19 Sep), /speak, /understood, /lobby,
│  │                    /record, /return, /debrief, /assessment, /room/[id],
│  │                    /experiences, /experiences/[id], /write-up,
│  │                    /hello, /people/[id], /account, /recovery, /privacy,
│  │                    /api/listen, /api/read, /api/debrief, /api/assess,
│  │                    /api/writeup, /api/intro
│  ├─ server/           node scripts: dev signaling server + check-* suites
│  └─ supabase/         schema.sql + writeups.sql — BOTH RUN 9 Sep;
│                       ledger.sql — RUN 9 Sep; round trip unproven
│                       doubts.sql + standing.sql — RUN 9 Sep;
│                       people.sql — RUN 12 Sep, probed; round trip
│                       unproven (needs two accounts). ALL SIX RUN.
│                       engine.sql — RUN 14 Sep, probed: every function
│                       refuses anon (401 42501, a made-up one 404), all
│                       9 hidden tables refuse. Executed here FIRST on
│                       PGlite by check-engine-sql.ts (sql-harness.ts)
│                       moderation.sql — RUN 14 Sep, probed.
│                       Executed on PGlite by check-moderation-sql.ts
│                       launch.sql — RUN by him 14 Sep night, probed: spend()
│                       limits, recovery codes, delete_my_account.
│                       Executed on PGlite by check-launch-sql.ts
│                       advisor.sql — RUN by him 15 Sep, probed: the advisor's
│                       fixes for his live project. Proved to equal
│                       the other files' delta by check-advisor-sql.ts
│                       checks.sql — RUN by him 15 Sep, probed: number + email +
│                       18+ before meeting anybody, behind a switch that
│                       arrives off. Executed by check-checks-sql.ts
├─ design/              *.dc.html design artboards + canvas.json
└─ .vercel-config/      Vercel CLI config + auth token (gitignored)
```

## Commands

```bash
npm --prefix web run dev            # Next dev + local signaling server together
npm --prefix web run build          # production build
npx tsc --noEmit                    # from web/ — typecheck
npx eslint src server               # from web/ — lint
```

Tests (all currently pass; run from `web/`):

```bash
node server/check-reading.ts                           # weighing + noticing, pure
node server/check-language.ts                          # abuse screening, pure
node server/check-caret.ts                             # the caret rule, pure
node server/check-ledger.ts                            # the record, pure
node server/check-debrief.ts                           # what a room changes, pure
node server/check-assessment.ts                        # the ten minutes, pure
node server/check-room.ts                              # what a room knows, pure
node server/check-writeup.ts                           # write-ups, pure
node server/check-matching.ts                          # matching rules, pure
node server/check-joining.ts                           # consent at the door, pure
node server/check-waiting.ts                           # the lobby follows you between tabs, pure
node server/check-asks.ts                              # a doubt's title lines, pure
node server/check-after.ts                             # the taps, and the thread's rules (vs people.sql)
node server/check-intro.ts                             # who somebody is, read at sign-up, pure
node server/check-copy.ts                              # the humility rule, on OUR copy
node server/check-engine.ts                            # the engine's rules: numbers, pairing, care
node server/check-trust.ts                             # reports and blocks, judged by us
node server/check-engine-sql.ts                        # engine.sql EXECUTED on PGlite + parity with the TS
node server/check-moderation.ts                        # what may go in front of people, pure
node server/check-moderation-sql.ts                    # moderation.sql EXECUTED on PGlite + parity with the TS
node server/check-launch-sql.ts                        # launch.sql EXECUTED: daily limits, recovery codes, delete
node server/check-advisor-sql.ts                       # advisor.sql = the live delta; nobody reads a write-up's author
node server/check-voice.ts                              # speech vs noise: what the paid microphone sends
node server/check-initials.ts                           # your two letters
node server/check-relay.ts                              # what the relay service returns, cleaned
node server/check-checks-sql.ts                         # checks.sql EXECUTED: number, email, 18+, the switch, deleting while suspended
node server/check-margin.ts                             # when a read is worth buying while somebody is still talking
node server/check-puzzles.ts                            # every puzzle answer RUN or PROVEN; choosing, seen-lists
node server/check-age.ts                                # the birthday: 18 to the day, leap days, future dates
node server/check-follow.ts                             # no doubt left hanging: what is held, the one reminder, two devices
node server/check-answer.ts                             # the ladder, what to learn first, teaching vs judging
node server/check-checkin.ts                            # the engine's spoken check: limits, what a model may put on screen
node server/check-brief.ts                              # the problem said back: nothing about the person, what travels, storage
node server/check-phrases.ts                            # where a phrase ends, the .wav, invented words dropped, too-few-words
node server/check-scale-sql.ts                          # scale.sql EXECUTED: the paced matchmaker, rooms_now, lobby_count, 30,000 a day
node server/check-talk.ts                               # the older partner (the fallback): turns, what may be spoken, distress, echo
node server/check-live.ts                               # Xorics live: the gate ("yeah" never stops it), what it is told, the setup, the note
node server/check-talks-sql.ts                          # talks.sql EXECUTED: only the owner reads/changes/deletes, cascade on delete
node server/check-talk-list.ts                          # conversations as a daily list: by day, search, left open, the week, copy
node server/check-home.ts                               # Home's scene: what Xorics says first, the lines you could say
ENGINE_UNTIL=scale.sql node server/check-engine-sql.ts  # the whole engine suite against the database after scale.sql
node server/bench-match.ts scale.sql                    # (not a suite) what match_me / rooms_now cost with 10-200 waiting
node --no-warnings server/sim-talk.ts [pauser]          # (not a suite, spends free allowance) simulated students vs the voice partner
node server/check-signaling.js                         # local ws server (needs dev running)
node --env-file=.env.local server/check-supabase.js    # Supabase transport
node --env-file=.env.local server/check-door.ts        # the door + the matchmaker's answers, over per-person inboxes, real network
node server/check-standing.ts                          # turning up, and what it costs not to
node --env-file=.env.local server/check-watching.ts    # here = asking every few seconds; a watcher never asks
```

**`check-door.ts` is the only way the lobby gets tested, and it is worth
understanding before touching `lobby.ts`.** Two browser tabs share one Supabase
session, so they are one presence key and one person — the lobby cannot be
driven from a browser here at all. Instead it runs the **shipping `Lobby`
class** from node with one `createClient` per fake person, on a random topic, so
a test can never put a phantom in front of somebody actually waiting. It takes
about 50 seconds and it has already caught two bugs that strand a real user in
an empty room, neither of which typecheck, lint, the pure suites or clicking
could see. Every scenario gets its **own topic**: presence takes 2–3s to release
somebody who left, so the next scenario would otherwise auto-match with the
ghost of the last one.

Deploy:

```bash
cd web && npx vercel deploy --prod --yes --global-config "D:/1New_Attempt/Claude1/.vercel-config"
```

**SINCE THE FOLDER BECAME A GIT REPOSITORY, A DEPLOY WAS REFUSED ONCE**
(14 Sep) with "Not authorized" while `vercel whoami` still answered; the next
try died with "fetch failed" (the usual flake, a plain retry cures it) and
the one after, with git hidden from the CLI, went through. The cause is
unproven. If "Not authorized" comes back, deploy exactly as it worked before
git existed:
`GIT_DIR=/nonexistent-git-dir npx vercel deploy --prod --yes --global-config "D:/1New_Attempt/Claude1/.vercel-config"`
(it happened AGAIN on 14 Sep at 22:15 WITH git hidden: "Not authorized" while
`whoami` answered and `web/.vercel/project.json` was there; the identical
command run straight after went through - retry once before investigating)
- and check the result with `vercel inspect <url>`: the output lists
"Promote to production" as a next step even when the target already IS
production, so read `target` and the aliases rather than that list.

**BACKUP: this folder is a git repository since 14 September**, pushed to a
PRIVATE GitHub repository (https://github.com/vijayendracherupally/Xorics,
branch `main`) at his request ("push everything, including
memory"). `claude-memory/` is a COPY of Claude's memory folder, refreshed by
`backup.ps1` (copies, commits, pushes) - run it at the end of a working
session, or the copy goes stale. **Never in git**: `web/.env.local`,
`.vercel-config/`, and Claude's transcripts - checked 14 Sep, the transcripts
hold the real Deepgram, Groq and Vercel keys; the code and memory hold none.
Moving to a new machine: `MOVING.md`.

---

## The design system

**SINCE 24 OCTOBER THE LOOK IS "THE NOTEBOOK, DARK"** (his pick, B; the
block at the end of `globals.css` decides how everything looks, everything
before it still lays screens out). What follows is the history and the rules
that still hold underneath - the ink/paper roles, the type rungs, one way on
per screen, no explaining ourselves on screen.

Approved 7 September 2026 and named **Black and Paper**. Every token, with the
reasoning, lives in `web/src/app/globals.css` — read that file before writing
any UI. The short version:

**Black ground while the user speaks. The whole screen turns to paper when the
system speaks.** That is the entire visual rhythm. A paper surface always means
"the system is saying something"; never use one for decoration.

**THE FRAME, 10 SEPTEMBER, AND WHY IT EXISTS.** There was no navigation. Each
screen carried one 15px wordmark with a 20px tap target, everything went through
`/` (whose way in started 812px down a 900px screen), and moving between two
already-compiled screens took 1.0–1.7s. His words: *"you need not go to home
page again, it gotta be one click away for everything"*, with Reddit, Instagram,
WhatsApp, Apple and Uber as the standard. **He chose the tabs**: Home, Rooms,
SPEAK (dead centre), Write-ups, You (**since 24 Oct: Home, Rooms, Talk,
Chats, You, and no screen repeats a tab - "24 October, night"**) — along the bottom on a phone, down an 88px
rail on a laptop. `src/components/Shell.tsx` lives in the root layout and is
never remounted.
**Every route is one of three kinds, and a new screen must be put in one.** A
TAB (`/`, `/lobby`, `/experiences*`, `/record`) gets the bar. A FLOW (`/speak`,
`/understood`, `/write-up`, `/debrief`, `/assessment`, `/return`, `/hello`,
`/people/*`) hides the bar on
a phone and shows a close top-left that returns to the last tab — a pinned
action bar and a tab bar stacked on 844px leave nothing to talk into — while the
rail stays on a laptop. `/room/*` is BARE: a call is the whole screen. Signed
out, `/` is the pitch with no frame and anything else gets a slim name + SIGN IN
strip. **A screen that is a state rather than a route claims the frame** with
`useChrome({ paper, focus })` (`lib/chrome.ts`); the door screens do, so the rail
turns paper with them and the bar steps aside mid-decision. On a paper route the
whole frame is paper — a black strip down one side would break the rule above.
**Home is "your status" now**, not a menu: your room if it is up, the one
reminder, who is here. **You is the record plus the account** (username, SIGN
OUT), moved off Home because Home is no longer the only reachable place.
**`useUser` is a store** (`getSession` from storage, one auth listener, every
screen reads the same answer). It used to call `getUser()` — a round trip to the
auth server — on every mount while screens rendered nothing, which was most of
the 1–1.7s. Measured after: 88–198ms between tabs on the dev server, **30–78ms
in a production build**, with one cold outlier (the first press of Speak, 1.46s,
its speech-engine code loading for the first time; 33ms every time after).

**THE SCALE IS TWO TIERS, A PHONE AND EVERYTHING WIDER** (`--fs-*` in
`globals.css`): display 32/48, head 26/32, lede 20/24, read 17/19, label 15,
button 17 — and tab labels at 13, the one thing under the 15px floor, on purpose:
a caption under an icon, the size every tab bar uses, and 15px mono does not fit
five across 390px. The per-role clamps are gone. A role spanning 26–44px computes
a different size at every window width, which was literally "sometimes way too
big, sometimes way too small". `t-statement` IS the head rung now. `fit()`
returns a clamp with a phone size, because the opening sentence on a 390px phone
was 52px. Every inline `fontSize: N` is a var except four at 15/17 in the room's
notes and report dialog.

**THREE BUTTONS, ONE HEIGHT.** Measured before: nine button heights (20 to 175px)
and primary actions from 15px caps to 44px. Now `.btn-primary` (the way on, one
per screen) and `.btn-secondary` (a real second choice at the same size — a
refusal is never smaller than what it refuses) at 52px, and `.btn-quiet` (caps,
44px target) for "not now". `.action-bar` is the foot of a screen: stacked full
width with the way on LAST, under the thumb, on a phone; a row with it on the
right from md; `.is-pinned` for a screen that grows while used. `.actions` groups
buttons the same way inside content. **Never inline a colour on a `.btn`**, or
the hover loses.
**TRAP: `.btn`, `.page-head`, `.action-bar` and `.dock` are unlayered**, so the
generic hover filter cannot beat them — which also means a Tailwind utility
cannot override their alignment, padding or colour. Add a modifier class. Margin
and width utilities work because those classes never set them.

**THE MICROPHONE IS ONE DOCK** (`src/components/Dock.tsx`) on all five screens
where somebody talks: bottom centre, 64px, the quiet action on its left, the way
on to its right — Voice Memos, WhatsApp's voice note, a camera shutter. There
were five microphones: a 44px square in the corner of a 1149px bar, caps text
toggles, and on `/speak` both at once. The dock's top edge is the
how-much-has-been-said line, still deliberately not a progress bar. On a phone
each side gets about 133px, so the arrow icon drops before a label wraps.

**Every page head is `.page-head`** — there were four different ones. Measured
after, on the dev server: every route exactly 900px at 1440x900; 0px sideways
scroll and no tap target under 40px at 390x844.

**Interaction states live in `globals.css` and nowhere else** (the "being
touched" block). Until 9 September there were none at all: 61 buttons, not one
hover, no `:focus-visible` anywhere, and browser-default blue on text selection —
which is most of why the build felt like a mockup next to the artboards, since
every artboard carries `a:hover` in `#FF7A52` and the build had never had that
colour. **It is done with `filter` and `transform`** for most of the product,
because the screens set background and colour inline and a stylesheet rule for
either would silently lose to all 61 of them.

**The two cases the filter could not reach are done properly, since 9 September,
and both were arithmetic rather than opinion.** `brightness(1.14)` on `--accent`
(#ff4a1c) lands near rgb(255,84,32); the drawn hover is #ff7a52, rgb(255,122,82)
— lighter and pinker, and not somewhere a brightness filter can arrive at from
that start. And `brightness(1.14)` on `--ink` (#0b0b0c) computes **#0c0d0d**,
which is not a subtle hover but none at all: two buttons had been inert since
the interaction layer was built. So sixteen primary actions carry `.act-accent`
(hover → `--accent-lit`, the drawn colour, in the build for the first time) and
the two ink buttons carry `.act-ink`. **`.act-ink` lifts its type, not its
ground** — the artboards draw exactly one hover, 37 times, and it is
`a:hover { color:#FF7A52 }`, so an action on ink takes the drawn behaviour
rather than a shift of black nobody drew. Both opt out of the filter with
`filter: none`, or brightness stacks on the colour.
**A conditional ground stays inline and should.** Fifteen call sites set the
accent only when a button is ready; that is state, not a role, and a static
class would be a lie about it.

**chess.com is the standard, and the product does not explain itself.** His
words, 9 September: *"be like other platforms but extra careful"*, *"we have to
be minimalist of what we are showing on screen"*, *"take chess.com as standard
example"*. What that replaced was measurable: **72 elements in `t-label` held
55+ characters, the longest 283** — an essay beside the half-hour limit on why
there is a limit, a paragraph beside the quiet state on how we know it is quiet.
Cut to 42 blocks, longest 62. **A caps lead-in is usually the whole message; the
sentences after it are us talking about our own mechanism.**
**The trap: "the font is too small" does NOT mean enlarge the small print.** It
meant there was too much of it. Making 72 paragraphs bigger makes them louder,
not better — the fix was deletion, and `/experiences` went 908px → 900px purely
from cutting. And when a cut leaves a lead-in dangling on a colon or a dash that
is a bug: scan for it afterwards, it happened once.
**The honesty rule survives where it is load-bearing** — never state a guess
about a person as a fact — but narrating our own design is gone.

**There is no waveform.** The words are the meter — the transcript renders with
each word weighed (`drop` / `soft` / `kept` / `key`) so somebody watches their
own sentence get distilled while they talk. `src/lib/reading.ts` does the
weighing, purely, and the typed route gets the identical treatment through a
transparent textarea over a mirror (see `.speech-input` / `.speech-mirror`).
Typing is a route, not a repair.

**Seven named roles, nothing between them**, and nothing below 12px anywhere.
A previous version drifted to fifteen sizes and had no reading size at all,
which is what made it feel ordinary and unreadable at once — so the rule became
"four sizes". **That rule was wrong, and it was settled on 9 September** when
Vijayendra delegated the call. It said four; the build used twelve; the
artboards use **thirty-eight**. Counting the build showed the twelve were not
drift: 34px appeared 20 times, 28px 19 and 26px 18 — **57 of 86 inline sizes
were three numbers, each doing one job every time.** They were roles with no
names, so every screen re-typed the number.
**The cause was `t-statement`'s clamp**, `clamp(26px, 3vw, 44px)`. It spans
nearly two rungs and computes 43px at 1440, so a screen wanting a section head
wrote `t-statement` and pinned it back to 34, and one wanting a sentence at
weight pinned it to 26. The overrides were the only way to reach a rung that had
never been defined. The roles are named now — `t-display`, `t-head` (34),
`t-statement`, `t-act` (28), `t-lede` (26), `t-speech`, `t-read`, `t-label` —
and 51 call sites use them.
**The three new ones set size and nothing else, deliberately.** Their call sites
do not agree on leading or tracking, so a class that also set those would
silently change a dozen screens measured one at a time against a 1440×900
artboard. Naming the size is identical by construction — proved by `/speak`
landing on exactly 900px and `/experiences` on exactly the 904 recorded here
before the change. Unifying the leading is the next pass and is now one edit in
`globals.css` rather than twenty out in the screens.
**Then the RANGE was fixed, which is what he actually meant.** Naming the middle
rungs did not touch the extremes, and he said again that the font is "sometimes
way too big sometimes way too small". Measured: `/experiences` put 48 characters
at **74px** above **550 characters at 12px** — a 6:1 spread with nothing between
12 and 21. So `t-display` came down to `clamp(34px, 4vw, 56px)` and **`t-label`
went 12px → 15px**, which is one edit rather than seventy-two because the
conclusion is systemic: the product says most of what it says at label size, so
label size has to be readable. Mono at this tracking reads about a size smaller
than sans, which is why 15 and not 13. **Range is now 15–56 (3.7:1), was 12–74
(6.2:1).** A `t-aside` rung was added and then removed as redundant once the
label floor moved — do not reintroduce it.
**Growing the label broke one layout and will break others**: `/experiences`'s
search `<label>` was inline, so it had never actually cleared its input and only
fitted by luck at 12px. Check inline labels and any two-line header after
touching this.

**35 inline sizes remain and are NOT drift to be swept blindly**: 13 are the
reading rung at a non-reading colour (`t-read` would impose its own), 6 sit in
style objects declared outside JSX, and 16 are the genuine tail (44, 30, 24, 20,
19, 18, 17, 15). Collapsing the tail changes heights on screens whose fold was
measured by hand, so it is a deliberate per-site job, not a codemod.

**There are no spinners, and waiting is the words changing weight.** `/understood`
sat on "One moment." at display size for four to nine seconds — the product
buying time with a word, in the largest type on the screen, on the screen whose
whole argument is that our claims must never be set bigger than the evidence.
It renders the person's own sentence instead, weighed by the same `weigh()` they
watched run while they were talking, each word arriving into its weight
(`.settling` in `globals.css`). It is also the more honest answer: what somebody
is anxious about in those seconds is whether we heard them, and their own words
on paper say we did. **The stagger is `animation-delay`, never a timer** — there
is nothing to tear down when the read lands mid-sentence, and reduced motion is
handled with the rest of the motion rather than in a hook.
**`fit()` lives in `src/lib/fitting.ts`**, not in `Saying.tsx`, so a screen with
no microphone can set somebody's words without pulling in the speech engine;
`Saying` re-exports it, so the four screens that already used it did not change.
One ladder, entered at different rungs — `fit`, `fitBeside`, and the waiting
state one lower again below `md`, because a paragraph at the 30px rung is 1560px
of scroll on a 390px phone. Entering it lower is not a new size; adding one is.
**The second "One moment." was on `/assessment`** and it is gone too — the aside
says what it is going back through (`N THINGS, OVER 4:12`), which is a fact and
is already listed beside it. Sweep for the phrase before adding it anywhere.

**A KEYBOARD FOCUS RING IS AN OUTLINE, AND `outline-none` DOES NOT WIN.**
`globals.css` said the speech textarea opts out and gets the accent caret plus
the mirror's border instead. It did not: `outline-none` is a Tailwind utility
and so sits inside a cascade layer, and an **unlayered** rule beats a layered one
whatever the specificity — so `:focus-visible` won every time and every speaking
surface drew a 2px accent BOX round itself when focused, in a design whose only
shape for a boundary is a rule. Said out loud now, unlayered, as
`.speech-input:focus-visible, .rule-field:focus-visible { outline: none }`. Take
`.rule-field` only on a field that shows focus some other way; both that do
carry an accent caret and an accent rule of their own.

**THE WORDMARK PARAGRAPH THAT WAS HERE IS SUPERSEDED BY THE FRAME.** On 9
September every screen's wordmark was pointed at `/` because `/` was the only
hub. Since 10 September there are no per-screen wordmarks: the rail's HR mark
goes home, and every other way out is a tab.
**And `/speak` keeps the draft** (`DRAFT_AFTER`, 600ms, into the same
sessionStorage `keep()` already used), which is what makes a link off that
screen safe to offer - and fixes a bug of its own, since a reload or a
backgrounded tab used to take the whole sentence somebody had worked up to
saying out loud. **`seconds` is deliberately NOT written by the draft**:
`useSaying` reads the stored seconds as `carriedSeconds` and adds its own ticks,
so writing the running total back is counted twice on the next render, and again
after that. `readBack` writes the true total, once. A reload costs the clock,
not the words.

**Every desktop artboard is 1440×900, and the build must be checked against
that.** A screen taller than 900px puts its own action bar under the fold, and
that was found for real on 9 September: the door screen had the countdown and
both buttons off screen at every size tested, `/return` showed three pixels of
both answers, `/write-up` clipped its only button. The rule that came out of it —
**pin the action bar (`sticky bottom-0`, with its own ground) when the action is
the point of the screen and the screen grows while somebody uses it**: a
speaking surface, a decision with a clock on it. **Do not pin a destructive
one.** `/record` is 1510px with five beliefs and DELETE ALL OF IT belongs at the
bottom of it, because you should have to reach the end of your own record before
you can erase it.

**And check 390×844 for sideways scroll, which is a different bug.** The phone
artboards are 390×844 and the audience is largely on phones. Two screens scrolled
horizontally on 9 September — `/speak` by 23px and `/return` by 111px — both
because a footer's two buttons sat side by side with no `md:flex-row`. **Every
footer in the product stacks below `md`**; those two had been missed, and
`/understood` fitted only by crushing the primary action to 169px while the
refusal took 221. Measure with `documentElement.scrollWidth > clientWidth`, not
by eye. A `NEEDS CHECKING` row on `/return` reports an internal overflow and is
fine — it is a deliberate −18px bleed that sits inside the page gutter.

**The system proposes, the user disposes.** Nothing the product believes about
a person is ever phrased as a finding — `Notice.confident` marks a guess as a
guess, guesses render with a way to say no, and `check-reading.ts` fails the
suite if verdict language reappears. This is a product rule, not a copy
preference.

---

## Hearing people

**SUPERSEDED IN PART ON 21 OCTOBER - read "21 October" first.** The model
path below (a browser socket streaming to Deepgram or Pulse, the dev relay,
session tokens) is gone; speech now goes phrase by phrase through `/api/hear`.
What still stands: the browser engine as the fallback with `en-IN`, the
voice gate, never charging for silence, `MISHEARD`, and saying where audio goes.

`src/lib/listen.ts` picks between two engines and always tells the user which
one is hearing them.

**The browser's own Web Speech API** is the fallback. Free, Chrome/Edge only,
and genuinely poor at this product's vocabulary: it guesses from surrounding
words, so it handles a flowing sentence and mangles isolated technical terms —
which is exactly what somebody says when describing where they are stuck.
`lang = 'en-IN'` is set and must stay set. Chrome ends the session after every
pause and its service drops on ordinary connections; both are handled by
restarting with a backoff, never by showing a wall.

**A streaming speech model** is preferred when `DEEPGRAM_API_KEY` is set in
`web/.env.local`. `POST /api/listen` gets the browser a 120-second session
credential — first via `/v1/auth/grant`, falling back to minting a scoped key —
so the real credential never reaches the browser, which then opens its own
socket. Audio deliberately does not proxy through us: with a direct connection
we *cannot* keep anyone's audio, whereas relaying it through our own server
would downgrade that to *we choose not to*. On this product that difference is
the whole point.

**Trap: a transcription-only Deepgram key cannot issue a session token.** It
transcribes fine and `GET /v1/projects` returns 200, so it looks valid — but
`/auth/grant`, key minting, members and balances all return
`403 INSUFFICIENT_PERMISSIONS`. `GET /api/listen?check=1` prints exactly which
of those are refused; use it before guessing at somebody's console settings.

**So there are two paths, and the screen says which is in use.**

- **direct** — the browser holds a short-lived session token and talks to
  Deepgram itself. Audio never touches us, so *we cannot keep it* is true by
  construction. Needs a credential with `keys:write` or grant permission.
- **relay** — `server/listen-relay.js` (dev, port 3002, started by
  `npm run dev`) forwards audio using the key held server-side. This is what a
  transcription-only key gets. Nothing is stored — chunks are forwarded and
  dropped — but the promise weakens from *cannot* to *do not*, and the header
  says so in those words.

Production should use a credential that can mint session tokens and go direct;
Vercel cannot host the relay anyway. Verified working end to end on the relay
path on 7 September 2026.

**Two rules that are product decisions, not implementation details:**

- **Audio leaving the browser must be stated on screen.** When the model is in
  use, the header says so in those words. Nothing said inside a room ever
  reaches us — calls are peer to peer, and when a network forces a relay the
  relay forwards what it cannot open (see "14 September, last"). Do not blur
  that distinction.
- **There is no limit on how long somebody may talk**, ever. What we do stop
  paying for is everything that is not somebody speaking (since 14 Sep late,
  `lib/voice.ts`): speech vs noise is decided locally, fifty times a second,
  for free; the recorder is PAUSED whenever nobody is speaking, so that audio
  is never sent; and 45 seconds with nothing said turns the microphone off
  ("NOTHING SAID FOR A WHILE"). Noise never counts as saying something. Any
  copy implying somebody has "said enough" is a bug — the more they say, the
  more there is to read.

**PULSE, SINCE 24 SEPTEMBER, IS TRIED FIRST** when `SMALLEST_API_KEY` is set
(`/api/listen` answers `service: 'pulse'` with a two-minute token; a refusal
falls through to Deepgram). Also direct, so the promise is unchanged. It
cannot read the recorder's webm, so `public/pcm-capture.js` (a worklet) takes
the microphone down to 16 kHz 16-bit samples in 100ms chunks, and the same
`voice.ts` gate decides which chunks go up (300ms kept back so a first
syllable is never clipped). What it does was MEASURED, not read: see the
comment on `PULSE_URL` in listen.ts and "24 September, later - Pulse".

**Known mis-hears** live in `MISHEARD` in `reading.ts` and are offered back as
questions, never applied silently. Only add entries for mis-hears actually
observed; a wrong suggestion costs more trust than a missing one.

---

## Reading people

`src/lib/reader.ts` turns what somebody said into a few short notes. It holds
the prompt, the output shape, and the filter, once — **which company's model
performs it is plumbing**, and is treated as plumbing.

**Every key set is tried in turn**, free ones first, and a key that refuses is
rested for 15–20 minutes so a tier that ran out this morning stops costing a
wasted second on the front of every read. Failures go to the terminal, never to
a screen: somebody talking about a problem they are stuck on does not need our
vendor's error code.

**No vendor name appears anywhere in the product.** Not on a card, not in a
header, and the `by` field is not even sent to the browser. His instruction, and
he also cut the disclosure copy right down — *"we need not be so much honest"*.
One short line survives, in the `/speak` header only. **Do not reinstate vendor
names or the long disclosures.**

**And it is enforced on OUR copy too, since 9 September** (`check-copy.ts`).
It had only ever run on what a model produced, which is how *"You have hit the
same thing four times."* sat at 76px on the assessment invite — a verdict about a
person, in the largest type in the product, on the screen that exists precisely
because we are not sure. It was read, reasoned about, and let through; a filter
would not have let it through, which is the argument this product makes about
prompts, turned on itself. The check reads display and statement type only —
small print saying "say what you are stuck on" is an invitation, the same words
at 76px are a finding — and a new match is not automatically a bug, it is a line
somebody has to look at and either rewrite or allow with a reason.

**The claim is never bigger than the evidence for it.** `/record` set our own
noticing at up to 36px in the brightest ink and the person's own words, directly
under it, at 15px in the label grey — our opinion at more than twice the size of
the receipt somebody is meant to argue with. Their words are at the reading size
now, on `/record` and on the assessment invite.

**The humility rule is enforced in code, not asked for in the prompt.** Anything
a model writes containing "you are / you have / you never / you cannot" is
dropped before it reaches a screen, using the same regex `check-reading.ts`
enforces, and **walls are forced to `confident: false`** whatever the model says
about its own certainty. A prompt is a request; a filter is a guarantee.

Model names drift fast and are not guessable — `gemini-2.5-flash` is already
closed to new accounts, `llama-3.3-70b` is gone from Groq. On Gemini,
`thinkingConfig: { thinkingLevel: 'low' }` is the difference between **3 seconds
and 27**; the older `thinkingBudget` is rejected with a bare 400.

**There are five readings, and one file holds all of them.** `readIt` reads what
somebody said at intake; `debriefIt` reads their twenty seconds after a room and
proposes the one next step the product ever proposes; `watchIt` sits with
somebody during the ten minutes; `concludeIt` says what it meant, once; `writeItUp` pulls the shape of an
interview out of somebody telling it. They
share the key order, the resting, the humility filter and the silence about
which vendor answered — a `Task` carries the prompt plus the same output shape
in each provider's own dialect, so a fifth reading is a new `Task` and nothing
else. Each has a `?check=1` on its route: `/api/read`, `/api/debrief`,
`/api/assess`, `/api/writeup`. Reach for them first.

**Nothing the model writes is trusted as a quotation.** `quoted()` in
`reading.ts` checks a candidate against the transcript it claims to come from,
compares with punctuation flattened, and hands back the *transcript's* own
characters — so what lands on somebody's record is what they actually said, down
to the commas. Models paraphrase by reflex, and a sentence somebody never said,
in quotation marks with a date on it, on their own record, is the worst thing
this product could print.

**Trap: `max_tokens` is per task, not global.** Several of these models think
before they write and the thinking comes out of the same budget. The intake's
900 made the longer debrief truncate mid-JSON on Groq, which comes back as a
bare `400 json_validate_failed` and looks exactly like a broken key. `Task.budget`
is why. Reply schemas are deliberately lenient (`nullish` on everything but
`text`) for the same reason a strict one cost us a good read: be strict about
what we say, generous about what we accept.

**The debrief sends the record's own lines to the model** and asks it to reuse
one character for character when the same thing has happened again. Without
that, every session invents fresh wording, `idFor` never matches, and nothing in
the ledger ever becomes a pattern — it just grows a near-duplicate a week. It is
the only piece of somebody's history that leaves this server, text only.

**EVERY READ HAS A DEADLINE AND OWNS ITS OWN FAILURE, and on 9 September the
last three that did not were fixed.** `fetch` has no timeout, so a request that
never comes back is a screen that never ends — and worse, each of these was
reporting our own network as a fact about the person or the world:

- **`/write-up` was a dead end, and it is the distribution screen.** The way on
  is gated on `enough(shape)`, and the extraction is the ONLY thing that ever
  produces a shape — so a failed read left somebody who had just told us their
  whole interview looking at "it fills in once you have said enough for a shape"
  beside an inert button reading "Say the company and at least one round". Now:
  30s deadline, one silent retry, `failed` distinct from "nothing said yet", the
  panel fields open so they can type it themselves, and **the way on opens**. The
  gate that has to hold is the one on PUBLISHING and it still does — `enough`
  stays on the review screen's own button, where every field is editable.
  A reply that fell back to the word list counts as failed: from where somebody
  is sitting it is the same as no reply, and it used to leave the panel silently
  empty for ever.
- **`/assessment` could not tell "we concluded nothing" from "our call died".**
  Both returned the same empty verdict, and "We watched, and we still do not
  know" is an honest answer to give after ten minutes and a false one when the
  request never came back. `Verdict.failed` splits them; the screen owns it and
  offers *Go through it again* (`conclude` is split out of `finish` so it can be
  asked twice). `askAbout` got the same deadline for a quieter reason: a hung
  turn pinned `busy` for the rest of the ten minutes, so the panel stopped
  watching with nothing on screen to say so.
- **`/experiences` showed a failed query as "There is nothing in here yet."**
  A claim about the world built out of our own dropped request, on the one
  screen anybody can reach without an account, hiding whatever is in there.
  `Shelf.failed` and `Shelf.again` now exist, and the header stops printing a
  count it could not read — a count we do not have is not zero.

**`weigh()` never goes near a model.** It runs on every keystroke, it is the
visual rhythm rather than a claim about anybody, and a network call per
character cannot exist. Same for `language.ts`: abuse screening must keep
working when every key in the file has run out.

## 10 September, evening — six faults, and what each one actually was

He listed six. Four were real bugs, two were copy. Every one was reproduced
before it was fixed, and the old behaviour was shown failing.

**1. THE CURSOR WENT TO THE WRONG WORD** (`Saying.tsx` `claimUnfinished`,
`claim()` in `speech.ts` and `listen.ts`, `countWords`/`dropWords` in
`caret.ts`). Words still being transcribed are drawn in the mirror but are NOT in
the textarea, so tapping one put the caret wherever the textarea's shorter text
happened to be — reproduced: a tap on the grey "chains" landed inside "doing",
the line above. Tapping a finished word always worked. And people tap the
unfinished words, because a mis-hear shows up there first. **Now touching the
surface (pointer-down) claims them**: React commits the claimed words before the
browser places the caret for that same press, so the word under the finger is
real text. The engine keeps a count and drops those words off the front of
whatever it sends next (the rest of the unfinished tail, then the finished
phrase); Deepgram is also sent `{"type":"Finalize"}` so its finished segment
lines up. Verified with a faked speech socket and real clicks: caret inside
"chains", the finished phrase added only the new words, caret stayed. A
`selectionchange` listener now tracks the caret too (a phone keyboard moves it
without click/keyup). **Not verified with a real microphone** — nothing here can.

**2. SEVERAL DOUBTS IN ONE BREATH CAME BACK AS ONE** (`asks.ts`, `reader.ts`).
Not the model: both keys answered in 2–4s. The prompt allowed "at most one wall"
and had nowhere to put a second doubt. The intake read now returns `asks` — one
short title per separate doubt, max three, their vocabulary, verdict-filtered —
and `/understood` leads with them ("YOU'RE ASKING 2 THINGS"). **The bigger
finding: the free Gemini tier is 20 reads a day on gemini-3.6-flash** and was
spent; when every key refuses, the route answers from the word list, and
`/understood` used to set its canned wall as if a model had read them — very
likely what "the LLM is not capable" was. It now treats a word-list answer as no
reading ("WE COULDN'T READ THIS PROPERLY — THAT'S ON US" + Read it again) and
writes nothing canned to the record. A local LLM would be weaker, slower and
unhostable on Vercel; the fix for quality is a paid key.

**3. A LONG DOUBT FILLED THE LOBBY** (`DoubtCard.tsx`). The card was the whole
paragraph at lede size. Now: the asks as title lines, their words folded to two
lines with READ ALL. Used by the lobby, Home, and both door screens. **The asks
ride in the `notices` jsonb column, marked `ask: true`**, split back out in
`doubts.ts` only — a new column would have needed another SQL run before any
title could appear. They also travel in presence (`WaitingPeer.asks`) and in
`connectionKey`, so a retitled card is re-announced.

**4. GO IN MADE THE DOUBT DISAPPEAR, and it was the worst of the six.** Somebody
reading Rooms without a doubt of their own is a WATCHER, never tracked — so the
owner's `knocked()` could not find them in `lastSeen`, answered `no` at once, and
the knocker's `declined()` wrote a refusal key that hid the room. The commonest
way anybody walks in was the one path `check-door.ts` never covered (every
knocker there was waiting). **`enter` now carries the knocker's card** (`cardOf`,
checked field by field, only for the sending id); a watcher owner answers `no`;
and `backToWaiting` no longer tracks a watcher (it used to put an empty card in
every list). Proven three ways: the old knock replayed over the network (no
door, "refused", room hidden), four new `check-door.ts` scenarios (52/52), and a
real browser pressing Go in against a node owner on a private topic — knock,
"WAITING FOR THEM TO LET YOU IN", let in, `/room/…?with=`. Go in is also a
visible button now; it was a hover-only label on a whole-row button, and phones
have no hover.

**5. "HR" WAS THE RAIL'S LOGO**, and in an interview product HR is a round. The
rail says "Honest / Room" now; Home carries the name on a phone (`.wordmark`).

**6. TOO MUCH DETAIL, "EVEN ON WRITE UPS".** Second cut, same rule as the first:
delete, do not shrink. Gone: the door's consent paragraph, the panel of what we
do not know, the promise, the microphone reassurance; `/understood`'s paragraph
on why we match on walls and the "you never picked a topic" band; "go anywhere —
we will make a sound" (Rooms and Home); the write-ups pitch, the search label,
"WHEN NOT SAID", the account-age panel and verification footnote; the write-up
screen's "no form and no dropdowns" and the four-line publishing list (one line
is left: NEVER YOUR NAME, NEVER YOUR COLLEGE). `UNCHECKED` and `PACKAGE_WARNING`
are one short line each and still sit under the company name.
**The door no longer claims anything about the stranger** — not even our reading
of them, marked a guess. That is the strictest form of the rule it was built on.

## 12 September — knowing people, feedback that is not optional, keeping each other

His three rules, one spoken message, and all four structural forks were put to
him as one multiple-choice question each; he took every recommended option.
**All three are built, and `web/supabase/people.sql` WAS RUN by him on 12
September**, so all three are live on any dev server now. Probed anonymously the
same day: `introductions`, `sittings`, `kept`, `kept_notes` all answer 200 with
every column the code selects (a made-up column answers 400, so the 200 means
something); `nothing_owed` and `answer_sitting` answer **401 `42501` permission
denied for function** — which proves they EXIST (a missing one is 404 PGRST202);
anonymous inserts into `sittings` and `kept_notes` are refused by RLS. The editor
runs the file as one transaction, so the policies and `block_user` committed too.
**What that means on his machine right now**: every signed-in account without an
introduction is sent to `/hello` the next time Home opens — including his own.
Before the run, `useIntroduced` returned `unavailable` and routed nobody, on
purpose: asking for an answer the product cannot keep is taking it and dropping it.

**1. KNOW THE PERSON AT EVERY STAGE — `/hello`.** Asked once, after sign-up, and
of every existing account the next time Home opens. Four prompts (goal, where they
are, what they do when stuck, what they want) and ONE answer on the `/speak`
surface — never a form, he rejected dropdowns. `introIt` is the sixth reading in
`reader.ts`; `cleanIntro` in `intro.ts` holds the humility regex and the quote
check; the prompts not yet answered stay lit, which is the only guidance on the
screen. Lines can be kept, rewritten in place (Return OR tapping away keeps it,
Escape discards it) or taken out before saving. Saved whole to `introductions`
and line by line to the record as `signup` — the source that had existed with
nothing ever writing it — so the debrief's `held` context now carries who they
are. "Later" once per device; after that Home shows a card until it is answered.
`check-copy` caught "Tell us who you are." at display size (`you are`); it was
rewritten, not allowed.
**During a session we still read nothing.** The call is peer to peer by design;
that part of "every stage" cannot be built without breaking the product's first
promise, and he was told so. Before and after is where the understanding lives.

**2. FEEDBACK AFTER EVERY ROOM, NOT OPTIONAL — including the twenty seconds.**
A `sittings` row is written the moment two browsers CONNECT (`openSitting` in the
room, clock ticked once a minute), so closing the tab leaves it owed. Every exit
from a room that connected goes to `/debrief` (JUST LEAVE is gone from those); a
report IS the answer (`leaveReported`). The debrief is three taps first — how it
went (the fourth answer is "it never really started"), whether they actually
worked at it (PRIVATE: never shown to them or anybody, his "it would come from
feedback"), sit with them again (revealed only as a keep; a no is never passed
on) — then the twenty seconds, required when the room happened and ran 90s
(`SPEAK_AFTER` is `TOO_SHORT_TO_ASK`, pinned). `missing()` puts the one thing still
missing on the one button, in order.
**How "not optional" is enforced, since a tab can always be closed**: owing takes
you OUT of the lobby (`owed` in `modeFor` → watching, `check-waiting`); Rooms
leads with YOUR LAST ROOM FIRST and hides Go in; Home leads with the owed card; the
room-code back door routes to `/debrief`; a kept knock cannot be accepted; and the
table refuses a new doubt (`nothing_owed()`, with a two-minute grace so the row
written at connect does not block a revision from another tab). The debrief reads
the room from this tab's sessionStorage OR from the owed row, so a closed tab or
another device still gets asked.

**3. KEEP EACH OTHER, AND WRITE TO AGREE A TIME.** Both "yes" after the same room
→ `answer_sitting()` (security definer) makes a `kept` row; neither can read the
other's answer, a blocked pair is never kept, and a block ends a keep
(`block_user` is redefined in people.sql to do it). `People.tsx` holds one
Realtime channel per kept pair (`kept:<pair uuid>`), closed inside a room:
presence says HERE NOW, broadcasts carry `knock` / `let` / `no` / `stop` /
`note`. No default yes and a sixty-second knock, because these two chose each
other. `/people/[id]` is the thread, with SIT NOW when they are here. **His
"separate rules" for the thread** (`after.ts`, pinned by `check-after.ts`): it
exists only because both said yes; either can LET THEM GO and the thread goes
with it; no phone numbers, emails or handles — MEET HERE INSTEAD — with phone and
email enforced by CHECK constraints in the table, mirrored in `after.ts`, and the
suite reads people.sql to prove they match; abuse screened the way a doubt is;
and it is kept until one of you lets the other go, which the screen says,
because **it is the one place two people's words are kept.** You lists PEOPLE YOU
KEPT, with a dot on the tab for an unread message.

**WHAT CHANGED ABOUT THE PROMISE.** A room now leaves a private FACT behind — who
with, how long, your answers. What was said inside it still never reaches us. So
"rooms leave nothing behind" came out of the door's `UNKNOWN` (now: their name,
their college, their face — nobody here is asked) and `check-joining` fails if it
comes back; the debrief's WE KEEP NOTHING FROM A ROOM is gone; the room header says
THE CALL IS NOT RECORDED.

**Verified**: typecheck, lint, all 16 pure suites; `/api/intro?check=1` on the
real model (6.9s, four lines, every quote verified); `/hello` reading live as
somebody types (5–15s), 900px at 1440×900, 0 sideways at 390×844; the debrief's
every branch and its button text; the failed-read states. Signed-in screens were
driven with the `useUser` stub, removed afterwards.
**NOT verified, and cannot be without two real accounts**: a sitting written, an
owed room gating the lobby, a keep forming, a knock, a message crossing, the
phone/email CHECK constraints refusing a real insert. The tables and functions
are proven to exist; nothing has gone through them yet.

## 13 September, night — THE ENGINE: numbers nobody sees, and who sits with whom

His direction from 12 Sep (hidden chess.com-style ratings, person against
PROBLEM), then on 13 Sep: *"I'll leave all the decisions to you… be smart…
never forget that you always need to care for the user… start building our
engine"*. Two rules of his own came with it and are built in: **a block or a
report is an OPINION, never a verdict — WE judge, from the whole history**
(chess.com's fair-play team); and **owing feedback is reminded continuously —
no answer, no next room — but it is never a lasting mark** (the gate lifts the
moment they answer and never touches their numbers; `Shell.tsx` now shows it on
Write-ups and You too, in Home's own words).

**Where it lives.** `src/lib/engine.ts` (the specification: numbers, outcomes,
pairing, patience, the Rooms order) and `src/lib/trust.ts` (what reports and
blocks lead to), both pure; `src/lib/filing.ts` (16 hidden areas, 3 problem
levels, 6 kinds of stuck — never shown, never picked); `src/lib/matchmaker.ts`
(the browser's half); and **`supabase/engine.sql` — RUN BY HIM 14 SEPTEMBER
and probed** (see the layout note; the editor's "destructive" and "no RLS"
warnings were both false alarms). Wherever it is absent, every call answers
`absent` and the lobby pairs locally exactly as before — with one fix: `shared()` now uses `topical()`,
so "stuck", "why" and "don't know" no longer pair two unrelated doubts.
**The model files each doubt in the SAME read** (`file` in `SYSTEM`/`Read`,
budget 1400 → 1500) and /hello's read returns a hidden `start` (level + strong
and weak areas) that `seed_skills()` keeps once. Neither is ever rendered.

**Why the database.** Presence is readable in developer tools, so hidden
numbers cannot travel in it. `match_me(refusals, topics)` runs in Postgres under
one advisory lock and doubles as the heartbeat (here = seen in the last 90s,
patience counted from `here_since`, not from the post). **A pairing is a
PROPOSAL until both browsers have asked** — a closed tab never asks, it lapses in
12s, nothing is recorded against anybody, and that pair is skipped for 60s. The
asking browser pairs everybody (longest-waiting first) and returns `nudge`; the
lobby broadcasts `look` so they ask at once, and whoever says yes second sends
`let`. `step_out()` when a door opens or the tab leaves. `rooms_for_me()` orders
Rooms for the reader with the longest-waiting room never below second; the
LONGEST WAIT FIRST label now shows only when there is no engine to ask.

**The numbers.** Glicko per area; a problem is an opponent (easy 1200 / medium
1500 / hard 1800, deviation 150). Asking = 0.25 at weight 0.6 **with a ceiling —
it can only teach the number downwards**; "it helped" 0.75/0.5 and "some"
0.5/0.35 **with a floor — a room never counts against you**; "it didn't" counts
nothing; solved alone 1/1; whoever explained it gets 1/0.5 (0.75/0.35 for
"some") against the partner's problem. New 350, seeded 300, never below 60, +35
per √day away. Reliability = partners' private "worked at it", shrunk to a 0.75
prior, −0.1 per no-show in 30 days — used only to give the people who need care
the partners who can give it.
**Choices:** 1 swap, 2 somebody ahead, 3 same area / different kind (or two
topic words), 4 same kind (or one word), 5 anybody reliable, 6 anybody.
"Can help" needs EVIDENCE (deviation ≤ 300) — FOUND BY THE SUITE: a stranger at
the average rating looked like everybody's expert on easy problems. Never: a
blocked pair (that pair only), a door refusal, a lapse under 60s, "not again"
under 7 days (then last choice until 30), somebody watched with somebody new.
Two rooms of only giving demotes that person's next give-only pairing a place
(a swap never). Care: a newcomer / bad run / low reliability is steered to a
reliable partner who does not need care themselves — FOUND BY THE SUITE: both
bonuses used to add, so two newcomers outscored a newcomer with somebody steady.

**Safety (`trust.ts`, `engine_judge`).** Each reporter's strongest report in 30
days; abusive/sexual are severe; **"wasting my time" counts for nothing here** —
that is engagement, and his rule is care, not penalty. Somebody who reports most
of the people they sit with counts half. Suspended only on FRESH evidence (after
the last suspension): 3 severe, or 2 out of ≤6 rooms, or 4 serious that are ≥25%
of their rooms; a long good history (≥12 rooms, ≥75% "worked at it") raises every
bar by one. 1 day, 7, 30. Watched (1 severe, 2 serious, or 3 different blockers)
for 30 days = never put with somebody new. **One person's block does nothing to
the blocked person.** A suspension lands in `standing.suspended_until`, so
`not_suspended()` and Rooms enforce it unchanged; `why()` says "Rooms are paused
for you after reports from people you sat with" — the fact, never who.
`safety_log` keeps counts only. `block_user` now also writes `block_log` (the
blocks table deliberately cannot say who blocked).

**`server/check-engine-sql.ts` RUNS engine.sql on real Postgres 18 before he
does** (PGlite; `server/sql-harness.ts` stubs Supabase's roles, default grants
and `auth.uid()`; it also proved the six earlier files run in order). It checks:
runs after the six and runs twice; every hidden table and engine function refused
to signed-in and anonymous callers; 162 games, 400 random pairs, 60 random
lobbies, 40 Rooms lists and 300 safety histories identical to the TypeScript;
and real rows through posting, answering, matchmaking and reports. **It found
four bugs reading never would**: a parameter named `outcome` ambiguous inside ON
CONFLICT; `NULL = 'edge'` silently dropping a pair two levels; asking about a
hard problem RAISING the number; and — reasoned out after PGlite's
millisecond clock hid it — strike times rounded below report times, so on
Supabase the block that follows every report would suspend a second time.
**The filing comes from the person's own browser** (`file_doubt`), so somebody
determined could misfile their own doubt; only their own matching changes.
**NOT verified:** anything between two real signed-in browsers; a model
actually returning `file` and `start` (production has no keys).

## 14 September — the mark everywhere, and nothing public goes unread

His words: show the logo "wherever it is necessary"; and write-ups can be read
by anybody and written by anybody, so if we do not check what goes up and
whether it belongs, "we are giving up our user" - and dig for every case like
it. **What the dig found** (all fixed): write-ups, the one PUBLIC surface, were
screened nowhere; a doubt was screened only in the writer's browser; notes in a
room were screened nowhere; and everything arriving from ANOTHER browser - lobby
cards (presence), knock cards, room notes, kept-thread broadcasts, the partner's
read - was rendered raw, so a hand-made client skipped the sender's screen
entirely. Links and phone numbers could go in a write-up ("paid referrals,
message on Telegram" is the commonest scam aimed at this audience), and /speak
let a phone number into a doubt every signed-in person reads. The two live
write-ups were scanned first: both clean.

**Three layers.** `lib/moderation.ts` (pure, the writer's browser, shows the
word), `supabase/moderation.sql` (the same floor in the tables, RUN by him
14 Sep), and people + us (reports). `check-moderation-sql.ts` proves the two
agree on 793 generated texts - disguised, pointed and not, numbers, handles,
practice links and stray ones, code, non-English. **Write-ups are stricter than
a doubt on purpose**: public and permanent, so ANY flagged word keeps one down
until changed, with the word shown (we may have misheard). Frustration at a
question is still no flag; code like `arr.length/2` is not a link (a web
address must end in a real TLD). Links to practice sites are allowed. Three a
day per account.
**Reports: his rule that a report is an opinion and WE judge.** Signed-in only,
one say per account, three different accounts since he last looked take a
write-up down UNTIL he decides; nothing is deleted. /stats shows WRITE-UPS
WAITING FOR YOU (with their words, never who) and Keep it up / Take it down,
behind the /stats token (`stats_allowed` uses built-in `sha256`, the same hex as
admin.sql's pgcrypto digest - proven).
**The model reads for what a list cannot** (`concerns` in the write-up
extraction: a person named, their college, an insult, not an interview at all).
Proposed on the read-back, never a gate, dropped once the quoted words are
edited out. Verified live: it flagged a Telegram-referral line as "may not be
about an interview".
**Received text** goes through `fitToShow`; what fails shows `HELD_BACK`, never
nothing. **Room notes** are checked as you type: a problem link goes, a number,
email or handle does not - keep each other after the room instead.

**The mark** (`components/Mark.tsx`: `Mark` and `Lockup`, brackets and your dot
in `currentColor`, their dot accent, cropped viewBox; geometry exported once
from `lib/mark.tsx`): the rail, the signed-out strip, the landing, the phone
Home, /stats. New, all carrying it: `not-found.tsx` (a mistyped write-up link
was the one page with no name on it), `error.tsx` and `global-error.tsx` (**the
Next 16 prop is `retry`, not `reset`**), `opengraph-image.tsx` (the WhatsApp
preview), `manifest.ts` + `/pwa-icon` (512, maskable) for the home screen, and
the notification icon. `check-copy` caught "Say out loud where you are stuck."
at display size in the preview image - rewritten, not allowed.

**Verified:** typecheck, lint, 20 pure suites, both SQL suites, production
build (25 routes); on the production build in the browser: the lockup, the
404, the preview image, the icon, the report control signed out, and the
write-up read-back against the real model. **NOT verified:** the rail signed
in, a real report or a refused post against the live database (the file is run
and probed, but no row has gone through it), room notes between two browsers.

**Motion, the same day** - "a few quality and suitable animations wherever
necessary". The motion rule held: each one says something, one easing curve,
only waiting loops, and reduced motion turns all of them off (globals.css,
the motion section). **Moving between places** is React's
`<ViewTransition update="arrive">` around the screen in `Shell.tsx`: the
screen settles in (`xo-leave` / `xo-arrive`) while the frame is the root and
only crossfades, which also softens the paper turn. Next 16 needs no config
for it; `src/react-canary.d.ts` exists only for the types. No page calls
`startTransition` itself, so only a navigation triggers it. **The mark
assembles** once (`motion="meet"`: brackets draw, you, then them) on the rail
and the 404 / error pages; **a room waiting for somebody** shows the mark with
their dot breathing (`motion="wait"`); **the door screens arrive**
(`.door-in`); **rows** in Rooms and Write-ups settle in staggered (keyed, so
never again on a tick); **warnings, problem lines, the report panel and the
owed strip** settle. Verified in the browser: a navigation made React start
one view transition and the browser ran `xo-arrive` / `xo-leave` on the named
screen with the root fading; rows staggered 0 / 45ms; the mark's parts carry
their animations; the room's waiting mark breathes. **Trap:** the pane is
hidden (`document.visibilityState` is `hidden`), so computed styles can read
an entrance animation's first frame while the screenshot shows its end - that
is the pane, not a stuck animation. Reduced motion could not be emulated here.

## 14 September, evening — "alive, same identity" (DEPLOYED 14 Sep, `dpl_7387zzVRDfvKVwTT1j42SHKxrCtN`, aliased to xorics.com, checked live at 375px: new header, the example, 0 sideways, no console errors; deployed with the GIT_DIR route below)

His words: the product is "very standard... boring... a straightforward
approach", and the logo and the home button are "not properly placed". The
placement half was measurable: the name appeared on Home only (Rooms, Write-ups
and You opened on a grey mono caption on a phone), the landing's SIGN IN
stacked under the logo on a phone, the brand itself was a 15px tracked mono
caption, the laptop rail was a phone tab bar on its side (88px, 13px labels),
and every screen hugged the left of a wide monitor. The vibe half was a fork,
asked as ONE question with three directions; **he chose "Alive, same
identity"** - black, paper and the one orange stay; the ground gets depth.

**The frame.** `.app-top` (Shell.tsx `AppTop`): every TAB on a phone opens with
the mark (goes home) and the tab's name - "Xorics" on Home. From **1200px the
rail is a 244px sidebar** (lockup top left, each place a row, SPEAK the one
filled action like X's Post, the username under You); 768-1199 keeps the 88px
rail. `.brand` = mark + "Xorics" in Bricolage 800, used wherever the name
stands for the product (sidebar, phone top, signed-out strip, landing header
and footer). Content is capped at 1360px and centred (`.shell-main > main`,
`main.landing`). The signed-out strips and a flow's close are see-through with
a blur. `.page-head.is-row` keeps a head on one row on a phone (You).
**The ground** (end of globals.css, "alive"): a soft orange glow off the top
corner (`body::before`, z -1) and fine grain over everything (`body::after`,
z 100, pointer-events none - it can never eat a tap). `.card` / `.cards`: a
raised surface with a hard 1px edge, still no rounded corners; `.is-yours`
puts the accent down the leading edge. `.btn-primary` gives off a small glow.
`Presence` draws one breathing square per person with a room open - the real
count; nobody draws nothing, because the sentence already says so.
**Screens.** The landing is a two-column hero with `Heard`: an EXAMPLE sentence
weighed by the real `weigh()` word by word, then "what we heard you ask", then
the mark - the core mechanic shown instead of described, labelled AN EXAMPLE,
playing once. Steps are cards; there is a footer. Home greets you ("GOOD
EVENING, NAME"), draws who is here, and puts the three newest write-ups beside
your status (a column from 1280px); its status blocks are cards. Rooms are
cards, and the empty state is the waiting mark. Write-ups are cards (company
first, when/how at the foot - the old 180px date column was a hole on every
write-up that did not say). Speak said "you can fix any word" twice and
"CLICK" on a phone - one line now; "Read it back" no longer wraps in the dock.
**Traps found:** the hero's glow (`inset: -12%`) scrolled a 375px phone 20px
sideways - `main.landing { overflow-x: clip }`, and `clip` not `hidden`, which
would unpin the sticky header. In the hidden pane `getAnimations()` reports
entrance animations as `running` forever; finish them from the console to see
the resting state before judging a screenshot.
**Verified:** typecheck, lint, all 20 pure suites, production build (25
routes); 1440x900 and 375x812 signed out and (with the `useUser` stub,
removed after) signed in; 0 sideways on /, /lobby, /experiences, /speak,
/record at 375. **Not verified:** a real phone, the sidebar with a real
account, reduced motion.

## 14 September, night — going public: the lock, the limits, a way back in, a way out (DEPLOYED `dpl_3eju6U4tWDHeWXhJ3HAmd9VsCMgY`; `launch.sql` RUN by him and probed)

He had tested two accounts on a phone and a laptop ("everything is going
fine") and handed over the remaining steps. Four were ours to finish:

**1. THE LOCK (`lib/gate.ts`, `lib/limits.ts`, `lib/api.ts`).** No `/api` route
asked who was calling, so a paid key would have been anybody's to spend. Every
model route's POST, every `?check=1` (it calls every key for real) and the
listen-key mint now call `admit(request, kind)` first: the browser's access
token is checked with `getClaims()` (role must be `authenticated` - the public
key is a valid token too, with role `anon`), then `spend(kind)` in launch.sql
counts it per person per India day. Answers: null (go on), 401 `signed-out`,
429 `limit`. Limits (mirrored in SQL): read 150, debrief 60, intro 40, writeup
60, assess 150, listen 100; 400 per person across all; 6000 for the whole
product. **If `spend()` is missing** (file not run) the gate counts in memory
per server copy and logs it - weak, never a refusal for our own absence. The
availability GETs (`/api/read` with no `?check`, `/api/listen`) stay public;
they spend nothing. **The browser** sends `authHeaders()` on every call, and a
refusal is its own state - `denied` on `useReading`/`useDebrief`/`useIntro`,
`Verdict.denied`, write-up's `denied` - shown as `DENIED[...]` ("SIGN IN AND
WE'LL READ IT." / "THAT'S TODAY'S READING USED UP - IT COMES BACK
TOMORROW."), never as "that one is on us", which would be false. The read-back
signed out: "Sign in and we'll read it." + Sign in. **Verified with curl on the
dev server**: all six refuse no token, a garbage token and the anon key (401).
**NOT verified: the signed-in path** - nothing here can sign in (no password
may be typed). The one check: on his own dev server, signed in, /speak ->
Read it back still reads.

**2. FEWER READS.** Counted from the code, a two-minute doubt cost 15-25 model
reads plus one on the read-back. The /speak margin is `live` now: it reads only
after `LIVE_GROWTH` (8) more words, at most `LIVE_MAX` (6) times, with 2s of
quiet; a model's answer is kept per tab (`heard`, keyed by exact text + refused
words) so the read-back reuses it when the words are the same. Debrief and
intro wait 2s, not 1.4. Client aborts do NOT save money - a route keeps running
after the browser hangs up - so the saving is in not asking.

**3. A WAY BACK IN (`lib/code.ts`, `lib/recovery.ts`, `/recovery`, launch.sql).**
The sign-up email field said "only for password recovery" and there was none:
accounts are `username@honest-room.vercel.app`, so a reset email had nowhere to
go. **The email field is gone**; a recovery code replaces it - 16 characters
(no 0/O/1/I, 80 bits), made on a press, shown once, kept only as a bcrypt hash
after "I've saved it". Home shows A WAY BACK IN until one is kept; You shows its
state. FORGOT YOUR PASSWORD on the log-in form takes username + code + new
password -> `reset_with_code()` (anon-callable, answers a word, never which half
was wrong, 5 tries per username per 15 min, used up on success, signs every
other device out by deleting that user's `auth.sessions`/`auth.refresh_tokens`)
then signs in. **It writes `auth.users.encrypted_password` directly** with
pgcrypto bcrypt (cost 10, what GoTrue itself uses) - the common SQL-editor
pattern; if Supabase ever refuses it the function errors loudly rather than
half-working. Old accounts' `recovery_email` metadata stays and is read by
nothing.

**4. A WAY OUT, AND SAYING WHAT WE KEEP.** `delete_my_account(name)` removes
the account after the username is typed back; every one of the 29 foreign keys
to auth.users cascades or sets null (checked by the suite, not assumed). The
browser also clears that user's keys from local/session storage. `/privacy`
(a flow) says, from the code, what is kept, what goes to a model (text, never
the username; free plans may train on it), that audio never passes our
servers, that rooms are peer to peer, the hidden pairing numbers, and how to
leave - no vendor names. Linked from the landing footer, the sign-in form and
You. You's foot no longer says the record is "the only thing that decides who
you are put with" - untrue since the engine.

**`check-launch-sql.ts` (36 checks)** runs the file on PGlite after the whole
chain, twice: every limit found by spending until refused and equal to
limits.ts; counts invisible to everybody; a new day starts fresh; codes stored
hashed; `recovery_norm` = `normCode` on odd input; reset wrong/unknown/short/
right/reused; other devices signed out and nobody else's; five wrong tries lock
even the right code for 15 minutes; every FK cascades; delete refuses a wrong
name and a signed-out caller. The harness now loads pgcrypto into `extensions`
and stubs `auth.users.encrypted_password`, `auth.sessions`, `auth.refresh_tokens`.
**Also verified in the browser (dev, signed out):** the read-back's refusal
state, /privacy, the reset form (short code caught before a try; a full code
reaches the database and says "Password reset isn't switched on yet."),
/recovery sends a signed-out visitor home. Typecheck, lint, 23 suites, build
(27 routes).

**HIS ORDER:** launch.sql is run and the lock is deployed, so keys may now go
into Vercel - that is his, whenever he chooses. Not done and still his: bot protection on sign-up (anybody
can script accounts - the 6000 ceiling is what bounds that), a TURN relay, a
contact address on /privacy.

## 14 September, late night — words that are not words, a smaller sidebar, You as a profile (DEPLOYED `dpl_3eju6U4tWDHeWXhJ3HAmd9VsCMgY`)

His three notes: be careful what text we show on Home "or anywhere"; the left
sidebar "seems to occupy too much space"; You "became congested".

**The text was one real fault and a tone.** The fault: the "Tomato" write-up,
role "sdfkf", had sat on the public shelf for days and went onto everybody's
Home when Home started showing the newest write-ups - nothing checked whether
posted text was words. `isMash` / `mashIn` / `mostlyMash` in `moderation.ts`:
no vowel in 4+ letters, one letter 4 times, 4 keys along the middle or bottom
keyboard row (5 on the top row - "property" holds e-r-t-y), 5 consonants
running; an acronym in capitals (KPMG, HDFC) passes the vowel rules, and a
short allowlist covers lower-case ones. A write-up's short fields fail on one
mash token, its long fields only when mostly mash (a variable name like "ptrs"
is not a hand on the keyboard); the problem is a new `Problem` kind 'mash'
with its own line. Because the shelf filters on `publishable`, Tomato is off
the shelf and Home with no data change. /speak refuses a mostly-mash doubt
("THAT DOESN'T READ AS WORDS YET."), and Rooms drops one arriving from another
browser. Pure only - NOT in moderation.sql: it is quality, not safety, and the
receiving side filters it. Pinned in `check-moderation.ts`, including 31 real
words, Indian place and company names that must pass.
**The tone:** Home's display headline was the count ("Nobody has a room open
right now." - on most evenings the first thing anybody read). It is a question
now - "What are you stuck on?", or "Your room is open." / "How did your last
room go?" / "Welcome back." - and the real count is the line under it
(`Crowd`, caps: "NO ROOMS OPEN RIGHT NOW"; the "— AND WE SAY SO" that narrated
our own honesty is gone). Card copy rewritten to say what each is for (FOR
BETTER MATCHES / Introduce yourself; KEEP YOUR ACCOUNT SAFE / Make a code);
the empty Rooms line no longer repeats its header ("It's quiet right now.").

**The sidebar** (globals.css "A LAPTOP: ICONS, AND FROM 1280px..."; Shell.tsx
`useRailSize`): it was 244px from 1200px - 18% of a 1366px laptop, content
starting 308px in. Now 76px of icons under 1280px (labels hidden, each icon's
`title` names it), and from 1280px a 208px sidebar with FOLD at its foot that
folds it to the icons, remembered per device in localStorage
(`honest-room.rail`, useSyncExternalStore, server snapshot 'wide'). Measured
at 1366: 208px, content at 272px; folded, 76px and 140px.

**You is a profile** (`record/page.tsx`): your initial in a square (`.avatar`)
and your name at the top with an Account button; the record's heading, its
paper band of what we do not know and its "Delete all of it" appear only once
there is a record. The account moved to **`/account`** (a flow, You stays lit):
signed in as, recovery code, what we keep, sign out, delete my account. For an
empty record You went 1,310px -> 768px on a 1366x768 laptop.

## 14 September, later still — a story instead of a rating question, a laptop size, write-ups as posts, pay only for speech (DEPLOYED 14 Sep 22:15 IST, `dpl_FjCpUNvhBvoeK2pMjtpEUthEBAmi`)

**Where the hidden rating starts.** He found it had no real input: /hello never
asked about ability, and production has no model key, so on xorics.com nobody
is seeded, no doubt is filed and the rating never moves. **His rules: never ask
anybody how good they are** (strong areas, a rating, problem counts - "every
other platform" does that), ground the intro in coding lightly, and - his idea -
ask for **the last problem that really stumped them and what they did**.
`PROMPTS` (intro.ts) are now: which companies or roles and when / how far your
DSA prep has got / the last problem that really stumped you, and what you did /
what you want to get better at; the page-head says YOUR CODING INTERVIEW PREP and
the empty surface shows an example in somebody's own voice (people copy the
shape of an example). The intro read returns `start.story` {area, level, did:
cracked | hinted | looked | stuck}; `withStory` in `filing.ts` folds it into the
existing `seed_skills` call (NO SQL change): cracked a medium/hard one = strong
area, looked/stuck on an easy/medium one = weak area, a hint / an easy win / a
hard loss says nothing, never sets the level. `check-engine` pins that it lands
within 100 of what one engine game would. `check-intro` fails if a prompt ever
asks how good somebody is. **All of it needs the model key** - his, in Vercel.
His direction the same night: "use AI like hell... make it intelligent no
matter what".

**The laptop size** (globals.css, "A LAPTOP, AND A BIG SCREEN"): he saw the
whole screen properly only at 90% zoom. From 768px the root font-size is 90%
(every rem margin and gap shrinks with it), rungs 43/29/22/17, act 16, controls
48px, `--gutter: 4rem` (so page heads stay in line with `md:px-16`), and
`--type-scale: 0.9` multiplies `fit()` and `t-speech`. The old sizes return only
from 2200px. The label stays 15px. Measured at 1536x864: Home, /experiences and
/hello each fit with no scroll. **This supersedes "two tiers" above.**
**The fold** is ChatGPT's panel icon (`sidebar` in Icons.tsx) top right of the
sidebar (`.rail-head`), no word - his "people are smart enough"; under the mark
when folded. From 1280px a press anywhere on the sidebar's EMPTY space folds or
opens it, with a `w-resize` / `e-resize` cursor saying which way (his "like
ChatGPT, touching it closes"); links and buttons keep their own press.
**Write-ups** are `.cards.is-grid` (auto-fill, min 21rem): one 395px card at
1536 where one card used to be 1,232px wide; one column on a phone.
**The dock's `nowrap` (from the night before) was a bug**: "Say a little more"
and "What did you see?" sat 24px under the mic on a 375px phone. A dock label
now wraps inside its own side (16px, balanced) and "Say a little more" is "Say
more"; "Read it back" is one line at 360px.

**Pay only for speech** (`lib/voice.ts`, `public/voice-meter.js`, `meter()` in
`listen.ts`; pinned by `check-voice.ts`). His words: users leave the microphone
open, "the noise just records... the tokens are burning" - and it did: every
250ms slice went up while the socket was open, and it only closed after 20s
below a fixed RMS line a fan never goes under. Now an AudioWorklet (keeps time
in a background tab; analysers on a timer as a fallback) measures full-band and
300-3400 Hz RMS every 20ms; voice = voice-band level 2.5x above the ROOM (the
10th-quietest moment of the last 3s, first 0.3s ignored) AND >= 45% of the
level in the voice band; 40ms to start, 1.2s hangover (so a sentence's end
reaches the model). `MediaRecorder.pause()/resume()` gates the sending - the
webm stream stays valid and Deepgram's docs say audio may stop and resume on
one socket with `KeepAlive` between (its clock counts audio sent; the docs do
not state billing outright - check the usage page after a real test). 45s with
nothing said turns it off. **FOUND IN THE BROWSER**: with "quietest moment"
as the room, a microphone's near-silent first frames made a fan count as
speech for 4.2s; the quantile + warm-up fixed it (0.9s), and the suite has
that case (proven to fail on the old logic). Verified with a faked microphone
(noise + syllable bursts) and a faked mint through the dev relay: noise stops
going up after ~0.9s, speech starts in ~0.14s and stops ~1s after, 45s idle
turns it off. **Not verified: a real microphone in a real room.** The free
browser engine is unchanged (it costs us nothing).
**Your initials** (`lib/initials.ts`, `check-initials.ts`): two letters in a
cream circle - the cream dot of the mark is "you" - in place of the You icon in
the sidebar and the phone tab bar (orange ring when You is open), and at 52px
on You. The one round thing in the product, on purpose.
**Studying with the same person again** was already built (12 Sep, "keep each
other"): both say yes to SIT WITH THEM AGAIN in the debrief -> PEOPLE YOU KEPT
on You -> a private thread on `/people/[id]` (no numbers, emails or handles),
HERE NOW, a one-minute knock to sit now, and the engine favours a kept pair
(`KEPT`). Never yet driven between two real accounts.

## 14 September, last — a relay for calls (DEPLOYED 15 Sep 00:13 IST, `dpl_BFXFWt6g5P1CJMohGf4BR4pHGooD`; off until he adds a key)

His pick from "what next" (the others were filing without a key, and a
two-network test first). Calls had STUN only, so two people behind hostel
wifi, college networks or much Indian mobile data got COULD NOT OPEN A LINE -
and nobody knows how many, because no two real people on different networks
have tried.

**What is built.** `lib/relay.ts` (pure): cleans what the relay service
returns - three shapes, port 53 dropped (browsers will not open it), at most
three servers, and a relay address without its username and credential never
reaches the browser, because one bad entry makes it refuse the WHOLE list.
`lib/relays.ts` (browser): POST `/api/relay` with the token, 5s deadline, never
rejects, kept for half the credential's life. `/api/relay`: Cloudflare's TURN,
env `TURN_KEY_ID` + `TURN_KEY_API_TOKEN` (the dashboard's own names),
`generate-ice-servers` falling back to `generate` on a 404, 4-hour credentials;
GET says whether one is configured, `?check=1` (signed in) asks for real and
shows the addresses, never the credentials. `signedIn()` in gate.ts is the door
without the count - minting costs nothing, and `spend()` raises on a kind it
does not know anyway. `PeerSession` takes `{ relays, onlyRelay }`; the room
passes both. ICE policy stays `all`, so the relay is the last resort and a call
that can go direct still does, at no cost. `check-relay.ts`, 19 checks.
**With no key - production today - every answer is an empty list and calls
are exactly what they were.**

**THE BUG THE BROWSER FOUND, which would have stopped every call connecting
the day the key went in.** The first version put the relay on with
`pc.setConfiguration()`. Chrome answers new ICE servers by asking to
renegotiate: `onnegotiationneeded` fired straight after join, an EMPTY offer
(no m-lines, so no gathering) went into a room nobody else was in yet, and both
sides then sat in `have-local-offer` for ever - ICE and gathering at `new`,
every later offer queued behind the unanswered one. Rule 1 of webrtc.ts, broken
from a direction nobody expected. Invisible to typecheck, lint and an isolated
two-connection test (a bare connection has no negotiation handler). Found with a
temporary stub relay in the route plus a trace, both removed; fixed by building
a fresh connection with the full list before joining (`takeRelays`). **Never
call `setConfiguration` on a connection that has a negotiation handler.**
**Also found:** a connection allowed only a relay that answers nothing finds
zero candidates and sits at `new` for ever - it never says `failed`, so neither
did the room. Now gathering that ends with no candidate at all raises
`onError('no path found for this call')`, and relay-only with no relay says so
at once.

**The promise, changed and said.** A relayed call passes through the relay
service's machine, still encrypted between the two browsers (DTLS-SRTP for
voice and screen, DTLS for the notes) - the relay forwards what it cannot open.
"Nothing is recorded" and "we never hear it" stay true; "it never passes
through a server" does not. Rewritten: the landing card ("Browser to browser,
encrypted the whole way. We never hear it, so there is nothing to record."),
/privacy's rooms paragraph, the connecting line (no longer "directly"), and
COULD NOT OPEN A LINE, which now says which was tried
(`ConnectionDiagnostics.relayOffered`): no relay -> the network line plus WAIT
FOR A RELAY ("This call didn't have one"); relay tried -> "We tried a direct
line and then a relay, and neither got through." The old "it would mean your
audio passes through our machine" was false for a TURN relay and is gone.

**Proving it: `?relay=only` on a room URL** refuses every direct path
(`iceTransportPolicy: 'relay'`), because two tabs on one machine always go
direct and nothing else can show a relay working. Verified here with the stub
(an unreachable relay): normal call -> DIRECT, 2ms (a relay that answers
nothing never costs a direct call anything); relay-only -> COULD NOT OPEN A
LINE with the relay-tried copy when gathering ends (~30s); relay-only with no
relay -> at once, no-relay copy; no relay -> DIRECT as before. Typecheck, lint,
all 22 pure suites, production build.
**NOT verified: Cloudflare's actual reply** - there is no key here and the Bash
tool has no internet; the shapes are from its documentation and the cleaner
takes all three. **The first real check is his**: key in Vercel, deploy, then
signed in on phone and laptop open the same room with `?relay=only` on both -
the header should say RELAY. Then without it, phone on mobile data and laptop
on college wifi: the path row answers the Phase 0 question.
**Trap for testing in the in-app browser:** a `window.fetch` patch must handle
`Request` and `URL` inputs. Mine read `.url` off a URL object, Next's RSC fetch
threw, and every `router.push` silently fell back to a full page load that
dropped the patch ("Failed to fetch RSC payload... Falling back to browser
navigation" in the console). A stub in the route is the better test anyway: it
runs the real fetch, the real cleaning and the real swap.

## 14 September, last — what Supabase's advisor found (DEPLOYED 15 Sep 00:13; `advisor.sql` RUN by him 15 Sep and probed)

He exported the advisor: two CRITICAL rows on `writeups_public`, plus WARN and
INFO rows. **The critical one was real, and the table under it was worse.**
`writeups` had "anyone may read" and Supabase's default grants, so
`GET /rest/v1/writeups?select=author` answered 200 to the public key (probed
with `limit=0`, so no row came back) - the view that "exposes NO identifier"
was simply walked round. The room URL carries the partner's id (`?with=`), so
anyone you sat with could have listed your write-ups. `hidden_why`,
`hidden_at` and `reviewed_at` were readable too. **A view that hides a column
means nothing while the table under it grants that column.**

**The fix** (writeups.sql and moderation.sql, and `supabase/advisor.sql` for his
live project): table SELECT revoked from anon and authenticated, then granted
column by column (id, company, role, package, outcome, how, happened, rounds,
advice, created_at, updated_at, hidden) - `author` and the moderation columns
are readable by nobody, the writer included. RLS policies still use `author`
(a policy needs no column privilege - proved). `writeups_public` is
`security_invoker = on` and no longer joins auth.users; account age and count
come from `writeup_about(id)` (runs as owner, answers only for a visible
write-up, anon may call it). The guard's three-a-day count read `author` as
the writer, so it calls `writeups_by_me_today()` (counts only `auth.uid()`).
**The site now posts with an id made in the browser and asks nothing back**
(writeups.ts): `.select('id')` depends on how PostgREST writes RETURNING, and
`returning *` is refused. **So: deploy first, then run advisor.sql.**
**Search path**: the 27 flagged functions get `set search_path = public` by
`alter function` at the END of engine.sql (16), moderation.sql (10) and
ledger.sql (1) - the end, because `create or replace` drops it on every re-run
- and in advisor.sql. report_user, block_user and not_suspended are closed to
signed-out callers (people.sql and standing.sql already said so; neither was
re-run after).
**Left as they are, on purpose**: signed-out callers may run reset_with_code
(a forgotten password is signed out), the /stats token functions (its own
login) and writeup_about; signed-in callers run the product's own functions,
each of which checks who is asking; the 17 "RLS enabled, no policy" tables are
the hidden ones. Leaked-password protection is a dashboard switch (a paid-plan
feature, as far as known).

**`check-advisor-sql.ts` (29 checks)** boots THREE databases - the files as he
ran them (git `fb3fe1b`) plus advisor.sql, the current files plus advisor.sql,
and the current files alone - and requires all three identical: every
function's definition and grants, every view, every column's readers. So
advisor.sql is exactly the live delta, and a project built from the files gets
the same without it. It reproduces the leak on the old files first, then proves
posting, the limit, edit, delete, the shelf and a hidden write-up. advisor.sql
is last in `CHAIN`; `boot(until, read)` can read files out of git.
**Check after he runs it** (anonymous, `limit=0`, nothing comes back):
`writeups?select=author` must refuse; `writeups_public?select=author_days` must
still answer 200; the advisor's two CRITICAL rows must be gone.

## 15 September — nobody meets anybody on a username and a password (DEPLOYED 15 Sep 16:17 IST, `dpl_E4WPvhHsEHp8uG2RyuBJkeGVAFis`; `checks.sql` RUN 15 Sep, probed; switch OFF)

He asked what stops two strangers meeting "without knowing who they are". The
code had real holes: a new account took seconds, so a suspension cost a bad
actor one sign-up; the engine's care rule steers every newcomer to the
steadiest people, so a throwaway got the best partners; the partner's shared
screen played at once, full size (no camera, so it is the only picture one
person can put in front of another); no 18+ anywhere; no way to silence the
other person. **His rule:** a username and a password stay enough to read,
write write-ups and look round; being put with another person needs a checked
mobile number, a checked email and "18 or older".

**Where it lives.** `supabase/checks.sql` (the rule, the switch, the email
codes), `lib/contact.ts` (pure: Indian mobile numbers; what counts as one
inbox - Gmail dots and `+tags` - mirrored in SQL and proven equal),
`lib/checks.ts` (one store every screen reads, like `useUser`; the actions),
`/verify` (a flow under You: three cards, any order, "Go on" to `?next=`).
**Enforced in the database**: the doubts INSERT policy, the doubts READ policy
(somebody unchecked has an invisible room - covers rooms put up before the
switch), and `engine_may_wait` (redefined in checks.sql, so `match_me` answers
`held` to an unchecked caller and never pairs one). **In the browser**:
`modeFor` takes `unchecked` (never tracked in presence; pinned in
check-waiting), a door asks `can_meet` about the knocker before it opens and
turns a no away, Go in sends an unchecked person to /verify, /understood's
button becomes "Do the checks first", and **the room page asks before any
microphone or connection opens** - every way in (matched, knocked, kept, by
code) lands there; signed out with the switch on it says "Sign in first".
**The number** is Supabase Auth's own phone change (`updateUser({ phone })`,
then `verifyOtp` type `phone_change`): it lands in `auth.users.phone`, unique,
and nobody can set it by hand. Indian numbers only for now. **The email** is
checked by the database: `send_email_code` makes a six-digit code, keeps only
its bcrypt hash (10 minutes, 5 tries) and sends it through pg_net to the email
service with the key from Vault (`resend_api_key`; optional `email_from` for
testing). One inbox per account. Limits: 5 codes an hour per account, 5 a day
per inbox, 95 a day product-wide (the email service's free plan is 100 a day).
Every answer is a word, like reset_with_code, so a refusal still counts.
**Deleting does not dodge a suspension**: `delete_my_account` (redefined)
leaves sha256 fingerprints of the number and inbox in `held_contacts` while
the account is suspended or watched; a new account with either cannot meet
anybody until then. **A bare phone sign-up** straight at the auth API
(possible once the phone provider is on) never passes: `checks_complete`
wants a `username@honest-room.vercel.app` account.
**THE SWITCH**: `meeting_rules.checks_required`, OFF after the file runs, so
nothing changes for anybody until he runs
`update public.meeting_rules set checks_required = true, changed_at = now();`
- after texts and emails work for him. Home's card and the sign-up line appear
only while it is on; /verify and You's card work either way.
**The care rule needed no engine change**: with the switch on nobody unchecked
is ever matched, so care only steers checked newcomers.
**NOT REACHED, said in the file**: Realtime channels are public, so a
hand-made client with a room's id can join `room:<id>` signalling without any
of this. Closing that is Realtime Authorization (private channels + policies
on `realtime.messages`), a lobby-and-room change, not done.

**The room, same day.** Their shared screen is hidden until pressed ("THEY'RE
SHARING THEIR SCREEN" / Show it; HIDE THEIR SCREEN in the header; hidden again
whenever they stop). SILENCE THEM / HEAR THEM in the header mutes their audio
element on this side only; the footer says "YOU HAVE SILENCED THEM — THEY ARE
NOT TOLD". Sign-up has an 18+ tick (and calls `confirm_adult` after). /privacy
rewritten (dated 15 Sep); /recovery and the reset footer no longer say "we
never ask for an email" / "we never knew who you were".

**Verified**: `check-checks-sql.ts`, 90 checks on PGlite - off changes nothing;
nobody reads the tables; on, an unchecked account cannot post, is not seen, is
not matched; every email answer, the hash, tries, expiry, all three limits,
the Vault sender; Gmail dots and tags caught; delete while suspended or
watched holds, good standing holds nothing, a held number or inbox refused
until the end; 18 addresses and 8 numbers read the same in TS and SQL; a
search path on every function; anonymous callers reach only the four open
definers plus `checks_on`. Every other SQL suite still passes (the harness
gained `auth.users.phone`, a `net.http_post` that records instead of sending,
and a Vault table). Typecheck, lint, check-waiting, check-copy, build. In the
browser (dev, `useUser`/`useChecks` stubbed and removed after): /verify at 375
(0 sideways, 44px inputs, 52px buttons); the room refusing to open; the Rooms
banner, Home and You cards; sign-up refusing without the tick. Two tabs with a
faked microphone and screen: the other side saw the panel and no `<video>`;
Show it -> 320x180 playing; hide -> gone; silence -> `audio.muted`.
**NOT verified**: a real text or email (no provider set up; nothing here may
sign in), `verifyOtp` `phone_change` on his project, Twilio Verify with a
phone change specifically.
**His steps, in order** (deploy and SQL are safe either way round - with the
switch off neither changes anything): 1) deploy and run checks.sql; 2) texts:
Supabase -> Authentication -> Providers -> Phone, enable, Twilio Verify
(Indian DLT rules are Twilio's side - confirm), paste its three values;
Twilio geo-permissions India only; check Supabase's SMS rate limit; 3) email:
Resend account, add xorics.com, DNS records at Hostinger, API key, then in the
SQL editor `select vault.create_secret('<key>', 'resend_api_key');` (before
the domain verifies, `select vault.create_secret('Xorics <onboarding@resend.dev>', 'email_from');`
sends to his own address only); 4) do /verify himself; 5) flip the switch.

## 16 September — fewer reads AND a faster screen (NOT DEPLOYED)

His note: the live reading while somebody speaks is the drawback; transcribe
live, let the model in when they press send. And the rule over it: *"the user
experience should be great... you can't let the users disappear just because of
cost"*. So this is not a budget that degrades the screen when it runs out.

**What was actually there.** Two live things happen on /speak and only one costs
money: `weigh()` (pure, every keystroke, ₹0) is the words changing weight, which
is the whole "no waveform" rhythm and is untouched; the margin's model reads are
the money. `notice()` in reading.ts is ALSO pure and returns the identical
`Notice[]` the model returns, so the margin was never going to be blank. **The
worse find: `useDebrief` and `useIntro` had no growth gate and no ceiling at
all** - a read on every 2s pause, after every single room. Only /speak was ever
capped (14 Sep).

**`src/lib/margin.ts` (pure, `check-margin.ts`, 31 checks)** now rules all
three. Three things it must keep true, and each one is a test: the FIRST read
never waits for growth (/debrief and /hello show nothing until a model answers,
so gating it would leave them blank for seven seconds); the SETTLE read is
reserved and outside the budget; and the same words are never read twice, while
DIFFERENT words always can be. `GROWTH` 25 words (was 8), `MOST` 3 previews
(was 6, or unlimited), `SETTLE_MS` 7s, `CEILING` 8 as a backstop.
**The point is the reserved read, not the cap.** Somebody who stops for seven
seconds has finished and is about to press the button; that read goes out
whatever the budget says, so `heard` holds the exact words they are about to
send and the read-back is INSTANT instead of a fresh 4-9s wait. Paid for by the
previews we stopped buying - fewer calls and a faster screen.

**TWO BUGS THE SUITE COULD NOT SEE, both found by driving the real page.**
(1) Both timers are armed together from one `sent.current`, so the growth read
going out at 2s does not disarm the settle timer behind it - and a read takes
4-9s to come back, so `heard` is still empty when it fires. Measured: twelve
words bought two reads five seconds apart for identical text. **The rule has to
be asked again at FIRING time, not at arming time**, in all three hooks.
(2) `worthSettling` asked "more words than last time", so deleting a paragraph
and rewriting it shorter meant the final text was never read again - on
/debrief and /hello, which have no word list behind them, that leaves an answer
to a sentence that no longer exists. It takes the TEXT now, not a count.

**Measured in the browser** (dev, signed out - the 401 is irrelevant, the
cadence is what changed), fresh mount, 3s between chunks: reads at 20, 60, 110
words then the reserved read at 140 - **4 calls where the old rule spent 7**,
and the last one carries the exact final text. Deleting back to 67 words read
them. **Trap: with a 2.6s gap the hidden pane's timer throttling beat the 2s
growth timer and the same run measured 1 call** - a hidden-pane artifact, not
the rule; use a 3s gap or wider, and do not quote a number from a throttled run.
Also **remount between scenarios**: `sent` is a `useRef` and survives, so a
second scenario on the same mount silently inherits the first one's state.
Typecheck, lint, 22 pure suites, build (28 routes).
**Also fixed, pre-existing:** `check-moderation.ts` asserted the 3-a-day limit
by grepping for an inline count that advisor.sql split into
`writeups_by_me_today()` on 15 Sep. The limit never moved; the assertion had
gone stale against its own file.
**NOT done, and it is the bigger half:** speech. The browser engine live plus
one accurate pass when they stop is his actual proposal and it needs the batch
architecture - it waits on the blind test, since Groq Whisper is batch-only
while Sarvam and Deepgram stream.

## 17 September, night — the age check moves to Speak, as a birthday (DEPLOYED 22:18 IST, `dpl_2mefF4u9V5Xst3z7FiCea4hjsDRS`, checked live)

His call: the "I'm 18 or older" tick at sign-up "looks like a beginner" and
sits at the wrong moment - the session starts when you press Speak. So:
- **Sign-up has no tick** (AuthForm.tsx) and no longer calls `confirm_adult`.
  When the checks switch is on, the sign-up line now says "Before your first
  doubt, your birthday, a phone number and an email, checked once."
- **/verify's first card is "Your birthday"**: a date input, the age worked out
  in the browser (`lib/age.ts`, pure, `check-age.ts` 29 checks - 18 to the day,
  leap-day birthdays, future dates, 29 Feb in non-leap years), and only then
  `confirm_adult()` (no argument - the DATE NEVER LEAVES THE BROWSER, and
  /privacy says so). Under 18: "XORICS IS FOR PEOPLE 18 AND OVER." Header:
  BEFORE YOUR FIRST DOUBT.
- **/speak gates**: signed in, switch on, checks incomplete -> `router.replace
  ('/verify?next=/speak')` before the speaking screen mounts (a wrapper
  component, so no microphone hook runs). Switch off (today): nothing changes.
  The room, Go in and /understood still ask too.
- checks.sql is UNCHANGED: `confirm_adult` and `checks_complete` already did
  the job. Accounts that ticked before keep `adult`.
Verified in the browser (dev, `useUser`/`useChecks` stubbed and removed): no
checkbox on the sign-up form; the birthday card at 390x844 (44px input, 0
sideways) refuses under-18 and a future date, and an adult date reaches
`confirm_adult` (refused signed out, as expected); /speak redirected to
/verify?next=/speak with the gate forced on.

## 17 September — a puzzle for the first minute of every room (DEPLOYED 17 Sep 19:51 IST, `dpl_BF2JbjQ5NxFRngR8SsoMHMAeqSsQ`, aliased to xorics.com and www)

**Deploys, same evening:** `dpl_2hbwEi77tFRdq4zg6ruri8XwehGw` at 19:48. The
first try answered "Not authorized"; the GIT_DIR route below went through (and
an earlier attempt was refused by the session's permission classifier until
he said "deploy"). Checked live: /privacy dated 17 Sep with the puzzles line;
two tabs on a random xorics.com room got the SAME puzzle over a direct line in
1–4 seconds. A screenshot showed JetBrains Mono joining `===` into one glyph,
which a beginner cannot tell from `=`, so `.puzzle-code` turns ligatures off.
Redeployed as `dpl_BF2JbjQ5...` at 19:51; checked live
(`font-variant-ligatures: none` computed on xorics.com).

His idea, out of the "worst case" talk: the first minute between two strangers
is the most awkward in the product, and nobody wants to watch an empty seat.
Built to his four answers: a written bank, many puzzles and never the same one
to the same person twice; coding AND general thinking puzzles, not high level;
the SAME puzzle on both screens with NO skipping; and alone while waiting,
after somebody leaves, "anywhere necessary".

**Where it lives.** `src/lib/puzzles.ts` (pure: 68 puzzles, 36 code + 32
thinking, `choose`, seen-lists, `mayReveal`), `src/lib/puzzle-seen.ts` (the
seen-list: localStorage `honest-room.puzzles.<user id>` plus the account's own
`user_metadata.puzzles_seen`, so no table and no SQL), `src/components/Puzzle.tsx`
(`PairPuzzle`, `SoloPuzzle`), four `pz-*` messages on the room's existing data
channel in `webrtc.ts`, styles at "puzzles (17 September)" in globals.css.

**In a room.** Each side sends `pz-seen` when the channel opens: its seen-list
and a random 32-bit `nonce`. The side with the HIGHER nonce picks, from both
lists, one neither has had, and sends `pz-set`. **It was the impolite side
first, and that was a bug found in the browser:** politeness is recomputed
while a departed tab's presence lingers (2–3s), so a partner who left and came
straight back could leave BOTH sides reading "not me" and the room silently
fell back to no puzzle. Reproduced (join, leave after 1.5s, rejoin after 0.8s)
and fixed: both now see the same puzzle 1.5s after rejoining. **A partner who
drops mid-conversation** is not handed a new puzzle: once a room's puzzle is
revealed, finished or missed (`puzzleOver`), that side sends `pz-over` instead
of `pz-seen` on reconnect and the returning side goes straight to the room
(verified: leave, wait for THEY'RE GONE, return; LIVE after 2s, well inside
the 8s fallback, and no new puzzle marked seen). Each answer is locked on the first tap and hidden from the other
until both have answered, then "YOU SAID A, THEY SAID C. TALK IT THROUGH."
The answer is shown once both have answered or after `REVEAL_AFTER_MS`
(60s), so somebody who never answers cannot hold the other. Then "On to your
doubts". If the browsers agree no puzzle within `PUZZLE_WAIT_MS` (8s: an old
tab, a dead channel), the room goes on without one. Answers travel peer to
peer like notes and are written nowhere; only WHICH puzzles somebody has had
is kept (/privacy says so, dated 17 Sep). **Alone:** the room's Alone state,
TheyWent, Rooms while your doubt is up, and Rooms when it is quiet.

**Every answer is proven** (`check-puzzles.ts`, 102 checks). Every code puzzle
is RUN with a captured `print`, and its output must be the marked option and
no other. Every thinking puzzle has a proof that computes its answer, and a
puzzle with no proof fails. Mutation-tested: a wrong mark on `c-sum` and on
`t-sheep` both fail. The suite found its own proof bug on `t-overlap`
(counted the 12:00 at the end of the interval), not a puzzle bug. Code lines
are ≤40 characters (phones), ids never reused (they live in seen-lists).

**Verified in the browser (dev, signed out, two tabs, one room):** both tabs got
the same puzzle; tab A locked in and showed "LOCKED IN. WAITING FOR THEIRS."; tab
B showed "THEY'VE ANSWERED" with no hint of which; B answered and both showed
the split with YOU/THEM tags; the reveal from A reached B with the explanation;
B went on to the live room alone. Solo on a 390px phone: the card fits, an
answer shows RIGHT / NOT QUITE plus why, the seen-list grew, "Another one" gave
an unseen one. TheyWent shows one. **Two layout bugs found by screenshot and
fixed:** the panel shrank (`min-h-0 flex-1`) and drew over the microphone
notice in a short window; and a wrong pick stayed as lit as the answer after
the reveal. **Found, NOT this change:** the room's Leave button overflows a
390px phone by 3px in the no-microphone state.
**NOT verified:** the account copy of the seen-list (`updateUser` metadata;
nothing here signs in), the 8s fallback against a tab without puzzles, a real
microphone.

## 18 September — a call that drops reconnects, and the failure screen tells the truth (DEPLOYED 16:45 IST, `dpl_AxvLcvnUhoZCC9b6KatWixWEbcWR`, checked live; relay still OFF)

He hit COULD NOT OPEN A LINE on xorics.com (Brave on a laptop, a matched
room) with the detail `ice failed disconnected - - unknown`, and asked for it
and "any similar problem" fixed. **Two causes, one of them his to switch on.**
1. **No relay in production**: `/api/relay` answers `{"available":false}`;
   `vercel env ls` has only the two Supabase values. Two networks that refuse
   a direct line (CGNAT, hostel/college wifi) have nothing to fall back on.
   The relay code is built and waits for `TURN_KEY_ID` + `TURN_KEY_API_TOKEN`
   (Cloudflare dashboard -> Realtime -> TURN; $0.05/GB after a 1,000 GB free
   tier, checked 18 Sep). Env vars need a redeploy to take effect.
2. **Ours: the first `failed` ended every call, and wrongly named it.**
   `connectionState` `failed` with `iceConnectionState` `disconnected` is what
   Chrome shows when a line that WAS up dies - reproduced here exactly (close
   one side's connection mid-call). So his call very likely connected and
   dropped, and the screen told him two networks could never meet.

**What changed** (`webrtc.ts`, room page). PeerSession now owns recovery:
`disconnected` for 4s or any `failed` asks for a fresh path (`restartIce`,
through the same perfect negotiation - both sides asking at once was tested,
no deadlock); up to 3 tries and 60s after a drop, 1 try and 45s for a line
that never opened (a 20s nudge also covers a lost first offer); only then
`onError(LINE_FAILED)`. The page no longer turns `failed` into an error; the
header says RECONNECTING while a live call is getting its line back (the
together-clock pauses, and the quiet panel does not fire). On give-up the call
is CLOSED - the microphone used to stay on behind the failure screen - and
**Try again** builds a new call after 3.5s (a rejoin under your own presence
ghost reads as a full room). The other browser sees leave + return and
reconnects on its own. **Also fixed**: whoever joined SECOND was never told the
partner was there (`joined` with a peer present did not call `onPeerJoined`),
so they read "Nobody else is in here yet" and sat on the no-show clock; a
failed handshake step no longer ends a working call; an offer failing on a
connection already replaced no longer does either; and once somebody has been
in the room, the no-show clock can never record an abort against them (it
shows They're gone instead). **The screen** (`CannotConnect`): THE CALL
DIDN'T CONNECT / THE LINE DROPPED / THIS ROOM IS FULL, one line, one faint
detail (`ice failed · no relay`), Try again. Gone: the three "fixes" (one was
"wait for a relay"), BOTH OF YOU ARE SEEING THIS, TECHNICAL DETAIL, IF YOU WANT
IT, THIS IS THE THING WE KNOW LEAST ABOUT.

**Verified** (dev, two tabs, one room, a temporary `window.__peer` hook,
removed): normal call DIRECT 1ms; both sides restarting at once -> new ICE
credentials both sides, `stable`, still connected; one side's line killed ->
RECONNECTING at +1s, fresh paths at +4s and on `failed`, THE LINE DROPPED at
60s with the session closed, the other tab on They're gone; Try again -> back
LIVE, DIRECT, the other tab reconnecting untouched (its first attempt stalled
~15s and the fresh-path nudge brought it up in under a second - hidden-pane
throttling may have caused the stall); `?relay=only` with no relay -> THE CALL
DIDN'T CONNECT, 390x844 fits with 0 sideways, 52px buttons. Typecheck, lint,
25 pure suites, build. **NOT verified**: a real network drop recovering (the
restart path is proven, a real blip is not), two real devices, the relay.

**Same day, DEPLOYED with it: "twenty seconds" is an idea, never a limit**
(his words). The debrief said "Twenty seconds." as its instruction; it says
"Say as much as you like." now, and the room's two lines no longer say twenty
seconds. `/api/debrief` read at most 6,000 characters, silently cutting
anybody past ~7 minutes of talking; it reads 12,000 like a doubt. The default
receipt is "from what you just said" (check-debrief pinned the old words).
Internal comments and the model prompt still call it "the twenty seconds".
**And his promise, for the product: no doubt left hanging** - re-ask it,
answer it, or give a reality check until it is solved. Re-ask exists (put it
back up); a worked answer and a reality check do NOT - ask him before building
them. See memory `no-doubt-left-hanging`.

## 18 September, evening — no doubt left hanging (DEPLOYED `dpl_H1yES4yBZuMajQqZXBmvsB5LgeDQ`, checked live)

His promise, and the deck already said it: "we either re-ask it or give you
an answer or give you a reality check, but somehow we will make sure it is
solved". The code did the opposite: `Waiting.tsx` closes a doubt as 'sat' the
moment a room opens, so an unsolved one was simply gone. He answered four
questions and took every recommendation: THE PERSON CHOOSES what happens next;
the answer is a LADDER; the reality check shows ONLY WHEN A MODEL SEES A GAP,
about the problem never the person; an open doubt stays on HOME with ONE
reminder the next morning if notifications are allowed.

**Where it lives.** `lib/follow.ts` (pure: the still-open list - at most 3,
keyed by row or words, one reminder via `morningAfter` (moved here from
nudge.ts), never after 4 days, the later device wins whole) + `lib/following.ts`
(localStorage `honest-room.open.<uid>` + account metadata `open_doubts`, like
the puzzles' seen-list - NO TABLE, NO SQL). `lib/answer.ts` (pure: the ladder,
what to learn first, and a NARROWER humility filter - `judges()` drops "you
clearly don't understand recursion" but keeps "you have to sort it first",
because the reading's VERDICT regex would gut any explanation). `lib/answering.ts`
(browser: 60s deadline, one retry, refusal vs failure, a result kept per tab,
`useAnswersAvailable` so NOTHING is offered with no model key). `/api/answer`
(kind ladder|first, counted as a `read` - no new spend kind, no SQL).
`answerIt` / `firstIt` in reader.ts. `doubts.ts` gained `latest` and `byId`
(owners can read their own closed rows).
**Screens.** The debrief asks YOUR DOUBT - Solved / Not yet (only somebody
who came with one - `sat.about` - and only when the room happened; a room that
never started holds it without asking); `missing()` puts it straight after how
it went. Not yet -> held -> `/doubt` (paper, a flow): Talk it through with
someone else (posts it again), Show me a worked answer (only with a key), What
to learn first (only when the check found a gap), LET IT GO, REMIND ME
TOMORROW (asks permission on a press), It's solved. `/answer` (paper): nudge ->
Show the approach -> Show the full solution, code in `.puzzle-code`; or what to
learn first. Home shows STILL OPEN cards (not the one that is back up as your
room). `FollowUp` in Shell fires the one notification - ONLY while a Xorics tab
is open; a closed browser needs web push, not built. The report path also holds
the doubt. /understood shows THIS ONE BUILDS ON when the intake read (now with
`leans`) sees a gap, with I'M FINE WITH THESE. `Settling` moved to
`components/Settling.tsx` (one copy). /privacy dated 18 Sep.
**FOUND ON THE REAL MODEL** (Groq gpt-oss-120b; Gemini answered 503): for "when
does a sliding window's left end move", what to learn first was... sliding
window, and a topic was cut to "...index of chara". Fixed three ways: the prompt
("never the technique the doubt is about"), the model now names `about` and
`sameTopic()` drops anything that is it or a part of it (a word-match filter
would have dropped recursion under coin change, a REAL gap), and `topicName()`
cuts at a word and capitalises. After: sliding window -> gap false; coin change
+ "I never learned recursion" -> Recursion, Fibonacci to try. The read-back and
the learn-first page named different topics (two calls); the page now gets the
read-back's (`named`, `?on=`) and names the same.
**Verified**: `check-follow.ts` (36), `check-answer.ts` (60+), 11 new checks in
`check-after.ts`, 27 suites, typecheck, lint, build; real model through a
temporary dev-only gate bypass and a `useUser` stub (all removed, `use-user.ts`
byte-identical): Home cards, /doubt, the ladder all three rungs with correct
Python, the debrief button walking Say how it went -> Say whether your doubt is
solved -> Say what you understood -> Done -> /doubt, It's solved, the read-back
band and learn-first; 390x844 fits, 0 sideways. Live: `/api/answer` says
`available:false` (no key), signed-out POST 401, /doubt sends a signed-out
visitor home. **NOT verified**: a real account's metadata round trip, a real
notification, two devices.

## 19 September — the engine picks the moment, and puzzles that teach (DEPLOYED 10:04 IST, `dpl_3oR3ScpTXg9bJF7nGQ3eMLyWrFf6`, checked live)

His words: "skill assessment is just a technical word" - inside Xorics it means
KNOWING THE PERSON (how they think, how far they have come, how well they
explain), for us and for them; WHEN is the AI engine's call ("after two doubts,
three, or ten"), never a number in code; and people must come away having
LEARNED something. Same day: the puzzles were "not attractive... not
professional", the playfulness far too low - "be more creative".

**The spoken check, picked by the engine.** `lib/checkin.ts` (pure,
`check-checkin.ts`, 57 checks) holds only the LIMITS: the engine is asked at
most every 20h from Home (2h after a solved doubt), never while an offer waits,
3 quiet days after a check, 2 after "not now", offers go stale after 7 days,
nobody is asked about with nothing known. `describe()` turns their recent
doubts (`recent()` in doubts.ts), open doubts and record into text - no
username, no id. `cleanPicked` / `cleanWrap` check everything a model writes
(no verdicts, no empty praise, quotes that are really theirs, no code in a
problem, an ending must teach: idea + 2 steps or it is refused).
`pickIt` / `wrapIt` in reader.ts (PICK_SYSTEM, WRAP_SYSTEM); `/api/assess`
takes `mode: 'pick'`, `mode: 'wrap'` and a `picked` problem for watched turns.
`lib/use-checkin.ts`: localStorage `honest-room.checkin.<uid>` + account
metadata `checkin` (no table, no SQL), `consider(userId, 'home'|'solved')`
called from Home, the debrief's Solved and /doubt's It's solved - it asks
`GET /api/assess` first and spends nothing where there is no key.
**Screens**: Home's PICKED FOR YOU paper card (`.card.on-paper`), then
`/assessment?picked=<id>`: intro (hook, the problem, how it goes), the same
ten minutes (STILL TO ASK hidden - those questions lead to the idea), and an
ending: WHAT YOU DID WELL (their quotes), ONE THING TO TRY NEXT, an optional
record line (Keep it / Leave it off, a guess), and on paper THE IDEA UNDERNEATH
plus HOW THIS ONE IS USUALLY CRACKED a step at a time. The older pattern-based
check stays as the no-key fallback. /privacy dated 19 Sep says what goes.
**Verified on the real models** (dev, a temporary probe and `useUser` stub,
both removed; use-user.ts byte-identical): pick 8.9s (Gemini) wrote a fresh
"shortest stretch reaching a target" problem from a solved sliding-window doubt;
wrap 3.6s (Groq) with two verified quotes; Home consider -> offer card; intro ->
a real watched turn asked the engine's first question -> ending; Next step; Keep
it wrote a guess with their quote; Not now; 0 sideways. FOUND: the hook hinted
at the method ("shrinking at the right moment") - the prompt now forbids it.
**NOT verified**: a real account's metadata round trip; production (no key).

**Puzzles that play and teach.** Every puzzle has a `topic` (CODE · LOOPS),
shown as a chip. `Puzzle.tsx` rewritten: your cream dot drops onto your pick;
their orange dot breathes beside THEM until they lock in, then FLIES (measured,
Web Animations) onto their answer once both are in; the same letter draws the
mark ("YOU BOTH SAID C"), two letters make "B VS A"; a minute bar runs along
the top; the answer draws its tick; alone, each puzzle is dealt in. **Watch it
run** (`lib/trace.ts` + `components/Run.tsx`): after the answer, a code puzzle
runs line by line - the line lit, every variable (a change flashes), what it
printed, play/pause/step/scrub. The code is instrumented (a snapshot after each
statement, never between an if and its else) and run with `new Function` (no
CSP here); `check-puzzles.ts` traces all 36 and requires the same output as
running them untouched. **Trap found**: the solo card sized to max-content in
Rooms' `items-start` column and scrolled a phone 39px sideways - `w-full min-w-0`.
**Verified in the browser**: solo on Rooms at phone width; two tabs in a room:
LOCKED IN hidden from the other side, B VS A with both dots, the mark on
agreement, the reveal reaching both, Watch it run in the room at 1440 and ~470px.

## 19 September, afternoon — the problem, said back, and `a ^ a = 0` (NOT DEPLOYED)

His words: somebody speaks a doubt "from a different platform... not a
standard question at all", describes the problem, how they went at it and how
it fails - the model must see that it IS a problem and, before the room, say
"achha, this is the problem", so "the opposite person should really understand
what exactly this user is trying to say". Then: a bold line that says what the
platform is - the top-rated person with a hard doubt wants another mind's
thinking or the edge case they missed, not the answer; and explaining is so
good for you that people don't recognise it.

**The problem, said back (`lib/brief.ts`, pure, `check-brief.ts`).** The
intake read (`SYSTEM` in reader.ts, budget 1700 -> 2300) also returns `brief`:
`problem` (given, asked, every constraint and example they said, at most 70
words, rebuilt from pieces said out of order; never an invented constraint),
`tried`, `stuck`, `known` (the usual name, only when certain) and `missing`
(at most two things a partner would ask first that they did not say - FOR THEM
ONLY, `outgoing()` drops it). The prompt's opening line no longer says
"preparing for coding interviews" (his 17 Sep correction). `cleanBrief`: the
problem goes whole if it judges the person (`judges` from answer.ts plus
`THEM`, the same in third person - "you are given an array" is how problems
are written and stays); the short lines hold the reading's strict rule; cut at
a sentence, never mid-word; a capital at a sentence start only on a real word
("n is up to 10^5" must not become N); "tried" under TRIED said once.
**Where it goes**: /understood shows THE PROBLEM, AS YOUR PARTNER WILL READ IT
under the asks, with A PARTNER WILL WANT TO KNOW, Fix it / Add what's missing
(three fields in place) and LEAVE IT OFF; their own edits pass the /speak
screens (`briefHeld`: abuse, a number or handle, mash) and the way on becomes
"Fix the summary first" until they do. The action bar is pinned now (the screen
is taller than one). Posted -> `Spoken.brief` -> the doubts row, **inside the
`notices` jsonb as one marked entry per part** (like the asks), so
moderation.sql's `doubts_guard` screens each part's `text` with NO SQL change
-> presence and the knock (`WaitingPeer.brief`, `received()` on arrival, a
stranger's browser) -> `DoubtCard` (title, then the problem in two lines; READ
ALL adds LOOKS LIKE, TRIED, STUCK AT, IN THEIR WORDS) -> the room over the data
channel (`Carrying` in webrtc.ts; THEIR PROBLEM first in the live room,
YOURS as one line; the alone panel shows what they will see). Every re-post
(debrief, room, /doubt) carries it. /privacy says it is read, kept with the
doubt, and seen by the person you sit with. The asks prompt now says the facets
of one problem are ONE ask (Groq split one doubt into three).
**On the real models** (dev, a temporary dev-only probe route and a `fetch`
patch in the browser, both removed): a college-contest problem (Gemini, 4.5s),
a concept question and a canteen-app scheduling problem of somebody's own
(Groq gpt-oss-120b, 5-6s) - each restated cleanly; the canteen one got
"objective of scheduling" and "order arrival times" as what a partner would ask.
FOUND and fixed: "Provide the reasoning..." (the prompt now says state it,
never instruct the reader), a lower-case sentence start, "tried tried".
**TWO OLDER ROOM BUGS, found by two tabs in one room:**
1. **Nothing anybody carried had reached the other side since 15 September.**
   The checks gate (`gate` starts at 'wait') builds the call a render AFTER the
   carry effect ran, and that effect only re-runs when `mine` changes - so no
   THEY CAME IN STUCK ON for anybody, and Try again had the same hole. Now
   `carryRef` hands it to every call as it is built.
2. **The side whose notes channel opened first lost its first messages.** Each
   side creates the negotiated channel only when presence tells it the other
   is here, 2-3s apart; the early side's greeting went into a channel the other
   had not made yet and was dropped silently - its `carried` AND its `pz-seen`
   (the room only got a puzzle because the side that did hear chose it). Now
   each side says its greeting again, once, on the first message it receives
   (every handler already ignores a repeat). Verified with an instrumented data
   channel: both directions arrive; THEIR PROBLEM shows on both.
Also fixed: four room panels (`min-h-0 flex-1`) shrank under their content and
drew over the no-microphone notice once the top grew; and the room's three
phone buttons overflowed 390px by 3px (`.btn.is-tight`, 12px sides under md).
**The landing (his pick from two rounds - the first three were "so plain").**
`a ^ a = 0` / "Thinking alone cancels out." XOR is 1 only when two bits differ
and every DSA student knows `a ^ a = 0` (the single-number trick): the same
mind twice cancels out. It is the name's own story and his motto. The code line
is `.hero-xor` at 1.6x the display rung (69px laptop, 51px phone) - THE ONE
PLACE ABOVE THE TYPE SCALE, said in globals.css; nothing else may borrow it.
The sentence is at the head rung, then "Same mind, same blind spots..." and a
mono line `a ^ b = 1 XOR IS 1 ONLY WHEN THE TWO DIFFER` (b in the accent). Under
the hero, two cards: TOP RATED AND STILL STUCK? / THE MOST UNDERRATED MOVE IN
CODING (at lede size - "You don't need..." matches the verdict pattern and
check-copy scans only the big rungs). Step 01 now says we say the problem back.
Gone: "Everything else in your prep is flattering you" and "exactly as stuck as
you", which contradicted his top-rated-user point.
**Verified**: 29 pure suites (check-brief new), typecheck, lint, production
build, check-moderation-sql, check-door (real network, all passed); /understood
at 1440x900 and 390x844 (0 sideways, pinned bar), the edit path (a phone number
caught, fixed, their edit is what is kept), the room with two tabs both ways,
the landing at both sizes. **NOT verified**: a real account posting a brief
through the table (RLS), two real people, a real microphone, production (no
model key there, so no brief is made live until the key is added - the card
then shows title + their words exactly as before).

**Later the same afternoon, from his reply to my warning** (that the landing
now promises something to whoever explains, and nothing in the product shows
it came true):
- **Never assign a role after a room.** His words: a room "might not be only
  the way that we think... the opposite person might have explained it
  completely and he might have just kept on listening, so we can't simply
  judge"; ask for the mutual view with appropriate questions, not "so standard
  and bold". The debrief asked EVERYBODY "What did you understand?" in heading
  type - the listener's question. Now `talkAbout(how, solved)` in after.ts,
  set at lede size: "Talk me through it - how did it go?", "Good. Talk me
  through it - what did you two get into?", "What got through, and what's still
  fuzzy?", "What got in the way?", or, with their doubt still open, "Where did
  you two get to with it?" - following only their taps. The small print:
  "What you two got into, anything one of you saw that the other didn't,
  anything you'd do differently. Say as much as you like." The button reads
  "Talk it through" (was "Say what you understood"). DEBRIEF_SYSTEM no longer
  says they "were stuck on" it or were "preparing for coding interviews", says
  we never heard the room so no role may be assumed or named, and counts what
  got clearer by putting it into words as "what moved". Whatever the person who
  explained got out of it now reaches their record from THEIR OWN words, never
  from a label. `check-after.ts` fails if a question names a role (explain,
  teach, understand, listen, learn, mentor), sets a limit, or holds a verdict.
- **The landing is reachable signed in** (his report: once inside, only new
  people can see it). `components/Landing.tsx` holds it; `/` signed out renders
  `SignedOutLanding`, and `/about` renders it for everybody (frameless in
  Shell.tsx, title "About — Xorics"). Signed in: OPEN XORICS / Open Xorics
  instead of sign-in, no sign-up form, and the room count from the lobby the
  app already holds (`useWaiting`), NEVER `useCrowd` - its own channel on the
  lobby topic would fight the frame's. Account has an "About Xorics" row.
  Verified with a temporary `useUser` stub (restored from git, identical to
  HEAD): /about both ways, Account -> About, the debrief question changing with
  each tap. He also said the landing must be iterated "as many times as it
  takes" - it is not finished.

**Every feature visible with no key (his ask, 19 Sep, same deploy).** "Make
sure all features are visible - they may not work because we haven't added any
keys yet, but I need to see them in the live." He chose: add the free keys he
already has AND stop hiding features when a key is missing. `useReadingOn` /
`READING_OFF` in answering.ts (every model route shares `providers()`, so one
answer from GET /api/answer). With no key: /doubt keeps "Show me a worked
answer" on screen, not pressable, marked THE READING ISN'T SWITCHED ON YET
(it used to vanish); /understood, /debrief's record panel, /hello, /write-up,
/answer and both /assessment endings say it is off instead of "that one is on
us" / "read it again" - which was untrue when nothing was ever going to answer.
Verified /understood in dev with a fetch patch (no key -> the off line, and
posting still works). NOT reachable without a key, by design: Home's PICKED FOR
YOU (the engine decides when, from recent doubts) and "What to learn first"
(only when a gap is seen).

## 19 September, evening — findable, and a landing that says what it is (DEPLOYED 18:31 IST, `dpl_51ECNJqF…`)

**Why nobody could find it.** Fetched the way an assistant does, xorics.com
was the one word "Xorics": `/` rendered `<main/>` until the browser knew who
was signed in, so the server's HTML was empty - ChatGPT, Claude, link
previews and a search engine's first pass got nothing. There was no
robots.txt and no sitemap, and "xorics" on a search engine returned a
climbing route in Mallorca (the domain is six days old and was never
submitted). **Fixed:** `/` and `/about` draw the landing while the session
is unknown (`SignedOutLanding pending`, the same element as signed-out so
React keeps it; `useCrowd(false)` opens no lobby channel, because a
signed-in person's frame is about to own that topic). A tiny script first in
`<body>` (`SIGNED_IN_GUESS` in layout.tsx) marks `<html data-signed-in>` when
a `sb-*-auth-token` key is in localStorage, and `.landing-guess` is hidden
under it, so somebody signed in never sees the pitch flash on the way to
Home; the class goes the moment the session is read. `suppressHydrationWarning`
on `<html>` for that attribute. **The home page moved to `app/home-page.tsx`**;
`app/page.tsx` is a server wrapper so `/` can carry its own title ("Xorics -
Talk your coding doubt through, live") and canonical. New: `app/robots.ts`
(all crawlers, not /api, /stats, /room), `app/sitemap.ts` (/, /experiences,
/privacy), WebSite JSON-LD in the layout, `/about` canonical to `/`,
`experiences/layout.tsx` for its title, a new description, and
`X-Robots-Tag: noindex` on honest-room.vercel.app (next.config `headers`,
`has: host`) so the old address is not a second copy in search results - it
still serves and must keep resolving (auth domain). Checked: the prerendered
`index.html` holds the whole landing, title, description, canonical, JSON-LD;
a stored fake key marks the page and the landing reappears once the session
reads empty; no React warnings in dev across / -> /about -> /experiences -> /.
**His part, after deploy**: Google Search Console (Domain property, TXT record
at Hostinger), submit `https://xorics.com/sitemap.xml`, request indexing of
`/`; Bing Webmaster Tools (import from Search Console) - ChatGPT's search
runs on Bing. Indexing takes days, not minutes.
**The write-ups too, same evening (deployed with it).** `/experiences` and
`/experiences/[id]` were client pages - empty HTML, one shared title. Now each
is a server `page.tsx` that reads the public view with the anon key
(`lib/writeups-public.ts`: plain `fetch` so Next caches it, 8s ceiling, ids
must be UUIDs, `publishable` on the way out, three answers found / gone /
unreached) and hands it to the unchanged screen in `view.tsx` as `initial`;
the browser's shelf still loads and takes over. The row parser moved to
`lib/writeup-row.ts` so both sides read a row one way. `shareOf` in
writeup.ts makes each title ("<Company> - <role> interview write-up -
Xorics") and description (the shape, "told by someone who sat it,
unchecked", then their words; NEVER the package), pinned by 13 new checks in
check-writeup.ts. Gone or unpublishable -> `noindex` and "That one is not
here." in the HTML; unreached -> nothing claimed, the browser reads as
before. ISR: each write-up drawn on its first visit and kept 5 minutes
(`generateStaticParams` returns []), the shelf 5 minutes, the sitemap (now
listing every publishable write-up) an hour - so a write-up taken down can
be served for up to 5 more minutes. The site's preview picture is set
explicitly (a page's own `openGraph` drops the inherited one). "3D AGO" is
drawn only in the browser (the cached HTML would otherwise be stale and
mismatch). Checked on the production build: Jetta Global's page carries its
title, description, canonical, og tags, the unchecked line and all three
rounds; a made-up id and a malformed one say noindex + not here; "Tomato"
(in the view, fails the mash filter) is noindex, none of its words in the
HTML, and not in the sitemap; the report control appears only once the
browser knows who is looking; dev shows no React errors; 0 sideways at 375
and 1440. The payload carries `authorDays` / `authorWriteups` - already
public in the view, never who.

**The landing, rewritten** (`components/Landing.tsx`). What was wrong: the
first screen never said what Xorics IS (the one concrete sentence was small
print under a code joke), the second button pointed at interview write-ups,
the only trust section was "what we can't do" ("promising moderation would
be a lie"), and the footer said "YOU TALK FIRST, ALONE. THEN YOU DECIDE."
Now, top to bottom: eyebrow ONE-ON-ONE DOUBT ROOMS FOR CODERS; `a ^ a = 0` /
"Thinking alone cancels out." (kept - his pick); one sentence at lede size
saying what it is; Get started / See how it works; NO CAMERA - NO REAL NAMES
- NEVER RECORDED; the example. HOW IT WORKS "Say it. We say it back. Talk it
through." (three steps matching the example's three beats). WHY IT WORKS
`a ^ b = 1` + his two cards + NO DOUBT LEFT HANGING. PRIVATE BY DESIGN
(never recorded, no real names, in your control, leave any time) with READ
WHAT WE KEEP. QUESTIONS: six `<details>` (what, who, recorded, nobody
online, room didn't solve it, why the name) - in the HTML even closed, for
search engines and assistants. Then the sign-up form; footer (c) 2026. Header
gets HOW IT WORKS / FAQ / WRITE-UPS from 1024px (wrapped in a span: TRAP
again - `.btn-quiet` is unlayered, so `hidden` on the link itself lost and
the links pushed SIGN IN off a phone). The room count shows only when
somebody is there (a page for strangers); signed-in Home still says NO ROOMS
OPEN in those words. Price is deliberately NOT stated anywhere.
**The example is a Goa trip split six ways in the fewest UPI transfers** -
said out loud, said back (PROBLEM / TRIED / STUCK AT), then IN THE ROOM, THEY
ASK "What if two of you already cancel each other out?" / ONE QUESTION. NOT
THE ANSWER. True: balances +500, -500, -400, -200, -300, +900 take five
transfers biggest-to-biggest and four once the two 500s settle each other
(brute-forced). The words are one weight, NOT `weigh()`: it knows DSA
vocabulary only and left every everyday word dark but "Why".
Verified: typecheck, lint, all pure + SQL suites, check-copy, build; 1440x900
hero fits (card bottom 730px); 375x812 no sideways scroll, nothing
overflowing in any section. The pane would not screenshot below the fold
(timeouts / black frames while hidden) - lower sections checked by
measurement, not by eye.

## 19 September, late evening — `/` for everybody, Home at `/home`, the front page a third time (DEPLOYED `dpl_BBC5mfMW…`)

**Routing.** `/` is the front page signed in or out (`FrontDoor` in
Landing.tsx: one `Landing` element throughout, so nothing re-animates when
the session is read; a stranger's page opens `useCrowd`, a signed-in one
reads `useWaiting`). **Home moved to `/home`** (`app/home/page.tsx`, server,
title "Home - Xorics", noindex; `app/home/view.tsx` is the old
home-page.tsx; signed out it `replace`s to `/`). `/about` is gone: a
permanent redirect to `/` in next.config. Every "back to Home" went to
`/home`: the Home tab, the rail mark, the phone top, answer, assessment (x5),
doubt, hello, lobby (solved), return, room (x3 + Not now), error.tsx,
`/verify?next=/home`, the PWA `start_url`; `chrome.ts`'s default last tab;
`waiting.ts` watches on `/home` (check-waiting updated: `/` alone is 'off',
it is for strangers too). Sign-in "Sign in" links go to `/#get-in`.
**AuthForm now pushes `/home` on success** (it used to rely on `/` turning
into Home). Account's About row points at `/`. The layout's guess script now
hides only `.who` (the way in, the sign-up form) under `.landing-guess`, not
the whole page. Checked: signed out, `/about` 308 -> `/`, `/home` -> `/`;
with a temporary `useUser` stub (restored from git, identical): `/` shows
OPEN XORICS -> /home, no sign-up form, no rail; Open Xorics -> /home with
the sidebar, Home tab current, rail mark /home; Account's About -> `/`.
**The page.** Headline "Your blind spot is someone else's first question."
(the last two words accent), eyebrow LIVE 1:1 DOUBT ROOMS FOR CODERS. The
example is a C++ contest bug: max product of two numbers, negatives handled,
wrong answer on test 9 - said back as PROBLEM / TRIED / STUCK AT - and the
partner asks "10^9 x 10^9. Does that fit in an int?" / THE LOGIC WAS RIGHT.
THE TYPE WASN'T. (true: 10^18 > 2^31-1, and int*int is computed as int).
Powers are real `<sup>` (`.landing sup`), never Unicode superscripts the fonts
lack. FEATURES "A lot happens while you just talk." - six tiles, each a small
drawing of the real screen (`.mini`, 228px from 1024 so titles line up;
paper where the system speaks): the problem said back + what a partner will
want to know; matched on how you're stuck (YOU - THEM, same kind of problem,
a different way of being stuck = the engine's choice 3); the warm-up puzzle
(B VS A); the worked-answer ladder; the record (a guess, your words,
correctable); PICKED FOR YOU in Home's own wording. WHY XORICS "Named after
the one operator that rewards difference." with `a ^ a = 0` / `a ^ b = 1` as
two cards (`.hero-xor`, now used here, not the hero). Before it, his idea
mid-build: WHY IT WORKS "Rubber duck debugging, with a duck that asks back."
- two cards, each with a line-drawn rubber duck (`Duck` in Landing.tsx: cream
stroke, accent beak; the one that asks has an accent "?"): saying it out loud
finds the bug in your LOGIC; a person finds the one in your ASSUMPTIONS (the
example's int). FAQ gained "Is this just rubber duck debugging?". Powers sit
in `whitespace-nowrap` so "10^9 x 10^9" never breaks across lines. Private by design and
FAQ kept (+ "Do I need to be good at DSA?"); closing "Bring the bug that ate
your evening." Gone: "Thinking alone cancels out", TOP-RATED AND STILL
STUCK?, THE MOST UNDERRATED MOVE, the Goa trip. **Most tiles describe
features that need the model key, which production still lacks** - the
keys are what make this page true on xorics.com.
Verified: typecheck, lint, all pure + SQL suites, check-copy, build; 1440x900
hero fits (card ends 727px), minis all 228px, 0 sideways at 1440 and 375,
the XOR cards fit a phone (285px); server HTML carries every section.

## 19 September, night - the headline and the example, his pick (DEPLOYED `dpl_TL69BxfW…`)

He liked the visuals, the duck and the flow ("keep that up") but the
headline and the example were "still not up to the mark". Round 4 was three
headlines and three examples on one page
(https://claude.ai/artifact/CLeDhP2cedUbVZCBxFXq3n). **He chose A + 1.**
- **Headline:** "Talk it through till it clicks." (`clicks.` in the accent).
  The eyebrow is LIVE ONE-ON-ONE DOUBT ROOMS. The sub-line: "Say your doubt the
  way you'd tell a friend. Messy is fine..."
- **The example: the commonest doubt in DSA**, "I know the code, I don't know
  why". The slow and fast pointers finding a loop in a linked list, said the
  way people talk ("Okay so... I've literally written it like ten times").
  - It is said back as PROBLEM / TRIED / STUCK AT / LOOKS LIKE, and LOOKS LIKE
    names Floyd's cycle detection, which the speaker never did.
  - The label column is `max-content` now, to fit LOOKS LIKE.
  - The old int-overflow bug was dropped because an AI finds it in two
    seconds, so it argued for ChatGPT.
- **The third beat is BEFORE YOU SAY HELLO, not a conversation.** A scripted
  "...oh." after two questions was his objection ("sudden realization out of
  nowhere... ridiculous"). We never hear a room, so the page must not script
  one.
  - It reads: "Whoever you're paired with sees this first. So nobody starts
    from zero. Then it's the two of you, voice and screen, talking it
    through."
  - **Never promise WHO they are.** The first version said "someone who knows
    linked lists and thinks about them differently". He called that far too
    big a promise: it means an expert for every doubt, and with a handful of
    people online we cannot deliver one.
  - The same over-promise was also removed from the "Matched on how you're
    stuck" tile (the engine now "looks for" someone) and from two FAQ answers
    ("another person joins you"; pairing "tries to give someone new a steady
    partner").
- **Never "coder"; never name one language** (his, and in memory). The FAQ,
  step 03, the duck cards (logic vs assumptions, with no example-specific
  question), and the said-back feature tile all changed. The tile is now
  "Merge overlapping time slots..." / "whether the slots come sorted, and if
  touching ones count as overlapping".
- **"Never recorded" is off the first screen** (his: it starts the "then what
  about moderation?" thought at once).
  - The row under the buttons is VOICE AND SCREEN / NO CAMERA / NO REAL NAMES.
  - The meta description no longer ends "Calls are never recorded."
  - It is still said in PRIVATE BY DESIGN and in the FAQ, where people look.
- Title, og/twitter title and the preview image all say the headline.
Verified (dev): typecheck, lint, check-copy. At 1440x900 the card runs from
136 to 873px. At 375 there is no sideways scroll, and the whole card was
checked by eye. The server HTML carries the headline and the example.
The pitch deck's cover should take the same headline; that is not done.

## 24 September - one standard for every screen, for the demo video (NOT DEPLOYED)

His words: for the accelerator product demo he has to re-record the whole
platform, and only the front page felt professional - "put in that amount of
creativity that you have shown in the home page to every feature", with
"quality animation like hover", and "think in many aspects... which can go
wrong". He named: /hello's questions (psychology; companies first), jumbled
answers not accepted, the mic vs the "as we speak" panel on /speak, the room
and after it, /understood's space bar, You after a doubt or intro, write-ups.

**Bugs, each reproduced first:**
- **/understood: the space bar did nothing in Fix it.** Every keystroke went
  through `edited()` (brief.ts), which trims - so a trailing space vanished as
  typed, and a full stop in TRIED/STUCK AT too. Now `typing()` keeps exactly
  what is typed; `tidied()` runs on Done and on posting. check-brief pins it.
- **/hello "can't accept jumbled answers" was the SCREEN, not the model**:
  given everything at once, the model placed a jumbled first-year answer
  correctly (2.9s). What failed: four prompts over one answer, ticked by
  whichever half-read had caught what, with a panel of half-readings.
- **"0 notes between you"** after a room with notes: the list is emptied the
  moment the partner leaves, which is when TheyWent reads it. A running
  `passed` count now.
- Home's "FOR BETTER MATCHES - say what you're preparing for" (interview
  framing) and JOIN BY ROOM CODE orphaned at the foot of Home.
- A bare "12" package in write-up summaries (twelve what?) - left out of
  one-line summaries unless it has a unit (`summary`, check-writeup).

**/hello, rebuilt (his psychology note).** `PROMPTS` in intro.ts are now four
questions ONE AT A TIME, easiest first: Where are you right now? / What are
you learning these days? / What's the last problem that made you stop and
think? (the story - still the engine's first game) / What do you want to get
better at? Every hint says the small answer counts; no company, interview or
placement anywhere (check-intro fails if one comes back). The mic stays on
across questions (`speech.claim()` keeps words in flight with the right
answer); each is skippable; LATER is in the head. NOTHING is read while they
talk: `useWholeIntro` (understand.ts) reads all four once at the review, sent
as `answers` to /api/intro, shown to the model under their questions
(`asked()`) with INTRO_SYSTEM saying in capitals to read the meaning together,
never line by line; quotes checked against their words only (`joined()`).
The review is paper: "Here's what we heard.", lines with edit/remove icons,
a quote only when it adds something (`quoteAdds`), first word capitalised
(not "dp"). Measured: 4.8s on the real model; one call instead of 3-4.

**The standard (globals.css "one standard, every screen" and after;
`components/ui.tsx`):** `.eyebrow` (mono accent, `<b>` for the count),
`.screen-title`/`.screen-sub` and `ScreenHead`, `.panel`/`.panel-head`/
`.panel-body`/`.panel-empty` and `Panel`, `.rows`/`.row-link`, `Steps`
(segments), `.chip`/`.chip.pick`, `.icon-btn`, `.field`, `.search`,
`.monogram`, `.timeline`, `.seg` (tabs), `.stagger`. Hover: cards lift and an
accent line draws across the top (paper cards stay paper), arrows lean the
way they point, quiet buttons get an underline that arrives, the compact rail
answers a cursor. Icons carry `data-icon` (new: edit, check, flag, volume,
volumeOff, eye, eyeOff, info, trash, notes, search). **The speaking stage**
(`Stage` in Saying.tsx): every screen where somebody talks puts the surface in
one framed card whose head says LISTENING / MIC PAUSED (+ clock) and whose
edge lights while listening; `micLine` is the one line under it. The mic is
72px with the accent edge. TRAP: `.screen-title`'s gap lives on
`.eyebrow + .screen-title`, because a margin on an unlayered class would beat
any `mt-*` on a heading.

**Screens:** /speak (stage + WHAT WE'RE PICKING UP panel, repairs as chips);
/understood (asks as the heading, the brief as a panel with FIX IT / LEAVE IT
OFF and the "partner will want to know" strip, WHERE IT BREAKS / BUILDS ON /
ALSO PICKED UP as panels); Home (one "say it" card that is the mic, set-up as
rows in one panel, write-ups and HAVE A ROOM CODE? on the side); Rooms
(heading, room cards with HERE NOW, your room + puzzle in the side column);
**the room** (a call bar: status pill, time, and icon buttons for hide their
screen / silence / report / connection details; the two of you as the mark's
two dots - `Seats`, ringing while each talks; notes as a chat panel; three
controls centred and pinned on a phone; the diagnostics strip is behind the i
or `?debug`); TheyWent / CannotConnect / Aborted / ChecksFirst; the report
dialog (reasons as rows); the door (Joining/Knocking: the mark, a draining
clock bar); the debrief (the first question IS the heading, the rest cards
that tick, the words on the stage, the record changes as a panel with
NEW/STRONGER/SAME chips, the next step on paper); You (profile header, WHAT
WE'VE NOTICED and ABOUT YOU panels, HOW SURE AS A 4-SEGMENT METER not a font
size, YOUR WORDS behind a press, WHAT WE DON'T KNOW as one panel; 1,698px ->
1,073px); /account (settings panels); write-ups (search field, cards with
monogram / role / outcome chip / rounds / first round), a write-up as an
article (rounds as a timeline, facts + advice beside), /write-up (stage +
TAKING SHAPE, review in panels, outcome as pick-chips); /doubt (numbered option
cards on paper); /answer (the ladder as three numbered rungs with Steps); the
sign-up block (pitch left, form card right with Sign up / Log in tabs, show
password); /assessment invite and talking screen; eyebrow + screen-title on
/verify, /recovery, /return, /people, /privacy.

**check-copy** now also scans `screen-title` and every `<ScreenHead title=...>`
(it found none). **Verified**: typecheck, lint, all 29 pure suites, build (36
pages); in the browser with a `useUser` stub, a dev-only gate bypass and a
probe route (ALL removed; use-user.ts and gate.ts identical to git, /api/intro
answers 401 signed out, the probe 404s): /hello end to end on the real model,
/speak's panel filling from the model, /understood with the space bar typed
for real, two tabs in one room (puzzle, live seats, notes both ways, leave ->
TheyWent and the debrief), the ladder, the write-up extraction and review,
You with a filled record, 0 sideways at 390px on 15 screens. **Not verified:**
a real microphone, a real account (RLS writes), production. "Put it in the
lobby" was NOT pressed with the stub: `post()` puts you up optimistically, so
a fake user would show in the REAL lobby for a moment.
**Not mine, in the tree:** reader.ts's NVIDIA and OpenAI providers (an earlier
session, uncommitted before this one) ride along.

## 24 September, later - Pulse for speech, and the keys (DEPLOYED 18:21 IST, `dpl_BYN41714km35E8bbf1Csve9eADKS`)

His question: "Can we use the OpenAI key... and also the pulse? For speaking...
why aren't we using it? They are free anyway, at least for testing."
**The reading already used OpenAI locally** - `gpt-5-nano`, 5th in `ORDER`,
below Gemini and Groq on purpose: `?check=1` on 24 Sep had all three answer
(Gemini 3.2s, Groq 4.8s, OpenAI 2.6s), and nano copied the prompt's own
"achha, so the problem is" into the problem it said back. Kept 5th.
**Production uses NONE of them**: Vercel has only the two Supabase values.
Adding keys is his (never typed for him): Vercel -> honest-room -> Settings ->
Environment Variables, GEMINI_API_KEY, GROQ_API_KEY, OPENAI_API_KEY,
SMALLEST_API_KEY (and DEEPGRAM_API_KEY if wanted), Production + Preview, then
a redeploy.

**Pulse is built** (`listen.ts` `startPulse`, `public/pcm-capture.js`,
`/api/listen`). Measured with a temporary dev-only probe route (deleted):
token `POST https://api.smallest.ai/waves/v1/auth/token` (Bearer key,
`{ttl_seconds}`, 201 `{access_token, expires_in}`); socket
`wss://api.smallest.ai/waves/v1/stt/live?model=pulse&language=en&encoding=linear16&sample_rate=16000&api_key=<token>`;
raw PCM only (no webm); an unfinished line is the whole segment so far, a
finished one only the new segment with a leading space, and it can stop SHORT
of the last unfinished one ("...my" after "...my rec") - the rest opens the
next segment, so claimed words CARRY (`claimed -= words in the final`, not a
reset, or a tap mid-word says words twice); **it finishes a phrase only when it
hears the quiet after it** - room noise after speech gave the final in 0.9s,
NO audio gave nothing for 34s - and the 1.2s `voice.ts` hangover already
sends that room noise, plus 0.8s of silence if a phrase is still open; the
token is checked only when the socket opens (a session ran on past a 30s
token); the socket stayed open through 34s of nothing (a tenth of a second of
silence goes every 20s while quiet anyway); `close_stream` ends it with an
empty final marked `is_last`. No `Finalize` equivalent, so none is sent.
**Also, both engines**: turning the microphone off keeps the words still being
heard (`stop()` hands them over), and /speak's Read it back, /debrief's
finish and /return's onward claim them before reading the text - pressing
mid-sentence used to lose the end of the sentence.
**Verified** (dev, fake microphone = TTS speech + room noise through an
`AudioContext`, a `useUser` stub and a dev-only gate bypass, ALL removed;
gate.ts and use-user.ts identical to git, signed-out mint 401, probe 404):
two sentences transcribed word-perfect into /speak with the margin reading;
13.2s of an 18.6s clip sent (pauses and the tail stayed in the browser); Read
it back mid-sentence kept the whole unfinished sentence, with text already
there, and after a stop and restart on one screen; a tap mid-sentence claimed
the words and the final added only the new one. Typecheck, lint, every suite,
build. **Not verified**: a real microphone, the 45s idle-off on this path
(same code as Deepgram's), Safari, production. One early run lost the unfinished
words on Read it back and did not reproduce in three tries.
**Found at deploy time:** he also added `DEEPGRAM_API_KEY`. If Pulse refused a
token, the route fell to Deepgram, whose key cannot mint, and then answered
`relay` with the default `ws://localhost:3002` - on xorics.com that points
each visitor's browser at THEIR OWN computer, and the microphone would have
failed instead of falling back to the browser engine. `relay()` now returns
the default only in development (or `LISTEN_RELAY_URL` when set).
**His first live try (~18:31 IST) failed.** He reported "reading service is
not available"; the Vercel log showed NO read request at all - only two
successful Pulse token mints 8s apart from /speak, so it was the MICROPHONE's
"THE SPEECH SERVICE IS UNREACHABLE RIGHT NOW" (the socket closed after a good
token). Ruled out from here: the free plan (sessions still open), the origin
(an Origin: https://xorics.com session opened fine), IP-bound tokens (the docs:
reusable until expiry, checked only on connect, no binding stated). The cause
is NOT known. **Built and DEPLOYED (`dpl_FEMyjwy6by17QABKH8MuZxVucZdT`)**: when
a Pulse socket closes while wanted, the browser POSTs `{report}` to
/api/listen (signed in via `signedIn()`, not counted; code, reason, opened,
openMs, aliveMs, heard, sentKb, sample rate, and any non-transcription
message - never words) which logs `[listen] a session failed in the
browser`, then `setAvailable(false)` and `useListen`'s `fallTo` starts the
browser engine so the person keeps talking. Verified locally with the line
cut on purpose: report logged, engine switched. Also fixed: `pcm-capture.js`
under 16 kHz (a headset in call mode, 8 kHz) emitted one sample per input and
sent audio at double speed; now 16000 samples a second at 8/16/44.1/48 kHz.

## 21 October - the microphone and the reading, rebuilt (DEPLOYED 12:22 IST, `dpl_91sVWKit7PfuPUCjdpq6VLdMBopm`)

He came back after a month of applications with two users ready and one
demand: the two core features "fail at every moment" - fix them before the
link goes out. Both were reproduced before anything was changed.

**THE READING: 0 of 6 -> 24 of 24.** `server`-side harness (jiti loading the
real `reader.ts` with the real keys - the Bash tool HAS internet now) ran six
reads at once: fine on a cold start, then 0/6 on the next wave. Three causes,
all measured: (1) free tiers are PER MODEL PER MINUTE - gemini-3.6-flash 5
requests a minute, each Groq model 8,000 tokens a minute, and one intake read
at gpt-oss's default thinking used most of that; (2) any 429 benched the
provider for TWENTY MINUTES when the provider said "retry in 16s"; (3) the
OpenAI key, last in line, answers "Incorrect API key". Also: Gemini 3.6-flash
was answering 503/500 or hanging 40s, and the reader waited 25s on it.
**What `reader.ts` does now:** a pool - Groq gpt-oss-120b, gpt-oss-20b,
qwen3.8-27b, then Gemini 3.5-flash-lite, 3.6-flash, 3.5-flash, 3-flash-preview
(`GROQ_MODELS` / `GEMINI_MODELS` override; 3.1-flash-lite left out - it copied
the prompt's "achha, so the problem is"); `reasoning_effort: 'low'` on gpt-oss
(1.4s and ~600 tokens instead of 4.1s and ~4,300) and Gemini `thinkingLevel:
'minimal'` (2.3s vs 10.5s; falls back to 'low' where a model refuses it), with
`Task.effort: 'medium'` only for the answer ladder; rests follow the
provider's own retry time (`retry-after`, Gemini's `retryDelay`), 5xx/timeout
45-60s, a dead key 30 min for its whole family; a per-attempt timeout (12s
Groq / 15s Gemini for a screen somebody is watching); a SECOND attempt starts
beside a slow first one after 4.5s; when everything is busy it waits for the
first model to reopen if that is within 9s. `Task.urgent` marks the reads a
screen waits on (intake, watching). Margin previews on /speak send
`preview: true` -> `readIt(..., quick)`: whatever is free now or the word
list, never queued ahead of a read-back. **Measured:** 3 waves of 6 at once
18/18 in 1-5s; six people talking for a minute each (3 previews + a read-back)
24/24, read-backs 1.0-2.3s; ladder 1.9s, debrief 0.5s. **The free ceiling is
about 25-30 reads a minute in total** (10 at once every 15s ran out); Groq's
Developer tier (pay per use, ~₹0.15 a read) is the way past it - his call.

**THE MICROPHONE: Chrome's engine -> a real model, phrase by phrase.** "0%
accuracy" and "holds 5-6 seconds" were the browser engine (Brave, which he
uses, has none that works: it fails with `network` and retries silently).
Test audio: eight DSA doubts in Indian-accent voices from smallest.ai's TTS
(the SMALLEST key), clean and with a fan at 8 dB. Batch WER: whisper-large-v3-
turbo 1.5-1.9%, v3 2.0-2.6%, Deepgram nova-2 en-IN 2.5-3.4%, nova-3 +keyterms
2.0-3.0%; Pulse streaming noticeably worse ("Dikstra", "priority Q", "time
limiting ceded") though it did NOT drop in 88s from node. The Deepgram key
still cannot mint browser tokens (403 on /auth/grant) but works server-side.
**Built:** `public/phrase-capture.js` (one worklet: 16 kHz PCM in 100ms chunks
+ the voice.ts levels every 20ms, so they cannot drift; a 7.2 kHz low-pass
before it), `lib/phrases.ts` (pure cutter: a phrase ends at a 700ms pause,
300ms past 15s, always by 28s; 500ms kept before the voice, 300ms after; under
300ms of voice is never sent; a phrase is open from the press for 2.5s so
press-then-think keeps the first word), `lib/heard.ts` (pure: drops what
Whisper invents from noise - "Thank you." from a fan, measured - our own term
list read back (3+ terms), the previous words repeated, loops; `tooFew`: under
1.1 words a second of voice from 3s up asks a second model and keeps the
fuller answer - Whisper once returned an 8s sentence as its last clause),
`lib/hearing.ts` (server: whisper-large-v3-turbo -> whisper-large-v3 ->
Deepgram nova-3 prerecorded with keyterms and `mip_opt_out=true`; a hint of
DSA spellings THEN the last 20 words said, in that order - with the list last
it once started a phrase "DSA,"; HMAC tickets, 15 min, 300 phrases / 20 min of
audio each), `/api/hear` (wav in, words out, nothing kept), `/api/listen`
(POST now mints a ticket, counted once per session against the daily 'listen'
limit; Pulse/Deepgram minting deleted; `?check=1` sends a hum through the
chain). `listen.ts` rewritten: mic + ticket requested together; phrases sent
in order, retried, delivered in order; on a LAPTOP's Chrome/Edge the browser's
engine runs beside it as a grey PREVIEW only (never kept, replaced at each
pause); never on a phone (two things on one phone mic can leave the model with
silence); `finish()` (async) replaces `claim()` on the four screens that move
on mid-sentence (/speak, /debrief, /hello, /return) - it cuts the open phrase
and waits up to 6s for the words; `claim()` on a tap now just ends the phrase
early. Signed out / no ticket -> the browser engine, as before. Read it back
is enabled while words are in flight (the field is empty until the first
pause). **Cost rules** (his ask, "like Claude Code"; `phrases.ts`): only
voiced phrases are sent; 30s with nothing said -> off; tab hidden 60s -> off;
2 minutes of speech in one press -> pauses, one tap goes on (NOT a limit on
talking - a ceiling on a TV left on); 4 phrases in a row heard as no words ->
off. Each says why in `micLine`. **The promise changed and is said**: audio
now passes through our server (never stored) - /speak's header "WE NEVER
KEEP YOUR VOICE" (the old "NOTHING YOU SAY LEAVES THIS BROWSER" was FALSE for
Chrome's engine, which sends audio to Google), /privacy rewritten, dated 21
Oct. **Verified:** check-phrases (40), all 30 pure suites, tsc, lint, build;
node end to end (real voice.ts + cutter + hearIt on 79s of the eight doubts
with a fan) 4 words wrong of 209, 0.23-0.53s a phrase; in the browser on /speak
with a faked microphone and a temporary dev-only gate bypass (removed;
gate.ts identical to git; test clips deleted from public/): three clips ->
five phrases, all words right; Read it back pressed 5.5s into the FIRST
sentence (field still empty) -> /understood in 0.9s with the half-sentence;
a fan alone for 45s -> 0 phrases sent, off at 30.4s; signed out -> ticket 401
-> browser engine. **NOT verified:** a real microphone, a signed-in session on
xorics.com, the laptop preview (this pane has no Web Speech), Safari/iOS.
`server/listen-relay.js` (the old Deepgram dev relay) still starts with
`npm run dev` and is now used by nothing.

## 21 October, later - two hundred at once (DEPLOYED `dpl_55DCrz6W…`; scale.sql HIS TO RUN)

His words: users are coming, "at max 200 concurrent users", "be ready for
everything", think like big tech, fix what is messy. Measured first, then
fixed, in order of what would have broken first.

**1. THE LOBBY WOULD HAVE DISCONNECTED EVERYBODY.** Supabase Realtime limits
(docs, checked 21 Oct) on the FREE plan: 200 concurrent connections, **100
messages a second for the whole project - and "an event is a WebSocket message
delivered to, or sent from a client", so a broadcast to N listeners is N** -
20 presence messages a second; past them Supabase disconnects every connection
(`tenant_events`). The lobby was ONE presence channel joined by everybody
waiting, everybody on Rooms or Home, and every stranger on the front page
(`crowd.ts`); every arrival, departure, card change, knock and matchmaker
nudge went to all of them. At ~150 listeners that is one event every 1.5s.
**Now:** no presence in the lobby at all. *Being here* = asking `match_me`
every 4s (it always doubled as the heartbeat; 90s silent = gone). *Who is
here*, for Rooms = `rooms_now()` polled every 10s while Rooms is visible, cards
read once per person (`openOf`) plus the 24 newest away rooms (`openRecent`)
every 90s. *How many*, for Home and the front page = `lobby_count()` (anon
may call it) every 30s while visible. *Knocks / let / no / look* = the
recipient's own channel `inbox:<id>` (`lib/inbox.ts`), sent over Supabase's
REST broadcast endpoint in batches (`realtime.httpEndpoint` IS already
`.../api/broadcast` - appending it again 404s; measured 80-200ms delivery). A
browser holds a realtime connection only while waiting, on Rooms, at a door,
in a room, or with kept people - Home no longer does (`waiting.ts`, `atDoor`
keeps a door's connection whatever the screen). `doubts.open()` (every open
doubt ever, every 20s, every reader - the free plan's 5 GB egress gone in an
afternoon) is gone.
**2. THE MATCHMAKER STALLED THE DATABASE.** `server/bench-match.ts` on PGlite:
40 waiting = 1.2s per `match_me`, every call under one advisory lock, one call
per waiter every 4s - a queue that never empties, ahead of every other query.
`scale.sql`: the heartbeat and saying yes run unlocked (~5ms at 200 waiting);
the pairing runs under `pg_try_advisory_xact_lock` (never queued), at most every
max(1.5s, 3x the last run's own time - `engine_clock.took_ms`), over the 40
who have waited longest; `engine_histories` reads all pairs' history in one
query; `engine_fit_with` is engine_fit with the shared topic words counted once
per run (engine_fit wraps it - still one rule). A full run for 40: ~350-500ms
on PGlite. A lapsed proposal (>12s) can no longer be said yes to.
`rooms_now` filters blocks, door refusals (the owner's `lobby_here.avoid`),
`can_meet`, and pairs already on their way into a room; ranks the 40 longest
here. **The whole engine suite passes against it** (`ENGINE_UNTIL=scale.sql`,
the clock wound back between asks - `apart()`), plus `check-scale-sql.ts`.
**3. THE DAY'S CEILING.** `spend()`'s 6,000 for the whole product is two
hundred people's morning; 30,000 now (scale.sql redefines spend, launch.sql
untouched so check-advisor-sql still proves its delta; limits.ts mirrors).
**4. THE API WAS IN WASHINGTON.** Functions ran in iad1; the database is
ap-south-1 (its IPv6 is 2406:da1a::, Mumbai) and the users are in India.
`web/vercel.json` `"regions": ["bom1"]`. Live: `x-vercel-id bom1::bom1`,
/api/relay TTFB ~110ms from India (was ~310), and every `spend()` call no
longer crosses the world.
**Smaller, found on the way:** Read it back could be pressed twice while it
waited for the last words (could lose the end of the sentence) - one press now,
"Reading it..."; same guard on /hello's Next and /return; /speak's header said
"NOTHING SAID IN A ROOM EVER LEAVES" while the BROWSER's engine was hearing
them - now says the browser's speech service hears it; sign-up/log-in showed
Supabase's raw errors ("email rate limit exceeded" to people who gave no
email) - `plainly()` in auth.ts; a post that failed left Rooms saying "you
haven't put a doubt up" - now YOUR DOUBT DIDN'T GO UP + Try again
(`postFailed`/`postAgain`); the debrief moved on even when its answer did not
save, leaving the room OWED (locked out of Rooms) - it now saves the answer
first, retries once, and stays with "Try again"; the open-doubt check ran on
every tab change - now at most every 20s outside Rooms and Home.
**Verified:** all 30 pure suites, every SQL suite, check-scale-sql, the engine
suite at scale.sql, check-door (50 checks over real Realtime inboxes, with a
stand-in matchmaker that has match_me's contract: nudge, `let` from the second
yes, the door, refusals honoured, forged letters ignored), check-watching
(heartbeat every ~4s, watchers never ask), tsc, lint, build; dev browser with a
`useUser` stub (removed, identical to git) - Rooms and /hello render, rooms_now
absent falls back. **NOT verified: scale.sql on his project (his to run); two
real accounts in the new lobby; anything at real load.** Room setup (offer,
answer, ~10 ICE candidates) still goes over `room:<id>` presence/broadcast,
~30 events a call - fine now the lobby is not burning the budget; batching
candidates would halve it (not done: mixed-version tabs during a deploy would
drop them).
**His, for two hundred people:** run scale.sql; the Cloudflare TURN key (calls
across networks fail without it); Groq's Developer tier (the free reading pool
tops out ~25-30 reads a minute); check Deepgram's balance (it carries speech
once Groq's free Whisper - 20 requests a minute - is busy); Supabase Pro ($25)
if realtime connections approach 200; Supabase Auth's sign-up rate limit per IP
(a class on one college network).

## 22 October - the voice partner (`/talk`, hidden; DEPLOYED 19:24 IST `dpl_DgAPW1wX…`; design in VOICE-PARTNER.md)

His idea: somebody who came to talk a doubt out should never be handed
something to read. A voice partner that listens, asks one thing at a time,
waits while they think and never hands over the answer first - TALKING ONLY,
no code editor ("maybe in future, not now"). His reference: Ethos's AI voice
interviewer, for its patience. He rejected fixed "doubt hours" the same day.
Then, mid-build: put the voice agent "wherever it is possible" as long as it
does not hurt the experience and we get to know the person -
VOICE-PARTNER.md section 16 holds the order (/hello, the debrief, the spoken
check, doubts nobody picked up). **Not built yet; the core comes first.**

**Where it lives.** `lib/talk.ts` (pure, `check-talk.ts`): when it is their
turn and ours (a finished thought + 1.5s of quiet, a trailing one 8s, 60s of
silence after our question then ONE soft line, 2 min pauses the mic), the
ladder (rung 0 questions only -> 1 hint -> 2 approach -> 3 the whole idea;
"just tell me" goes to 3 at once; three stuck turns climb one; their own "I
don't know" counts as stuck whatever the model says), the stages (opening ->
working -> back, where THEY explain it to a "friend who has never seen it" ->
closing, Solved / Not yet), `speakable` (no markdown, code, empty praise,
judging; "O(n²)" said as "O of n squared", "[1,2,3]" as numbers),
`spokenParts` (a long first sentence split at a comma), `echoOf` (our own
voice heard back), distress -> fixed lines with Tele-MANAS 14416, "are you a
real person?" -> always "No, I'm an AI", `fallbackFor`. `lib/reader.ts`:
`planIt` (the private plan: key idea, three hints, wrong turns, a tiny
example, plus the problem said back), `talkIt` (one spoken turn), `judgeIt`
(does this reply give the idea away?), new `Task.live` (6s Groq / 2.2s
backup / 12s deadline) and `Task.light` (small models first). `lib/speaking.ts`
(server): smallest.ai lightning-v3.1, MP3, voices `anuja` (hers) and
`lakshya` (his); lightning-v2 answers 410 RETIRED. `/api/talk` (plan | turn;
the first spoken part comes back as base64 audio, checked by the judge IN
PARALLEL with the voice), `/api/say` (one sentence). Both ride the
microphone's `/api/listen` ticket, so one session counts once against the
person's day, plus a per-ticket ceiling. `lib/talking.ts` (browser):
`useTalk` - turn timing off `listen.voiced` (new), an "okay"/"hmm"/"right"
from `public/talk/*.mp3` played at once while the reply is made, barge-in
after 250ms of their voice, typing as a route. `listen.ts` gained `voiced`,
`pending`, `ticket` and `ListenOptions` (quiet stop, per-press ceiling,
`leastVoiceMs`); `phrases.ts` `LEAST_VOICE_TALKING_MS` = 150 (a quick "Give
me a hint" MEASURED at ~300ms of voice, on the old line, dropped every
time). The screen: black while they talk, paper while it speaks; earlier
lines hidden on a phone so the current one is first.

**MEASURED (dev, a fake microphone of TTS student lines, muted output):**
from the student stopping: the turn taken at 1.3-1.4s ("okay" plays then);
the server 2.0-2.2s when Groq's free allowance has room (reply 0.7-0.9s,
then check and voice side by side 1.2-1.5s); first word ~3.5s after they
stop. **When the free per-minute allowance is spent (about one conversation's
worth) a turn took 8.5-12s** - Groq's pay-as-you-go tier is what fixes it
(his). Barge-in stopped the voice in 0.56s. The plan-only prompt leaked the
key idea in its first reply; with the judge, 0 leaks in 11 checked turns of
three scripted doubts. A redraw after a leak took 8.3s, so a leak is now
replaced at once by the plan's own line (`fallbackFor`).
**MY MISTAKE IN TESTING:** the first browser runs played the partner's voice
out of HIS speakers ("i can hear the voice outside of app"). Test with every
`AudioContext` patched to a zero-gain destination (a subclass overriding
`destination`), never out loud.
**NOT verified:** a real microphone, echo on real laptop speakers, a phone,
Safari/iOS audio, a signed-in session on xorics.com.

## 22 October, later - offered where nobody is free (DEPLOYED 23:05 IST `dpl_5Eyp9RSJ…`)

He went through the whole flow the evening it went live: said a doubt, put it
up, landed in Rooms - and "I just can't see the voice agent". `/talk` was linked
from nothing. His idea was always that it is there WHEN NOBODY ELSE IS, so:
- **Rooms** (`TalkNow` in lobby/page.tsx, a paper card): shown while your room
  is up - first in the main column when nobody else is here this minute
  ("NOBODY FREE THIS MINUTE"), under your room otherwise ("WHILE YOU WAIT").
  YOUR ROOM STAYS UP: a person still comes first. The empty state no longer
  says "Put yours up" to somebody whose room is up.
- **`/doubt`** (a room did not solve it): "Talk it through out loud, now" is
  02, ahead of the worked answer (his "why are we again shifting it to a
  ChatGPT-based solution").
- **It never asks them to say it again** (`lib/talk-entry.ts`): the screen
  leaves the doubt in sessionStorage (`honest-room.talk.doubt`, with a time;
  good for 5 minutes, dropped on Start / Not now / a new conversation), the
  Ready screen shows YOUR DOUBT, and `useTalk.start(carried)` -> `begin()`
  says `CARRIED_LINE` (files `public/talk/{her,him}-hello.mp3`) WHILE the plan
  is made, then says the problem back. **TRAP FOUND IN THE BROWSER: on an
  in-app move the new page renders before the address changes**, so the first
  version's `?with=doubt` check read /lobby's address and showed nothing;
  freshness is the time now, the query is only for people to read.
- **A knock while talking**: the door opens over /talk (the lobby lives in the
  root layout) and `Waiting.atDoor` (new) makes the partner `pause()` - hush,
  mic off, and anything it was about to say lands on screen unsaid; the mic
  press (`mic()`) carries on out loud. Let in -> the room route unmounts it.
- **Solved here is solved everywhere**: from Rooms it takes the room down; from
  /doubt it lets the open doubt go and asks the check-in engine, like those
  screens' own buttons. "Talk another one through" remounts (`key`) instead
  of reloading. The Ready screen's action bar is pinned (a phone put Start
  41px under the fold with the doubt on screen).
**Verified** (dev, `useUser` + gate bypass + a stubbed room, all removed;
gate.ts and use-user.ts identical to git; audio muted): Rooms card at 1440 and
375 (0 sideways, 52px button), Talk it through -> YOUR DOUBT on /talk, Start ->
hello, plan back in 3.9s ("So you're saying the fast pointer moves two... Did
I get that right?"), a typed reply -> the next question in 1.7s. check-talk,
all 31 pure suites, tsc, lint, build. **NOT verified:** the pause on a real
knock (needs two accounts), /doubt's option on screen (needs an open doubt on
an account), a real microphone, a signed-in session on xorics.com.

## 23 October - the voice partner, rebuilt (free models only, his call)

His first real try: "pathetic... it won't even listen to me. Even if I say I
don't know, it just keeps on asking me a question... what type of an agent
really starts right away asking questions?", and "you got to calculate it
properly. You simply can't live in assumptions." Every fault was OUR rules,
none the model's, and he chose to stay on the free tier ("no money right
now"). VOICE-PARTNER.md section 0 has the table; the short version:
- **Whose turn** (`guessTurn`, `waitFor` in talk.ts; the check in reader.ts):
  the old rule trusted the full stop Whisper puts on EVERY phrase, so it spoke
  1.5s into any pause. Now the words decide where they plainly can (a
  question, "I don't know", "wait, let me think", a dangling "and"), a small
  model is asked where they cannot (`mode: 'check'`, qwen3.8-27b first:
  MEASURED 13/15 right at 0.14s median vs gpt-oss-120b 11/15, gpt-oss-20b
  9/15), and the WAIT comes from this person's own pauses (median and 90th
  percentile, with three made-up priors 0.9/1.8/3.2s that real ones outweigh).
  A pause they carry on after is learned; starting again while the reply is
  made drops the reply and puts their words back together (a "cut-in",
  recovered). The "okay" waits 500ms and is skipped if they are talking again.
- **No ladder, no judge.** `beforeReply`/`afterReply`/rungs/`STUCK_CLIMB`/
  `mustGuard`/`judgeIt`/`fallbackFor` are GONE. One reply call
  (gpt-oss-120b at MEDIUM thinking, 1.0-1.2s measured; smallest models last),
  told to think about the person first. `lostInARow` tells it in so many words
  when they have said "I don't know" once (a concrete piece, no similar
  question) or twice (explain the step plainly) - the instructions alone
  still produced a question after two (measured in the browser).
- **A person's opening:** "Hey! I'm your Xorics study partner. I'm an AI, so
  just talk to me like you'd talk to a friend. What are you working on?"; the
  first turn with a doubt in it goes through the notes (`mode: 'open'`) and is
  SAID BACK, never answered on the spot (a reply made before the notes
  answered the whole doubt, measured); then "work it out together, a hint, or
  should I just explain it?" once; `way` is kept and the screen has A HINT /
  JUST EXPLAIN IT (the NUDGE/ANOTHER HINT/THE WHOLE IDEA labels are gone).
  Replies capped at 400 characters (four long sentences took 27-35s to say).
- **Measured, not assumed:** every turn logs numbers, never words (`TurnLog`:
  verdict, who decided, check ms, their pauses, wait, cut-in, interrupted,
  reply ms, first-sound ms, server ms). `/talk?debug` once turns on a TIMING
  table on the last screen with COPY (sticky: `honest-room.talk.debug`); the
  last 300 turns stay in `honest-room.talk.timing`; the server logs one
  `[talk] turn {...}` line of numbers per turn (which model, ms, word counts).
- **Found on the way:** `SMALL = /20b|lite/` matched gpt-oss-1"20b", so the
  largest model had been filed as a small one (light tasks asked it first,
  and it would have been asked LAST for replies). Fixed.
**Verified:** check-talk (rewritten), all 31 pure suites, tsc, lint, build;
`server/sim-talk.ts` (NOT a suite - a model plays students who pause, say
"I don't know", want it explained, chat first, through the shipping turn
rules and real models): cut-ins on a slow thinker 11 -> 4, spoke over them 0;
in the browser (dev, a `useUser` stub + dev-only gate bypass, both removed,
identical to git; a fake microphone of TTS student lines with real pauses;
audio MUTED): third run 0 cut-ins through 3.1-3.7s pauses, clear endings
answered 1.2-1.5s after they stopped, first sound 2.0-3.5s after that, the
doubt said back, the way asked, "I don't know" met with the step itself.
**The free ceiling, said plainly:** gpt-oss-120b is 8,000 tokens a minute and
a turn is ~2,000, so in a real conversation some turns are answered by
qwen3.8-27b instead (instantly - a 429 rests the model only as long as Groq
says). My testing used up today's GEMINI free allowance (23 Oct); Groq leads
the pool, so reading still works. **NOT verified: a real microphone, a real
person, a phone, xorics.com signed in** - his first test, with `?debug`.

## 23 October, later - live words, sentences that join, a box that does not slide

His notes after the partner rebuild: the microphone on /speak and /hello
(the sign-up questions) is "confusing, not giving proper live transcription
accurately", "the transcription need to be improved a lot", and as the text
builds up "that sidebar of sliding... you gotta be better at design". Four
causes, each reproduced:
- **No live words.** Since 21 Oct a phrase went to Whisper only after a pause,
  so in Brave (his browser) nothing but "…" showed while he talked - up to
  15-28s for fluent talk - and on Chrome the browser's own engine showed grey
  guesses that were then swapped for DIFFERENT words at the pause. Now
  `peek()` (phrases.ts) hands the open phrase so far to `/api/hear` with
  `x-hear-live: 1` every `LIVE_EVERY_MS` (1.2s) of new audio while they talk;
  the words show faint and are replaced by the final ones. Same engine, every
  browser, phones too. The Chrome preview (SpeechRecognition) is GONE from
  listen.ts. Live requests: Groq Whisper only (v3 first, sparing turbo for the
  finals), 3s, no second opinion, never Deepgram; their own per-ticket share
  (900 / 45 min of audio); a refusal rests only the live words for 20s.
  Measured in the browser: first live words 1.2-1.3s after speech began,
  then about every 1.1s.
- **A sentence paused over became two.** Whisper ends every phrase with a
  full stop and capital, and the hint carried that stop - MEASURED: "So I was
  using binary search." then "On the answer, but...". `asBefore()` sends the
  words before WITHOUT the stop, and Whisper itself then says "on the answer"
  for a continuation and keeps "Can you help me with it?" for a new sentence;
  `joinHeard()` (heard.ts) joins on that: drops the stop when the next phrase
  starts lower case, lower-cases after "and"/a comma/"..." ("I", acronyms and
  names keep capitals). Used by Saying, /return, the voice partner and the
  live words. Dictation screens cut a phrase at a 1000ms pause
  (`DICTATION_CUT_AFTER_MS`; the partner keeps 700ms for its turn-taking).
- **Most words could not be read.** `drop` was #3e3c40 on near-black, `soft`
  barely lighter, punctuation drop-coloured - the sentence was unreadable, and
  the same grey as words still being heard. `WEIGHT_COLOR` floor raised
  (drop = --on-ink-label, soft = --on-ink-read); only live words are faint
  (`LIVE_COLOR`). /return now uses the shared colours. Settled words are
  weighed alone: weighing them with the live words drew the gap twice
  ("cases. … …").
- **The slide.** The surface scrolled inside a fixed box (280px on /hello)
  with a native scrollbar whose thumb slid down with every phrase, and the
  type stepped down in jumps, sized by text + live words. Now `.speech-scroll`
  has no scrollbar and fades the top edge when words are above
  (`data-above`); `.speech-mirror`/`.speech-input` ease font-size, leading,
  tracking and measure together (360ms, off under reduced motion); every
  screen sizes type by the SETTLED text only; /speak's box is
  min(48vh, 460px), /hello's min(33vh, 300px) (40vh made /hello 949px tall at
  1440x900 - measured, cut back: exactly 900 now).
**Verified:** check-phrases (joins, `asBefore`, `peek`, dictation pause), all
31 pure suites, tsc, lint, build; in the browser (dev, `useUser` stub +
dev-only gate bypass, removed, identical to git; fake microphone of a TTS
student, muted): live words through three phrases, the 1.4s-paused sentence
joined into one, the new question kept its capital, single spaces; 1440x900:
/speak 432px box, 0px scrollbar, Read it back at 874px; /hello 900px exactly;
390x844: no sideways scroll, buttons in view. /privacy says the words so far
are sent while you talk (dated 23 Oct). **NOT verified: a real voice, Brave
itself, a phone.** Live words can guess ahead for a moment on cut-off audio
("...all the time") until the final words land a second later.

## 23 October, evening - Xorics, live (DEPLOYED `dpl_A7jxELmH…`)

His test of the rebuilt partner, in his words: "it's just stopping at every
moment, even for a very, very minute sound", "the accent seems way too
illiterate" (Ethos's voice is "damn good"), "why is the conversation not
kept?", "why is there no voice agent at homepage?", "why are we not even
highlighting" it - "it's not even like a study partner... we can talk
anything through it" - and after saying a doubt, "I just have to click
through... start talking button. All this is kind of extra nonsense." The
production log of that test (30 min retention - read it FIRST next time):
7 of 13 turns answered after ONE word of his - a breath or a cough Whisper
turned into a word became a turn; the voice stopped for any 0.25s sound; and
live words hit Groq Whisper's 20-a-minute limit.

**One model hears and speaks now: Gemini Live (`gemini-3.8-live`, free key,
MEASURED 23 Oct).** 0.85-1.8s from the end of speech to its voice; four
sessions at once on the free key; a 3s thinking pause mid-sentence NOT
answered (it judges unfinished speech itself - "proactive audio" is always on
for 3.8); a cough over its voice ignored (START_SENSITIVITY_LOW); a real
cut-in stops it and it answers the correction; resumption across a dropped
line keeps every word; Hinglish transcribed in Latin letters with
`languageCodes: ['en-IN']` (without it a cut-in once came back in Devanagari).
**What it got wrong, fixed on our side:** a "yeah" over its voice stopped it
dead and it never carried on. `gateStep` (`lib/live-talk.ts`): while it talks
the mic's audio is HELD (silence goes up) until 0.6s of voice in the last
second, counted per 100ms chunk (`voicedChunk` - counted per 20ms frame,
"Wait wait, sorry" took 2.9s to add up), then the held 1.5s goes up and OUR
playback stops at once (waiting for the model's `interrupted` took 3s). In
the browser: "yeah" over it -> carries on; a real cut-in -> stopped 1.5s
after the clip began, the whole "Wait, wait. Sorry, I mean..." heard.

**Where it lives.** `lib/live-talk.ts` (pure, `check-live.ts`): who it is
(`systemText` - the senior friend, anything in their coding life, say the
doubt back and check before helping, one question at most, "I don't know" ->
a concrete piece, explain when asked, feelings first, Tele-MANAS 14416,
always an AI, Rooms for a person), the ways in (`STARTERS`: a problem I
solved / stuck / what to learn next / how today went; `doubt`; `again`),
what it remembers (`Remembered`, the last 6 notes), the setup locked into the
token (`setupFor`), the gate, the transcript, `cleanSummary`.
`/api/live`: GET available; POST mints an ephemeral token
(`v1beta/auth_tokens`, `bidiGenerateContentSetup` - the WHOLE setup is
locked: a client setup saying "only say banana" changed nothing), counted as
'listen', retried once (a mint took >8s once and dropped him onto the old
partner); POST `{sum}` -> the note (`sumTalk` in reader.ts, ~0.8s, counted
'read'). `lib/live-talking.ts` (`useLiveTalk`): browser -> Google directly
(`BidiGenerateContentConstrained?access_token=`), the same `phrase-capture.js`
worklet, 24 kHz playback, levels for the screen, the gate, words in order,
kept every turn, reconnect from the resumption handle on `goAway`/drop, voice
change mid-call (reconnect with the handle), distress matched on their words
and a Tele-MANAS card with Call 14416, idle 3 min -> mic pauses.
**React dev double-mount trap**: the unmount-ends-it effect ended every
conversation as it began in dev; it ends only on a REAL unmount now
(`mounted` ref + setTimeout 0).
`lib/talks.ts`: conversations, on this device (`honest-room.talks.<uid>`, 40)
and in `talks` (supabase/talks.sql - owner only, `check-talks-sql.ts` 16
checks, cascade on account delete; deleting the account clears the local key
via recovery.ts). **talks.sql RUN by him 23 Oct, probed** (anon `talks?select=id,owner,title,summary,open,lines,seconds` and an anon insert both 401 42501 "permission denied for table talks"; a made-up table 404 PGRST205 (so the table exists and anon is shut out)). Without it, device only; the first time the table
answers, the device's go up. `noteTalk` writes the note after it ends (also
when the screen is left mid-call, and on opening one that has none).
`components/Living.tsx` (NOT Presence.tsx - that is the lobby's squares; I
overwrote it once by mistake and restored it): the mark alive - breathes,
dots swell with each voice, glows thinking, rings speaking.
**Screens.** /talk starts on arrival (no Ready, no Start; a tap only if the
browser held the sound back): the mark, its words on paper, yours on ink,
THE CONVERSATION beside (laptop) / folded (phone), VOICE sheet (six, a sample
each, `public/talk/voices/*.wav`, made by the model itself saying the line),
TYPE, End -> "SAVED TO YOUR CONVERSATIONS" + title + note + still open; from a
doubt, Solved / Not yet as before. The Talk tab pressed on an ended screen
starts the next (`TALK_AGAIN` event - same address, so nothing else would).
/talks + /talks/[id] (flows; read back, Carry on talking, Delete). Home:
"What's on your mind?", the hero (mark, four starters, Start talking), YOUR
CONVERSATIONS, "Rather talk to a person?". You: Conversations. Rooms and
/doubt offers say Xorics. /understood: SAY IT AGAIN / Put it up for a person /
**Talk it through now** (primary). The front page: NOBODY FREE? TALK TO XORICS
under the hero. **The centre tab is Talk -> /talk** (agent first, people
second - VOICE-PARTNER.md decision 1); /speak and /understood light Rooms.
The old pipeline is `app/talk/legacy.tsx`, auto-started, used only when the
live voice cannot be reached. /privacy: "When you talk to Xorics" + kept list.
**Free-tier unknowns**: Google publishes no Live free limits (AI Studio's
rate-limit page needs his login). Audio streams while the line is open (room
tone too) - free now; for cost later, stop sending after the voice gate's
hangover and send `audioStreamEnd` (untested: may make it answer mid-pause).
**NOT verified:** a real microphone, laptop speakers (echo - the gate wants
0.6s of voice at twice the usual margin while it talks, plus the browser's
echo cancelling), a phone, Safari/iOS audio, signed in on xorics.com,
a row through `talks` signed in (the table is run and probed; no real
conversation has gone up yet). The voice samples: I cannot hear - he picks.

## 23 October, night - the AI era (DEPLOYED `dpl_CBSkyTUp…`)

His words after testing Xorics live: it "won't take a single word... if I
reply just two, it won't take it unless there are a few words"; "the user will
always talk in English... every word transcribed would be only in English";
after a general chat it "jumps... why don't we skip to that other topic
instead of answering my doubt"; it asked "what part of the question should we
tackle... I just don't know that question at all"; Home "looks like a 1980s
page... never be static like other 1,000 websites"; Conversations need deep
thought as "a day-to-day task"; and "we included signup and login page in our
home page, there is nothing bigger dumb than this".

**The one-word answer, two causes, both measured.** (1) `startOfSpeechSensitivity`
LOW (chosen 23 Oct so a cough would not stop it) IGNORED a "two" at the level
the browser sends (peak -12 dB, 0.2s voiced) - reproduced in node at that
level and pace; HIGH answered it every time, and a cough while it is quiet was
ignored under HIGH too (2/2). Coughs while it TALKS are the gate's job. (2) The
gate held their audio while its voice played and THREW IT AWAY when it
finished; its audio ends in ~0.3s of silence and "talking" ran 0.35s past
that. Now `gateStep` holds the chunks itself and, when it finishes, sends a
reply begun in the last second (`replyFrom`, at least 2 voiced chunks so an
echo blip or a click never goes); the browser counts it as talking until its
voice is quiet (`audibleEnd`, last sample above 0.01, +0.2s), and while the
model is still sending the turn. Also fixed: a barge after its turn had
finished set `barged`, which would have dropped its ANSWER to the cut-in.
Measured in the browser (stand-in mic, muted): "two" said as the question
ended -> heard, "Exactly, two. Nicely done!"; "two" said at the START of its
question -> held and dropped (a sound under its voice, as designed).
**What it is told** (`systemText`): FOLLOW THEIR LEAD (never change the
subject or suggest another topic/doubt); a doubt is answered right away -
never bounced back ("what do you think?", "which part", "how do you want to
go") - only a two-way ambiguity gets one named question; "a one-word answer is
a whole answer"; always English; memory is background only, an open item may
be asked about only in the greeting. A carried doubt opens by helping, not by
confirming. Measured on the real model: carried doubt -> answered at once;
"BFS vs DFS" -> explained, "I don't know" -> explained further; chat then a
doubt with an open item as bait -> answered, no jump. English: Whisper and
Deepgram were already `language=en`; Live keeps `en-IN` transcription.

**The look - "the AI era" block at the end of globals.css.** Supersedes "still
no rounded corners": cards/panels 22px glass, buttons/chips pills, chips in the
display face, `.aurora` (three slow blurred lights), the ORB (`Living.tsx`: a
dark glass sphere, light turning inside - fast while thinking, rings while
speaking, swelling with `--you`/`--xo` set per frame), `.spot` (light follows
the cursor), `.rise` (things arrive), panel heads in the display face, a round
mic. All still under reduced motion. **Home** (`home/view.tsx`): the orb in
moving light, "Talk me through <typed phrase>", a composer (mic, or type and
Enter -> `carryToTalk({from:'home'})` - the ended screen does not ask
"solved?" for those), pills (Pick up: <left open>, then the starters), what
needs them, "Pick up where you left off" cards, Your week (bars, a fact, no
streak), a person (live count), write-ups + room code. **The talk screen**:
light shifting with who has the floor, state pill + clock, captions whose
words arrive (keyed by place, last 40 words), bubbles with times, round mic,
pill buttons. **The front page**: aurora + the orb above "Talk it through till
it clicks." (kept - his pick), sub-line now says Xorics talks it through any
time and a person is a room away.
**Conversations** (`lib/talk-list.ts`, pure, `check-talk-list.ts`): grouped by
India's calendar, search over titles/notes/every line said (hits lit), filters
only for kinds used, LEFT OPEN across all (Pick it up = a new conversation from
there; Done with it = `patchTalk` open null), this week's numbers; one
conversation: rename (press the title), the gist, left open, Copy it (as text),
Carry on, Delete, bubbles with m:ss. `patchTalk` updates only title/open - a
list row from the account has no words, and writing it whole would erase them.
**Sign-in** (`/signin`, `?mode=login`, `?next=` - a path on this site only):
the form left the front page; all nine `/#get-in` links point here (the room
passes `next` back to itself); the signed-out strip says LOG IN, and not on
/signin itself. `AuthForm({ initial, next, page })`.
**Traps found:** the formatter has no config here - its defaults turned two
files to double quotes; `--single-quote --print-width 120 --trailing-comma all`
matches the house style (5 lines off in a 500-line file). `a.card {display:
block}` outranks a one-class flex layout - use `.card.x`. The unlayered
`.living-door {display:grid}` beats Tailwind's `inline-grid` - use `w-fit`. A
`next build` beside a running `next dev` failed on next/font ("queries have
exactly one entry"); stopping dev and deleting `.next` fixed it. With the app
window minimised the in-app browser runs no rAF, so React view transitions
(every client navigation) stall - load the route directly; /talk can then be
restarted through its own "Try again" after installing a stand-in mic.
**Verified:** check-live (gate: "two" as it finishes, blips, prompt rules),
check-talk-list (new, 27), all 43 suites, tsc, eslint, build (43 routes);
browser at 1440x900 and 390x844 on /home, /talk, /talks, /talks/[id],
/signin, / (0 sideways). **NOT verified:** a real voice, laptop-speaker echo
through the new reply path, a phone, a signed-in account's rename/done on the
`talks` table (the device copy was).

## 23 October, late night - people beside Xorics, English only, who you are (DEPLOYED `dpl_EMwrq56C…`)

His notes after using the AI-era build (memory `people-stay-the-core`):
- **English only, everywhere.** MEASURED first: Gemini Live's own
  transcription keeps clean TTS speech in English letters, so his failure was
  real-microphone only and not reproducible here - but our OWN Whisper, with
  `language=en`, wrote "यार, मुझे DP समझ नहीं आ रहा" for a Hinglish clip. So
  `foreign()` / `englishOnly()` live in `heard.ts` (pure; any letter not Latin
  script) and **`hearIt` treats an answer in another script as no answer**:
  the next model is asked (measured: turbo Devanagari -> v3 "I don't understand
  DP"), and if every one does it, the English stays and the rest is "…". This
  covers every microphone in the product (/speak, /hello, /debrief, the older
  partner, live words). For Xorics live, a turn whose transcription has another
  script shows "…" for those parts and the same audio (kept per turn in
  `turnAudio`, trimmed by `voicedSpan`) goes to `/api/hear` with a ticket the
  token route now returns (`hear`, not counted again); `mended()` swaps the
  words in; `end()` waits up to 5s for it. The prompt also says: take
  everything as English, never translate, never switch languages.
- **Xorics knows who they are.** `systemText` takes `about` (WHO THEY ARE:
  "talk to them as them", never read it back, never "you told me"), capped and
  de-duplicated by `aboutOf` (8 lines). /talk builds it from the intro's kept
  lines (the `introductions` table, 1.5s at most) plus the record's
  `signup`/`said` lines - and honours deletions: an intro line whose
  fingerprint is in `ledger.forgotten`, or an intro older than a wipe, is not
  sent. Only their own words, never our guesses. /privacy says so.
- **Home is two doors** (`Hero` + `PersonDoor` in home/view.tsx, `.doors` in
  globals.css): Xorics (the orb, "Talk it through now", Start talking) and a
  person (the mark in a glass circle with one accent light per room open now,
  "Talk to a person", Post a doubt - cream, the "you" dot's colour, as strong as
  the fire). Same size, side by side at EVERY width (two 169px columns on a
  390px phone, both above the fold). The headline types "Talk it through ...
  with Xorics, right now. / with someone on your path. / till it clicks." The
  composer is GONE from Home (a box that only spoke to Xorics was the
  imbalance). Below: your conversations, Your week beside **Your people** (kept
  people, HERE NOW, the room code), new write-ups as cards. The person door
  follows state: your room up -> "Go to your room"; owed -> "Your last room
  first" (/debrief).
- **The ended conversation** (`Ended` in talk/page.tsx): "See the whole
  conversation" as a link under the note, then Talk again, Talk to a person, and
  **Done** (primary, to /home; "Back to Rooms" when their room is up) - last on
  a phone, under the thumb.
- **You and Account rebuilt** (record/page.tsx, account/page.tsx; globals.css
  "You and Account"): the avatar in a turning ring of fire, the name large,
  four plain facts as tiles (conversations, minutes talked, doubts brought,
  people kept - counts, never a score), every section a glass card with a
  sentence-case heading; ABOUT YOU says "Xorics knows this when you talk to
  it"; Conversations and People you kept beside the record; receipts in plain
  words; the record's delete as a dashed block at the foot. Account is a
  settings screen: rows with a coloured tile, title, state in plain words.
  `.section-link` is 40px tall now (it was 22 - under the tap floor).
**Verified:** check-live (+29: English, mended, voicedSpan, who they are), all
pure suites, tsc, eslint, build; the hearing chain against real Groq with TTS
clips (Hindi, Hinglish, Indian English). **NOT verified:** a real microphone
through Gemini Live producing another script and being re-heard (could not be
reproduced with TTS), a signed-in account's intro reaching the model, the new
screens with a real account's data.

## 24 October, later - the Notebook, dark (DEPLOYED `dpl_DcBu4oNc…`)

His note that morning: the look read as "AI slop" and Home was "static...
one straightforward PDF". Three directions went on a canvas he could feel
(https://claude.ai/artifact/37ZaEPJAqtXsWDKLZmZ9mx: A Ink & Paper, B Notebook,
C Console). I recommended A; he asked why not B, I gave both sides honestly,
and he chose **B - "I have seen this version before, and it really gives
good" - with dark mandatory**, and the front page (about, FAQ) included.

**What it is** (end of `globals.css`, "THE NOTEBOOK, DARK"):
- the desk: `--ink` #13110e with a 24px dot grid (`body::before`), a little
  grain; no glows, no glass, no gradients, nothing typing itself out;
- the pen: `--line` #ece2cf. `.btn` = 2px line border + 4px hard shadow,
  lifts 1px on hover, sinks into the shadow on press; `.btn-primary` accent,
  `.btn-secondary` dark, `.btn-cream` (a person) cream on an accent shadow,
  `.btn-paper` cream on ink for the accent's own ground; `aria-pressed`
  stays pressed in, in the accent. Cards 2px edge, radius 10; a card you can
  open lifts onto a cream shadow; `.is-yours` stands on the accent;
- PAPER = THE SYSTEM SPEAKING, STILL DARK: `--paper` #1d1a15 with ruled lines
  (`main.on-paper` and the door layer also get a red margin rule from md);
  `.card.on-paper` is an index card with the red rule along its top;
- the hand: `.hand` (Caveat 700, 22/25px) for small side notes ONLY - never
  the only place something is said; `.scribble` / `Scribble.tsx` underlines
  that draw themselves; `RINGS` for days circled by hand;
- tilts and `.tape` on Home and the front page only; lists, forms, reading
  screens and the call stay straight;
- the active tab is circled by hand (an SVG ring), the Talk tab is a raised
  accent block that is pressed in while you are on it;
- `.sticky` (yellow) is the one light object on the desk: your own room on
  Home's person door, new write-ups on Home.
**The characters** (`Living.tsx`, same props plus `follow`, `lean`,
`labels`; `size` is now the WIDTH): brackets drawn by hand, the cream dot
(you) and the orange one (Xorics) with eyes. idle: they arrive, Xorics bobs,
eyes follow the cursor (hover devices; they wander on a phone), blink.
`lean='xo'` (hovering Xorics' door) hops and says "xorics! let's go";
`lean='people'` lets a third dot peek in. On /talk (no hops, his concern was
"childish" at a bad moment): quiet/you/xo they look at each other, `you`
swells your dot with your level, thinking = eyes up + three rising dots, xo =
its mouth opens with `--xo`, off = your eyes shut and dim.
**Home** (`.nb-*` classes): the date by hand, "Morning, <Name>." with the name
underlined by hand, "what are we cracking today?", the two of you top right;
the two doors as taped cards (Xorics accent, tilted -1deg; a person, dark,
+1deg), side by side from 640px, STACKED on a phone with both above the fold
(the B phone he saw); the person door shows your room as a sticky note with
its time (YourRoom card removed from below - same thing twice); what needs
you; conversations as index cards; your week as the last seven days circled
by hand; your people; new write-ups as sticky notes.
**Front page**: hand note, "Talk it through till it clicks." at 92px with
"clicks." underlined by hand, the characters sitting on the taped example
card (said / said back / before you say hello, with hand-numbered beats);
Xorics as the accent card; steps with hand numbers; section kickers by hand;
ducks and XOR cards in the line. Every word of copy is unchanged.
Removed: `Aurora.tsx`, `.spot`/`followLight`, `Typed`, the orb, glass,
`.composer`, `.doors/.door` (Home's 23 Oct ones), `.week-bars`.
**Checked**: tsc, eslint, 34 pure suites; production build on 3005 with a
`useUser` stub (restored from git): /, /home, /lobby, /record, /account,
/talks, /experiences, /speak, /hello, /signin at 1440x900; 0 sideways at
375/390 on all of them plus /privacy and /talk; the six character states
rendered side by side. FOUND AND FIXED: the wide sidebar's Talk lost its
accent on /talks (an active-row rule beat it); 3px sideways on a phone from
tilted cards (`.nb-home { overflow-x: clip }`); the Talk tab's label sat low.
**NOT verified**: /talk live with a real microphone, his phone, Safari.
**Trap**: in the hidden pane, entrance animations (and the drawn strokes) sit
on frame one - finish them from the console (`getAnimations()`) before
judging a screenshot, and take a second screenshot; the first is often stale.

## 24 October, evening - the front page cut, Talk as one thread (DEPLOYED `dpl_AUWWDxo9…`)

His notes on the Notebook build, and what each became:
- **"Why are two options redirecting to the same route?"** The rail's mark
  and the phone's top-left name went to /home, like the Home tab. They go to
  `/` now (Shell.tsx); Home is the Home tab's job.
- **The front page "decides everything"; Home was "really cool", this was
  "not so cool", with "a lot of content"** - his call to me on how much.
  Rebuilt (Landing.tsx, `.front-*` in globals.css), one idea per screen at
  Home's scale: (1) the headline at up to 116px with "clicks." underlined by
  hand, one sentence, Get started, the two of you watching (Xorics hops when
  the way in is hovered); (2) "Xorics right now, or someone on your path" -
  Home's own two taped doors; (3) how it goes - his example as a sticky note
  -> said back on an index card -> talk it through (still stops at the door)
  with hand-drawn arrows; (4) a ^ a = 0 / a ^ b = 1 and the duck as ONE idea;
  (5) six lines ticked off on one card (was six feature tiles + four privacy
  columns + a separate Xorics section + three steps); (6) FAQ (heading held
  on the left on a laptop); the way in. FAQ answers now say Xorics exists.
  Below the first screen parts settle in on scroll via DATA ATTRIBUTES
  (`data-reveal`, `data-seen`) - **TRAP: a class added with classList on a
  React-owned element is wiped by the next render** (a hover re-rendered the
  page and every revealed part vanished). A scroll check backs up the
  IntersectionObserver so nothing can stay hidden; nothing is hidden until
  the script runs, so the server HTML shows everything. 1440 page: ~4,950px.
- **"Why is it opening its mouth?... damages the entire perspective of that
  logo"** - the mouth is gone from Living.tsx; Xorics only swells with its
  voice. The two dots stay the mark.
- **"The UI really kind of moves" / "the white slide bar sliding down"**:
  each new line called `scrollIntoView`, which scrolled the PAGE too, and
  the page scrollbar appearing shifted everything sideways. Now
  `html { scrollbar-gutter: stable; scrollbar-width: thin }` in the desk's
  colours, and /talk never scrolls as a page.
- **/talk and /talks "messy", "travel through the end of the website"**: the
  conversation was drawn twice (big captions under the mark + a second panel,
  folded at the page foot on a phone). /talk is ONE THREAD now (`Thread` in
  talk/page.tsx, `.talk-live` 100dvh): the two of you large until anybody has
  spoken, then small; the turn being said is the last bubble (dashed, words
  dropping in); newest just above the dock; only the thread scrolls, with a
  fade at the top and no scrollbar; it follows the newest line unless you
  scrolled up, then "back to now ↓" (a sticky note) appears. /talks: heading,
  search, filters (Left open · n), the list - the week card and left-open
  card grid are gone. /talks/[id]: a slim sticky head (back, title, copy and
  delete as icons - delete asks twice), the gist (index card) and what was
  left open (sticky note, Done with it) above the thread, and "Carry on
  talking" / "Pick it up where it was left" PINNED at the foot.
**Checked**: tsc, eslint, 34 pure suites; production build with a `useUser`
stub and a faked conversation in /talk (both removed; use-user.ts identical
to git, no markers left); 1440x900 screenshots of every part of `/`, /talk,
/talks, /talks/[id]; 375px: 0 sideways on /, /home, /talk, /talks,
/talks/[id], and /talk exactly the screen height. Live: pages 200, new HTML
and CSS served. **NOT verified**: a real voice through the thread, the
scroll-in on a real visible tab (the hidden pane draws no frames), his phone.

## 24 October, night - one way in to each place, and Xorics in one go (DEPLOYED `dpl_GdjMmgq9…`)

**THE RULE, HIS, AND IT IS FOR EVERY SCREEN: each place has ONE way in from
the frame, and NO SCREEN REPEATS A TAB'S BUTTON.** Before adding a button,
ask what it opens and whether the frame already opens it; before adding a
section, ask what job it does for this person right now. Counted when he
asked: Home had 17 buttons and links, 9 a tab's own (the Talk screen 4 ways,
Rooms 3, Write-ups 3); conversations were in four places (Home twice, You,
Account) and in no navigation - the Talk tab "owned" /talks but could not open
it, because pressing Talk starts talking. He was asked ONE question with two
options each and picked:
- **Tabs: Home · Rooms · Talk · Chats · You** (Shell.tsx). Chats = /talks, a
  TAB now (bar shown), heading "Your conversations" (not "Chats" - the phone's
  top already says it). /talks/[id] stays a flow. Write-ups light Rooms and
  open from the top of Rooms (head, right) and the front page; their URLs,
  sitemap and server HTML are unchanged.
- **Home = only what is yours, right now** (home/view.tsx). The greeting and
  the two of you; `Now` (live with people: your room as a sticky note, rooms
  open this minute, kept people here, who wrote to you); then what is waiting:
  owed room, away, PICKED FOR YOU, a doubt still open, `LeftOpen` (the two
  newest left-open Xorics conversations, a press starts one from there), set-up,
  the reminder. Nothing waiting -> "nothing's waiting on you." in hand. GONE:
  the two doors, "Start talking", the four starters (STARTERS deleted - they
  only changed the first line; old conversations still carry the kinds), See
  who's here, Read write-ups, the recent cards, the week circles (RINGS
  deleted), write-up stickies. The room code moved to Rooms (`PrivateRoom`,
  `lib/room-code.ts`). This REPLACES his 23 Oct "two equal doors" - he chose it
  knowing that; people keep the top of Home as live status instead.
- **Also cut, same rule:** /talks' "Talk to Xorics" button and starter chips;
  You's Conversations section and its fact tiles as links (plain counts now),
  "Rooms" on People you kept, "Talk to a person" in its empty state, the
  duplicate "Introduce yourself" header link; Account's "You on Xorics" rows
  (About you, Conversations, Rooms) and its laptop "You" back button. Dead CSS
  for all of it removed (the front page still uses `.nb-door*`).

**XORICS, PACED** (`PACING` in live-talk.ts `WHO`). His words: "for every
question it gives answer and I have to ask to keep continuing... very good but
sometimes it feels annoying". The cause was ours: "about forty words at most"
and "a bit at a time - then stop and check it landed, or offer to go deeper".
MEASURED on Gemini Live with spoken student lines (scratch `pace.mjs`):
before, Dijkstra took FOUR replies of 33-50 words to reach the core, one ending
"does that core idea make sense so far?"; Floyd three, one ending "Does that
make sense?". After: the first reply is the whole core (Dijkstra 24-33s,
recursion 35s), no reply in five scenarios asked leave to go on. Rules: size it
to the question; a big one in one go (up to about a minute), else two or three
whole pieces; never "shall I continue?"; "fully" means all of it; one "go on"
means the rest in one go, twice means everything in one go from then on; stop
when finished. Still seen once: "Awesome. Anything else you're working on
today?" after "okay, got it" (the closing rule asks it not to). check-live
pins the rules.

## 24 October, late night - Home opens on a conversation (DEPLOYED `dpl_ECwW9Btt…`)

**THE RULE ABOVE, CORRECTED BY HIM.** "No screen repeats a tab" was taken too
literally and Home became a status list - for a newcomer, a blank page that
never said a voice agent exists. His words: "when the user comes in, you just
need to give the complete vibe of having a conversation... how does the user
even know that there is a voice agent present out there?... I want that
creativity to come back up. Every font or lining or action... have to be
creative... just don't disappoint the first newcomer user." **What he objects
to is a THOUGHTLESS repeat (a second button that does exactly what the tab
does, starters that only changed one sentence), never an inviting Home.**
Home's invitation is allowed because it does what the tab cannot: Xorics
speaks first, in context, and your words are carried in.

**The scene** (`Scene` in home/view.tsx, `lib/home-scene.ts` pure,
`server/check-home.ts` 22 checks, `.scene`/`.xo-bubble`/`.say` in globals.css):
- the two of you, large; Xorics' line in a hand-drawn PAPER bubble (paper =
  the system speaking) with "..." first, then the words. `xoLine` picks it:
  first time ("Hey <name>! I'm Xorics, an AI you can talk to out loud. What
  are you working on? Messy is fine.") > your room up ("think it through with
  me while you wait?" - the mic carries the room's doubt in, from 'lobby') >
  something left open ("Last time we stopped at <it>. Want to pick it up?" -
  the mic picks it up) > back after 3+ days > the hour. Until the list is
  read nobody counts as new (no first-time flash at a regular);
- a big mic (86px, circled by hand in a dashed accent ring that turns on
  hover) titled by what it will do ("Tap and talk" / "Tap to pick it up");
- "or say..." - three lines in YOUR bubbles (cream dot = you), one each from
  stuck / explain / share / what-next (`SAY`), the same all India-day,
  "other ideas" deals three more. A press carries the line in
  (`carryToTalk({from:'home'})` -> `/talk?with=doubt`) and Xorics answers it
  first - MEASURED on Gemini Live: "The contest went badly today" -> warm, then
  "want to talk about what went wrong?"; "Quiz me on linked lists" -> the
  first question at once; "I solved one today..." -> "tell me about it".
  Lines are never interview prep and never one language (pinned);
- pressing either makes Xorics hop ("xorics! let's go") before the screen
  changes. On a phone "or say" is one swipeable row so the person's door
  (now titled "Or talk to a person") is above the fold too (button at 741 of
  844). Reduced motion: no pop, no dots.
- Restored from before the night's cut: the person's door (live count, your
  room sticky, kept people here; no chips that were tabs), conversation index
  cards ("All N in Chats"), your week (RINGS back in Scribble.tsx), your
  people (no room code - that stays in Rooms), new write-ups as stickies.
  Chats' empty state got "Have your first one". `Now` and `LeftOpen` are gone
  (the bubble offers the newest left-open thing; cards show "Still open").

## 27 October - in at once, three questions out loud, and quiet (DEPLOYED `dpl_AtTHLgBk…`)

His words: the sign-up flow added "an extra layer that is making user too
hard" and was "not acceptable because of the amount of latency" before
anybody met the product. Counted from the code: front page, sign-in page,
Home that jumped to /hello, four question screens, a ~5s read, a review,
Home again, then the mic - about ten screens before Xorics said a word. And
the gate bought little: the story seed is worth about one engine game
(check-engine). His standard (Ethos): "it just doesn't ask for anything" -
a ready voice welcomes you and asks a few basic questions - and "I can't
really say we can neglect it". Then: "you can't simply let the mic open...
everyone won't have a ready headset".
- **Sign-up -> /talk** (AuthForm; `next` still wins). **Home no longer
  redirects to /hello**; /hello is a plain `window.location.replace` into a
  hello conversation (TRAP: a `router.replace` on that page's first render
  fetched /talk and never showed it).
- **Three questions, out loud** (`ASKED_ALOUD` / `askedAloud` in intro.ts:
  where you are, what you're learning, the last problem that made you stop -
  the story the engine starts from; "what you want to get better at" is no
  longer asked). `helloText` in live-talk.ts: one at a time, a few words back,
  "skip" is fine, never a form/test/rating; led by them on sign-up or Home,
  otherwise after what they came for is settled. /talk turns it on while
  `introOf` answers a DEFINITE null (a slow or missing table never quizzes
  anybody) or You's "Answer them now" / "Redo" (`TalkStart.hello`).
  MEASURED on Gemini Live: a newcomer gets the welcome + why + Q1, each answer
  a few words back, "skip" accepted, then "what's on your mind"; a carried
  doubt is answered first, the questions after.
- **Kept from the conversation** (`introFromTalk` in intros.ts, run from the
  hook's new `onKept`): `/api/intro` takes `talk` (who said what; quotes
  checked against THEIR lines only, both ends of a long one), then the same
  three places /hello wrote: `introductions`, the record as `signup`, and
  `seed_skills`. No review screen - the lines show on You and can be removed
  there. Nothing read = nothing kept, so Xorics asks again. MEASURED: 1.9s,
  three correct lines, nothing from Xorics' words. `useWholeIntro` removed.
- **Home**: Xorics' bubble says three quick questions come first until they
  are answered (`untold` in home-scene.ts; after a room up, before anything
  left open); the set-up row "Introduce yourself" is gone; the recovery-code
  row waits for the first conversation.
- **Quiet** (`StartHow`, `setSound`, `micProblem` in live-talking.ts; `readQuiet`
  / `keepQuiet` in talk-entry.ts, localStorage `honest-room.talk.quiet`): its
  voice silent (nothing scheduled; the gate never holds their voice, there is
  no echo), the microphone NEVER OPENED, the keyboard open; floor stays 'xo'
  ("Writing") while its turn arrives. The Quiet pill on /talk does both halves
  at once; Home's "or type instead" / "or talk out loud" under the mic sets it
  and starts. MEASURED typed: first words 1.1s after Enter, the whole reply on
  screen by 1.9s (the turn completes ~8s later - it is still making audio).
- **A refused or missing mic is not the end** (it used to be a Failed screen):
  the line opens anyway, typed, with a hint; pressing the mic asks again
  (`attachMic`, opened lazily). **A phone put away** for 30s pauses the mic
  (`AWAY_MS`; never on a laptop - the hidden tab is usually their editor).
- Phone Home: "or type instead" replaces the side note under 640px, so the
  person's door stays above the fold (button ends 724 of 844).
**Considered, not built:** quieting itself when headphones are unplugged
(`devicechange`) - phones do not list outputs, and on Windows a Bluetooth
headset can swap endpoints when its mic opens, which would silence Xorics
for nobody's reason; nothing here could test it.
**Verified:** tsc, eslint, all 34 pure suites (new checks in check-live,
check-intro, check-home), production build; in the browser with a `useUser`
stub + gate bypass (restored from git, identical): Home 1440 and 390/375,
/talk quiet at 1440 and 375 (0 sideways, nothing played), a typed intro end
to end (`/api/intro` 200 with three lines; the save refused by RLS for the
fake user, as expected), mic blocked -> typed with the hint, /hello -> /talk;
signed-out /talk -> /, no hydration errors without the stub. **My slip:**
during the /hello check I pressed Quiet before the conversation had started
and its voice was on for ~8s in the pane. **NOT verified:** a real account
saving the intro, a real microphone, a phone, the 30s phone pause.
**Checked live after the deploy:** every page 200, /privacy dated 27 Oct with
the new sentence, /api/live available, its token and /api/intro 401 signed
out, the new styles served, bom1.

## Environment traps

**HIS OWN `npm run dev` MAY ALREADY HOLD 3000–3002.** `preview_start` by name
then dies with EADDRINUSE on the signaling and relay ports. Do not kill it — he
is probably using it. Open the browser with `preview_start({url:
'http://localhost:3000'})` instead; edits hot-reload into his session too.

**`D:\` is read-only without elevation.** The whole drive grants the user
read-only; only Administrators can write. Already fixed for `D:\1New_Attempt` by
running `icacls ... /grant "desktop-l930lpi\admin:(OI)(CI)M" /T` in an elevated
PowerShell. If a new path on `D:` refuses writes, that is why — and it cannot be
fixed from inside a session, because changing the ACL itself needs elevation.

**The Vercel CLI needs `--global-config`.** Claude runs inside a Windows Store
container that redirects `AppData\Roaming`, which breaks the atomic rename the
CLI uses to save its config (`EXDEV`). Every `vercel` invocation must pass
`--global-config "D:/1New_Attempt/Claude1/.vercel-config"` or it fails.

**`vercel env add` refuses `NEXT_PUBLIC_` values that look like secrets** unless
you pass `--type config --value "<v>" --yes`. Piping the value on stdin silently
does not work for those.

**`vercel project remove` is interactive** and does nothing in a non-interactive
shell — it prints a warning and exits. Verify the deletion before assuming it
happened.

**Port 3000** is sometimes occupied by a stray node process. `.claude/launch.json`
has `autoPort: true`.

**The Next.js dev badge is off** (`devIndicators: false` in `next.config.ts`).
It sits bottom-left, which is exactly where the You tab, the Home tab and the
dock's left slot live, so every screen looked broken in that corner. Compile and
runtime errors still surface.

**Timing anything in the in-app browser: front the tab and do not poll.** A
background tab's `setInterval` is throttled to once a second, which turns every
measurement into ~1000ms and looks exactly like a slow app. Detect the change
with a MutationObserver. `honest-room-prod` in `.claude/launch.json` serves a
production build on 3005 for this (build first). The pane is usually hidden as
well, so CSS entrance animations sit frozen on frame one there — a heading at
opacity 0 in that browser is not a bug.

**Testing from Indian networks without a phone (15 Sep): Globalping.** From the
in-app browser (any https page), `fetch('https://api.globalping.io/v1/measurements',
{method:'POST', body: {type:'http'|'dns', target, locations:[{magic:'AS55836',
limit:3}], measurementOptions:{protocol:'HTTPS', request:{method:'HEAD', path}}}})`
then GET `/v1/measurements/<id>` - CORS is open, no key, 250 tests an hour.
Probes exist on Jio AS55836, BSNL AS9829, Airtel broadband AS24560; NONE on
Airtel mobile AS45609 or Vi AS55410/AS45271. **They are fixed-line**: on 15
Sep they reached Vercel's new edge IPs from Jio while his Jio phone could not,
so a mobile-network fault still needs a real phone. The Bash tool cannot do
this (no internet except Supabase).

**Node's bash resolves `/tmp` to `D:\tmp`**, which does not exist. Use the
session scratchpad for temp files.

**Heredocs choke on apostrophes** in this shell — use the Write tool for source
files rather than `cat <<'EOF'`. Worse: a Python replacement string passed
through a heredoc silently mangles backslash escapes, so a `.replace()` whose
target contains `
` will match nothing and report success. Anything with an
escape in it goes through the Edit tool, which is exact.

**THE BASH TOOL HAS INTERNET NOW (21 Oct)** - Groq, Gemini, OpenAI, Deepgram
and smallest.ai all answered `curl` and node scripts. The fast way to test
the app's own server code with the real keys is jiti from a scratch script:
`createJiti(<web>/src/x.ts, { alias: { '@': '<web>/src' } })`, then
`jiti.import('<web>/src/lib/reader.ts')` after `process.loadEnvFile('.env.local')`.
(Earlier sessions found no outbound internet except Supabase and diagnosed
through temporary probe routes; if a script hangs again, that is why.)
**Supabase Realtime and PostgREST reach fine from Bash**, which is what makes
`check-door.ts` and `check-watching.ts` possible.
**Vercel's runtime logs on this plan keep almost nothing** (two entries for a
week on 21 Oct) - reproduce a failure here rather than hoping to read it.
**The Vercel CLI via `npx vercel` re-downloads (v65) and can time out**; the
cached v59 at `~/AppData/Local/npm-cache/_npx/69f9afb961c37556/node_modules/.bin/vercel`
works with the same `--global-config`.

**Node's type stripping refuses TypeScript that `tsc` accepts.** Constructor
parameter properties (`constructor(private x: T) {}`) fail outright with
`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`, and relative imports need an explicit `.ts`
extension or `ERR_MODULE_NOT_FOUND`. Any `src/lib` file a `check-*.ts` imports
must be written longhand with `.ts` on its own relative imports — worth the
small ugliness, because it is the difference between testing the class that
ships and testing a copy of it.

**The in-app browser blocks `getUserMedia` outright.** Anything touching a
microphone cannot be verified there; it always reports `denied`. Verify the
denied path and the data plumbing, then say plainly that the live-audio path is
unverified rather than implying it was tested.

**Its console buffer survives reloads,** and editing files while the page is
open produces phantom React hook-order errors from Fast Refresh. Before
believing a console error, hard-reload and confirm the page still functions —
a genuine crash unmounts the tree, so if the UI still responds the error is
stale.

**React 19 lint rules are errors, not warnings.** `set-state-in-effect` and
`refs` (no writing a ref during render) both fail the build. Derive the value,
use `useSyncExternalStore` for environment facts, or assign refs inside an
effect. Do not reach for a disable comment.

---

## Working on the design

The canvas is authored as `.dc.html` artboards in `design/v2/` and published
through the `design` skill. Never hand-edit `black-and-paper.html` — it is
generated, and the next re-seed overwrites it.

```bash
cd design/v2
node "<design skill base dir>/seed-canvas.mjs"   --template "<design skill base dir>/payload.template.html"   --out black-and-paper.html --title "Black and Paper" --canvas canvas.json   $(for f in *.dc.html; do printf -- "--artboard %s " "$f"; done)
node "<design skill base dir>/seed-canvas.mjs" --check black-and-paper.html
```

Then publish with the `Artifact` tool at the **same file path**, passing
`contract: "0.1.31"` and the same favicon, to keep the existing URL. Capabilities
were declared on the first publish (`self`, `downloads`) and carry forward —
omit them on republishes.

Run `/design` first in a new session to re-extract the skill and learn its base
directory; it changes between versions.

---

## Supabase

**THE NUMBERS: `/stats`, 13 September.** His ask: "just for me, all type of
analytics and visuals", then "forget about xorics account, I'll just create a
one time username and password". So `/stats` is BARE (no tabs, no Xorics
sign-in strip), DARK (his call - ink, not paper) and has ITS OWN LOGIN, unrelated to any Xorics account, and shows
people, active today/7/30 days, came back (did something on 2+ days), a 30-day
bar chart with six series, the sign-up funnel, weekly retention cohorts,
busiest hour and weekday (India time), rooms, doubts, write-ups and safety.
**Everything is in `web/supabase/admin.sql`**: `stats_login` (one row, bcrypt
hash via pgcrypto in the `extensions` schema), `stats_sessions` (SHA-256 of the
token, 30 days), `stats_attempts` (10 wrong in 15 min refuses everybody);
functions `stats_login(login_name, login_password)` -> token, `stats_logout`,
`insights(token)` - security definer, callable by anon because the token is the
gate, COUNTS ONLY. **HIS STANDING RULES: CLOSING THE TAB ENDS THE SESSION, AND
A RELOAD KEEPS IT.** The token lives in the tab's memory; on `pagehide` it is
stashed in sessionStorage with the time, and the next load takes it back ONLY
if it is a `reload` within 60s (and removes it). A reopened closed tab (Chrome
restores sessionStorage), a duplicated tab or back/forward is refused and the
token killed via `stats_logout` (keepalive). Never localStorage or a cookie.
The database honours a token 12 hours at most. `check-insights.ts` pins it all.
`check-insights.ts` pins all of that plus every key `lib/insights.ts` reads.
**admin.sql WAS RUN by him on 13 Sep** (probed the same evening: anonymous
`insights` with a made-up token answers 401 `42501` "not allowed" from inside
the function, `stats_logout` answers 204 - so both exist and the gate works).
Which version he pasted (sessions 30 days or 12 hours in the DB) is unknown. The
reload rule was proven live with a dummy token: reload within 60s -> the page
calls `insights`; fresh visit or a 2-minute-old stash -> `stats_logout`, login.
To set or change the login he pastes it into the SQL Editor, replaces the two
CHANGE ME lines THERE (never in the file on disk), runs, closes the tab unsaved.
Re-running with a new password changes it and signs every device out. Parsed
clean by the real Postgres parser (`libpg-query`), never executed. (An earlier
design - an `admins` table tied to a Xorics account - was built and dropped the
same day; none of it was ever run.)
`web/supabase/stats.sql` still holds the same numbers as two manual queries.
**Visitors** (people who never sign up) are Vercel Web Analytics:
`components/Visits.tsx` in the root layout, room codes / person ids / query
strings stripped before sending. Collects nothing until he enables Analytics on
the Vercel project; free tier is 50,000 events a month, 1-month window.

Project `bnpquinlfzjbqdhhgeae`, on the user's main account. Keys live in
`web/.env.local` (gitignored); the anon key is public by design and also set as
a Vercel env var for production and preview.

**Supabase caches channels by topic.** `client.channel('lobby')` a second time
returns the SAME already-subscribed object, and `.on()` after `subscribe()`
throws *cannot add presence callbacks after subscribe()*. React double-mounts
every effect in development, so this fires on **every single load** and blanks
the screen. Both `lobby.ts` and `supabase-signaling.ts` clear any channel on the
topic via `getChannels()` before building one. **Never register a handler on a
channel you did not just create.**

**Presence is opt-in.** Since supabase-js 2.x, `presenceState()` stays empty
forever unless the channel config sets `presence: { enabled: true }` — while
**broadcast keeps working perfectly**. That failure looks exactly like broken
WebRTC and will waste days. It is set in `supabase-signaling.ts` and `lobby.ts`;
never remove it, and mirror it in any test.

**Presence takes 2–3 seconds to converge**, not instantly. Measured, not
guessed. The lobby has a 4-second grace period before it will claim nobody
else is there.

**Auth is username + password with optional email.** Accounts register
internally as `username@honest-room.vercel.app` — a domain that must genuinely
resolve, because Supabase rejects invented ones. It sits behind
`NEXT_PUBLIC_AUTH_DOMAIN`. **Changing it breaks every existing login.** Email
confirmation and the email provider had to be toggled by hand in the dashboard.

---

## Architecture notes

**Signaling sits behind an interface** (`src/lib/signaling.ts`) so the local
WebSocket dev server and Supabase Realtime are interchangeable.
`create-signaling.ts` picks automatically — Supabase when configured, local
otherwise, so `npm run dev` works with no Supabase project at all.

**The room computes everything about itself locally, because it has to**
(`src/lib/room.ts` pure, `src/lib/loudness.ts` for the measurement). Audio and
notes go straight between the two browsers; we never receive them. So who has
the floor, how the talking has split and whether it has gone quiet are all
measured in the browser off the two `MediaStream`s. That constraint is the
feature — a version that posted the last minute of conversation somewhere to get
a better suggested question would be a better suggestion and a worse product.
The suggested openers are a written bank for the same reason.

**The talking share is the only number the product shows about anybody.** It is
never stored, never compared, never on a record, appears only after 20 seconds
of audio, and the screen says there is no right number. The one thing it may
point at is somebody who came to be made to explain something and has said
almost nothing — that is the product's own stated purpose failing, measured.

**A blocked microphone is not an error and must never route to the connection
failure screen.** It has its own `onMicBlocked` handler. `start()` carries on
and joins the room without audio, and `attachLocalMedia` opens the notes channel
whether or not there is a stream — both were bugs: the room was simply
unreachable for anybody whose browser said no, which is most college machines,
and the network-failure copy makes a specific claim that would have been a lie.
**Verified on 7 September: two browsers with no microphone at all still connect
`direct`, and the notes channel works** — so "take part by typing" is real.

**The two people swap one line over the data channel** — what each is stuck on
and what they wanted out of it. The channel carries JSON envelopes
(`{k:'note'}` / `{k:'carried'}` / `{k:'more'}`) rather than raw strings; anything
unrecognised is dropped rather than rendered, because the far end is a
stranger's browser.

**At the half hour it is a fence, not a bell.** Nothing is cut off and the call
stays open; the screen just says so, because the thing that actually goes wrong
is two people drifting into ninety minutes with neither willing to be the one
who stops it. Another fifteen needs **both** to press. If only one does, the
room ends when the other leaves — and leaving is indistinguishable from a
dropped connection, so neither is ever told which one it was. That is why it
needs no timer and no countdown. Verified across two tabs.

**SCREEN SHARE WAS BROKEN FOR EVERY REAL USER UNTIL 9 SEPTEMBER, AND ONLY FOR
REAL USERS.** The remote `<video>` is mounted only while `remoteSharing` is
true, and its `srcObject` was assigned by an effect keyed on `[remoteStream]`.
`PeerSession` holds ONE `MediaStream` and calls `addTrack` on it, so
`onRemoteStream` hands React **the same object every time** and
`setRemoteStream` is a no-op after the first track. So: the audio track arrives
at connection and changes the state null -> stream, the effect runs once, and at
that moment `remoteSharing` is false and there is no `<video>` to assign to.
The screen then arrives, `remoteSharing` flips, the `<video>` mounts for the
first time - and nothing ever gives it a source. **A black rectangle, both
ways.** The audio worked throughout because its element is unconditional, so it
caught that one run and then picked up later tracks by itself, the stream being
mutated in place.
**IT IS INVISIBLE TO EVERY TEST THIS MACHINE CAN RUN, and that is the lesson.**
The in-app browser blocks `getUserMedia`, so in every mic-less test the SCREEN
track is the first track to arrive - which changes the stream from null in the
same batch that mounts the `<video>`, and it works. The bug needs a working
microphone. **Reproduce it by faking both devices, which needs no permission at
all**: an `AudioContext` -> `createMediaStreamDestination()` stream for
`getUserMedia`, a `canvas.captureStream()` for `getDisplayMedia`, patched onto
`navigator.mediaDevices` on `/` and then entering a room by code so the client
navigation keeps the patch. Two tabs, one room. Old code: `srcObject` NULL,
`videoWidth` 0. Fixed: SET, 320x180, playing.
The fix is a **callback ref** on the `<video>` - it fires when the element
attaches, which is the moment that actually matters, and re-fires if the stream
is ever replaced (it is, on a rebuilt connection). A comment already in the file
said an earlier version had assigned to an unmounted `<video>`; moving it into
an effect did not fix it, because the dependency was the thing that never
changes.

**`startScreenShare` returns a `ShareResult`, not a bool.** It used to `catch`
everything into `false`, so a browser that CANNOT share looked exactly like
somebody dismissing the picker: the button flipped back and said nothing.
**No mobile browser implements `getDisplayMedia`** - not Safari on iOS, not
Chrome on Android - and most of this audience is on a phone, so `unsupported` is
probably the common branch, not a rare one. `cancelled` stays silent, because
remarking on somebody changing their mind is the product commenting on a
decision; the other two say so on screen.

**Perfect negotiation** in `webrtc.ts`. Local tracks are added only once
signaling is connected *and* someone else is in the room — adding a track fires
`onnegotiationneeded` immediately, and an offer produced before the socket opens
is an offer nobody receives. That race is why a call can work once and never
again. The connection is torn down and rebuilt when a partner leaves.

**Politeness is decided by comparing session ids** (lower is polite) so both
sides compute the same answer with no server logic.

**Speech deliberately does not own the transcript.** `useSpeech` and the
streaming model both *emit finished phrases* and forget them; the page holds the
text. This is load-bearing, not tidiness: somebody must be able to reach into
the middle of a sentence and fix a mangled word **without stopping the
microphone**, and a hook that held the transcript would fight the editor for it
every time a phrase settled. A finished phrase lands at the end and the caret
only follows if it was already there.

**There is one surface, always editable — not a speaking mode and a typing
mode.** A `textarea` cannot colour one word differently from the next, so the
field is transparent and sits on top of a mirror rendering the same text,
weighed (`.speech-input` / `.speech-mirror`). Both layers must be given the
identical font metrics or the caret drifts off the letters — which is why `fit()`
returns one style object applied to both. Typing is a route, not a repair, and
it has to look like one.

**`reading.ts` is pure on purpose.** No network, no React, so every browser and
every test gets the same answer and `check-reading.ts` can run it in a second.
It is a heuristic meant to be replaced by a model; what must survive that
replacement is the *shape* of its output and the humility of its wording. The
suite has a regex test that fails if verdict language ("you are", "you have",
"you never") reappears in anything the system says about a person.

**Patience scales with the crowd, never a fixed clock.** `ladderFor(crowd)`:
two people waiting means "anyone will do" opens after 6 seconds; a busy lobby
holds out for 150. Waiting only buys something if a better partner might
arrive, and with two people in the building nobody is arriving. **Two people is
the normal state of this product for a long time yet and the code treats it as
such, not as an edge case.** Auto-match also broadcasts to the partner rather
than trusting them to reach the same conclusion, so two browsers whose lists
converge a moment apart cannot strand one of them in an empty room.

**Waiting does not mean sitting and watching** (`src/lib/alarm.ts`). His rule,
9 September: you check in and are either matched at that moment or you wait —
and while waiting you go and do your actual work in another tab, and a sound or
a notification brings you back. Nobody watches an empty list for four minutes;
they close the tab, and then the lobby is empty for the next person too.
Three signals, none relied on: a **sound** (two sine notes, written rather than
an asset — an audio file is a network request that has to succeed exactly when
the tab is backgrounded), a **notification** (asked for on a real click, never
on load), and the **tab title flashing**, which is the one that still works when
a phone has muted everything. All three refused still leaves the match working.

**THE TRAP THIS CREATED, AND THE GUARD.** Waiting in another tab and the door's
twelve-second default-yes are a trap together: a knock arrives, the clock runs
out against an empty chair, the room opens without them, and the abort rule
records a no-show **against the person who was waiting exactly as designed**.
So **the auto-accept does not run while the tab is hidden** — `visible` comes
from `useSyncExternalStore` over `visibilitychange`, and a door opened while
they are away is simply not answered. The knocker's own twenty seconds ends it
and sends `no`, which clears the door, and "nobody was there" is precisely what
happened, so nothing anybody is told is untrue.

**Silence is NOT evidence of anything and is deliberately not detected.** He was
explicit: somebody who joins and says nothing might be a bot or might be shy or
stuck, "we can never judge", and it would come from feedback rather than from
watching. So there is no silence rule, and adding one would be the product
guessing at people in the one place it has always refused to.

**A room aborts if nobody turns up, and repeated aborts suspend you**
(`src/lib/standing.ts` pure, `use-standing.ts` storage, `supabase/standing.sql`).
His rule, 9 September, and the half of chess.com that is actually about us: you
are matched or told there is no match; if you never turn up the game aborts; do
it repeatedly and you are suspended for a while. Before this, `waiting` had NO
END — somebody could sit under "YOUR ROOM IS OPEN" until they gave up, wasting
exactly the half hour they came to spend.
**THE ABORT ONLY EVER FIRES FROM `waiting`, AND THAT IS THE WHOLE SAFEGUARD.**
`connecting` is set the moment the other browser announces itself, so an abort
can only be recorded against somebody who NEVER ARRIVED — never against a
connection that came up and dropped. Everywhere else this product refuses to
distinguish leaving from a dropped connection because it cannot; that rule does
not get suspended because it is now convenient. The audience is on college and
hostel wifi, and a system that suspended people for bad connections would punish
exactly the people this exists for.
Forgiving by design: 90s alone before it counts (the same number `sat.ts` uses),
three inside a day before anything happens, an hour for the third, forgotten
after 24 hours. **The ladder lives in `standing.sql` because that is the
enforcement point** — `not_suspended()` gates the doubts insert policy, since a
suspension the suspended person's browser enforces is theatre — and `standing.ts`
mirrors it for what the screens say. Change one, change both; `check-standing.ts`
pins the numbers. **The aborting person's doubt goes back up** in the same place
in the queue: losing your place because somebody else did not turn up would be
the product charging you for their absence.

**A doubt stays up until the person closes it, not until they close a tab**
(`src/lib/doubts.ts`, `supabase/doubts.sql`). The lobby was presence and nothing
else, so a room existed only while that browser sat on the page — and with two
users who are rarely online in the same minute, that is a permanently empty
lobby, which is the whole product failing. **Vijayendra's rule, 9 September: it
comes down when they mark it solved, or when they sat with somebody.**
`solved`, `sat` and `withdrew` are recorded apart, because rolling "I gave up"
into "I solved it" would be the product flattering itself with its own data.
**The table and presence answer different questions and the lobby needs both.**
The table says what is OPEN; presence says who is HERE NOW, and only a live room
can be walked into — a knock at an empty house is a dead click followed by
twenty seconds of countdown for nothing. Rows say `NOT HERE NOW` and are
disabled. Presence wins where they overlap, because it is fresher and because it
is the only one carrying the refusal list.
**One open doubt per person**, enforced by a partial unique index rather than by
the screens. Revising your sentence upserts and deliberately does NOT reset the
wait — the lobby is ordered longest-wait-first, and editing must not be a way to
jump the queue.
**This is why `/speak` no longer says "NOTHING IS KEPT."** The sentence you post
is now kept until you close it. The claim had to go rather than quietly become
untrue; what is left is the part that is still true and matters most — nothing
said inside a room ever reaches us.

**SINCE 21 OCTOBER THE LOBBY HAS NO PRESENCE** - who is here is the database,
knocks go to per-person inboxes; see "21 October, later". Where the notes
below say presence, tracked or watching-by-subscribing, read that section.
**THE LOBBY IS OWNED BY THE ROOT LAYOUT, NOT BY `/lobby`** (since 10 September;
`components/Waiting.tsx`, the rule in `lib/waiting.ts`, pinned by
`check-waiting.ts`). It lived in the page's own effect, so a person waiting who
tapped Write-ups vanished from everybody's list — NOT HERE NOW, no matching,
nowhere for a knock to land — and the tab bar had made that one press away.
Now: **waiting** (tracked) on every screen but a room whenever there is an open
doubt in the table; **watching** on Home and Rooms without one; **off**
otherwise. The path is deliberately not in the connection key, so moving
between tabs never touches the channel. The sentence comes from the table, not
this tab's storage — which also fixed a returning user sitting on their own open
room as an invisible watcher. Presence carries the doubt's `openedAt`
(`QueueRequest.joinedAt`), so rejoining never costs anybody their place.
**Posting is an act, not a side effect of opening Rooms**: `/understood`'s "put
it in the lobby" and the room's "put my room back up" call `post()`. Opening
Rooms used to re-post whatever the tab held, which with a tab bar would put back
a doubt somebody had just sat with. **Signed-in Home reads its count from here**,
not from `crowd.ts` — one channel per topic, and two owners tear each other
down; `crowd.ts` now serves the signed-out landing only. A dot on the Rooms tab
says your room is up, from anywhere.
**Verified over the real network on a PRIVATE topic**, never `lobby`: a node
observer saw the waiting person stay present through five tab moves with no
leave or rejoin, leave on entering a room, and be back after it; a node
"knocker" knocked while the browser sat on Write-ups, the door opened over it
with Write-ups still mounted underneath, and "Not this one" reached the knocker
as `no` with the room back up three seconds later. **`check-door.ts` can flake on
presence timing** — once on 10 September a knock never landed and three checks
failed; the rerun passed all 34. Rerun before believing a failure.

**A room closes two ways and only one of them needs consent** (`/lobby`'s door
states, `src/lib/joining.ts` pure, `Joining.tsx`). The matcher pairs two people
who both ran the same rules over the same list — nobody chose anybody, so it
goes straight to the room. But a posted room is readable, and somebody can read
yours and walk in: **they chose you and you did not choose them**, so that path
stops at the door. The owner gets twelve seconds and a screen; the default is
yes and the countdown says so out loud, because a press to proceed would turn
every hesitation into a refusal by accident. Three addressed broadcasts carry
it — `enter`, `let`, `no` — and both halves untrack the instant a door opens,
which is what makes "your room is already off the lobby" true before the
sentence renders. Both screens are **an overlay from `Waiting.tsx`, not routes**:
the provider holds the presence channel, a knock can land on any screen, and
the screen underneath stays mounted.

**A refusal is true, not tactful.** It writes the pair key into the refuser's
published `avoid` — the field blocks already travel on — so the matcher excludes
them and that room genuinely disappears from the other person's lobby, checked
from both sides because the two lists converge a moment apart. Walking off
writes nothing: nobody decided anything, and hiding the room would be the
product deciding for them. Landing back in the lobby names both possibilities
and refuses to say which, because `lobby.ts` knows perfectly well and "we were
not told" would be a lie.

**What the door screen may claim is the strictest rule in the product**, because
somebody is deciding whether to be alone with a stranger. The artboard's "41
sessions here — nobody has ever reported them" was **not built**: we keep no
session count on purpose and `schema.sql` is not run, so it would be a zero
dressed as a clean record. `UNKNOWN` prints what we do not know instead. And our
reading of a person reaches a third person only ever marked a guess, whatever
`Notice.confident` says — `confident` is about how sure we are, not permission
to tell a stranger. `check-joining.ts` fails if either stops being true.

**The debrief is the return path** (`/debrief`, `src/lib/debrief.ts`). A room
leaves nothing behind — that is the promise that makes people willing to be bad
at something out loud — and the cost is that half an hour evaporates unless
somebody says one sentence about it. So the room hands `sat.ts` a few facts
(how long, who with, who left first) and `/debrief` asks for twenty seconds.
`changes()` decides what that does to the record, purely, **before** anything is
written, so every line can be taken out first. `unchanged` rows are shown and
never written: a session that proved nothing about a belief must not refresh its
date, or nothing would ever fade. **Since 12 September it is not optional**: every
room that connected asks (three taps; plus the twenty seconds once it ran 90s and
actually happened), and a report IS the answer — see the 12 September section.

**The partner's read is the only thing one person's words ever put on another
person's record** (`src/lib/across.ts`, `source: 'partner'`). It rides the same
Realtime broadcast the call's handshake used, on `after:<room>` — a separate
topic, because rejoining `room:<id>` looks to anybody still sitting there like a
peer arriving and starts a negotiation for a call that has ended. **It is
deliberately fragile**: it reaches them only if they are still on their own
debrief, nothing is queued and nothing is retried, because the alternative is a
table of what strangers think about each other waiting to be delivered. The
sender sees exactly what would go and can drop any line before it does. It is
never firm, never a wall, and never displaces something the person said about
themselves. Verified across two tabs on 7 September.

**Write-ups are the only public thing in the product, and the distribution
answer** (`/experiences`, `src/lib/writeup.ts` pure, `writeups.ts` for storage).
Everything else here is private by construction; these are the opposite on
purpose, because a live room is invisible to anybody who has not already heard
of us and a write-up is searchable and linkable. Three rules, all enforced in
`check-writeup.ts`: **we have not checked a word of it and every one says so**
under the company name, not in a footer, and there is no verified badge because
we cannot verify any of this; **nothing ranks an offer above a rejection** —
newest first and only newest first, never by package, because the rejections are
what almost nobody posts and what somebody walking into that round in November
needs; and **never the username, never the college**. The package stays *text*
("six and a half LPA"), because the moment it is a number somebody sorts by it.

**THE PRODUCT ADAPTS TO HOW PEOPLE WRITE, NOT THE OTHER WAY ROUND.** His
standing rule, 9 September: *"infuse AI at any stage required, don't think about
cost, we need to make it intelligent enough to understand user, and same to all
features"*. The example was the package field - somebody types `12` and means
twelve lakh, and expecting them to know to write `12 LPA` is the product making
the person adapt to it. `readPackage` in `writeup.ts` reads bare numbers, `12l` /
`12 lakhs` / `12lpa`, whole rupee figures and explicit monthly.
**Proposed, never applied** (`DID YOU MEAN 12 LPA?`) - this is the
most-exaggerated number in Indian placements and one we quietly rewrote would be
the worst thing on a public page. **It stays TEXT**, so rule two holds and
nothing can sort by it. **It only speaks when sure** - `45000` is a monthly
stipend as often as an annual figure and gets no guess, the same reason
`MISHEARD` only carries mis-hears actually observed.
**Pure rather than a model call, deliberately**: it runs on a keystroke, works
when every key has run out, and is more certain at the cases worth doing. His
rule is about the OUTCOME; which mechanism reaches it is an engineering call,
and the call gets stated rather than hidden.

**EVERY PART OF A ROUND IS EDITABLE, AND `shortOf` SAYS WHAT IS MISSING.** Two
more of his, same instinct. A round's kind and length used to be a caps label
built from whatever the extraction heard, with only the description editable -
so a round heard wrong could not be corrected and a missed one could not be
added, on the screen whose whole purpose is reading it back. And the publish
button sat `disabled` at half opacity still saying "Put it up", which reads as
*you must fill in all of it*. It is never all of it: `shortOf` names the one
thing and there are only ever two. It agrees with `enough` by construction and
`check-writeup.ts` pins that.

**Posting one is spoken and the structure forms beside it.** An interview has
real structure and the lazy answer is a form of dropdowns, which collects only
the tidy half of what somebody knows and throws away the part anybody is reading
for. The extraction's one rule is take, do not invent: every field may be empty,
and a fabricated package figure would be the most consequential lie on the
screen.

**The assessment is the only place the product watches rather than reads**
(`/assessment`, `src/lib/assessment.ts`). Four rules keep it from being a test,
and all four are visible on the screen: it is **never offered without evidence**
(three separate occasions AND their own sentences for at least two, shown before
anything is asked); **nothing is scored** — the clock exists so the evidence can
carry timestamps; **what was seen and what it might mean are kept apart**, which
is why watching and concluding are two separate calls rather than one; and
**saying no deletes the theory** outright. Every button says what it does.

**The questions written for each problem are a floor, not a fallback.** Told
that silence is the default, the model keeps quiet almost always — correctly —
and the observed consequence was that the one question the whole exercise turns
on never got asked. So after `ASK_EVERY` turns with nothing put to them, the
next written question is asked. That is also what makes the screen work with no
model at all, and what makes STILL TO ASK a promise rather than a maybe.

**Beliefs carry the person's own words** (`Belief.said`, up to three, newest
kept). "We noticed it three times and you let it stand" is a receipt somebody
has to take on trust; three dates and three of their own sentences is one they
can argue with. `/record` renders them under each line, and the assessment
invite is not allowed to exist without them.

**The ledger's pure half and its storage are separate files.** `ledger.ts` has
no React in it so a route handler can reason about a record; `use-ledger.ts`
holds localStorage and the hook. Importing the wrong one is a build error, not a
lint warning — `useSyncExternalStore` in a server bundle fails the build.

**The ledger is the only durable thing** (`src/lib/ledger.ts`). Three rules:
nothing is in it without its source; it fades on its own (confidence is
computed from age and repetition, never stored); wrong means gone, deleted
rather than down-weighted. `/record` renders that decay literally — weight sets
type size and colour. Nothing from a room ever enters it, because rooms are not
recorded.

**And since 9 September a line can be CORRECTED, not only deleted.** His rule:
whatever the person says should just stand, and anything WE assumed should be
correctable. So `correctable()` is true for `agreed` and `partner` and false for
`said` and `signup` — a product that edits somebody's own statement is doing the
one thing this record exists to prevent — and `/record` turns the sentence
itself into the field, at the same size in the same place, rather than opening a
dialog. **`correct()` delegates to `forget` then `note`**, which is what makes
every rule fall out rather than be restated: ours goes with its fingerprint (so
the laptop still holding it cannot push it back), theirs lands as `said`,
`times: 1`, dated today. `times` deliberately does NOT carry over — the number of
occasions we noticed OUR sentence is not evidence for THEIRS, and inflating it
would make the product more confident because somebody disagreed with it. **The
quotes do not carry over either**: they were gathered as the working for our
wording, and three-week-old sentences under a line whose receipt says "you said
so once" is two contradictory claims on one row. One fingerprint is lifted on
the way through — a line somebody has just written is not a line they deleted —
or `merge` would take the correction away again at the next sign-in.

**The caret rule is a pure function** (`src/lib/caret.ts`) because the
microphone cannot be driven from this machine. It exists because a phrase
landing must never drag somebody typing mid-sentence backwards — that is the
whole promise of the one editable surface.

**Matching is pure functions** over the waiting list plus the clock, so every
browser computes the same pairing independently. Blocks travel *with* the
waiting list for the same reason — an exclusion known to one side only makes the
two disagree and sends somebody to a room nobody joins.

---

## Open

- **`web/supabase/people.sql` WAS RUN (12 Sep)** and probed - see the 12
  September section. ALL SIX SQL FILES ARE NOW RUN. What is left is a row
  through every one of its tables, which needs two real accounts.
- **Probing a function anonymously DOES tell you whether it exists** (found 12
  Sep): a function revoked from anon answers 401 `42501` "permission denied for
  function"; a missing one answers 404 `PGRST202` "could not find the function".
  A third answer: 400 `P0001` with the function's own message means it exists
  AND anon can execute it. The older notes that said an anonymous probe "404s
  whether they exist or not" were wrong about this PostgREST; that is how
  `block_user` and `report_user` were finally confirmed.
- **The reading needs a paid key.** Gemini's free tier is 20 reads a day on
  `gemini-3.6-flash`; after that every read goes to Groq's free tier, and when
  that refuses too, `/understood` now says it could not read them rather than
  showing the word list. A billing-enabled `GEMINI_API_KEY` or an
  `ANTHROPIC_API_KEY` in `web/.env.local` (and in Vercel) is his to add.
- **A real write-up exists** (Jetta Global, posted 10 September, by him) — so
  the write-ups table round trip is proven by a real account.

- **The design canvas does not have the frame** (the tabs, the dock, the door
  as an overlay); `design/v2` has not been re-seeded.
- **Waiting across tabs is proven on a private topic with a stub person, not
  between two real accounts.** It rides on the same two-accounts gap as
  everything else below.
- **`schema.sql` and `writeups.sql` were both run on 9 September.** `reports`,
  `blocks`, `writeups` and `writeups_public` all answer. What has NOT happened
  is a single row going through any of them: the write-up round trip and
  report/block both need somebody signed in, and RLS wants a real token, so the
  `useUser` stub cannot reach them.
  **`block_user` and `report_user` are CONFIRMED to exist (12 Sep probe)**: a
  signed-out call returns 400 `P0001` "must be signed in", raised from inside
  the function. That also shows signed-out callers can EXECUTE them - `revoke
  from public` does not remove Supabase's explicit grant to `anon`. Harmless,
  both refuse before writing; people.sql now ends with a `revoke ... from anon`
  for both, which applies the next time he re-runs it.
- **`web/supabase/ledger.sql` was run on 9 September.** `ledger` answers 200
  where it 404'd, so `which()` in `use-ledger.ts` now resolves `supabase` and
  the mirror branch runs for the first time. Signed out is unaffected and was
  re-checked: `useUser` returns null, so nothing pulls and nothing pushes.
  **What is still unproven is the round trip** — pull, push and `merge()` under
  RLS all need a signed-in account, and an anonymous probe cannot reach them.
- **`web/supabase/doubts.sql` was run on 9 September** and `doubts` answers 200.
  A posted doubt now persists between sessions for real. What has NOT happened is
  two different accounts seeing each other's rooms through it.
- **`web/supabase/standing.sql` was run on 9 September.** `standing` answers 200,
  `no_shows` answers 401 (write-only to everybody, as intended), and
  `not_suspended()` resolves — and since that is the LAST statement in the file,
  everything before it committed too. `record_abort` 404s to an anonymous probe
  because it is revoked, exactly like `block_user`; that is expected, not
  missing. **ALL FIVE SQL FILES ARE NOW RUN.**
  A later edit added `revoke all on function not_suspended from public, anon` —
  Postgres grants EXECUTE to PUBLIC by default and the first run did not take it
  away. Harmless (with no auth it returns true and gates nothing) but the file
  is safe to re-run if you want it tidy.
  **What is still unproven is the whole rule end to end**: an abort needs one
  person to turn up and one not, which needs two accounts.
- **The Phase 0 network question is STILL UNANSWERED.** On 15 Sep he reported
  DIRECT across networks, then corrected it: the phone had been on the same
  wifi. **And on his mobile data xorics.com DID NOT OPEN AT ALL** (15 Sep,
  carrier and exact error not yet known). DNS checked the same day from here and
  dns.google: `xorics.com` A 216.198.79.1 only, NO AAAA (so not a stale
  Hostinger IPv6 record), NS Hostinger's dns-parking; `www` CNAME to Vercel
  (64.29.17.x / 216.198.79.x). **FOUND, same evening: on Jio mobile data BOTH
  xorics.com and honest-room.vercel.app give `ERR_ADDRESS_UNREACHABLE`** - a
  route failure, not DNS. Vercel's NEW edge ranges (216.198.79.0/24 and
  64.29.17.0/24, the A record its dashboard told us to use) are reported
  unreachable from several ISPs in 2026 (Vercel Community: Morocco, Rwanda,
  Myanmar; Jio + Vodafone India since Dec 2024) while the LEGACY addresses
  work. **Fix given to him**: Hostinger A `@` -> `76.76.21.21`, CNAME `www` ->
  `cname.vercel-dns.com` (the dashboard nudges towards the new ones - ignore
  it). honest-room.vercel.app sits on the new ranges and cannot be moved, so
  it stays unreachable on Jio: share only xorics.com. **Second risk on Jio**:
  Jio/Airtel/ACT DNS-blocked `*.supabase.co` from 24 Feb 2026 (Section 69A
  order), reported restored; if it is sinkholed again every sign-in, lobby and
  room breaks, and the fix is a proxy on our own domain. He was asked to open
  `https://bnpquinlfzjbqdhhgeae.supabase.co/rest/v1/` on Jio (reachable =
  "No API key found" JSON). **HE CHANGED BOTH RECORDS, 15 Sep ~18:05**, checked
  at dns.google: `xorics.com` A 76.76.21.21, `www` CNAME cname.vercel-dns.com
  (-> 76.76.21.22 / 66.33.60.129). **Tested from real Indian networks with
  Globalping**: xorics.com 200 on 76.76.21.21 from Jio (Chennai, Bengaluru,
  Barddhaman), BSNL (Guwahati, Jammu), Airtel broadband (Bengaluru, Mumbai);
  Supabase 401 (= alive) from Jio with the right addresses, no sinkhole. BUT
  those Jio probes also reached the old 216.198.79.1 - they are fixed-line, so
  **the failure is Jio MOBILE specifically** (IPv6-first), which no probe
  covers. Only his phone can confirm the fix there. **19:35 - STILL
  `ERR_ADDRESS_UNREACHABLE` on his Jio phone** (Chrome, incognito) with the
  legacy records live, so the old/new address was probably not the whole story.
  Vercel has NO IPv6 (its docs: no AAAA for custom domains), Jio mobile is
  IPv6-first and reaches IPv4-only sites through its own translation - the
  likely fault is that path to Vercel. The fix that avoids it is **Cloudflare
  in front** (nameservers to Cloudflare, both records PROXIED, SSL/TLS **Full
  (strict)** or it loops with ERR_TOO_MANY_REDIRECTS): Cloudflare answers on
  IPv6 and fetches from Vercel itself. Supabase already sits behind Cloudflare.
  Asked him three tests on Jio mobile first: `http://76.76.21.21`, the Supabase
  URL, and Private DNS = dns.google. **~19:50 HIS ANSWER CHANGED THE PICTURE**:
  the bare IP 76.76.21.21 AND the Supabase URL both fail on Jio mobile, and a
  SECOND wifi fails too - the site works on ONE wifi only (his home). Checked
  at dns.google: everything that failed is IPv4-only (xorics.com via Vercel,
  the bare IP, and `bnpquinlfzjbqdhhgeae.supabase.co`, which has NO AAAA);
  github.com is IPv4-only too, leetcode.com has IPv6. Meanwhile xorics.com
  answers 200 from Jio/Airtel/BSNL home lines across India (Globalping). So
  the suspect is HIS PHONE's IPv4 path off home wifi (APN protocol set to IPv6
  only, a VPN/firewall/ad-block app - there is a small blue icon by the clock
  in both screenshots - or the "other wifi" being a hotspot off a Jio phone),
  NOT the site. Cloudflare in front would not rescue it anyway: the database
  host is IPv4-only. Asked him: github.com and leetcode.com on the same
  network, the blue icon, Private DNS, APN protocol, what the other wifi is.
  **~20:00 SETTLED: github.com does NOT open on his phone's Jio data either**,
  and the "second wifi" was his own phone's hotspot - the same Jio line. So his
  phone's Jio connection cannot reach IPv4-only sites at all (no working IPv4
  path: APN protocol set to IPv6 only, a VPN/firewall app, or the phone's
  464XLAT not starting). **It is NOT the site and NOT Vercel** - the forum
  reports sent us down the wrong road for an hour; the test that settles it is
  a well-known IPv4-only third party (github.com) on the same network, and it
  should have come FIRST. The legacy Hostinger records he set are harmless and
  stay (legacy addresses are, if anything, reported to reach more networks).
  Phase 0 (a call across two networks) still needs his phone working on data.
  The relay (BUILT 14 Sep, off until his Cloudflare key) still matters then.
- **The reading needs a key, and any of four will do.** `src/lib/reader.ts`
  tries every key that is set, free ones first: `GEMINI_API_KEY` →
  `GROQ_API_KEY` → `OPENROUTER_API_KEY` → `ANTHROPIC_API_KEY`, all commented
  into `web/.env.local`. A key that refuses is rested 15–20 min, so a free tier
  running out mid-session is invisible on screen. `GET /api/read?check=1` calls
  every configured key and dumps each raw reply — reach for it first.
  **A free tier usually means the provider may train on the transcript.** Fine
  for one person testing; unresolved for real users, and flagged at the top of
  `reader.ts`.
- **The ledger mirrors to Supabase, and localStorage stays the copy the screens
  read.** Built 9 September; `ledger.sql` was run the same day. Local is
  not a fallback here, it is the design: the record has to render instantly
  (`/record` sets type size from weight, `/return` leads with how long you have
  been gone) and has to work signed out and offline. Supabase is reconciled once
  per sign-in. `merge()` in `ledger.ts` decides what happens when two devices
  disagree, purely, and every rule in it is one of the record's three rules —
  a deletion on either side wins, `times` takes the larger and never the sum,
  a guess anywhere stays a guess.
  **Two things exist only because the record is now in two places**: `forgotten`
  carries fingerprints of deleted beliefs, so a phone still holding a copy
  cannot push one back — fingerprints and never ids, because ids are slugs of
  the sentence. And `wipedAt` makes DELETE ALL OF IT travel, which is why a wipe
  writes an empty stamped record rather than removing the row.
- **Two accounts would close the last verification gap.** Everything behind auth
  was driven for real by stubbing `useUser` for the length of one check and
  reverting it immediately — that proved the assessment end to end, including a
  belief landing in a stored record with a verified quote. **One real account
  (`bcgghvg`) now exists in the project**, created 8 September; `/record` and the
  front door were checked against it, and a belief written before quotes existed
  renders correctly with none. What is still unproven is two *different* people:
  the debrief's `STRONGER` / `UNCHANGED` rows against a record built over real
  days, and the partner exchange between two accounts rather than two tabs.
- **More than one Claude session has worked in this folder on the same day.**
  On 8 September another session was using the running app (it created that
  account) while this one was editing. Nothing collided — but before assuming a
  file is as you left it, check: `find src server -name "*.ts*" -newermt "-2 hours"`.
- **Write-ups are built and go nowhere.** `/experiences`, `/experiences/[id]`
  and `/write-up` all work end to end and were driven for real; the extraction
  pulled a company, four rounds, a package and a rejection out of one spoken
  paragraph. `supabase/writeups.sql` was run on 9 September, so the table is
  there — but **no write-up has been posted through it yet**, because posting
  needs a signed-in account and RLS will not take the `useUser` stub. Until one
  is, it is unproven whether `writeups.ts` detects the table and whether
  `NOT_PUBLISHED` actually disappears from all three screens.
- **The door screens were rendered on 9 September and two real bugs came out of
  it.** The decision was below the fold at every desktop size — the artboard is
  one 1440×900 screen and the build is 1315px, so the countdown and both buttons
  were off screen while the room opened by itself. The cause was the honest
  substitution: three one-line claims became three paragraphs of what we do not
  know. The words stayed and the bar is `sticky bottom-0` now, trimmed on mobile
  where it was 57% of the screen. And "NOTHING STARTS UNTIL YOU PRESS SOMETHING"
  was false next to the clock that opens the room — now "YOUR MICROPHONE IS OFF
  UNTIL THE ROOM OPENS."
  **`design/v2/Joining.dc.html` is out of date on both counts** and has not been
  re-seeded.
  Still not done: watching one person knock and another answer, in two browser
  profiles. The protocol is proven by `check-door.ts`, the pixels by hand.
  `src/app/door-preview/page.tsx`, the temporary route that rendered both
  screens with fixed props, was deleted on 13 September before the Xorics deploy.
- **Two decisions on the door screen are Vijayendra's to overrule**, and both
  are departures from an approved artboard: the session-count / report-count
  receipt was not built (it cannot be written honestly), and "you have not been
  in a room with them before" was not built (rooms leave nothing behind). The
  reasoning is in the header of `src/lib/joining.ts`.
- Design canvas, 37 screens, approved:
  https://claude.ai/code/artifact/85422aa7-34ce-4e51-a8f9-32de73e2f9da
  with working files in `design/v2/`.
