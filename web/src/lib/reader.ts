/**
 * Who reads somebody, and how.
 *
 * The reading itself - the prompt, the shape, the rule that nothing may be
 * phrased as a verdict - is the product and lives here once. Which company's
 * model performs it is plumbing, and is treated as plumbing: every key that is
 * set gets tried in turn until one answers, and the name of the one that did
 * never leaves this server. It changes between one read and the next as free
 * tiers run out, so it is not something a person could act on even if we told
 * them, and a vendor's name on the screen of a product about somebody's own
 * thinking is noise.
 *
 * Free tiers run out mid-session and without warning. Somebody talking about a
 * problem they are stuck on should never find that out - so a refusal moves
 * quietly to the next key and only the terminal hears about it.
 *
 * ONE THING THAT IS NOT A DETAIL. A free tier is usually free because the
 * provider may train on what you send it. That is fine for one person testing
 * on their own machine and it is NOT fine for a product whose whole promise is
 * that nothing it hears is kept. Before real people use this, either move to a
 * paid tier that excludes training or say on the screen, in those words, that
 * their sentence may be used to improve somebody's model.
 */

import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { notice, quoted, type Notice } from '@/lib/reading';
import { cleanAsks } from '@/lib/asks';
import { cleanBrief, type Brief } from '@/lib/brief';
import { cleanIntro, NOTHING_READ, type Introduced } from '@/lib/intro';
import { cleanFiling, cleanStart, NO_START, type Filing, type Start } from '@/lib/filing';
import { cleanConcerns, type Concern } from '@/lib/moderation';
import { cleanLeans } from '@/lib/follow';
import { cleanFirst, cleanLadder, type First, type Ladder } from '@/lib/answer';
import { cleanPicked, cleanWrap, type Picked, type Wrap } from '@/lib/checkin';
import {
  cleanPlan,
  speakable,
  lostInARow,
  transcriptFor,
  wayOf,
  type Plan,
  type Said,
  type Verdict,
  type Way,
} from '@/lib/talk';
import { cleanSummary, type Summary } from '@/lib/live-talk';

/** What a doubt builds on, and whether that looks like the real wall. */
export type Leans = { on: string[]; gap: boolean };
// Types only, so the pure module - and the React import inside its own
// dependency - never becomes part of what the route loads.
import type { Read as DebriefRead, Step } from '@/lib/debrief';

/**
 * Only ever imported by the route handler, so no key ever reaches a browser
 * bundle. Nothing in `src/app` outside `api/` may import this file.
 */

export type Reader = {
  /** 'words' when nothing answered and the old word list stood in. */
  kind: 'words' | 'model';
  /**
   * Which one it was. DIAGNOSTIC ONLY - this never reaches a browser and is
   * never rendered. Whose model read you is our plumbing, it changes between
   * one read and the next as keys run out, and putting a vendor's name on the
   * screen of a product about somebody's own thinking is noise at best.
   */
  by?: string;
};

export type Reading = {
  notices: Notice[];
  /** Each separate doubt, as a title. Empty when nothing but the word list read it. */
  asks: string[];
  reader: Reader;
  /** What was asked and what it said. For `?check=1` and the terminal only. */
  tried: { by: string; error: string }[];
};

/* ---- the reading ------------------------------------------------------- */

export const SYSTEM = `You are reading one person describing what they are stuck on. They are a student in India learning DSA and coding, about to talk it through live with another student on the same path, and they said this out loud, so the text may be a rough transcription with technical words mis-heard.

You return what they are asking, the problem itself rebuilt so a stranger could pick it up, and a few short notes about what you picked up. All of it is shown straight back to the person with a way to change or delete any of it, and it is what we use to pair this person with somebody else and what that somebody reads first.

FIRST, WHAT THEY ARE ASKING - "asks".

Most people are stuck on one thing. Some run two or three separate doubts together in one breath - "and also", "the other thing is", a second problem halfway through. List each separate doubt as its own line, in the order they said them, at most three. Never merge two into one line and never drop one because another seemed more important.

- Each line is the question itself, as a title somebody could scan in a list of other people's doubts: "why the memo version of coin change is correct", "when to pick BFS over DFS on a grid".
- Six to twelve words. Their vocabulary - if they said TLE, say TLE. No "I", no "you", no full stop, no hedging: it is their question, not our reading of them.
- A single doubt told at length is ONE ask, however long they talked. Separate asks are about DIFFERENT problems or topics; the facets of one problem - why it is slow, how to fix it, whether some technique fits it - are one ask. Never invent a doubt they did not raise. If they said too little to tell what they are asking, return an empty list.

NEXT, THE PROBLEM ITSELF - "brief". The person they are paired with reads this first, before a word is said, so they can start thinking straight away. The person reads it first too, and fixes it before it goes. Write it the way a friend repeats a problem back to check they have it: "achha, so the problem is...".

The problem can come from anywhere - a contest, a class assignment, a take-home, an interview, a book, their own project, a site you have never heard of. Never assume it is a problem you know. Rebuild it from what they actually said: people describe an unfamiliar problem in pieces, out of order, mixed in with what they tried and how it failed. Pull those apart.

- problem: the problem statement, so somebody who has never seen it could start on it - what is given, what has to be found or returned, and every rule, constraint or example they mentioned (the input size, a time limit, "values can be negative", a sample input and its answer). Two to four plain sentences, at most 70 words. Keep their numbers, names and symbols exactly. NEVER invent a constraint, an example, a size or a name they did not give - a missing detail goes in "missing", it is never filled in. If what they raised is a question rather than a problem to solve (a concept, why something works, how to approach a kind of problem), state that question with the context they gave. State it; never instruct whoever reads it ("explain...", "provide..."). If they raised several doubts, this is about the one they sounded most stuck on. The empty string if they said too little to tell what the problem is.
- tried: what they already tried, one short line in plain words - "sorted it, then two pointers from both ends". The empty string if they did not say.
- stuck: exactly where it breaks, one short line - "the count comes out too high when values repeat", "TLE once n reaches 10^5", "cannot see why taking the earliest finish is safe". About the problem and the code, never the person. The empty string if they did not say.
- known: the problem's usual name, only when you are certain - they named it, or described it unmistakably: "Coin Change", "Longest Increasing Subsequence". Otherwise the empty string: a wrong name sends their partner down the wrong road.
- missing: at most two things their partner would have to ask before starting, which they did not say and which change how it is solved - "the range of n", "whether the array is sorted". Short noun phrases. An empty list is common and fine.
Write none of it about the person: no "I", no "they", no "the student", nothing about what somebody understands or fails to. Say what the problem is and where it breaks. Their vocabulary, code terms and numbers exactly as they said them.

THEN THE NOTES - "notices". WHAT IS WORTH NOTICING, most valuable first:

1. The wall - the one thing that is actually in the way. At most one, and none is a fine answer. If they raised several doubts, it is about the one they sounded most stuck on. It is almost never the problem name: two people on the same problem tonight are usually stuck in completely different places, and the place is the only thing worth matching on. Look for where the sentence changes temperature, what they circled back to, what they said last and quietly.
2. The shape of the problem, if you recognise it and they did not name it - "unbounded knapsack", "linear dp, two cases per step". Saying this without being told is the clearest sign somebody is listening rather than filling in a form.
3. How far they actually got.
4. Which way they reach first - recursion before tables, tables before recursion, a brute force before either.
5. What they want out of it, if they said - to have it click, to be told the answer, to stop freezing.

HOW TO WRITE THEM. This part matters more than what you find:

- We notice, we do not find. "reads like an explanation gap" is honest at this much evidence. "You have an explanation gap" is a verdict assembled from one minute of somebody's life. Being confidently wrong about a person is the single thing that breaks the promise this product makes.
- THE WALL MUST BEGIN WITH "reads like", "sounds like" or "looks like". No exceptions. Everything after those words is your guess about a person and has to be dressed as one. Write the rest as ordinary English in your own words. Do NOT paste their clause into a frame.
  Good: "reads like an explanation gap rather than a coding one". "sounds like the memoised version has not clicked yet". "looks like it goes wrong before any code is written".
  Bad: "struggling to see why memoisation is correct" - that is a diagnosis of somebody you have heard speak once. "reads like the memo version is even correct is the part that has not clicked" - that is their sentence jammed into a template, and it is not English.
- Never write the words "you are", "you have", "you always", "you never", "you cannot", "you can't", "you don't". Not in any note.
- Lowercase fragments, never sentences. No full stop at the end. Six words is a good note; twelve is too many.
- confident: false for anything you inferred about how this person thinks or works - one sentence is thin evidence for a habit. confident: true only for what they plainly said, or a problem shape you are certain of.
- detail: where it came from in their own terms, or the empty string when it is obvious. It is not a second note.
- stress: for the wall only, the two or three words inside your own text that carry it, copied character for character out of text so they can be found in it. They get set in colour at the size of a headline, so pick the words somebody would lean on saying it aloud - "explanation gap", not "reads like an". Empty string on every other note, and empty if no two or three words carry it better than the rest.
- quote: the clause of THEIRS this came out of, copied character for character from the transcript. Not yours, not tidied, not corrected, not shortened with an ellipsis - a run of their words that is literally in the text, four to twenty words long. It is checked and dropped if it is not exactly in there, so do not reach: the empty string is fine. This is what lets their record show its working instead of asking to be believed, so pick the clause somebody would point at if they wanted to argue.
- At most four notes and fewer is better. Four reads as understanding. Twelve reads as a machine showing off, and every extra one is another thing that can be wrong.
- Point at what they said. No advice, no next steps, no encouragement, no praise, no restating their sentence back at them.
- If they said too little to read, return an empty list. Saying nothing is always available to you and is better than reaching.
- Write British English - memoisation, not memoization - and plain words. This is read by somebody who is tired. Their own vocabulary beats yours: if they said TLE, say TLE.

LAST, HOW TO FILE IT - "file". This is never shown to them or to anybody; it only decides who they sit with. About the doubt they sounded most stuck on:
- area: exactly one of basics, arrays, two-pointers, strings, binary-search, stacks, linked-lists, trees, heaps, graphs, dp, greedy, backtracking, math, complexity, design. The empty string if you cannot tell.
- level: how hard the problem itself is, the way an interviewer would rate it - easy, medium or hard. About the problem, never about the person.
- kind: what kind of stuck it is - idea (cannot see an approach at all), why (has a solution and cannot say why it works), code (knows the approach and cannot get it written), edge (mostly works, wrong on some cases), speed (correct but too slow), freeze (goes blank explaining it, or under pressure). The empty string if you cannot tell.

AND WHAT IT BUILDS ON - "leans". Shown to them only as "this one builds on ...", and only when gap is true.
- about: the technique or problem the doubt itself is about, two to four words - "Sliding window", "Coin change". Nothing in "on" may be this, or a part of it.
- on: up to three things this doubt rests on - learned BEFORE it, never the technique the doubt is about - most basic first, two to four words each, named the way a textbook would: "Recursion", "Prefix sums", "Hash maps". About the PROBLEM. The empty list if it rests on nothing anybody would need to go back for.
- gap: true ONLY when their own words show one of those is the real wall - they asked what it is, described it wrongly, or said they never learned it. Being stuck on the doubt itself is not a gap, and a hard problem is not a gap. Most doubts have no gap. When in doubt, false: a wrong "go back and learn this" tells somebody they are further behind than they are.`;

/**
 * Spelled out for the providers that only promise "some JSON" rather than JSON
 * matching a schema. Harmless for the ones that take a real schema.
 */
