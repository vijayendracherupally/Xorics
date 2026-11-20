# Google AI Startup Buildathon India 2026 · the submission, field by field

Closes 13 November 2026, 11:59 PM IST. Written 6 November 2026, from the
form's own fields (Hack2skill > Submissions). Every answer is under the
form's 1,024-character limit. Fill every `[bracket]` with something true,
or delete that sentence.

**The new product:** Xorics Board. Our voice AI talks a student through their
coding doubt and draws it on a board while it talks. It is the "visual,
graphical, interactive" answer Xorics has wanted since September, built at the
event on Gemini Live and deployed on Google Cloud. Submit only this new
piece, never Xorics' existing code (the terms give the organiser a 6-month
first right on anything submitted).

---

### Challenges (dropdown)
[Pick the option closest to education or learning. If there's only an open
or general track, pick that.]

### Provide one sentence summary of your new product/project that you are planning to build.
```
Xorics Board: a student talks their coding doubt through out loud with our voice AI, and as it talks it draws the idea on a board beside them, the data moving step by step and their own code running line by line, so they see why it works instead of only hearing it.
```

### What is the main problem that you are solving with the new product idea?
```
A student stuck on a coding doubt today asks a chatbot, posts on a forum and waits, or pays a tutor. The chatbot gives a correct wall of text; they nod, and get stuck on the next problem. The ideas behind most coding doubts move: two pointers chasing each other, a recursion going down and coming back, a loop changing an array. Words alone, typed or spoken, can't show that movement, and nothing makes the student say it back in their own words, which is how they'd find out whether they really understood.

Xorics already lets students talk a doubt through out loud, with another student or with our voice AI. But while they talk, nothing on the screen moves.
```

### Who would be a typical user/customer?
```
A college student in India learning to code, usually in the second or third year of a computer science or engineering degree, working through data structures and algorithms on their own, often late at night. They can copy a solution but get stuck on why it works, and at that moment they have nobody at their level to talk it through with. Since 19 October, [40] students like this have signed up to Xorics as I invite them one by one.
```

### What is your solution to this problem?
```
We'll build Xorics Board, a board beside our voice AI. The student says their doubt out loud, the messy way, or shares the code they're stuck on. Our voice AI talks it through with them, and as it speaks, the board draws what it is saying: the linked list as boxes and arrows, the two pointers moving one step at a time, their own code running line by line with each variable changing. When the student cuts in or asks "what if there's no loop?", the board changes with the conversation. Then it asks them to explain it back while pointing at the board, because explaining is where understanding shows. The drawings come from actually running the code, never from a guess. At the end they keep a one-page picture of the idea along with the conversation.
```

### What is the stage of your product or project?
**Minimal Viable Product (MVP).** Xorics, the company and the voice AI the
board sits on, is live at xorics.com with real sign-ups, but not launched
publicly yet, so "Fully Launched" would overclaim. "Ideation" would undersell
the live product the board is built on.

### What is the potential business model of this product?
```
Talking a doubt through with another student stays free, always: rooms run browser to browser and cost almost nothing. Our voice AI is free for a daily amount. A paid plan, around Rs 199 a month in India and $8 elsewhere, gives unlimited conversations, and the board is part of it: drawn, step-by-step walkthroughs of the student's own doubts. Live voice has a real cost per minute, so the heaviest users pay for it. We'll test the price once students come back every week. No ads, and no selling data.
```

### Who will be your primary competitor(s) and how is your solution different from them?
```
What a student does with a coding doubt today: asks a chatbot (ChatGPT or Gemini, including their voice and study modes), watches an explainer video on YouTube, steps through a visualizer (Python Tutor, VisuAlgo), or pays for a live tutor (Filo).

Chatbots talk or type but don't show. Visualizers show but don't talk, and mostly for textbook examples, not the student's own code. A video explains someone else's problem. A tutor costs money for every doubt.

Xorics Board does the three things none of them do together: it talks the student through their own doubt, shows it moving, and gets them explaining it back. And Xorics also lets them talk it through live with another student, which none of these offer.
```

### What will be your primary and secondary target countries, if applicable?
```
Primary: India, where 12.5 lakh students enter engineering degrees every year and most learn to code in English. Secondary: the United States, then any English-speaking country. Xorics runs in a browser, by voice, in English, so nothing ties it to one country.
```

### Please upload a pitch deck for your startup/project. (PDF, up to 5 MB)
The Xorics deck (https://claude.ai/artifact/8xPnbFaNBmg7ipkcSHv4Zx), downloaded
as PDF, with its [N] brackets filled and one slide added for Xorics Board and
its architecture.

### How are you planning to use AI for this solution?
```
AI is the product's voice and the hand that draws. Our voice AI holds the conversation out loud: it listens, lets the student think without cutting in, and decides when to explain and when to ask them back. While it talks, it decides what to draw and when, and the board draws it. Before the conversation it reads the doubt and the code the student brings, finds where their reasoning breaks, and plans the walkthrough around that spot. It remembers past conversations, so it can connect today's doubt to an idea they met last week. Afterwards it writes a short note of what was understood and what is still open, and makes a one-page picture of the idea to keep.
```

### Please select Google's AI model(s) that you will be leveraging for your AI usecase.
Tick **Gemini Live**, **Gemini API** and **Nano Banana**.

### Please describe how are you planning to leverage the above selected Google's AI models to tackle the problem you mentioned?
```
Gemini Live is the voice, and it already runs Xorics' voice AI today. In Xorics Board it does two jobs in one session: it talks with the student in real time, and it calls our drawing tools while it speaks (show this list, move the slow pointer, run line 4), so what the student sees stays in step with what they hear. The student can share their screen, so Gemini Live sees the code they're stuck on.

The Gemini API (Flash) reads the doubt and the code before the conversation, finds where the reasoning breaks, and plans the walkthrough: what to show first and which small example to use. Afterwards it writes the note and keeps the memory.

Nano Banana makes the take-away: one clean picture of the idea, drawn from the conversation, for the student to keep and revise from.
```

### Which development platforms you are planning to use to build the product?
Tick **Google AI Studio** (the Gemini keys and prompt testing) and **Others**
(Claude Code, Next.js). Tick **Google Antigravity** only if you will
actually use it at the event.

### How do you intend to deploy and scale your product on Google Cloud?
```
The app runs as a container on Cloud Run in Mumbai (asia-south1), close to our users, and scales from zero to as many copies as traffic needs. The heavy part, the live voice, never passes through our servers: each browser gets a short-lived Gemini Live token from Cloud Run and talks to Gemini directly, so our servers only serve the page and mint tokens, and stay small however many students are talking at once. Saved conversations and notes go in Firestore, the take-away pictures in Cloud Storage, and keys in Secret Manager. Cloud Monitoring tracks cost and latency per conversation, and a daily limit per student keeps voice minutes inside budget.
```

### How did you hear about the Buildathon?
```
[Where you actually saw it, e.g. Google India's post on X]
```
