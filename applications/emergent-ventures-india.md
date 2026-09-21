# Emergent Ventures India — the two answers

Form: https://mercatus.tfaforms.net/5099527
Region: **India** (its own dropdown option). Topic: Other. Email: the @xorics.com one, type Work.
Multimedia URL: https://xorics.com
Submitting after launch, with real numbers in the last line. Ask: $5,000.

---

## How do you describe your idea in a tweet?

India has infinite free content and nobody to think out loud with. Xorics puts two students who
are stuck the same way into an anonymous voice room — and the AI's only job is to explain your
doubt to the stranger, then get out of the way.

---

## Tell us about your proposal

### Me

I am [AGE], in my final year of engineering in [CITY]. I built Xorics alone over two weeks in
September 2026 and it is live at xorics.com.

The reason I built it is narrow and personal. For four years, being stuck meant being stuck
alone. The material was never the problem — there is more free content on data structures than
anyone could finish in a lifetime. The problem was one in the morning, when I could not see why
my approach failed and there was nobody to say it out loud to. Seniors were busy. Posting on a
forum meant writing a careful question for half an hour and hoping somebody answered by
morning. And when I asked an AI, I got a correct answer that left me exactly as unable to do
the next problem. I had been handed a solution. I had not built an understanding.

The times I actually got better had a shape I only noticed afterwards. I would start explaining
my half-formed idea to someone at my own level, and somewhere in the middle of the sentence I
would find the hole myself, before he had said anything. Or he would say something slightly
wrong — but wrong in a different direction from mine — and that difference was the whole
answer. Neither of us was an expert. That was not a limitation of the arrangement. That was
the arrangement.

Xorics is that, made reachable at one in the morning by somebody who does not happen to have a
friend who is awake and stuck on the same thing.

I have no company, no funding, no co-founder and no team. I write every line of it, run the
database, and own the domain.

### One consensus view I absolutely agree with

Teaching is the best way to learn.

It is on classroom posters. I think it is plainly true, and I think almost nobody takes it
literally enough to build anything on it. We all nod at it and then design education as
one-directional delivery anyway — better lectures, better notes, better AI tutors, every one of
them pointed the same way. If the poster is right, then the scarce resource in education is not
explanation. It is somebody to explain to.

The consequence people skip: if teaching is how you learn, then the person doing the explaining
is getting the better end of the deal. Peer help is not charity that has to be incentivised
with points, badges and thanks buttons. It is two people both being paid, in the only currency
that matters here. That is why Xorics has no karma, no leaderboard and no reputation score.

### The idea

Xorics is anonymous live one-to-one rooms. You say your doubt out loud the way you would tell a
friend — messy, out of order, half-remembered — and you are put with one other person who is
stuck in a comparable way. Voice and screen share, browser to browser. No camera, no real
names, no scheduling, no post to write.

About fifteen lakh engineering students graduate in India every year and almost all of them
study alone. One-to-one tutoring is the strongest intervention in the whole of education
research, and it is a luxury good, because it needs an expert for every student. Peer
explanation performs nearly as well in the same research, costs nothing, and also does not
scale — but for an entirely different reason. Not because experts are scarce. Because
coordination is. At one in the morning you have no way of knowing which of the fifteen lakh is
stuck on precisely what you are stuck on.

That is a matching problem, and matching problems are what software is for. Nobody has built
it because the whole industry has been sprinting in the opposite direction: answer faster.

Four things in the shipped product are unusual, and all four are consequences of the same
belief rather than features.

**The AI is forbidden from answering your doubt.** It does one job. You speak the problem
badly, and it restates it so that a stranger understands it in ten seconds — what is given,
what is asked, what you tried, where it broke. You correct it before it goes anywhere. Then it
leaves, and two people talk. The model's purpose is to make a human conversation possible in
under a minute, not to replace it.

**People are rated against the problem, never against each other.** There is a rating in the
system and no user is ever shown it or asked for it. The problem is the opponent. Asking for
help cannot count against you — a room is never a penalty. And we never ask anybody how good
they are; we ask what the last problem that genuinely stumped them was, and what they did next.

**Matching is on how you are stuck, not on the topic.** Two people stuck on "arrays" have
nothing to give each other. Someone who cannot see the invariant and someone who cannot see the
base case, on the same problem, have a great deal.

**The humility is enforced in code, not requested in a prompt.** Anything the model writes
about a person containing "you are", "you have", "you never" is discarded before it can reach a
screen. Every quotation is checked character by character against what the person actually
said, so the system cannot put words in anybody's mouth. And the calls are browser to browser,
which means we cannot record them rather than choosing not to. The promise is architectural.

The obvious objection is that an AI can answer any of this instantly. It can, and it is usually
right. That is exactly the thing I am building against. Being given a correct answer and
building an understanding are different events, and only the second one leaves you able to do
the next problem alone. An AI removes the struggle, and the struggle was the mechanism. A peer
who is equally stuck cannot remove it. All they can do is make you articulate it, which is the
part that works.

If this succeeds, the result that interests me is not a study app. It is evidence that live
peer thinking can be matched and scaled at almost no marginal cost — that the binding
constraint on peer learning was coordination the whole time. Coding doubts are the wedge, not
the point: a domain where I am a user myself, where failure is unambiguous, and where demand is
enormous. There is nothing coding-specific in the mechanism.

### Budget, timeline, supporters

I have been building this since early September 2026, full time alongside final-year
coursework, and I will work on it full time after I graduate in [MONTH YEAR]. Total spend to
date: the domain, about ₹1,000. Everything else runs on free tiers.

I am asking for US$5,000, which is one year of running costs:

- **AI inference, ~$3,200.** Speech, and the reading that restates each problem. About ₹0.28
  per doubt on the stack I use. This is the entire variable cost of Xorics.
- **Infrastructure, ~$700.** Hosting and database at the tier a real launch needs, plus a relay
  so that students on college and hostel networks can reach each other at all. The rooms
  themselves are peer-to-peer and cost nothing to run.
- **Phone verification, ~$550.** India's telecom regulator requires a one-time registration of
  about ₹11,800 before anyone can send verification messages, plus the per-message cost. Nobody
  meets a stranger here on a username alone.
- **Load testing and reserve, ~$550.** Simulating several hundred people before the launch, and
  headroom for the night it works.

Later this is a small subscription with the first few rooms each week free. A room costs a few
rupees to run, so it is self-sufficient at a low price. Not needing a second grant is the point.

No investors, no accelerator, no incubator, no institutional backing of any kind.

Live at https://xorics.com. [N people have used it and N rooms have happened.]