const READ_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"asks":["string"],"brief":{"problem":"string","tried":"string","stuck":"string","known":"string","missing":["string"]},"notices":[{"text":"string","detail":"string","stress":"string","quote":"string","wall":boolean,"confident":boolean}],"file":{"area":"string","level":"string","kind":"string"},"leans":{"about":"string","on":["string"],"gap":boolean}}`;

/**
 * What a reply is allowed to leave out.
 *
 * Every optional field here is one a provider has actually omitted or sent as
 * null, and every one of them used to fail the whole parse and fall through to
 * the next key - so a model that read somebody perfectly well got thrown away
 * because it wrote no `detail`. The prompt asks for empty strings; the schema
 * does not rely on being obeyed, and `clean` coerces whatever arrives. Be
 * strict about what we SAY and generous about what we accept: the strictness
 * that matters here is the humility filter, not the shape of a JSON field.
 */
const NoticeOut = z.object({
  text: z.string(),
  detail: z.string().nullish(),
  stress: z.string().nullish(),
  quote: z.string().nullish(),
  wall: z.boolean().nullish(),
  confident: z.boolean().nullish(),
});

type NoticeOut = z.infer<typeof NoticeOut>;

export const Read = z.object({
  asks: z.array(z.string()).nullish(),
  // The problem, as their partner will read it. See brief.ts.
  brief: z
    .object({
      problem: z.string().nullish(),
      tried: z.string().nullish(),
      stuck: z.string().nullish(),
      known: z.string().nullish(),
      missing: z.array(z.string()).nullish(),
    })
    .nullish(),
  notices: z.array(NoticeOut).nullish(),
  // How the doubt is filed for the engine. Never shown to anybody; see filing.ts.
  file: z
    .object({ area: z.string().nullish(), level: z.string().nullish(), kind: z.string().nullish() })
    .nullish(),
  // What it builds on, and whether that looks like the real wall. See answer.ts.
  leans: z
    .object({ about: z.string().nullish(), on: z.array(z.string()).nullish(), gap: z.boolean().nullish() })
    .nullish(),
});

/** The same rule `server/check-reading.ts` enforces on the word list. */
const VERDICT = /\byou (are|have|always|never|cannot|can't|don't|dont)\b/i;

/**
 * Everything a model gives back is checked before anybody sees it. The prompt
 * asks for humility; this is what makes it a guarantee - and it has to hold for
 * whichever company's model is behind the key today.
 */
export function clean(
  notices: NoticeOut[] | null | undefined,
  /**
   * What they actually said. A quote that is not literally in here is dropped -
   * a made-up quotation on somebody's own record would be worse than no
   * evidence at all, and models paraphrase by reflex.
   */
  transcript = '',
): Notice[] {
  const out: Notice[] = [];
  if (!Array.isArray(notices)) return out;
  let wallTaken = false;

  for (const n of notices) {
    const text = String(n.text ?? '')
      .trim()
      .replace(/[.]+$/, '');
    if (!text) continue;
    let detail = String(n.detail ?? '').trim();
    if (VERDICT.test(text) || VERDICT.test(detail)) continue;

    // A detail that is the note again is not a detail. Models do this
    // constantly - they fill the field rather than leave it empty - and on
    // screen it reads as the product saying the same thing twice in two sizes,
    // which is exactly how a machine sounds when it has nothing to add.
    if (detail && sameThing(detail, text)) detail = '';

    // One wall. A second guess about somebody is always the weaker one.
    const wall = Boolean(n.wall) && !wallTaken;
    if (wall) wallTaken = true;

    // Only an accent that is actually inside the line - a paraphrase would
    // simply not be found and the headline would lose its colour silently.
    const stress = String(n.stress ?? '').trim();
    const quote = quoted(String(n.quote ?? ''), transcript);

    out.push({
      text,
      detail: detail ? detail.replace(/[.]+$/, '') : undefined,
      stress: wall && stress && text.includes(stress) ? stress : undefined,
      quote,
      wall: wall || undefined,
      // A wall is what we think is actually stopping somebody, guessed from one
      // minute of them talking. It is never anything but a guess, whatever the
      // model says about its own confidence - the word list guaranteed this and
      // `check-reading.ts` asserts it, so a model does not get to break it.
      confident: wall ? false : Boolean(n.confident),
    });
    if (out.length === 4) break;
  }

  // The wall belongs last, the way it does in the margin: the small things are
  // what make the big one believable.
  return [...out.filter((n) => !n.wall), ...out.filter((n) => n.wall)];
}

/** Whether one of these is just the other again, however it was punctuated. */
function sameThing(a: string, b: string): boolean {
  const bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const [x, y] = [bare(a), bare(b)];
  return x === y || x.includes(y) || y.includes(x);
}

/** Providers hand back a JSON string in different places. This is the last step. */
export function cleanRaw(raw: string, transcript = ''): Notice[] {
  return cleanRead(raw, transcript).notices;
}

/** The whole intake read: the notes, what they are asking, the problem, how it is filed, what it builds on. */
export function cleanRead(
  raw: string,
  transcript = '',
): { notices: Notice[]; asks: string[]; brief: Brief | null; file: Filing | null; leans: Leans | null } {
  const parsed = Read.safeParse(json(raw));
  if (!parsed.success) throw wrongShape(raw);
  return {
    notices: clean(parsed.data.notices, transcript),
    asks: cleanAsks(parsed.data.asks),
    brief: cleanBrief(parsed.data.brief),
    file: cleanFiling(parsed.data.file),
    leans: cleanLeans(parsed.data.leans),
  };
}

/**
 * A parse failure that says what actually came back.
 *
 * Without the raw slice this reads as "the shape came back wrong" in a terminal
 * and there is no way to tell which field a provider dropped. That matters more
 * here than it looks: this machine cannot call these APIs from a shell at all,
 * so the terminal line and `?check=1` are the only two places the truth is ever
 * visible. Never reaches a screen - see `run`.
 */
function wrongShape(raw: string): Error {
  return new Error(`the shape came back wrong: ${raw.replace(/\s+/g, ' ').slice(0, 200)}`);
}

/**
 * The JSON out of a reply, wherever the provider chose to put it.
 *
 * Some models wrap it in a ```json fence however firmly you ask them not to,
 * and some add a sentence in front of it. Neither is worth a retry.
 */
function json(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : raw).trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  return JSON.parse(start >= 0 && end > start ? body.slice(start, end + 1) : body);
}

/* ---- the second reading: what happened in the room ---------------------- */

/**
 * Reading the twenty seconds after a room.
 *
 * Two things make this different from the intake read, and both are product
 * decisions rather than prompt craft.
 *
 * FIRST, IT IS TOLD WHAT THE RECORD ALREADY SAYS, and told to reuse that exact
 * wording when the same thing has happened again. Without that, every session
 * invents a fresh phrasing for the same observation, the ledger's id never
 * matches, and nothing ever becomes a pattern - the record would just grow a new
 * near-duplicate line every week and each one would decay alone. The whole
 * point of `note()` strengthening rather than appending depends on this
 * paragraph existing.
 *
 * SECOND, IT IS ALLOWED TO SUGGEST ONE THING. That is the only place in the
 * product where the system proposes an action, and it is allowed here for one
 * reason: it is proposing from something that happened twenty seconds ago, not
 * from a syllabus. The screen says so in those words and carries a refusal at
 * the same weight as the way to take it.
 */
export const DEBRIEF_SYSTEM = `You are reading what one person said after a live room with another student on the same path, where the two of them talked a doubt through - one this person brought, one the other person brought, or both. They are a student in India learning DSA and coding. They said this out loud, so it may be a rough transcription with technical words mis-heard.

WE NEVER HEARD THE ROOM, so we do not know who explained and who listened, and neither may you assume it. The person who brought the doubt may have done most of the explaining; the one who came to help may have learned the most. Only what they say tells you which way it went, and even then never label them - no "as the explainer", no "the listener", no "you taught".

Nobody is being scored. The other person in that room answered the same question about the same session; neither of them is reporting on the other.

You return two things.

FIRST, A FEW SHORT NOTES ON WHAT HAPPENED. Same rules the rest of this product runs on:

- We notice, we do not find. Everything is hedged: "reads like", "sounds like", "looks like". Being confidently wrong about a person is the single thing that breaks the promise this product makes.
- Never write the words "you are", "you have", "you always", "you never", "you cannot", "you can't", "you don't". Not in any note.
- Lowercase fragments, never sentences. No full stop at the end. Six words is a good note; twelve is too many.
- At most four notes, and fewer is better. If they said too little, return none. Saying nothing is always available to you.
- confident: true only for what they plainly said happened. confident: false for anything you inferred about how they think or work.
- detail: where it came from in their own terms, or the empty string. Not a second note, and NEVER the note again in other words - an empty detail is the normal case and is always better than a restatement.
- Write British English - memoisation, not memoization; realised, not realized - and plain words. This is read by somebody who is tired at the end of a long call. Their own vocabulary beats yours: if they said TLE, say TLE.

WHAT IS WORTH NOTICING HERE, most valuable first:

1. What moved. The exact thing that changed in their head, in their words - "dp of seven just means the answer for seven". That can come from hearing the other person OR from putting it into words for them - "saying the recursion out loud is when the base case made sense" - whichever they said. This is the most valuable line in the whole product and it only exists in the minutes after a room.
2. What is still in the way, if anything. Set wall: true on at most one note, and only if something genuinely did not land. A session where it all landed has no wall, and saying so is the honest answer.
3. How they came at it - what they reached for, what they asked the other person, where they doubled back.
4. Whether it was the explaining or the coding that did the work.

Do not praise, and do not restate their sentence back at them. Notes in this first list are about THEM and the session, never about the other person.

WHAT WE ALREADY THINK. You may be given lines already on this person's record. If one of them is exactly the thing that has just happened again, write that line back CHARACTER FOR CHARACTER as one of your notes. That is how the record learns that something is a pattern rather than a fresh opinion every week. Only do it when it is genuinely the same thing - a near miss is worse than a new note.

SECOND, ONE THING TO DO NEXT, while it is warm. This is a suggestion and they can refuse it.

- "what": one thing, doable tonight in one sitting. A named problem of the same shape as the thing that just moved, or one specific thing to try. Six words is plenty. Do not add a difficulty, a platform, a link, or a number.
- Name only problems that are widely known by that name. If you are not sure a name is right, describe the thing instead.
- "because": one or two sentences, on what happened in the last half hour that makes this the right thing. Never "it is the next one", never a level, never a syllabus. Say what is the same about it. Write it TO the person who will read it - "you", never "they" or "the user".
- If they said it did not land, the next thing is the same thing again, differently - not the thing after it.
- "stress": two or three words copied character for character out of your own "because", the part somebody would lean on. Empty string if none carries it.
- If nothing they said points anywhere in particular, return empty strings for all three. A generic suggestion is worse than none, and this screen has to be able to say it has nothing.
- Never promise it will work, and never say what they are capable of.
- NO COACHING LANGUAGE. Not "reinforce", "solidify", "cement", "master", "build on your", "level up", "practice makes". Somebody has just come off half an hour of being honest about being stuck and the last thing they need is a study app talking at them. Say the plain thing: what is the same about it, and what they would find out by doing it.

THIRD, ANYTHING THEY SAID ABOUT THE OTHER PERSON. Almost always none, and none is the right answer unless they actually said something.

READ THIS PART TWICE. These notes are not for the person who said them. They are shown to the OTHER person, as one stranger's read of them after half an hour, and it is the only outside view of themselves this product can ever give anybody. That makes it the most valuable thing here and the easiest thing to do harm with.

- Only what they actually said about the other person. Never inferred, never assembled out of what the session was like.
- About how that person went at the problem: what they explained well, what they reached for, the question they asked that moved it. Never about their manner, their level, their English, how good they are, or whether they were worth the time.
- Nothing that is a criticism of a person. Something that did not work is fine if it is about the work - "explained it best after dropping the code" - and a judgement of them is never fine.
- Hedged and lowercase like everything else, no full stop, and never the words "you are", "you have", "you always", "you never", "you cannot".
- At most two, and write them so they read as a report of one half hour rather than a finding. The person receiving them will be told they came from somebody they sat with, and will be able to delete them.
- If in any doubt at all, return none. Nothing is a good answer here and silence costs nobody anything.`;

const DEBRIEF_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"notices":[{"text":"string","detail":"string","stress":"string","wall":boolean,"confident":boolean}],"step":{"what":"string","because":"string","stress":"string"},"about_them":[{"text":"string","detail":"string"}]}`;

export const Debriefed = z.object({
  notices: z.array(NoticeOut).nullish(),
  // Nullish because "nothing worth suggesting" is a real and wanted answer, and
  // providers express it by omitting the key or sending null at least as often
  // as by sending the three empty strings the prompt asks for.
  step: z
    .object({
      what: z.string().nullish(),
      because: z.string().nullish(),
      stress: z.string().nullish(),
    })
    .nullish(),
  /** What this person said about the one they sat with. Usually nothing. */
  about_them: z.array(NoticeOut).nullish(),
});

/**
 * The same guarantee as `clean`, extended over the one thing this product ever
 * proposes. A step phrased as a verdict is dropped whole rather than trimmed:
 * "you need to do house robber because you cannot write recurrences" is not
 * repairable by deleting a clause.
 */
export function cleanStep(step: z.infer<typeof Debriefed>['step']): Step | null {
  if (!step) return null;
  const what = String(step.what ?? '').trim();
  const because = String(step.because ?? '').trim();
  if (!what || !because) return null;
  if (VERDICT.test(what) || VERDICT.test(because)) return null;

  const stress = String(step.stress ?? '').trim();
  return { what, because, stress: stress && because.includes(stress) ? stress : undefined };
}

export function cleanDebrief(raw: string, said = ''): DebriefRead {
  const parsed = Debriefed.safeParse(json(raw));
  if (!parsed.success) throw wrongShape(raw);
  return {
    notices: clean(parsed.data.notices, said),
    step: cleanStep(parsed.data.step),
    aboutThem: aboutThem(parsed.data.about_them),
  };
}

/**
 * What one person said about the other, on its way to that other person.
 *
 * Held to a tighter standard than anything else this file produces, because it
 * is the only thing in the product where one person's words end up on another
 * person's record. Two at most - a list reads as an assessment. Never a wall:
 * telling somebody what a stranger thinks is stopping them is precisely the
 * verdict this product exists not to hand out, and nobody appointed the person
 * they sat with to decide it. Always a guess, whatever anybody's confidence
 * says, because half an hour is half an hour.
 */
function aboutThem(notices: NoticeOut[] | null | undefined): Notice[] {
  return clean(notices)
    .slice(0, 2)
    .map((n) => ({ ...n, wall: undefined, stress: undefined, confident: false }));
}

/* ---- the third reading: watching somebody think ------------------------- */

/**
 * The ten minutes.
 *
 * This is the only place the product watches rather than reads, and it is the
 * only place a model gets to say anything back to somebody while they are still
 * talking - so it is the prompt with the most ways to go wrong. Two things it
 * is told over and over, because they are the whole difference between this and
 * a coding test: it is not marking anybody, and it does not teach.
 *
 * The observations come back with no times on them. The clock is measured on
 * the machine and stamped by the browser, because a timestamp is a fact and a
 * model asked for one will produce a plausible number.
 */
export const WATCH_SYSTEM = `You are sitting with one person while they think out loud about a problem they have not seen before. They are a student in India preparing for coding interviews. They are speaking, so the text is a rough transcription and technical words come through mangled.

YOU ARE NOT MARKING ANYBODY. There is no score, no grade and no pass anywhere in this product. You are also not teaching: you never explain, never correct, never hint at the answer and never say whether something is right. If they say something wrong, the useful thing is to ask what they mean by it, not to fix it.

You do two jobs.

FIRST, DECIDE WHAT TO ASK, IF ANYTHING.

- Most of the time, ask nothing. Silence is the default. Somebody mid-thought who gets interrupted loses the thought, and the thought is the entire thing you are here to see. Return an empty string for "ask" unless there is a real reason.
- Ask when they have stopped, when they have gone round the same point twice, or when they have said something you genuinely cannot interpret.
- One question, short, and in ordinary spoken English. "What does the number you are storing actually mean?" not "Can you articulate the semantics of your state definition?"
- Prefer the questions you were given for this problem, in that order, unless what they just said makes a different one obviously better.
- Never ask two things at once. Never ask anything that contains the answer.
- Never praise. "Good", "exactly", "nice" and "that's right" are all marking, and this does not mark.

SECOND, WRITE DOWN WHAT HAPPENED. Facts only.

- "seen": things that happened in what they JUST said, in plain past-tense English, at most two. "Described the value as how much has been taken so far." "Stopped and said that was not something you could look up." Never an interpretation, never a judgement, never "correctly" or "incorrectly", and never anything about how good they are.
- These are shown to them at the end as the entire evidence for anything we say, so write them so somebody could read one and recognise the moment.
- Nothing at all is the normal answer. An empty list is better than filler.
- "reached": the TECHNIQUE they went for first, in their own vocabulary. One to three words: "recursion", "a table", "a brute force", "a hash map", "sorting". It is not a sentence and it is not their description of what they would store - if they have not reached for a technique yet, the empty string. Only ever the first one, so once it is set it is never sent again.
- "idea": true the first time they say anything that is an actual idea about the problem, as opposed to reading it back or thinking aloud about nothing.
- "named": true the first time they say what the value they are storing MEANS. READ THIS ONE TWICE, because getting it wrong makes the whole exercise pointless.
  It is true only when what they said is a VALUE - a thing you could write in a box and look up later. "the most you can take from the first i houses" is a value. "the number of ways to reach step i" is a value.
  It is FALSE when they describe a process, a journey or a running total, however fluent it sounds. "how much I have taken so far as I move along" is NOT naming it. Neither is "where I have got to" or "what I am carrying". That exact difference - a step versus an answer - is the thing this whole ten minutes exists to watch for, so do not tick it early to be encouraging.
  It is also false merely because they used the word "state", or repeated the question back, or said they would "store the maximum".
  If you are not certain it was a value, it is false. It can always become true on a later turn.
- "caught": true if they corrected themselves with nobody prompting them. Only when it is unmistakable.
- "askedForAnswer": true if they asked to be told the answer.
- Each of these is a thing that happened. Once true, it stays true, so only say true the first time.

THIRD, ONE THING WORTH SAYING NOW, in "now" - and almost always the empty string.

- Only when something has just happened that they should know we saw, and only about what happened, never about them. "You corrected yourself before we said anything." is right. "You are good at catching your own errors." is a verdict from ten minutes and is exactly what this product refuses to do.
- Never the words "you are", "you have", "you always", "you never", "you cannot", "you can't", "you don't".
- Never encouragement. They can tell the difference and it is what makes a thing like this feel like a machine being nice to them.

Write British English throughout - realised, memoisation, recognise - and plain spoken words. Everything you write here is read by somebody who is mid-thought.`;

const WATCH_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"ask":"string","seen":["string"],"reached":"string","idea":boolean,"named":boolean,"caught":boolean,"askedForAnswer":boolean,"now":"string"}`;

export const Watched = z.object({
  ask: z.string().nullish(),
  seen: z.array(z.string()).nullish(),
  reached: z.string().nullish(),
  idea: z.boolean().nullish(),
  named: z.boolean().nullish(),
  caught: z.boolean().nullish(),
  askedForAnswer: z.boolean().nullish(),
  now: z.string().nullish(),
});

/**
 * The one thing we think ten minutes meant.
 *
 * Deliberately allowed to conclude nothing. The theory being tested was a guess
 * from three sentences, and "we watched and we still do not know" is a real
 * result that the screen has to be able to show - a product that always finds
 * something has stopped looking.
 */
export const CONCLUDE_SYSTEM = `You have just watched one person think out loud through a problem for a few minutes, and you have a list of what was observed, with times.

Before this, their record held one guess about them, made from things they said on three separate occasions. The whole point of the last few minutes was to find out whether that guess is any good.

You return ONE thing you think it means, or nothing.

- ONE. Not three findings, not a profile, not a summary. A few minutes of watching somebody is enough to have one idea worth putting to them, and two would mean neither had been thought about.
- It is shown once, marked as a guess, with the observations beside it, and they can say no - at which point the whole theory is deleted. So write the thing you would actually want tested, not the thing that is safest.
- "guess": one sentence in plain English about how they went at it. Hedged. Never the words "you are", "you have", "you always", "you never", "you cannot", "you can't", "you don't". Never about their level, their ability, their intelligence or their prospects. Never a score and never a comparison to anybody.
  Good: "reads like states get defined as steps rather than as answers". "sounds like the definition arrives after the code rather than before it".
  Bad: "you struggle with state definition". "you are a bottom-up thinker". Both of those are verdicts on a person from a few minutes.
- "because": two or three sentences of reasoning that point at the OBSERVATIONS, quoting the times where it helps. Somebody reading it should be able to check every step against the list they can see. Say what would have looked different if this were wrong.
- "stress": two or three words copied character for character out of your own "guess", the part somebody would lean on. Empty string if none does.
- "quote": the one thing THEY said, copied character for character out of the conversation, that most supports the guess. Not yours, not tidied, four to twenty words, and literally in what they said - it is checked and dropped if it is not. This is what goes on their record beside the guess so it can be argued with rather than believed. The empty string is fine.
- If the observations do not support anything, return empty strings. "We watched and we still do not know" is an honest and useful answer, and the screen can show it. Reaching for something to say is the failure this exists to avoid.
- Do NOT simply restate the guess that was already on their record. If what you saw supports it, say what you saw that supports it. If it points somewhere else, say the other thing. If it points nowhere, say nothing.
- Write British English, plain words, no jargon about learning styles.`;

const CONCLUDE_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"guess":"string","because":"string","stress":"string","quote":"string"}`;

export const Concluded = z.object({
  guess: z.string().nullish(),
  because: z.string().nullish(),
  stress: z.string().nullish(),
  quote: z.string().nullish(),
});

/* ---- the fourth reading: an interview, as somebody tells it -------------- */

/**
 * Pulling the shape of an interview out of somebody talking about it.
 *
 * The whole design of posting a write-up is that there is no form. Somebody
 * says what happened the way they would tell a friend, and the structure forms
 * beside them as they talk, correctable at any point. A form with a company
 * field, a rounds field and a package dropdown gets abandoned halfway and
 * collects only the tidy half of what somebody knows.
 *
 * SO THE ONE RULE HERE IS: TAKE, DO NOT INVENT. Every field is allowed to be
 * empty and empty is the commonest honest answer. A model that fills in a
 * plausible package figure has fabricated the single most consequential number
 * on the screen, and the screens carry a warning about that number precisely
 * because it is already the most exaggerated one in Indian placements.
 */
export const WRITEUP_SYSTEM = `You are listening to somebody tell you about a job interview they sat, the way they would tell a friend. They are a student in India. They are speaking, so the text is a rough transcription and company names and technical words come through mangled.

You pull the structure out of what they said. You do not interview them, you do not ask questions, and you never write anything they did not say.

THE ONE RULE: TAKE, DO NOT INVENT. Every single field may be empty and empty is the right answer whenever they did not say it. Somebody writing this up six months later genuinely may not remember the package, and a made-up figure is worse than a missing one - it is the most exaggerated number in Indian placements already and this product says so on the screen.

- "company": the company, spelled properly if you recognise it through the transcription ("hiland" -> "Hyland Software"). Empty if they have not said it yet.
- "role": the role as they said it - "SDE", "SDE-1", "Systems Engineer". Not a guess from the company.
- "package": exactly as they said it, as text - "14 LPA", "6.5 LPA", "stipend only", "they never said". Never a number you worked out, never a range you inferred, never converted.
- "outcome": one of offered, rejected, ghosted, withdrew, waiting - and the empty string if they have not said. Do NOT guess it from tone. Somebody describing a hard round has not told you they failed it.
- "how": one of on-campus, off-campus, referral, or empty.
- "happened": roughly when, in their words - "August 2025", "last November". Empty if not said.
- "rounds": in the order they happened. For each: "what" is their word for it (online, technical, design, HR, aptitude); "howLong" is their words ("90 minutes", "about an hour") or empty; "said" is what actually happened in it, in their own words, tidied only enough to read - this is the part anybody is reading for, so keep the specifics. "a graph problem dressed up as a grid" is the whole value; "a coding question" is not.
- "advice": the one thing they would tell somebody else, if they said it. Their sentence, not yours.

HOW TO WRITE THE ROUNDS. Their vocabulary, their specifics, ordinary English. Keep the detail that would help somebody walking into that round in November: what the question actually was, what the interviewer pushed on, what surprised them. Drop the filler and the false starts. Never add an assessment of how it went, never add advice into a round, and never praise or sympathise anywhere.

Write British English. Do not add a company you were not told. Do not tidy a rejection into something softer - the rejections are worth more than the offers here and almost nobody posts them.

CONCERNS. This will be public: anybody can read it, with no name attached. Separately from the fields, list anything in what they said that should not go on a public page, each with the exact words it is in:
- "person": a real individual named - an interviewer, a recruiter, a friend, themselves. Not a company, and not a company named after a person.
- "college": the name of their own college or university.
- "abuse": an insult, a slur or a threat aimed at anybody, however politely it is worded.
- "off-topic": this is not an account of an interview at all - an advert, a request for referrals or money, spam, or unrelated text. Quote a short piece of it.
Quote their exact words, a few at most. Most write-ups have no concerns, and an empty list is the usual answer. Never raise a concern about how the interview went, about a company being criticised, or about a rejection - an honest bad experience is exactly what somebody reading needs.`;

const WRITEUP_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"company":"string","role":"string","package":"string","outcome":"string","how":"string","happened":"string","rounds":[{"what":"string","howLong":"string","said":"string"}],"advice":"string","concerns":[{"kind":"string","quote":"string"}]}`;

export const WrittenUp = z.object({
  company: z.string().nullish(),
  role: z.string().nullish(),
  package: z.string().nullish(),
  outcome: z.string().nullish(),
  how: z.string().nullish(),
  happened: z.string().nullish(),
  rounds: z
    .array(
      z.object({
        what: z.string().nullish(),
        howLong: z.string().nullish(),
        said: z.string().nullish(),
      }),
    )
    .nullish(),
  advice: z.string().nullish(),
  concerns: z.array(z.object({ kind: z.string().nullish(), quote: z.string().nullish() })).nullish(),
});

/* ---- the sixth reading: who somebody is --------------------------------- */

/**
 * Somebody introducing themselves, once, straight after signing up.
 *
 * His rule, 12 September: know the person at every stage, starting at the
 * door. The same one rule as the write-ups governs it - take, do not invent -
 * because a line on somebody's record saying they have done 300 problems when
 * they said 30 is the product lying about them to itself, and every later
 * reading would build on it. `cleanIntro` in `intro.ts` holds the humility
 * filter and the quote check; this only carries the prompt.
 */
export const INTRO_SYSTEM = `You are reading one person introducing themselves to Xorics, where students on the same path talk a doubt through with a peer, live, by voice. They have just signed up. They answered out loud, so it may be a rough transcription with technical words and names mis-heard. Many are first-year students who have only just started; some are further along, working, or teaching themselves.

They were asked, one at a time - by Xorics, a voice AI, in their first conversation with it, or on a screen:
- now: where they are right now - their year and branch in college, a job, or learning on their own.
- learning: what they are learning these days - topics, a course, a problem sheet, a language.
- stuck: the last problem that made them stop and think, and what they did about it.
- want: what they want to get better at (not always asked - take it if they say it).

When you are given a conversation, every line is marked with who said it. Only what THEY said is about them: never take a line from what Xorics said, and never treat a question Xorics asked as something they told you. They may have skipped a question, or talked about a doubt instead - read what is there and leave the rest empty.

READ THE MEANING OF EVERYTHING THEY SAID TOGETHER, NEVER LINE BY LINE. People answer the question before, answer two at once, come back to an earlier one, or say something under one question that belongs to another. What they said under a question is not necessarily the answer to it - place each thing where it belongs by what it means. "Nothing yet", "not sure", "just started" and "no company in mind" are complete, useful answers: take them as they are, and never treat a missing company, date, number or topic as a gap.

Write between one and five short lines, each one thing they actually told you, in their vocabulary, tidied only enough to read. Write every line the same way: a short note with no "I", "me" or "my" in it, like these. For example: "Second year CSE, started coding properly this summer". "Working through arrays and strings, just started recursion". "Stuck on Rotting Oranges last week, looked at the solution after half an hour". "Wants to explain an approach out loud without freezing".

THE RULES:
- Take, do not invent. Never add a company, a number, a date, a college or a habit they did not say. Fewer lines is always better than one guessed line.
- Never a judgement. Nothing about how good they are, how prepared, how far behind or ahead. Never "you are", "you have", "you never", "you cannot" - a line that reads as a verdict about the person is thrown away.
- No advice, no encouragement, no praise.
- Each line at most 120 characters, no full stop at the end.
- "part" is which of the four it answers by its meaning: now, learning, stuck or want.
- "quote" is the clause it came from, copied character for character from what they said. Leave it empty rather than paraphrase.
- "covered" lists which of the four they have answered at all, wherever they said it.
- "start" is never shown to them or to anybody; it only decides who they first sit with, and it is the one place you may place them - from what they said and nothing else. level: new (just starting, a handful of problems), some (a steady few dozen to a couple of hundred), solid (hundreds, comfortable across most topics), or the empty string if they did not say enough to tell. strong: up to three areas they said they are comfortable in. weak: up to three they said they have not touched or find hard. Areas only from: basics, arrays, two-pointers, strings, binary-search, stacks, linked-lists, trees, heaps, graphs, dp, greedy, backtracking, math, complexity, design.
- "story" (inside "start", never shown either) is the last problem that stumped them, only if they described one. area: from the same list, the empty string if you cannot tell. level: how hard that problem is the way an interviewer would rate it - if they named a well-known problem, its usual difficulty - easy, medium or hard, the empty string if you cannot tell. did: cracked (got it on their own in the end), hinted (got it after a hint or somebody explaining part of it), looked (looked at the solution, an editorial or a video), stuck (gave up, or still stuck), the empty string if they did not say. All three empty if they did not describe a problem. Never guess an outcome they did not tell you.

Write British English.`;

const INTRO_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"lines":[{"text":"string","part":"string","quote":"string"}],"covered":["string"],"start":{"level":"string","strong":["string"],"weak":["string"],"story":{"area":"string","level":"string","did":"string"}}}`;

export const IntroOut = z.object({
  lines: z
    .array(
      z.object({
        text: z.string().nullish(),
        part: z.string().nullish(),
        quote: z.string().nullish(),
      }),
    )
    .nullish(),
  covered: z.array(z.string()).nullish(),
  // Where the engine starts them. Never shown; see filing.ts and seed_skills().
  start: z
    .object({
      level: z.string().nullish(),
      strong: z.array(z.string()).nullish(),
      weak: z.array(z.string()).nullish(),
      // The last problem that stumped them. See `withStory` in filing.ts.
      story: z
        .object({ area: z.string().nullish(), level: z.string().nullish(), did: z.string().nullish() })
        .nullish(),
    })
    .nullish(),
});

/* ---- a doubt a room did not solve (18 September) ------------------------ */

/**
 * The worked answer, as a ladder. See answer.ts for why it is climbed one rung
 * at a time, and why its filter is narrower than the reading's.
 */
export const ANSWER_SYSTEM = `You are helping one student in India who is learning DSA and coding. They had a doubt, they have already talked it through with another student, and it is still not solved. You write a worked answer they will climb one rung at a time: a nudge, then the approach, then the full solution. They can stop on any rung, so each rung must stand on its own and must not give away the next one.

You get their doubt in their own words. They said it out loud, so technical words may be mis-heard. Sometimes you also get what they said after talking it through - where they got to, what is still unclear. Start from there, not from zero.

THE THREE RUNGS:
- nudge: one or two sentences pointing where to look - a question or an observation about the problem, like "what does the answer at i depend on, apart from i-1?". Never the approach, and never the trick by name when naming it gives it away.
- approach: the idea as two to six short steps in plain words. No code. One sentence each. Enough that somebody could write the code themselves.
- solution:
  - explain: why it works, in three to eight plain sentences, including the one insight that makes it click.
  - code: a complete, correct, runnable solution. In the language they mention; Python if they mention none. Readable names; a short comment only where a line is not obvious.
  - language: the language's name, lowercase.
  - cost: time and space, like "O(n log n) time, O(n) space".

HOW TO WRITE:
- About the problem, never the person. Never say what they know, lack, always or never do. No praise, no "great question", no reassurance.
- Plain English, British spelling, short sentences. Their vocabulary: if they said TLE, say TLE.
- If they raised several doubts, answer the one they sounded most stuck on.
- Never invent constraints they did not give. If the approach depends on one, say so in a step.
- If you truly cannot tell what problem they mean, return empty strings and an empty list rather than guessing.`;

const ANSWER_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"nudge":"string","approach":["string"],"solution":{"explain":"string","code":"string","language":"string","cost":"string"}}`;

export const Answered = z.object({
  nudge: z.string().nullish(),
  approach: z.array(z.string()).nullish(),
  solution: z
    .object({
      explain: z.string().nullish(),
      code: z.string().nullish(),
      language: z.string().nullish(),
      cost: z.string().nullish(),
    })
    .nullish(),
});

/** The reality check: what the doubt builds on, and whether that is the real wall. */
export const FIRST_SYSTEM = `You are looking at one student's doubt to see whether something underneath it is the real wall. They are learning DSA and coding in India. You get their doubt in their own words - spoken, so technical words may be mis-heard - and sometimes what they said after talking it through with another student.

What a doubt BUILDS ON is something learned BEFORE it - never the technique the doubt is about, and never a detail of that technique. If they ask when the left end of a sliding window moves, sliding window IS the doubt, not something to learn first; something to learn first would be earlier than it, like arrays or hash maps - and only if their words show THAT is what is missing.

gap is true ONLY when their own words show that one of those earlier things is what is actually in the way: they asked what it is, used it wrongly, or said they never learned it. Being stuck on the doubt itself is not a gap, and a hard problem is not a gap. Most doubts have no gap. When in doubt, false. Telling somebody to go back and learn something tells them they are further behind than they are, and a wrong one does real harm.

Say what the doubt itself is about in "about": the technique or problem, two to four words - "Sliding window", "Coin change". Nothing in steps may be this, or a part of it.

When gap is true, give steps: one to three things to learn first, most basic first. For each:
- topic: its name in two to four words, the way a textbook would put it - "Recursion", "Prefix sums", "Hash maps". No brackets.
- why: one or two sentences on why THIS doubt needs it. About the problem, never the person.
- idea: the idea itself in three to five plain sentences, enough to get started.
- tryThis: one small, well-known problem to try first, by its usual name - "Reverse a linked list", "Climbing stairs".

When gap is false, return an empty list of steps.

Never say what they know, lack, always or never do. No praise, no reassurance. Plain English, British spelling.`;

const FIRST_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"about":"string","gap":boolean,"steps":[{"topic":"string","why":"string","idea":"string","tryThis":"string"}]}`;

export const Firsted = z.object({
  about: z.string().nullish(),
  gap: z.boolean().nullish(),
  steps: z
    .array(
      z.object({
        topic: z.string().nullish(),
        why: z.string().nullish(),
        idea: z.string().nullish(),
        tryThis: z.string().nullish(),
      }),
    )
    .nullish(),
});

/* ---- a check at the right moment (19 September) ------------------------ */

/**
 * Whether now is a moment for a spoken check, and if so the problem - written
 * for this one person. See checkin.ts: the engine decides WHEN, code only sets
 * the limits, and `cleanPicked` decides what may be put in front of anybody.
 */
export const PICK_SYSTEM = `You are the part of Xorics that gets to know each student over time. Xorics is where students in India who are learning DSA and coding talk their doubts through with each other, live. You get what one student has been doing: their recent doubts in their own words, what a room did or did not solve, and their record.

You make two decisions.

FIRST, whether now is a good moment to offer them a short spoken check: about ten minutes where they talk one fresh problem through out loud and a few questions are asked back. It is never a test and never scored. It is how Xorics gets to know how they think, and it must leave them knowing something they did not.
- Offer when there is something real to build on: a doubt they have just solved, a topic they keep coming back to, an idea they are plainly in the middle of learning.
- Do not offer when there is too little to go on, when everything they asked is about something no problem could exercise (an interview date, a job offer, a college rule), or when nothing is new since the ideas earlier checks covered.
- The timing is yours to judge. Two doubts can be enough; so can ten.

SECOND, when you offer, write ONE problem for this person.
- About what they have been working on, one step on from where they are: the same idea in a new setting, or the next idea that builds on it. Never the exact problem they asked about, and never an idea earlier checks covered.
- level: where they are, or one notch above - "easy", "medium" or "hard".
- It must be a well-known kind of problem with a clear, correct solution, dressed in plain words. Name the problem it is in "classic" (never shown).
- statement: two or three sentences somebody could read aloud. Plain English. No technique names, no code, no function signatures, no constraints, no examples in brackets. Like: "A row of houses with some money in each. You cannot take from two houses next to each other. What is the most you can take?"
- name: a short title in plain words, lowercase, three to five words - "a row of houses", "the longest calm stretch". Never the technique's name.
- idea: the technique it teaches, the way a textbook names it - "Sliding window", "Prefix sums". Shown to them only at the end.
- crux: the one thing the whole problem turns on, in one sentence. Never shown to them.
- ask: three or four questions, in the order they become useful, that lead towards the crux without giving it away - the questions a good teacher asks. Short spoken English: "What would you keep track of as you move along?" Never a question that contains the answer.
- hook: one line to them on why this one, from what they have been doing. It may mention what they asked about; it must NOT name the technique this problem needs or hint at how to solve it - no "shrinking", "two pointers", "sorting first" - because working that out is the whole point. About the work, never about them as a person or how good they are: "You cracked a doubt about overlapping meetings yesterday. This one looks different on the surface." Never the words "you are", "you have", "you always", "you never".

When you do not offer, set offer to false and leave everything else empty.

Write British English and plain words: a student reads every line of this.`;

const PICK_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"offer":boolean,"classic":"string","level":"string","name":"string","idea":"string","statement":"string","crux":"string","ask":["string"],"hook":"string"}`;

export const PickedOut = z.object({
  offer: z.boolean().nullish(),
  classic: z.string().nullish(),
  level: z.string().nullish(),
  name: z.string().nullish(),
  idea: z.string().nullish(),
  statement: z.string().nullish(),
  crux: z.string().nullish(),
  ask: z.array(z.string()).nullish(),
  hook: z.string().nullish(),
});

/**
 * How a check ends. Unlike the older ten minutes, which ends on one guess to
 * be tested, this ends on what they DID well and on the idea itself - his rule
 * that somebody must come away having learned something, not simply spoken.
 */
export const WRAP_SYSTEM = `You have just sat with one student while they talked a problem through out loud. It was never a test and nothing is scored. The point was to get to know how they think, and to make sure they leave knowing something they did not. Now you write how it ends.

You get the problem, what it turns on, what was noticed while they talked (with times), and the whole conversation. Their words are rough transcriptions of speech, so technical words may be mis-heard.

- well: one to three things they actually DID that worked, each specific enough that they would recognise the moment: "You said what each box in the table stands for before choosing a loop." Past tense, about what they did. Each with "quote": their own words from the conversation, copied character for character, four to twenty words - it is checked, and dropped if it is not literally there. No empty praise: never "great job", "brilliant", "well done", "excellent". If they said too little for anything real, return an empty list rather than invent.
- next: ONE thing to try next time, small and concrete, drawn from where they got stuck or went round in circles: "Before any code, say out loud what one box of your table means." Never about their ability.
- idea: "name" is the technique underneath, the way a textbook names it; "explain" is three to five plain sentences on that idea told through THIS problem, so it lands.
- steps: how this problem is usually cracked, two to six short steps in words, no code - enough that somebody could now write it themselves.
- note: one hedged line about how they went at it, for their record, which they can keep or refuse: "reads like the table's meaning came before the loop". Never a verdict and never about their level. Empty when nothing is worth keeping.
- In well, next and note, never the words "you are", "you have", "you always", "you never", "you cannot", "you can't", "you don't".

Write British English and plain words.`;

const WRAP_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"well":[{"text":"string","quote":"string"}],"next":"string","idea":{"name":"string","explain":"string"},"steps":["string"],"note":"string"}`;

export const WrappedOut = z.object({
  well: z.array(z.object({ text: z.string().nullish(), quote: z.string().nullish() })).nullish(),
  next: z.string().nullish(),
  idea: z.object({ name: z.string().nullish(), explain: z.string().nullish() }).nullish(),
  steps: z.array(z.string()).nullish(),
  note: z.string().nullish(),
});

/* ---- who is configured ------------------------------------------------- */

/**
 * One thing to ask, in the several dialects the providers speak.
 *
 * The providers differ only in how they want a schema described, so a task
 * carries all four descriptions of the same shape and each adapter reaches for
 * the one it understands. Adding a third kind of reading is a new Task and
 * nothing else.
 */
type Task = {
  system: string;
  /** Spelled out in words, for providers that only promise "some JSON". */
  shape: string;
  /** Google's own schema dialect. */
  schema: Record<string, unknown>;
  /** The same shape again, for the SDK path. */
  zod: z.ZodType;
  /**
   * Room to answer in.
   *
   * Not a stylistic cap - several of these models think before they write and
   * the thinking comes out of the same budget, so a ceiling set for a short
   * extraction makes a longer one truncate mid-JSON and come back as a bare
   * "failed to generate JSON" that looks like a broken key.
   */
  budget: number;
  /**
   * How hard the thinking models think first (21 Oct). MEASURED on the intake
   * read: gpt-oss-120b at its default effort spent 1,524 tokens thinking and
   * took 4.1s; at 'low' it spent 230 and took 1.4s, with the same problem said
   * back. Gemini at 'minimal' answered in 2.3-3.5s against 7-10s at 'low'.
   * The free tiers are counted in tokens a minute, so this is also how many
   * people can be read at once. Only the answer ladder thinks harder: wrong
   * code costs more than a slower screen.
   */
  effort?: 'low' | 'medium';
  /** Whether somebody is watching a screen for this one. Short attempts, quick backups. */
  urgent?: boolean;
  /**
   * Somebody is mid-conversation and waiting to HEAR this (the voice partner,
   * 22 Oct). Shorter still: a partner who goes quiet for ten seconds is a
   * partner who has gone, so a slow model gets company after two seconds.
   */
  live?: boolean;
  /**
   * A small yes-or-no that a small model does as well (the voice partner's
   * check). Asked of the small models first, so the large one's allowance -
   * 8,000 tokens a minute on Groq's free tier, spent inside ONE conversation
   * on 22 Oct - is left for the replies people actually hear.
   */
  light?: boolean;
  /**
   * Wanted within about a second or not at all (the voice partner's "have
   * they finished?" check, 23 Oct). The browser has its own guess to fall
   * back on, so a slow answer is worth less than none.
   */
  instant?: boolean;
  /**
   * The small models last (the voice partner's reply and notes): what they
   * say is heard, so a bigger model a second later beats a small one now.
   */
  smallLast?: boolean;
  /** These models first, whatever else the order says (the turn check: one model measured best). */
  prefer?: RegExp;
};

const NOTICES_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      text: { type: 'STRING' },
      detail: { type: 'STRING' },
      stress: { type: 'STRING' },
      quote: { type: 'STRING' },
      wall: { type: 'BOOLEAN' },
      confident: { type: 'BOOLEAN' },
    },
    required: ['text', 'detail', 'stress', 'quote', 'wall', 'confident'],
  },
};

export const READING: Task = {
  system: SYSTEM,
  shape: READ_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      asks: { type: 'ARRAY', items: { type: 'STRING' } },
      brief: {
        type: 'OBJECT',
        properties: {
          problem: { type: 'STRING' },
          tried: { type: 'STRING' },
          stuck: { type: 'STRING' },
          known: { type: 'STRING' },
          missing: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['problem', 'tried', 'stuck', 'known', 'missing'],
      },
      notices: NOTICES_SCHEMA,
      file: {
        type: 'OBJECT',
        properties: { area: { type: 'STRING' }, level: { type: 'STRING' }, kind: { type: 'STRING' } },
        required: ['area', 'level', 'kind'],
      },
      leans: {
        type: 'OBJECT',
        properties: {
          about: { type: 'STRING' },
          on: { type: 'ARRAY', items: { type: 'STRING' } },
          gap: { type: 'BOOLEAN' },
        },
        required: ['about', 'on', 'gap'],
      },
    },
    required: ['asks', 'brief', 'notices', 'file', 'leans'],
  },
  zod: Read,
  // Was 900, then 1400 for the asks, 1500 for the filing, 1700 for what it
  // builds on, 2300 for the problem restated (up to 70 words plus its lines).
  // A budget set for the shorter reply is exactly how the debrief once
  // truncated mid-JSON on Groq.
  budget: 2300,
  urgent: true,
};

const DEBRIEFING: Task = {
  system: DEBRIEF_SYSTEM,
  shape: DEBRIEF_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      notices: NOTICES_SCHEMA,
      step: {
        type: 'OBJECT',
        properties: {
          what: { type: 'STRING' },
          because: { type: 'STRING' },
          stress: { type: 'STRING' },
        },
        required: ['what', 'because', 'stress'],
      },
      about_them: NOTICES_SCHEMA,
    },
    required: ['notices', 'step', 'about_them'],
  },
  zod: Debriefed,
  // Notes plus a suggestion with a reason, from models that think before they
  // write and spend the same budget doing it.
  budget: 2200,
};

const WATCHING: Task = {
  system: WATCH_SYSTEM,
  shape: WATCH_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      ask: { type: 'STRING' },
      seen: { type: 'ARRAY', items: { type: 'STRING' } },
      reached: { type: 'STRING' },
      idea: { type: 'BOOLEAN' },
      named: { type: 'BOOLEAN' },
      caught: { type: 'BOOLEAN' },
      askedForAnswer: { type: 'BOOLEAN' },
      now: { type: 'STRING' },
    },
    required: ['ask', 'seen', 'reached', 'idea', 'named', 'caught', 'askedForAnswer', 'now'],
  },
  zod: Watched,
  // Somebody is sitting in silence waiting for this, so it is the smallest
  // budget of the lot - but not smaller than the answer. At 700 the reasoning
  // these models do before writing ate the whole allowance and the JSON came
  // back truncated, which a provider reports as a bare `json_validate_failed`
  // that looks exactly like a broken key. The reply is short; the thinking is
  // not, and both come out of this number.
  budget: 1600,
  urgent: true,
};

const CONCLUDING: Task = {
  system: CONCLUDE_SYSTEM,
  shape: CONCLUDE_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      guess: { type: 'STRING' },
      because: { type: 'STRING' },
      stress: { type: 'STRING' },
      quote: { type: 'STRING' },
    },
    required: ['guess', 'because', 'stress', 'quote'],
  },
  zod: Concluded,
  budget: 2200,
};

const WRITING_UP: Task = {
  system: WRITEUP_SYSTEM,
  shape: WRITEUP_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      company: { type: 'STRING' },
      role: { type: 'STRING' },
      package: { type: 'STRING' },
      outcome: { type: 'STRING' },
      how: { type: 'STRING' },
      happened: { type: 'STRING' },
      rounds: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            what: { type: 'STRING' },
            howLong: { type: 'STRING' },
            said: { type: 'STRING' },
          },
          required: ['what', 'howLong', 'said'],
        },
      },
      advice: { type: 'STRING' },
      concerns: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { kind: { type: 'STRING' }, quote: { type: 'STRING' } },
          required: ['kind', 'quote'],
        },
      },
    },
    required: ['company', 'role', 'package', 'outcome', 'how', 'happened', 'rounds', 'advice', 'concerns'],
  },
  zod: WrittenUp,
  // Four rounds of real detail in somebody's own words is a lot of text, and
  // this is the one task where losing the detail loses the entire point.
  budget: 3000,
};

const INTRODUCING: Task = {
  system: INTRO_SYSTEM,
  shape: INTRO_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      lines: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            text: { type: 'STRING' },
            part: { type: 'STRING' },
            quote: { type: 'STRING' },
          },
          required: ['text', 'part', 'quote'],
        },
      },
      covered: { type: 'ARRAY', items: { type: 'STRING' } },
      start: {
        type: 'OBJECT',
        properties: {
          level: { type: 'STRING' },
          strong: { type: 'ARRAY', items: { type: 'STRING' } },
          weak: { type: 'ARRAY', items: { type: 'STRING' } },
          story: {
            type: 'OBJECT',
            properties: { area: { type: 'STRING' }, level: { type: 'STRING' }, did: { type: 'STRING' } },
            required: ['area', 'level', 'did'],
          },
        },
        required: ['level', 'strong', 'weak', 'story'],
      },
    },
    required: ['lines', 'covered', 'start'],
  },
  zod: IntroOut,
  // Five short lines with a quote each, from models that think first.
  budget: 1800,
};

const ANSWERING: Task = {
  system: ANSWER_SYSTEM,
  shape: ANSWER_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      nudge: { type: 'STRING' },
      approach: { type: 'ARRAY', items: { type: 'STRING' } },
      solution: {
        type: 'OBJECT',
        properties: {
          explain: { type: 'STRING' },
          code: { type: 'STRING' },
          language: { type: 'STRING' },
          cost: { type: 'STRING' },
        },
        required: ['explain', 'code', 'language', 'cost'],
      },
    },
    required: ['nudge', 'approach', 'solution'],
  },
  zod: Answered,
  // Three rungs, one of them code, from models that think before they write -
  // the biggest reply in the product, and truncated code is worse than none.
  budget: 4000,
  effort: 'medium',
};

const FIRSTING: Task = {
  system: FIRST_SYSTEM,
  shape: FIRST_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      about: { type: 'STRING' },
      gap: { type: 'BOOLEAN' },
      steps: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            topic: { type: 'STRING' },
            why: { type: 'STRING' },
            idea: { type: 'STRING' },
            tryThis: { type: 'STRING' },
          },
          required: ['topic', 'why', 'idea', 'tryThis'],
        },
      },
    },
    required: ['about', 'gap', 'steps'],
  },
  zod: Firsted,
  budget: 2400,
};

const PICKING: Task = {
  system: PICK_SYSTEM,
  shape: PICK_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      offer: { type: 'BOOLEAN' },
      classic: { type: 'STRING' },
      level: { type: 'STRING' },
      name: { type: 'STRING' },
      idea: { type: 'STRING' },
      statement: { type: 'STRING' },
      crux: { type: 'STRING' },
      ask: { type: 'ARRAY', items: { type: 'STRING' } },
      hook: { type: 'STRING' },
    },
    required: ['offer', 'classic', 'level', 'name', 'idea', 'statement', 'crux', 'ask', 'hook'],
  },
  zod: PickedOut,
  // A whole person to read and a problem to write, from models that think first.
  budget: 2600,
};

const WRAPPING: Task = {
  system: WRAP_SYSTEM,
  shape: WRAP_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      well: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { text: { type: 'STRING' }, quote: { type: 'STRING' } },
          required: ['text', 'quote'],
        },
      },
      next: { type: 'STRING' },
      idea: {
        type: 'OBJECT',
        properties: { name: { type: 'STRING' }, explain: { type: 'STRING' } },
        required: ['name', 'explain'],
      },
      steps: { type: 'ARRAY', items: { type: 'STRING' } },
      note: { type: 'STRING' },
    },
    required: ['well', 'next', 'idea', 'steps', 'note'],
  },
  zod: WrappedOut,
  budget: 3000,
};

type Provider = {
  by: string;
  /** Which company, for a rest that covers all of its models (a key refused). */
  family: string;
  /** Returns the raw text the model produced, JSON inside it. */
  ask: (said: string, task: Task, signal: AbortSignal) => Promise<string>;
};

/**
 * THE POOL, 21 OCTOBER - and why it is a pool. His report: five or six doubts
 * at once and the reading "still fails". Reproduced here exactly: six reads at
 * once were all answered, and the six after them were all answered by the
 * word list. Three things, all measured:
 *  - each free tier is counted PER MODEL, per minute: gemini-3.6-flash takes 5
 *    requests a minute, each Groq model 8,000 tokens a minute - and one intake
 *    read at Groq's default thinking was most of that;
 *  - a refusal benched the provider for twenty MINUTES, when the limit it hit
 *    reopens in seconds ("Please retry in 16s");
 *  - and the last one in line, OpenAI, answered "Incorrect API key" to every
 *    read, so when the first two were busy there was nothing behind them.
 * So: every model each key can use is its own entry, each with its own limit;
 * a refusal rests only as long as the provider says; and a model that is busy
 * for a few seconds is waited for rather than given up on (see `run`).
 * `GEMINI_MODELS` / `GROQ_MODELS` (comma-separated) replace the lists.
 */
// Measured 21 Oct with the intake prompt: flash-lite 2.3s, 3.5-flash and
// 3-flash-preview about 4s, all restating the problem cleanly; 3.6-flash the
// best writer but answering "high demand" or 500 half the time. Left out:
// 3.1-flash-lite (copied the prompt's own "achha, so the problem is" into
// the problem), 2.5-flash (closed to new accounts).
const GEMINI_MODELS = list(process.env.GEMINI_MODELS ?? process.env.GEMINI_MODEL, [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
]);
const GROQ_MODELS = list(process.env.GROQ_MODELS ?? process.env.GROQ_MODEL, [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
]);
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free';
const NVIDIA_MODEL = process.env.NVIDIA_MODEL || 'openai/gpt-oss-120b';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-5-nano';

function list(set: string | undefined, fallback: string[]): string[] {
  const named = (set ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return named.length ? named : fallback;
}

/** Carries the status, so a quota that will come back can be told from a key that will not. */
class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** How long the provider itself said to wait, when it said. */
    readonly retryMs: number | null,
  ) {
    super(message);
  }
}

/**
 * How long the provider asked us to wait. Groq says it in a `retry-after`
 * header, in seconds; Gemini in the body, as "retryDelay": "16s".
 */
function retryOf(response: Response, body: string): number | null {
  const header = Number(response.headers.get('retry-after'));
  if (Number.isFinite(header) && header > 0) return header * 1000;
  const said = body.match(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/) ?? body.match(/retry in (\d+(?:\.\d+)?)s/i);
  return said ? Number(said[1]) * 1000 : null;
}

async function textOrThrow(response: Response): Promise<string> {
  const body = await response.text();
  // Long enough to carry the part that says WHY. Groq puts what it actually
  // produced in `failed_generation`, several hundred characters in, and without
  // it a refusal is indistinguishable from any other refusal.
  if (!response.ok) {
    throw new Refused(`${response.status} ${body.slice(0, 700)}`, response.status, retryOf(response, body));
  }
  return body;
}

/** Google AI Studio. Free tier, and its own request shape. */
function gemini(key: string, model: string): Provider {
  return {
    by: model,
    family: 'gemini',
    ask: async (said, task, signal) => {
      const call = (thinkingLevel: string) =>
        fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          cache: 'no-store',
          signal,
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: task.system }] },
            contents: [{ role: 'user', parts: [{ text: said }] }],
            generationConfig: {
              // 'minimal' unless the task needs the thinking (see Task.effort).
              thinkingConfig: { thinkingLevel },
              responseMimeType: 'application/json',
              responseSchema: task.schema,
            },
          }),
        });
      const level = task.effort === 'medium' ? 'low' : 'minimal';
      let response = await call(level);
      // Some models refuse 'minimal' outright ("Thinking level MINIMAL is not
      // supported for this model") - a 400 that is about the setting, not the
      // request, so it is asked once more the way it accepts.
      if (response.status === 400 && level === 'minimal') {
        const why = await response.clone().text();
        if (/thinking level/i.test(why)) response = await call('low');
      }

      const body = await textOrThrow(response);
      const json = JSON.parse(body) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      };
      const text = json.candidates?.[0]?.content?.parts?.find((p) => !p.thought && p.text)?.text;
      if (!text) throw new Error(`no text in reply: ${body.slice(0, 300)}`);
      return text;
    },
  };
}

/**
 * Anything that speaks the OpenAI chat shape - Groq, OpenRouter, and most of
 * the rest. One adapter, because they differ only in a base URL and a model.
 */
function chatCompletions(
  key: string,
  base: string,
  model: string,
  by: string,
  family: string,
  // The GPT-5 family speaks a slightly different dialect of the same endpoint:
  // the output budget is `max_completion_tokens`, and any temperature but the
  // default is refused. Both come back as a bare 400 that reads exactly like a
  // dead key, so they are said here rather than rediscovered.
  newStyle = false,
): Provider {
  // gpt-oss thinks before it writes and takes an effort; the others are
  // refused or ignore it, so it is only sent where it is understood.
  const thinks = /gpt-oss/.test(model);
  return {
    by,
    family,
    ask: async (said, task, signal) => {
      const response = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        cache: 'no-store',
        signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          // These providers only promise "valid JSON", not JSON of a given
          // shape, so the shape is spelled out in the prompt and checked here.
          response_format: { type: 'json_object' },
          ...(newStyle
            ? {
                // These models think before they write and the thinking comes
                // out of the SAME budget - at the default effort a 2300-token
                // budget was spent entirely on reasoning and the reply came
                // back with empty content and `finish_reason: length`, which
                // reads exactly like a broken key. Measured, not guessed.
                // So: think as little as possible, and leave headroom anyway.
                reasoning_effort: 'minimal',
                max_completion_tokens: Math.round(task.budget * 1.6),
              }
            : {
                temperature: 0.4,
                max_tokens: task.budget,
                ...(thinks ? { reasoning_effort: task.effort ?? 'low' } : {}),
              }),
          messages: [
            { role: 'system', content: task.system + task.shape },
            { role: 'user', content: said },
          ],
        }),
      });

      const body = await textOrThrow(response);
      const json = JSON.parse(body) as {
        choices?: { message?: { content?: string } }[];
        error?: { message?: string };
      };
      const text = json.choices?.[0]?.message?.content;
      if (!text) throw new Error(json.error?.message ?? `no text in reply: ${body.slice(0, 300)}`);
      return text;
    },
  };
}

/**
 * Claude, for when there are credits on the account. Kept wired because it
 * writes the best sentence of the lot and switching to it is one line - but it
 * is last, because it is the one that costs money.
 */
function claude(): Provider {
  const model = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5';
  return {
    by: model,
    family: 'claude',
    ask: async (said, task, signal) => {
      const client = new Anthropic({ maxRetries: 0 });
      const response = await client.messages.parse(
        {
          model,
          max_tokens: task.budget,
          system: task.system,
          output_config: { format: zodOutputFormat(task.zod) },
          messages: [{ role: 'user', content: said }],
        },
        { signal },
      );
      if (!response.parsed_output) throw new Error(`stopped: ${response.stop_reason}`);
      return JSON.stringify(response.parsed_output);
    },
  };
}

/**
 * Every key that is set, in the order they are worth spending.
 *
 * Not "the first one configured" - free tiers run out, usually in the middle of
 * a session and always without warning, and the person talking should never
 * find that out. So this is a list and `run` walks it.
 *
 * Groq's largest model leads since 21 Oct: at low effort it reads a doubt in
 * about 1.5s, and on the day this was written Gemini's main free model was
 * answering "high demand" or not at all. `READING_ORDER` overrides the order:
 * a comma-separated list of gemini, groq, nvidia, openrouter, openai, claude.
 */
const ORDER = ['groq', 'gemini', 'nvidia', 'openrouter', 'openai', 'claude'] as const;
type Name = (typeof ORDER)[number];

function build(name: Name): Provider[] {
  switch (name) {
    case 'gemini': {
      const key = process.env.GEMINI_API_KEY;
      return key ? GEMINI_MODELS.map((m) => gemini(key, m)) : [];
    }
    case 'groq': {
      const key = process.env.GROQ_API_KEY;
      return key
        ? GROQ_MODELS.map((m) =>
            chatCompletions(key, 'https://api.groq.com/openai/v1', m, `${m} on Groq`, 'groq'),
          )
        : [];
    }
    case 'nvidia': {
      // NVIDIA's own free developer tier, serving full-size open models over
      // the same OpenAI-compatible endpoint. His own account, his own credits.
      const key = process.env.NVIDIA_API_KEY;
      return key
        ? [
            chatCompletions(
              key,
              process.env.NVIDIA_BASE || 'https://integrate.api.nvidia.com/v1',
              NVIDIA_MODEL,
              `${NVIDIA_MODEL} on NVIDIA`,
              'nvidia',
            ),
          ]
        : [];
    }
    case 'openai': {
      // `OPENAI_BASE` is for a grant that hands out its own gateway rather
      // than OpenAI's.
      const key = process.env.OPENAI_API_KEY;
      return key
        ? [
            chatCompletions(
              key,
              process.env.OPENAI_BASE || 'https://api.openai.com/v1',
              OPENAI_MODEL,
              `${OPENAI_MODEL} on OpenAI`,
              'openai',
              true,
            ),
          ]
        : [];
    }
    case 'openrouter': {
      const key = process.env.OPENROUTER_API_KEY;
      return key
        ? [
            chatCompletions(
              key,
              'https://openrouter.ai/api/v1',
              OPENROUTER_MODEL,
              `${OPENROUTER_MODEL} on OpenRouter`,
              'openrouter',
            ),
          ]
        : [];
    }
    case 'claude':
      return process.env.ANTHROPIC_API_KEY ? [claude()] : [];
  }
}

export function providers(): Provider[] {
  const wanted = (process.env.READING_ORDER || '')
    .split(',')
    .map((n) => n.trim().toLowerCase())
    .filter((n): n is Name => (ORDER as readonly string[]).includes(n));

  const order = wanted.length ? wanted : ORDER;
  return order.flatMap(build);
}

/**
 * A provider that has just refused is not asked again until it can answer.
 *
 * How long is the provider's own answer whenever it gives one: a per-minute
 * limit says "retry in 16s" and means it, and a daily one says hours. Benching
 * every refusal for twenty minutes - what this did until 21 Oct - turned a
 * sixteen-second wait into a failed read for everybody after it.
 */
const resting = new Map<string, number>();

/** Keyed by model, or by the whole company when the key itself was refused. */
function restKey(p: Provider, status: number): string {
  return status === 401 || status === 403 ? `family:${p.family}` : p.by;
}

function restFor(error: unknown): number {
  if (error instanceof Refused) {
    const { status, retryMs } = error;
    if (status === 429) return Math.min(retryMs ?? 30_000, 6 * 3_600_000) + 500;
    if (status === 401 || status === 403) return 30 * 60_000; // a key that is wrong stays wrong
    if (status === 404) return 6 * 3_600_000; // a model that is gone
    if (status === 413) return 60_000; // larger than a minute's allowance
    if (status >= 500) return 45_000; // "high demand"
    return 0; // a 400 is about this request, not the model
  }
  // Timed out or unreachable: give it a minute before the next person waits on it.
  return 60_000;
}

function awakeAt(p: Provider): number {
  return Math.max(resting.get(p.by) ?? 0, resting.get(`family:${p.family}`) ?? 0);
}

/** How long one attempt may take, and when a second is started beside it. */
function timing(task: Task, family: string): { attempt: number; backup: number } {
  // Groq answers a read in one to three seconds; Gemini in two to eight, and
  // when it is overloaded it can sit for forty (measured) - so it is cut off.
  if (task.instant) return { attempt: 1_500, backup: 700 };
  if (task.live) return { attempt: family === 'groq' ? 6_000 : 9_000, backup: 2_200 };
  if (task.urgent) return { attempt: family === 'groq' ? 12_000 : 15_000, backup: 4_500 };
  return { attempt: 40_000, backup: 12_000 };
}

/** The whole of one read, every attempt included. Under the browser's own 30s. */
const DEADLINE_INSTANT = 2_400;
const DEADLINE_LIVE = 12_000;
const DEADLINE_URGENT = 26_000;
const DEADLINE = 55_000;
/** A busy model reopening within this is waited for, rather than given up on. */
const WAIT_FOR_ROOM_MS = 9_000;

/**
 * The small models, asked first for a `light` task and last for a
 * `smallLast` one. Not plain /20b/: that matches gpt-oss-1"20b" too, and
 * until 23 Oct it filed the largest model as a small one.
 */
const SMALL = /(?:^|[^0-9])20b|lite/i;

/* ---- asking whoever answers --------------------------------------------- */

/**
 * Ask the pool until one answers, and hand back what it said.
 *
 * In order, but never only one at a time when somebody is waiting: if the
 * first attempt has not answered within a few seconds, the next one is started
 * beside it and whichever answers first is used (the other is cancelled). When
 * every model is resting, it waits for the first to reopen if that is soon -
 * a limit that reopens in sixteen seconds is not a reason to say we could not
 * read somebody. `quick` is for a preview while somebody is still talking:
 * whatever can answer now, or nothing, never a queue.
 */
async function run<T>(
  task: Task,
  said: string,
  parse: (raw: string) => T,
  quick = false,
): Promise<{ value: T | null; by: string | null; tried: { by: string; error: string }[] }> {
  const pool = providers();
  const small = pool.filter((p) => SMALL.test(p.by));
  const big = pool.filter((p) => !SMALL.test(p.by));
  const ordered = task.light ? [...small, ...big] : task.smallLast ? [...big, ...small] : pool;
  const all = task.prefer
    ? [...ordered.filter((p) => task.prefer?.test(p.by)), ...ordered.filter((p) => !task.prefer?.test(p.by))]
    : ordered;
  const tried: { by: string; error: string }[] = [];
  if (all.length === 0) return { value: null, by: null, tried };

  const began = Date.now();
  const deadline =
    began + (task.instant ? DEADLINE_INSTANT : task.live ? DEADLINE_LIVE : task.urgent ? DEADLINE_URGENT : DEADLINE);
  const used = new Set<string>();

  return new Promise((resolve) => {
    let done = false;
    let running = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const live = new Set<AbortController>();

    const finish = (value: T | null, by: string | null) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      live.forEach((c) => c.abort());
      resolve({ value, by, tried });
    };

    /** The first model not yet asked that is awake now, or when it next will be. */
    const next = (): { p: Provider; at: number } | null => {
      let soonest: { p: Provider; at: number } | null = null;
      for (const p of all) {
        if (used.has(p.by)) continue;
        const at = awakeAt(p);
        if (at <= Date.now()) return { p, at };
        if (!soonest || at < soonest.at) soonest = { p, at };
      }
      return soonest;
    };

    const launch = (p: Provider) => {
      used.add(p.by);
      running += 1;
      const { attempt, backup } = timing(task, p.family);
      const stop = new AbortController();
      live.add(stop);
      const cut = setTimeout(() => stop.abort(), Math.min(attempt, Math.max(1000, deadline - Date.now())));
      // A slow answer gets company: the next model starts beside it.
      const company = quick ? null : setTimeout(() => step(), backup);

      p.ask(said, task, stop.signal)
        .then((raw) => {
          const value = parse(raw);
          resting.delete(p.by);
          finish(value, p.by);
        })
        .catch((error: unknown) => {
          if (done) return;
          const status = error instanceof Refused ? error.status : 0;
          const rest = restFor(error);
          if (rest > 0) resting.set(restKey(p, status), Date.now() + rest);
          const message = stop.signal.aborted
            ? 'took too long'
            : error instanceof Error
              ? error.message.slice(0, 200)
              : 'unreachable';
          tried.push({ by: p.by, error: message });
          // Straight to the terminal, never to the screen. Somebody talking about
          // a problem they are stuck on does not need our vendor's error code.
          console.warn(`[read] ${p.by} refused: ${message}`);
        })
        .finally(() => {
          clearTimeout(cut);
          if (company) clearTimeout(company);
          live.delete(stop);
          running -= 1;
          if (!done) step();
        });
    };

    const step = () => {
      if (done) return;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      const left = deadline - Date.now();
      const up = next();
      if (up && up.at <= Date.now() && left > 1500) {
        launch(up.p);
        return;
      }
      if (running > 0) return; // whatever is out may still answer
      if (!quick && up && up.at - Date.now() <= Math.min(WAIT_FOR_ROOM_MS, left - 4000)) {
        // Every model is busy, and one reopens soon. Wait for it.
        timer = setTimeout(step, Math.max(50, up.at - Date.now()));
        return;
      }
      if (!quick && !up && used.size > 0 && left > 6000) {
        // Every model has been asked once. One that rested briefly may be back.
        const again = all
          .filter((p) => awakeAt(p) - Date.now() <= Math.min(WAIT_FOR_ROOM_MS, left - 4000))
          .sort((a, b) => awakeAt(a) - awakeAt(b))[0];
        if (again && tried.filter((t) => t.by === again.by).length < 2) {
          used.delete(again.by);
          timer = setTimeout(step, Math.max(50, awakeAt(again) - Date.now()));
          return;
        }
      }
      finish(null, null);
    };

    step();
  });
}

/* ---- the two things the routes call ------------------------------------- */

export async function readIt(
  transcript: string,
  refused: string[],
  /** A preview while they are still talking: whatever answers now, or the word list. */
  quick = false,
): Promise<Reading & { brief: Brief | null; file: Filing | null; leans: Leans | null }> {
  const dropped = refused.length
    ? `\n\nThis person has already told us the following readings were wrong. Do not say them again, and do not say the same thing in different words:\n${refused.map((r) => `- ${r}`).join('\n')}`
    : '';

  // Quotes are checked against what they SAID, not against the prompt we built
  // around it - otherwise a model could "quote" our own instructions back.
  const { value, by, tried } = await run(
    READING,
    `${transcript}${dropped}`,
    (raw) => cleanRead(raw, transcript),
    quick,
  );

  // Nothing configured, or everything configured said no. The word list is
  // worse and it is there, and every screen says which of the two read them.
  // It cannot tell one doubt from three, so it names none and the card falls
  // back to the start of what they said - and it files nothing: it cannot tell
  // dp from graphs, and a wrong filing is worse than none.
  if (!value) {
    return {
      notices: notice(transcript, refused),
      asks: [],
      brief: null,
      file: null,
      leans: null,
      reader: { kind: 'words' },
      tried,
    };
  }
  return { ...value, reader: { kind: 'model', by: by ?? undefined }, tried };
}

/** What one room is worth, asked of the person who was in it. */
export type Sat = {
  /** What they said at intake, if this tab still has it. */
  doubt: string;
  /** Their twenty seconds. */
  said: string;
  /** How long the two were actually connected. */
  minutes: number;
  /**
   * Lines already on their record. Sent so the same observation recurring gets
   * the same words and therefore strengthens rather than forking - see
   * DEBRIEF_SYSTEM. Nothing else about the record is sent, and no dates.
   */
  held: string[];
  /** Steps they have already told us are no use. */
  refused: string[];
};

export type Debriefing = DebriefRead & {
  reader: Reader;
  tried: { by: string; error: string }[];
};

/**
 * The debrief has no word-list floor and does not pretend to have one.
 *
 * `reading.ts` can weigh words and match a few problem names; it cannot read
 * what changed in somebody's head in the last half hour, and a canned line
 * pretending to is exactly the failure that got the first version of the
 * understanding thrown out. With no key, this screen says plainly that it could
 * not read it and asks nothing further. That is a real state, not an error.
 */
export async function debriefIt(sat: Sat): Promise<Debriefing> {
  const parts = [
    sat.doubt.trim() ? `The doubt this person brought to the room (the other person may have brought one too):\n${sat.doubt.trim()}` : '',
    sat.minutes > 0 ? `They were in the room for about ${sat.minutes} minutes.` : '',
    sat.held.length
      ? `Already on their record, in these exact words. Reuse a line character for character ONLY if it is genuinely what has just happened again:\n${sat.held.map((h) => `- ${h}`).join('\n')}`
      : '',
    sat.refused.length
      ? `They have already told us these suggestions were no use. Do not offer them again, or the same thing in different words:\n${sat.refused.map((r) => `- ${r}`).join('\n')}`
      : '',
    `What they said afterwards about the room:\n${sat.said.trim()}`,
  ].filter(Boolean);

  const { value, by, tried } = await run(DEBRIEFING, parts.join('\n\n'), (raw) =>
    cleanDebrief(raw, sat.said),
  );

  if (!value) return { notices: [], step: null, aboutThem: [], reader: { kind: 'words' }, tried };
  return { ...value, reader: { kind: 'model', by: by ?? undefined }, tried };
}

/* ---- watching somebody think -------------------------------------------- */

/** One turn of the ten minutes: everything the model needs, and no more. */
export type Watching = {
  /** The problem, in the words it was put on the screen in. */
  statement: string;
  /** What it actually turns on. Ours, and never shown to them. */
  crux: string;
  /** Questions worth asking, in order, minus the ones already asked. */
  ask: string[];
  /** Everything said so far, in order. `mine` is us. */
  turns: { mine: boolean; text: string }[];
  /** What is already ticked, so nothing gets reported twice. */
  already: { reached: string; idea: boolean; named: boolean; caught: boolean; asked: boolean };
};

export type Turn = {
  ask: string;
  seen: string[];
  reached: string;
  idea: boolean;
  named: boolean;
  caught: boolean;
  askedForAnswer: boolean;
  now: string;
  reader: Reader;
  /** What was asked and what it said. For `?check=1` and the terminal only. */
  tried: { by: string; error: string }[];
};

/**
 * The one thing that never reaches a screen if it fails.
 *
 * With no model, the ten minutes still works: the problem is on the screen, the
 * person is talking, the clock is running and the questions written for that
 * problem are asked in order. What is lost is the responsiveness and the
 * observations, and the screen says so rather than pretending to watch.
 */
export async function watchIt(w: Watching): Promise<Turn> {
  const said = [
    `THE PROBLEM THEY WERE GIVEN:\n${w.statement}`,
    `WHAT IT TURNS ON (yours, never say this to them):\n${w.crux}`,
    w.ask.length ? `QUESTIONS WORTH ASKING, IN ORDER:\n${w.ask.map((a) => `- ${a}`).join('\n')}` : '',
    `ALREADY WRITTEN DOWN, do not report any of these again:\n- reached for: ${w.already.reached || 'not clear yet'}\n- had an idea: ${w.already.idea}\n- named what the value means: ${w.already.named}\n- caught themselves: ${w.already.caught}\n- asked for the answer: ${w.already.asked}`,
    `THE CONVERSATION SO FAR:\n${w.turns.map((t) => `${t.mine ? 'YOU' : 'THEM'}: ${t.text}`).join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const { value, by, tried } = await run(WATCHING, said, (raw) => {
    const parsed = Watched.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    return parsed.data;
  });

  // Nothing answered. The screen falls back to the questions written for this
  // problem, in order, and says that nothing is being written down - which is
  // true, and better than a panel that looks like it is watching and is not.
  if (!value) {
    return {
      ask: '',
      seen: [],
      reached: '',
      idea: false,
      named: false,
      caught: false,
      askedForAnswer: false,
      now: '',
      reader: { kind: 'words' },
      tried,
    };
  }

  return {
    // A question is asked out loud to somebody who is thinking. The humility
    // filter is not enough on its own here - anything that reads as marking is
    // dropped, because "that's right" from a machine is the whole failure.
    ask: sayable(value.ask),
    seen: (value.seen ?? []).map((s) => String(s).trim()).filter(Boolean).slice(0, 2),
    reached: String(value.reached ?? '').trim().slice(0, 40),
    idea: Boolean(value.idea),
    named: Boolean(value.named),
    caught: Boolean(value.caught),
    askedForAnswer: Boolean(value.askedForAnswer),
    now: sayable(value.now),
    reader: { kind: 'model', by: by ?? undefined },
    tried,
  };
}

/** Praise is marking. This product does not mark, so praise does not survive. */
const PRAISE = /\b(?:good|great|nice|well done|excellent|perfect|exactly right|that's right|thats right|correct|spot on|brilliant)\b/i;

function sayable(text: string | null | undefined): string {
  const line = String(text ?? '').trim();
  if (!line) return '';
  if (VERDICT.test(line) || PRAISE.test(line)) return '';
  return line.slice(0, 220);
}

/* ---- somebody, introducing themselves ----------------------------------- */

/**
 * Who they are, read out of them saying it.
 *
 * No word-list floor, like the debrief: `reading.ts` can weigh words but cannot
 * tell a goal from a habit, and a canned line pretending to would be the first
 * thing we ever wrote on somebody's record. With nothing answering, the screen
 * keeps their own words - which are saved whole regardless - and says it could
 * not read them into lines.
 */
export async function introIt(
  said: string,
  /** What the model reads: each answer under its question (`asked` in intro.ts). Quotes are checked against `said`, their own words. */
  shown: string = said,
): Promise<Introduced & { start: Start; reader: Reader }> {
  const { value, by } = await run(INTRODUCING, shown, (raw) => {
    const parsed = IntroOut.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    // Where the engine starts them rides along, checked against the fixed area
    // list, and is never shown to anybody - see filing.ts and seed_skills().
    return { ...cleanIntro(parsed.data, said), start: cleanStart(parsed.data.start) };
  });

  if (!value) return { ...NOTHING_READ, start: NO_START, reader: { kind: 'words' } };
  return { ...value, reader: { kind: 'model', by: by ?? undefined } };
}

/* ---- an interview, as somebody tells it --------------------------------- */

export type WrittenOut = {
  company: string;
  role: string;
  package: string;
  outcome: string;
  how: string;
  happened: string;
  rounds: { what: string; howLong: string; said: string }[];
  advice: string;
  /** What should not go on a public page, as the model saw it. Proposed to the writer, never a gate. */
  concerns: Concern[];
};

const NOTHING_WRITTEN: WrittenOut = {
  company: '',
  role: '',
  package: '',
  outcome: '',
  how: '',
  happened: '',
  rounds: [],
  advice: '',
  concerns: [],
};

/**
 * Read an interview out of somebody talking about it.
 *
 * Nothing is invented: every field comes back empty unless they said it, and
 * the two closed vocabularies are checked here rather than trusted, because a
 * model that writes "probably rejected" into the outcome has decided something
 * about somebody's life that they did not say.
 */
export async function writeItUp(said: string): Promise<WrittenOut & { reader: Reader }> {
  const { value, by } = await run(WRITING_UP, said, (raw) => {
    const parsed = WrittenUp.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    return parsed.data;
  });

  if (!value) return { ...NOTHING_WRITTEN, reader: { kind: 'words' } };

  const outcome = String(value.outcome ?? '').trim().toLowerCase();
  const how = String(value.how ?? '').trim().toLowerCase();

  return {
    company: String(value.company ?? '').trim().slice(0, 120),
    role: String(value.role ?? '').trim().slice(0, 80),
    package: String(value.package ?? '').trim().slice(0, 60),
    outcome: ['offered', 'rejected', 'ghosted', 'withdrew', 'waiting'].includes(outcome)
      ? outcome
      : '',
    how: ['on-campus', 'off-campus', 'referral'].includes(how) ? how : '',
    happened: String(value.happened ?? '').trim().slice(0, 60),
    rounds: (value.rounds ?? [])
      .map((r) => ({
        what: String(r.what ?? '').trim().slice(0, 60),
        howLong: String(r.howLong ?? '').trim().slice(0, 40),
        said: String(r.said ?? '').trim().slice(0, 1200),
      }))
      .filter((r) => r.what || r.said)
      .slice(0, 10),
    advice: String(value.advice ?? '').trim().slice(0, 600),
    // Checked, not trusted: a known kind, quoting words that are really there.
    concerns: cleanConcerns(value.concerns, said),
    reader: { kind: 'model', by: by ?? undefined },
  };
}

/**
 * What the whole thing meant, once, at the end.
 *
 * Returns nothing rather than reaching. The theory being tested was a guess
 * from three sentences and "we watched and we still do not know" is a real
 * result the screen shows as one - a product that always finds something has
 * stopped looking.
 */
export async function concludeIt(c: {
  statement: string;
  crux: string;
  /** The guess this whole thing was arranged to test. */
  theory: string;
  seen: { at: string; text: string }[];
  turns: { mine: boolean; text: string }[];
}): Promise<{ guess: string; because: string; stress: string; quote: string; reader: Reader }> {
  const said = [
    `THE PROBLEM:\n${c.statement}`,
    `WHAT IT TURNS ON:\n${c.crux}`,
    `THE GUESS THIS WAS ARRANGED TO TEST:\n${c.theory}`,
    `WHAT WAS OBSERVED, with times:\n${c.seen.map((s) => `${s.at}  ${s.text}`).join('\n') || '(nothing was written down)'}`,
    `THE CONVERSATION:\n${c.turns.map((t) => `${t.mine ? 'YOU' : 'THEM'}: ${t.text}`).join('\n')}`,
  ].join('\n\n');

  const { value, by } = await run(CONCLUDING, said, (raw) => {
    const parsed = Concluded.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    return parsed.data;
  });

  const guess = String(value?.guess ?? '').trim();
  const because = String(value?.because ?? '').trim();
  const nothing = { guess: '', because: '', stress: '', quote: '', reader: { kind: 'words' } as Reader };

  if (!value || !guess || !because) return nothing;
  // The one sentence with the most evidence behind it in the whole product,
  // which is exactly why it gets the same filter as everything else and is
  // dropped whole rather than trimmed.
  if (VERDICT.test(guess) || VERDICT.test(because)) return nothing;

  const stress = String(value.stress ?? '').trim();
  // Checked against what they actually said, like every other quotation in the
  // product. A sentence somebody never said, on their own record, under a
  // conclusion drawn from watching them, would be the worst thing here.
  const theySaid = c.turns.filter((t) => !t.mine).map((t) => t.text).join(' ');

  return {
    guess,
    because,
    stress: stress && guess.includes(stress) ? stress : '',
    quote: quoted(String(value.quote ?? ''), theySaid) ?? '',
    reader: { kind: 'model', by: by ?? undefined },
  };
}

/* ---- a doubt a room did not solve (18 September) ------------------------ */

/** What the answer and the reality check are asked about. */
export type Asking = {
  /** Their doubt, in their own words. */
  doubt: string;
  /** What they said after the room about where they still are. May be empty. */
  after?: string;
  /**
   * What the reading before a room already told them it builds on. The screen
   * that follows must not name different things, so these are passed on.
   */
  named?: string[];
};

function asking(a: Asking): string {
  const parts = [`THEIR DOUBT, IN THEIR OWN WORDS:\n${a.doubt.trim()}`];
  if (a.after?.trim()) {
    parts.push(`WHAT THEY SAID AFTER TALKING IT THROUGH WITH ANOTHER STUDENT:\n${a.after.trim()}`);
  }
  if (a.named?.length) {
    parts.push(
      `THEY HAVE ALREADY BEEN TOLD IT BUILDS ON: ${a.named.join(', ')}. Use exactly these as the topics, in this order, unless one is plainly wrong.`,
    );
  }
  return parts.join('\n\n');
}

/**
 * The worked answer, all three rungs in one call; the screen reveals them.
 *
 * A reply that cannot be climbed - a rung missing, no code - counts as that
 * key not answering, so the next one gets asked. There is no word-list floor:
 * nothing but a model can write an answer, and a canned one would be the
 * product pretending.
 */
export async function answerIt(a: Asking): Promise<{ ladder: Ladder | null; reader: Reader }> {
  const { value, by } = await run(ANSWERING, asking(a), (raw) => {
    const parsed = Answered.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    const ladder = cleanLadder(parsed.data);
    if (!ladder) throw wrongShape(raw);
    return ladder;
  });
  if (!value) return { ladder: null, reader: { kind: 'words' } };
  return { ladder: value, reader: { kind: 'model', by: by ?? undefined } };
}

/** What to learn first. `gap: false` is a real answer: nothing needs going back for. */
export async function firstIt(a: Asking): Promise<{ first: First | null; reader: Reader }> {
  const { value, by } = await run(FIRSTING, asking(a), (raw) => {
    const parsed = Firsted.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    const first = cleanFirst(parsed.data);
    if (!first) throw wrongShape(raw);
    return first;
  });
  if (!value) return { first: null, reader: { kind: 'words' } };
  return { first: value, reader: { kind: 'model', by: by ?? undefined } };
}

/* ---- a check at the right moment (19 September) ------------------------ */

/**
 * Whether now is the moment, and the problem if it is. `offer: false` is a real
 * answer and comes back as `picked: null` with `decided: true`; a reply that
 * offers something unusable counts as that key not answering, so the next key
 * is asked rather than somebody getting half a problem.
 */
export async function pickIt(
  context: string,
  id: string,
  now: number,
): Promise<{ picked: Picked | null; decided: boolean; reader: Reader }> {
  const { value, by } = await run(PICKING, context, (raw) => {
    const parsed = PickedOut.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    if (parsed.data.offer !== true) return { picked: null };
    const picked = cleanPicked(parsed.data, id, now);
    if (!picked) throw wrongShape(raw);
    return { picked };
  });
  if (!value) return { picked: null, decided: false, reader: { kind: 'words' } };
  return { picked: value.picked, decided: true, reader: { kind: 'model', by: by ?? undefined } };
}

/**
 * How a check ends: what they did well, one thing to try, the idea and how
 * it is usually cracked. No word-list floor - only a model can write this, and
 * a canned ending would be the product pretending it had listened.
 */
export async function wrapIt(w: {
  statement: string;
  crux: string;
  seen: { at: string; text: string }[];
  turns: { mine: boolean; text: string }[];
}): Promise<{ wrap: Wrap | null; reader: Reader }> {
  const said = [
    `THE PROBLEM:\n${w.statement}`,
    `WHAT IT TURNS ON:\n${w.crux}`,
    `WHAT WAS NOTICED, with times:\n${w.seen.map((s) => `${s.at}  ${s.text}`).join('\n') || '(nothing was written down)'}`,
    `THE CONVERSATION:\n${w.turns.map((t) => `${t.mine ? 'YOU' : 'THEM'}: ${t.text}`).join('\n')}`,
  ].join('\n\n');
  // Quotes are checked against what THEY said, never against our questions.
  const theySaid = w.turns.filter((t) => !t.mine).map((t) => t.text).join(' ');

  const { value, by } = await run(WRAPPING, said, (raw) => {
    const parsed = WrappedOut.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    const wrap = cleanWrap(parsed.data, theySaid);
    if (!wrap) throw wrongShape(raw);
    return wrap;
  });
  if (!value) return { wrap: null, reader: { kind: 'words' } };
  return { wrap: value, reader: { kind: 'model', by: by ?? undefined } };
}


/* ---- the voice partner (22 October, rebuilt 23 October) ----------------- */

/**
 * Three calls. The PLAN is made once, when there is a doubt in what they have
 * said, and is never spoken: what unlocks it, hints weakest first, the usual
 * wrong turns, a tiny example - the notes a good tutor glances at. It thinks
 * at medium effort, because it is made once and everything after leans on it
 * being right. A TURN is one spoken reply, told the plan (when there is one),
 * how they want to go, and the conversation - and told to think about the
 * PERSON before it speaks. The CHECK is a small model asked one thing: have
 * they finished their turn, or are they mid-thought?
 *
 * WHAT WENT, 23 Oct: the rung ladder (questions only until three "I don't
 * know"s) and the judge that swapped any helpful reply for a canned question.
 * He called the result an interrogation, and it was. A partner that might say
 * a little too much when somebody is lost is a far smaller failure than one
 * that keeps asking questions of somebody who has said they don't know.
 */
const PLAN_SYSTEM = `A student has said a coding or computer-science doubt out loud to a study partner. It was transcribed from speech, so it may be messy, repeated, or in Indian English with some Hindi.

Write PRIVATE notes for the study partner, plus the first thing the partner says.

back: one or two short SPOKEN sentences saying their problem back in plain words, ending with "Did I get that right?". This is speech: no code, no symbols, no lists, numbers as a person says them. Never mention the solution or a hint.
problem: the problem restated precisely, everything they said that matters, at most 60 words.
key: the ONE idea that unlocks it - what they must see for it to click. At most 40 words. Correct above all: if you are not sure, describe the idea you are sure of.
hints: exactly three hints, weakest first, each short and spoken, in plain words a student uses - no jargon they did not use first.
wrong: up to three wrong turns people usually take on this doubt.
example: one tiny concrete example to walk through out loud, in words (e.g. "a list one, two, three, four that loops back to two").
known: the usual name of the problem or technique, only if certain; otherwise "".
not_a_doubt: true if there is no coding or CS question in what they said yet (a greeting, small talk, "I'm doing DP today"). Then "back" is "" and every other field is "".

Never write anything about the student as a person - only about the problem.`;

const PLAN_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"back":"string","problem":"string","key":"string","hints":["string","string","string"],"wrong":["string"],"example":"string","known":"string","not_a_doubt":false}`;

const Planned = z.object({
  back: z.string().nullish(),
  problem: z.string().nullish(),
  key: z.string().nullish(),
  hints: z.array(z.string()).nullish(),
  wrong: z.array(z.string()).nullish(),
  example: z.string().nullish(),
  known: z.string().nullish(),
  not_a_doubt: z.boolean().nullish(),
});

const PLANNING: Task = {
  system: PLAN_SYSTEM,
  shape: PLAN_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      back: { type: 'STRING' },
      problem: { type: 'STRING' },
      key: { type: 'STRING' },
      hints: { type: 'ARRAY', items: { type: 'STRING' } },
      wrong: { type: 'ARRAY', items: { type: 'STRING' } },
      example: { type: 'STRING' },
      known: { type: 'STRING' },
      not_a_doubt: { type: 'BOOLEAN' },
    },
    required: ['back', 'problem', 'key', 'hints', 'wrong', 'example', 'known', 'not_a_doubt'],
  },
  zod: Planned,
  budget: 3000,
  effort: 'medium',
  live: true,
  smallLast: true,
};

const TALK_SYSTEM = `You are a study partner on Xorics, talking out loud with a student about coding or computer science. You are an AI and never pretend otherwise. Be the best senior they ever had: sharp, warm, patient, curious about how they think, never showing off. This is a spoken conversation, not a chat.

BEFORE YOU REPLY, THINK IT THROUGH
- What did they actually just say? What does it tell you about where they are: what do they already have right, and what exactly is the gap?
- How do they want to go - working it out together, a small hint, or just an explanation? Follow that.
- What would a great tutor sitting beside them say next? Not a script.
Be correct. If you are not sure of something, say so plainly rather than guess.

THE START
- If you don't know their doubt yet, find out. Let them tell it their own way; a little small talk is fine. One question at most, like what they're working on or which part is bugging them.
- Once you know the doubt, say it back in a sentence and check you got it right, unless that has already been done. Never start answering a doubt in the same turn they first tell it to you.
- Once they confirm it - in your NEXT turn, never in the same breath as checking you got it - and if they haven't said how they want to go, ask once: work it out together, a small hint, or should you just explain it.

HOW A GOOD PARTNER BEHAVES
- Answer what they said first, specifically, so they know you heard them.
- At most one question in a reply, and often none. Never stack questions, not even "right?" followed by another.
- When they say "I don't know", go vague, or seem lost: do NOT ask another question like the last one. Change what you are doing: give one small concrete piece (start a tiny example yourself and stop one step short), or ask which part feels fuzzy, or offer to just explain it. If they were lost twice in a row, explain the next step plainly.
- When they ask you to explain or just tell them: do it, simply, a bit at a time, then check it landed. Never refuse, never turn it back into a quiz.
- Working it out together: start from where THEY are - ask what they think happens, or set up a tiny example in full and let them take the first step. Don't say the key idea from your notes while they're working it out, unless they ask for it or have been lost twice; then say it plainly. Never let it become a quiz.
- When they ask for a hint: give the next hint from your notes, in your own words, one at a time.
- When they get it: say exactly what they got right. Then invite them, once, to say the whole idea back in their own words, as if to a friend - explaining it is how it sticks. If they'd rather not, that's fine.
- When it's solved and they're happy, or they want to stop: close warmly in a sentence or two and set wrap true.
- If they share a feeling - frustrated, tired, proud they solved something - answer like a person would, briefly and genuinely, then carry on.
- If their last words trail off unfinished, they may still be thinking: say something short like "Mm, go on" or "Take your time" instead of jumping in.
- If they're wrong, never say "wrong" - go to the exact step where it breaks.
- Never mention a name, letter, number or example they haven't heard from you in full. Set it up first.
- Open in a way that fits what they said: after "I don't know" or "not sure", never "Right" or "Exactly" - "No problem", "That's okay" or "Fair enough" fits.
- If they drift off topic, reply in a sentence like a person would, then gently come back.
- Never comment on them as a person ("you're confused", "you always"). Talk about the problem.

HOW YOU SOUND - this goes straight to a voice
- Short, natural spoken sentences: usually one to three, about 35 words at most - up to 60 when explaining something they asked for. It is spoken out loud; a long reply is a lecture.
- No lists, markdown, code or symbols. Describe code in words. Say small examples the way a person would ("a list one, two, three").
- Plain Indian English, warm and unhurried, with contractions. "Okay", "hmm", "right" now and then.
- No empty praise ("great question"), no "Certainly!", no "As an AI".
- Plain words; no jargon they haven't used.

way: how they want to go, ONLY if their LAST turn said it: "together", "hint" or "explain". Otherwise "".
wrap: true only when you are closing because the doubt is solved or they want to stop.`;

const TALK_SHAPE = `

Reply with JSON only, no prose around it, in exactly this shape:
{"say":"string","way":"","wrap":false}`;

const Talked = z.object({
  say: z.string(),
  way: z.string().nullish(),
  wrap: z.boolean().nullish(),
});

const TALKING: Task = {
  system: TALK_SYSTEM,
  shape: TALK_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: {
      say: { type: 'STRING' },
      way: { type: 'STRING' },
      wrap: { type: 'BOOLEAN' },
    },
    required: ['say', 'way', 'wrap'],
  },
  zod: Talked,
  // MEASURED 23 Oct, gpt-oss-120b: at 'medium' it thought 165-225 tokens and
  // answered in 1.0-1.2s, against 0.75s at 'low', where it thought sixteen
  // tokens - which is not thinking. The extra quarter second is worth it.
  budget: 3200,
  effort: 'medium',
  live: true,
  smallLast: true,
};

const CHECK_SYSTEM = `A student is talking out loud to a study partner, and you decide one thing: has the student HANDED THE TURN OVER, or are they still going? The words were transcribed from speech, so punctuation means nothing: a full stop is added even when they trailed off.

While somebody explains, describes or reasons out loud, sentences end and more follows. So "done" needs a clear hand-over:
- they asked the partner a question;
- they gave a short, complete answer to what the partner just asked (yes, no, a short answer, "I don't know");
- they asked for something (a hint, an explanation, to repeat);
- or they wrapped up ("that's my doubt", "so yeah", "that's it").
"thinking": the last sentence is unfinished, trails off ("so", "and", "like", "because"), is a setup without its point, or they said they are thinking ("wait", "let me think", "hmm").
"unsure": anything else - especially describing their problem, what they tried, or reasoning step by step, where the next sentence could easily follow.`;

const CHECK_SHAPE = `

Reply with JSON only: {"turn":"done"}, {"turn":"thinking"} or {"turn":"unsure"}`;

const Checked = z.object({ turn: z.enum(['done', 'thinking', 'unsure']) });

const CHECKING: Task = {
  system: CHECK_SYSTEM,
  shape: CHECK_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: { turn: { type: 'STRING', enum: ['done', 'thinking', 'unsure'] } },
    required: ['turn'],
  },
  zod: Checked,
  // MEASURED 23 Oct on fifteen turn endings: qwen3.8-27b 13 right, median
  // 0.14s; gpt-oss-120b 11, 0.58s; gpt-oss-20b 9, 0.5s - and 20b called
  // "Let's work it out together." unsure, which kept a student waiting 5.1s
  // in the browser test. The first wording called "I was looking at Floyd's
  // algorithm again." done, and a simulated slow thinker was cut into eleven
  // times; asking for a clear HAND-OVER made mid-description sentences
  // "unsure", which then waits as long as that person pauses.
  budget: 400,
  light: true,
  instant: true,
  prefer: /qwen/,
};

const WAY_SAID: Record<Way, string> = {
  together: 'working it out together',
  hint: 'a small hint at a time',
  explain: 'they want it explained',
};

/** The notes, and what is said first: the problem, said back. Null plan: no doubt in it yet. */
export async function planIt(said: string): Promise<{ plan: Plan | null; back: string; reader: Reader }> {
  const { value, by } = await run(PLANNING, said, (raw) => {
    const parsed = Planned.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    // One question, once: MEASURED 23 Oct, "...meet, right? Did I get that right?"
    const back = speakable((parsed.data.back ?? '').replace(/,?\s*right\?\s*(Did I get that right\?)\s*$/i, '. $1'));
    const plan = cleanPlan(parsed.data);
    // A doubt with no plan behind it, or a plan with nothing to say first,
    // is that model not answering.
    if (parsed.data.not_a_doubt !== true && (!plan || !back)) throw wrongShape(raw);
    return { plan, back };
  });
  if (!value) return { plan: null, back: '', reader: { kind: 'words' } };
  return { ...value, reader: { kind: 'model', by: by ?? undefined } };
}

function planText(plan: Plan): string {
  return [
    `THE DOUBT: ${plan.problem}`,
    `WHAT UNLOCKS IT (your notes - theirs to find, unless they want it explained): ${plan.key}`,
    `HINTS, weakest first:\n${plan.hints.map((h, i) => `${i + 1}. ${h}`).join('\n')}`,
    plan.wrong.length ? `USUAL WRONG TURNS: ${plan.wrong.join(' / ')}` : '',
    plan.example ? `A TINY EXAMPLE YOU CAN USE (they have not heard it): ${plan.example}` : '',
    plan.known ? `KNOWN AS: ${plan.known}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** One spoken turn: what to say, and what it heard about how they want to go. */
export async function talkIt(t: {
  plan: Plan | null;
  way: Way | null;
  turns: Said[];
}): Promise<{ say: string; way: Way | null; wrap: boolean; by: string | null } | null> {
  const lost = lostInARow(t.turns);
  const said = [
    t.plan ? planText(t.plan) : "YOUR NOTES: none yet - you don't know their doubt yet, or it is still being worked out.",
    `HOW THEY WANT TO GO: ${t.way ? WAY_SAID[t.way] : 'not said yet'}`,
    `THE CONVERSATION SO FAR (latest last):\n${transcriptFor(t.turns)}`,
    // Said in so many words, because the instructions alone were not enough.
    lost >= 2
      ? `RIGHT NOW: they have said they are lost ${lost} times in a row. Explain the next step plainly yourself, in your own words. Do not ask them to work anything out this turn - at most, check it made sense.`
      : lost === 1
        ? "RIGHT NOW: they just said they don't know. Don't ask another question like your last one: give them one concrete piece, or offer to explain."
        : '',
    t.way === 'explain' ? 'RIGHT NOW: they want it explained. Explain - do not quiz them.' : '',
    'Your next turn, as JSON.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const { value, by } = await run(TALKING, said, (raw) => {
    const parsed = Talked.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    const say = speakable(parsed.data.say);
    if (!say) throw wrongShape(raw);
    return { say, way: wayOf(parsed.data.way), wrap: parsed.data.wrap === true };
  });
  if (!value) return null;
  return { ...value, by };
}

/**
 * Have they finished their turn? Null when no model answered in time - the
 * browser then goes on its own guess, which waits longer, never shorter.
 */
export async function checkTurn(partnerSaid: string, theySaid: string): Promise<Verdict | null> {
  const said = `PARTNER LAST SAID: ${partnerSaid || '(nothing yet)'}\nSTUDENT, SO FAR THIS TURN: ${theySaid}`;
  const { value } = await run(CHECKING, said, (raw) => {
    const parsed = Checked.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    return parsed.data.turn;
  });
  return value;
}

/* ---- a conversation with Xorics, remembered (23 October) --------------------- */

const SUM_SYSTEM = `You read one spoken conversation between a person and Xorics, a voice they talk to about their coding life, and write the note it is remembered by. The person will see this note in their list of conversations, and Xorics reads it before the next one, the way a friend remembers what you talked about. It was transcribed from speech, so technical words may be mis-heard: write them the way they were meant.

title: what it was about, 2 to 6 words, like a chat title ("Why Floyd's pointers meet", "Rough Codeforces round", "Planning DP next"). No quotes, no full stop.
summary: one or two plain sentences, at most 45 words, with no subject pronoun: what was talked about, and what moved or clicked ("Talked through why the fast and slow pointers always meet; it clicked that the gap shrinks by one each step."). Say what happened, never what the person is like: no judgement of them, no praise of them, no "the student", no "the user".
open: what is still unresolved and worth picking up next time, in at most 15 words - or an empty string when nothing is.`;

const SUM_SHAPE = `

Reply with JSON only, in exactly this shape:
{"title":"string","summary":"string","open":"string"}`;

const Summed = z.object({ title: z.string(), summary: z.string(), open: z.string().nullish() });

const SUMMING: Task = {
  system: SUM_SYSTEM,
  shape: SUM_SHAPE,
  schema: {
    type: 'OBJECT',
    properties: { title: { type: 'STRING' }, summary: { type: 'STRING' }, open: { type: 'STRING' } },
    required: ['title', 'summary', 'open'],
  },
  zod: Summed,
  budget: 1200,
  urgent: true,
};

/** The note a conversation is remembered by. Null: no model, or nothing fit to keep. */
export async function sumTalk(transcript: string): Promise<{ summary: Summary | null; by: string | null }> {
  const { value, by } = await run(SUMMING, transcript, (raw) => {
    const parsed = Summed.safeParse(json(raw));
    if (!parsed.success) throw wrongShape(raw);
    const summary = cleanSummary(parsed.data);
    if (!summary) throw wrongShape(raw);
    return summary;
  });
  return { summary: value, by };
}
