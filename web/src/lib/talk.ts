/**
 * Talking a doubt through with the voice partner - the rules (22 October,
 * rebuilt 23 October).
 *
 * WHY IT EXISTS. His idea, 22 Oct: somebody comes to Xorics to talk their doubt
 * out, and when no person is free they were handed a ChatGPT-style answer to
 * read. "It should always be talking, interacting... never ever the traditional
 * way." So: a voice partner that behaves like a patient peer. Talking only - no
 * code editor. His reference was the AI voice interviewer at Ethos, for the
 * time and patience it gives people. The design is VOICE-PARTNER.md.
 *
 * WHY IT WAS REBUILT, 23 Oct. He tried it and called it "pathetic": it would
 * not listen, it answered "I don't know" with another question, and it opened
 * by interrogating him. All three were these rules, not the model:
 *  - it took its turn 1.5s after any pause, because it trusted the full stop
 *    the speech model puts at the end of EVERY phrase;
 *  - "questions only" until three "I don't know"s in a row, and a checker that
 *    swapped anything helpful for a canned question;
 *  - no greeting, no "what are you working on", no asking how they want to go.
 * So now: whose turn it is comes from what they said AND how this person
 * pauses, measured as they talk ("you can't live in assumptions"); the reply
 * comes from a model told to think about the person first, with no ladder to
 * obey; and the opening is the one a person would have.
 *
 * WHAT THIS FILE HOLDS, and why it is pure: the turn timing, what a reply may
 * sound like, and the lines said whatever a model thinks - that it is an AI,
 * and Tele-MANAS for somebody in distress. `server/check-talk.ts` pins them.
 */

import { judges } from './answer.ts';

/* ---- whose turn: what they said, and how THEY pause --------------------- */

/**
 * Whether they have finished their turn. `done`: a whole question, an answer,
 * a request, "I don't know". `thinking`: mid-sentence, trailing off, "wait,
 * let me think". `unsure`: could be either - a sentence that ends but could
 * be followed by more, which is most of somebody describing a problem.
 */
export type Verdict = 'done' | 'thinking' | 'unsure';

/** Silence shorter than this is the space between words, not a pause. */
export const LEAST_PAUSE_MS = 300;
/** Silence longer than this is not a pause inside a turn. */
export const MOST_PAUSE_MS = 30_000;
/** Their latest pauses are what count; older ones are forgotten. */
export const KEEP_PAUSES = 24;
/**
 * Before they have paused at all: three made-up pauses of somebody thinking
 * out loud, which their real ones outweigh within a turn or two. MEASURED 23
 * Oct in the browser: a first pause of 3.5s, after the first sentence of a
 * doubt, outlasted the wait these made (3.4s) when they were 0.8/1.5/2.5s -
 * so they start more patient, and quick talkers shorten them within a turn.
 */
export const PRIOR_PAUSES_MS = [900, 1800, 3200];

/** How long after their voice stops, by verdict - each bounded both ways. */
export const DONE_WAIT_MS = { least: 800, most: 3000 } as const;
export const UNSURE_WAIT_MS = { least: 2500, most: 9000 } as const;
export const THINKING_WAIT_MS = { least: 9000, most: 20_000 } as const;

const clamp = (n: number, b: { least: number; most: number }) => Math.round(Math.min(b.most, Math.max(b.least, n)));

/** The q-th quantile of some numbers, interpolated. */
export function quantile(xs: number[], q: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const at = (s.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return s[lo] + (s[hi] - s[lo]) * (at - lo);
}

/**
 * How long to wait after their voice stops before it is our turn - from what
 * they said (the verdict) and from how long THEY pause mid-thought. Somebody
 * who stops for four seconds in the middle of a sentence is waited for longer
 * than somebody who never stops for one. A pause in which we were wrong, and
 * they carried on, is one of their pauses too, so it lengthens the next wait.
 */
export function waitFor(verdict: Verdict, pauses: number[]): number {
  const seen = [...PRIOR_PAUSES_MS, ...pauses.slice(-KEEP_PAUSES)];
  const typical = quantile(seen, 0.5);
  const long = quantile(seen, 0.9);
  if (verdict === 'done') return clamp(typical * 0.9, DONE_WAIT_MS);
  if (verdict === 'unsure') return clamp(long * 1.3 + 400, UNSURE_WAIT_MS);
  return clamp(long * 3, THINKING_WAIT_MS);
}

/** A pause they made and then carried on after - one of theirs, worth keeping. */
export function isPause(ms: number): boolean {
  return ms >= LEAST_PAUSE_MS && ms < MOST_PAUSE_MS;
}

/** Words a sentence trails off on, in Indian English as people actually say it. */
const TRAILING = new RegExp(
  String.raw`\b(?:and|but|so|or|like|because|cause|then|um+|uh+|hmm+|the|a|an|to|if|when|which|that|is|was|of|with|i|my|we|it's|its|basically|actually|matlab|toh|aur|ki)$`,
  'i',
);

/** Said by somebody who is still working it out. */
const THINKING_ALOUD = new RegExp(
  String.raw`(?:\b(?:wait|hold on|one sec(?:ond)?|let me (?:think|see|check)|give me a (?:sec|second|minute)|ek (?:sec|minute)|ruko)[\s.!,]*$|^(?:hmm+|um+|uh+|so+|okay so|ok so)[\s.!,]*$)`,
  'i',
);

/** Said at the end of a turn by people handing it over. */
const HANDING_OVER = new RegExp(
  String.raw`(?:that'?s (?:it|all|where i'?m stuck|my doubt|the problem|what i don'?t get)|you know\??|right\?|no\?|any idea\??|what do you think\??|kya\?|na\?)[.!]*$`,
  'i',
);

/** A whole turn in a word or two. */
const SHORT_ANSWER = new RegExp(
  String.raw`^(?:yes|yeah|yep|yup|no|nope|nah|okay|ok|right|correct|exactly|sure|haan|nahi|got it|makes sense|i see|true)[.!]*$`,
  'i',
);

/** The last sentence of what they said, where a turn ends. */
function lastSentence(said: string): string {
  const parts = said.trim().split(/(?<=[.!?])\s+/);
  return parts[parts.length - 1] ?? '';
}

/**
 * Our own guess at the verdict, from the words alone. Decides by itself only
 * where the words are plain (a question, "I don't know", "wait, let me
 * think", a dangling "and"); everything else is `unsure` and a small model is
 * asked (`checkTurn` in reader.ts). The speech model puts a full stop on every
 * phrase, so a full stop on its own means nothing here.
 */
export function guessTurn(said: string): Verdict {
  const t = said.trim().replace(/["')\]]+$/, '');
  if (!t) return 'unsure';
  const last = lastSentence(t);
  if (THINKING_ALOUD.test(last)) return 'thinking';
  if (/(?:\.\.\.|…|,|;|:|-)$/.test(t)) return 'thinking';
  if (TRAILING.test(t.replace(/[.!?]+$/, '').trim())) return 'thinking';
  if (HANDING_OVER.test(t) || SHORT_ANSWER.test(last) || asked(last) || soundsStuck(last)) return 'done';
  if (/\?$/.test(t)) return 'done';
  return 'unsure';
}

/**
 * Their voice over ours for this long stops us. Long enough that a cough or
 * the tail of our own voice coming back through a laptop's speakers does not;
 * short enough that interrupting feels like interrupting a person.
 */
export const BARGE_IN_MS = 250;
/** After we have asked them something, the silence is theirs for this long; then one soft line. */
export const SOFT_AFTER_MS = 60_000;
/** This long with nothing said and the microphone pauses; one tap carries on. */
export const PAUSE_AFTER_MS = 120_000;

/* ---- what they asked for ------------------------------------------------- */

export type Asked = 'answer' | 'nudge' | 'again' | null;

const WANTS_ANSWER = new RegExp(
  String.raw`\b(?:just tell me|tell me the (?:answer|solution|approach)|give me the (?:answer|solution|approach|code)|what'?s the (?:answer|solution)|i give up|show me the (?:answer|solution|code)|(?:just )?explain (?:it|the answer|the solution|this)(?: to me| fully)?|batao na|bata do|samjha do)\b`,
  'i',
);
// Only a request. "I'm stuck" is how half of all doubts are said.
const WANTS_NUDGE = new RegExp(String.raw`\b(?:nudge|hints?|clue|help me (?:out|a bit))\b`, 'i');
const WANTS_AGAIN = new RegExp(
  String.raw`\b(?:say (?:that|it) again|repeat (?:that|it)|come again|didn'?t (?:catch|get) (?:that|you)|pardon|what did you say)\b`,
  'i',
);

/** Plainly lost, in the words people use. */
const SOUNDS_STUCK = new RegExp(
  String.raw`\b(?:i (?:really )?(?:don'?t|do not|dunno) know|dunno|no idea|not sure|no clue|i'?m lost|pata nahi|samajh nahi)\b`,
  'i',
);

export function soundsStuck(said: string): boolean {
  return SOUNDS_STUCK.test(said);
}

/** What their words ask of us, if anything. The answer wins over a nudge. */
export function asked(said: string): Asked {
  if (WANTS_ANSWER.test(said)) return 'answer';
  if (WANTS_AGAIN.test(said)) return 'again';
  if (WANTS_NUDGE.test(said)) return 'nudge';
  return null;
}

/* ---- how they want to go ------------------------------------------------- */

/**
 * Asked once, after the doubt is said back - the way a person would ask
 * before launching in: work it out together, a small hint, or just explain
 * it. Their answer is followed for the rest of the conversation until they
 * change it, and the screen's two buttons change it too.
 */
export type Way = 'together' | 'hint' | 'explain';

export const WAYS: Way[] = ['together', 'hint', 'explain'];

export function wayOf(raw: unknown): Way | null {
  return WAYS.includes(raw as Way) ? (raw as Way) : null;
}

/** Where the conversation is: no doubt known yet, on it, or wrapping up. */
export type Stage = 'opening' | 'working' | 'closing';

/* ---- what a reply may sound like ---------------------------------------- */

/**
 * Most a reply may run to, spoken. Three short sentences is a turn; four when
 * it is explaining something they asked to have explained. MEASURED 23 Oct in
 * the browser: four long sentences took 27 to 35 seconds to say.
 */
export const MOST_SENTENCES = 4;
export const MOST_CHARS = 400;

/** Praise that says nothing. A peer says what was right, or nothing. */
const EMPTY_PRAISE = new RegExp(
  String.raw`^(?:great|good|excellent|awesome|amazing|fantastic|nice|wonderful|brilliant|perfect)\s+(?:question|point|thinking|job|work|observation|try|attempt)[!.,]?\s*`,
  'i',
);

/** Split into the sentences it will be spoken in, keeping each one's punctuation. */
export function sentencesOf(text: string): string[] {
  const parts = text.match(/[^.!?]+(?:[.!?]+|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  // A fragment like "Okay." is spoken with what follows, not on its own: one
  // request to the voice per sentence, and a one-word one is mostly waiting.
  const out: string[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && last.split(/\s+/).length <= 2) out[out.length - 1] = `${last} ${p}`;
    else out.push(p);
  }
  return out;
}

/**
 * Notation a voice cannot say. MEASURED 22 Oct: replies came back with
 * "[1,2,3,4]" and "O(n²)" in them, which a speech model reads as "bracket"
 * or skips. Said the way a person says them instead.
 */
function forVoice(text: string): string {
  return text
    .replace(/\bO\(\s*([^)]+?)\s*\)/g, 'O of $1')
    .replace(/\b([a-z])\s*(?:\^\s*2|²)/gi, '$1 squared')
    .replace(/\b([a-z])\s*(?:\^\s*3|³)/gi, '$1 cubed')
    .replace(/\b(\d+)\s*\^\s*(\d+)/g, '$1 to the power $2')
    .replace(/\[\s*([^\]]*?)\s*\]/g, (_, inner: string) => inner.split(/\s*,\s*/).join(', '))
    .replace(/\s*(?:->|=>|→)\s*/g, ' then ')
    .replace(/\s*(?:<=|≤)\s*/g, ' at most ')
    .replace(/\s*(?:>=|≥)\s*/g, ' at least ')
    .replace(/\s*!=\s*/g, ' not equal to ')
    .replace(/\s*==\s*/g, ' equals ')
    .replace(/[‐-‒­–—]/g, '-');
}

/**
 * A model's reply made fit to say out loud: no markdown, no code, no emoji,
 * no notation a voice cannot say, no empty praise, nothing that judges the
 * person, at most four sentences - and when it runs long, the question it
 * ends on is kept, because a reply cut before its question leaves somebody
 * not knowing it is their turn. Empty when nothing is left.
 */
export function speakable(raw: string): string {
  const flat = forVoice(raw)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[*_#>]+/g, '')
    .replace(/\[(\d+)\]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(EMPTY_PRAISE, '');
  let kept = sentencesOf(flat).filter((s) => !judges(s));
  const last = kept[kept.length - 1];
  if (kept.length > MOST_SENTENCES && last?.endsWith('?')) kept = [...kept.slice(0, MOST_SENTENCES - 1), last];
  let out = '';
  for (const s of kept.slice(0, MOST_SENTENCES)) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > MOST_CHARS && out) break;
    out = next;
  }
  return out.slice(0, MOST_CHARS).trim();
}

/**
 * The pieces a reply is spoken in. The voice takes longer the longer the
 * piece (MEASURED 22 Oct: 0.8s for one short sentence, 2s for a long one), and
 * the first piece is what they wait for - so a long first sentence is spoken
 * in two, at a comma, where a person would breathe anyway.
 */
export function spokenParts(text: string): string[] {
  const parts = sentencesOf(text);
  const first = parts[0];
  if (!first || first.length <= 90) return parts;
  const lo = Math.round(first.length * 0.25);
  const hi = Math.round(first.length * 0.7);
  let at = -1;
  for (const m of first.matchAll(/[,–—-]\s/g)) {
    const i = m.index ?? -1;
    if (i >= lo && i <= hi) {
      at = i + 1;
      break;
    }
  }
  if (at < 0) return parts;
  return [first.slice(0, at).trim(), first.slice(at).trim(), ...parts.slice(1)];
}

/* ---- our own voice coming back ------------------------------------------ */

const wordsOf = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

export function wordCount(s: string): number {
  return wordsOf(s).length;
}

/**
 * Whether a phrase the microphone heard is really our own voice, out of a
 * laptop's speakers and back in. The browser's echo cancelling catches most
 * of it; this catches the rest, so we never answer ourselves. Most of its
 * words, three or more, in what we just said, means it was us.
 */
export function echoOf(heard: string, weSaid: string): boolean {
  const h = wordsOf(heard);
  if (h.length < 3) return false;
  const ours = new Set(wordsOf(weSaid));
  const shared = h.filter((w) => ours.has(w)).length;
  return shared / h.length >= 0.7;
}

/* ---- the conversation, as a model reads it ------------------------------ */

export type Said = { who: 'them' | 'it'; text: string };

/** Turns kept word for word; older ones are summarised by count only. */
export const KEEP_TURNS = 24;

export function transcriptFor(turns: Said[]): string {
  const kept = turns.slice(-KEEP_TURNS);
  const dropped = turns.length - kept.length;
  const lines = kept.map((t) => `${t.who === 'them' ? 'STUDENT' : 'YOU'}: ${t.text}`);
  return `${dropped > 0 ? `(${dropped} earlier turns not shown)\n` : ''}${lines.join('\n')}`;
}

/** Everything they have said so far, for making the plan. */
export function theirWords(turns: Said[]): string {
  return turns
    .filter((t) => t.who === 'them')
    .map((t) => t.text)
    .join(' ')
    .trim();
}

/**
 * How many of their turns in a row, counting back from the latest, said they
 * were lost ("I don't know", "not sure"). Told to the model in so many words,
 * because a rule in its instructions was not enough: MEASURED 23 Oct in the
 * browser, after "I don't know" and then "Hmm, not sure" it still ended on
 * another question - the thing he called an interrogation.
 */
export function lostInARow(turns: Said[]): number {
  let n = 0;
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const t = turns[i];
    if (t.who === 'it') continue;
    if (!soundsStuck(t.text)) break;
    n += 1;
  }
  return n;
}

/** Enough said that there may be a doubt in it to plan for. */
export const PLAN_AFTER_WORDS = 8;

/* ---- the plan: made once, never spoken ---------------------------------- */

export type Plan = {
  /** The problem, restated precisely. */
  problem: string;
  /** The one idea that unlocks it. */
  key: string;
  /** Weakest first, for when they ask for a hint. */
  hints: string[];
  /** The usual wrong turns, so a wrong step is asked about, not corrected. */
  wrong: string[];
  /** A tiny example to walk through, in words. */
  example: string;
  /** The usual name, only when certain. */
  known: string;
};

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const strs = (v: unknown, n: number, max: number) =>
  Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : [];

/** A plan as a model wrote it, checked. Null when there is no doubt in it to plan for. */
export function cleanPlan(raw: unknown): Plan | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.not_a_doubt === true) return null;
  const plan: Plan = {
    problem: str(r.problem, 500),
    key: str(r.key, 320),
    hints: strs(r.hints, 3, 240),
    wrong: strs(r.wrong, 3, 200),
    example: str(r.example, 320),
    known: str(r.known, 60),
  };
  return plan.problem && plan.key ? plan : null;
}

/* ---- the timing of every turn, measured --------------------------------- */

/**
 * One turn, as numbers - never their words. His rule: "you can't live in
 * assumptions", so every number the turn-taking runs on is recorded where it
 * happened, and the next change is made from these rather than from a guess.
 */
export type TurnLog = {
  /** When the turn was taken, ms since the conversation began. */
  at: number;
  /** How it ended: the verdict it was taken on, a press of Your turn, typing, or a button. */
  how: Verdict | 'pressed' | 'typed' | 'hint' | 'explain';
  /** Who decided the verdict: the small model, our own guess from the words, or them. */
  decidedBy: 'check' | 'guess' | 'them';
  /** How long the small model took to answer, when it was asked. */
  checkMs: number | null;
  /** Their voice this turn. */
  voicedMs: number;
  /** Their pauses inside the turn that they carried on after. */
  pauses: number[];
  /** From their voice stopping to the turn being taken. */
  waitedMs: number;
  /** They started talking again before our reply was said: we cut in. */
  cutIn: boolean;
  /** Turn taken to reply arrived. */
  replyMs: number | null;
  /** Turn taken to the first sound of the reply. */
  firstSoundMs: number | null;
  /** They talked over the reply and stopped it. */
  stopped: boolean;
  /** Where the server's time went. */
  server: Record<string, number> | null;
};

export type TimingSummary = {
  turns: number;
  cutIns: number;
  stopped: number;
  medianWaitMs: number;
  medianReplyMs: number;
  medianFirstSoundMs: number;
  longestPauseMs: number;
};

const median = (xs: number[]) => Math.round(quantile(xs, 0.5));

export function summarise(log: TurnLog[]): TimingSummary {
  const nums = (f: (t: TurnLog) => number | null) => log.map(f).filter((n): n is number => typeof n === 'number');
  return {
    turns: log.length,
    cutIns: log.filter((t) => t.cutIn).length,
    stopped: log.filter((t) => t.stopped).length,
    medianWaitMs: median(nums((t) => (t.decidedBy === 'them' ? null : t.waitedMs))),
    medianReplyMs: median(nums((t) => t.replyMs)),
    medianFirstSoundMs: median(nums((t) => t.firstSoundMs)),
    longestPauseMs: Math.max(0, ...log.flatMap((t) => t.pauses)),
  };
}

/* ---- lines said whatever a model thinks --------------------------------- */

/**
 * The first thing it says, the way a person starts: hello, who it is - an AI,
 * before anything else - and one open question. Never straight into a doubt.
 */
export const OPENING_LINE =
  "Hey! I'm your Xorics study partner. I'm an AI, so just talk to me like you'd talk to a friend. What are you working on?";

/**
 * The first thing it says when it starts from a doubt they already put into
 * words (Rooms, /doubt). Still an AI before anything else - and said while the
 * plan is made, so the problem said back follows without a gap.
 */
export const CARRIED_LINE =
  "Hey! I'm your Xorics study partner, and I'm an AI. I've read your doubt, so let me say it back to you first.";

/** The plan for a carried doubt never came: they tell it once more, in their own time. */
export const CARRIED_LOST =
  "Sorry, I lost my train of thought there. Tell me the doubt in your own words, and take your time.";

/** Said once, after a minute of silence following one of our questions. */
export const SOFT_LINE = "Take your time. Or say nudge, and I'll give you a small hint.";

/** When every model failed this turn. Honest, and it hands the turn back. */
export const LOST_LINE = "Sorry, I lost my train of thought there. Could you say that last bit again?";

/** What the two buttons say on their behalf. */
export const HINT_ASK = 'Can I have a small hint?';
export const EXPLAIN_ASK = 'Can you just explain it to me?';

/** Asked "are you a real person?" - the answer is always the same. */
export const NOT_A_PERSON =
  "No, I'm an AI. If you'd rather talk it through with a real person, there are rooms for that too. Shall we keep going?";

const ARE_YOU_HUMAN = new RegExp(
  String.raw`\b(?:are you (?:a |an )?(?:real|human|person|bot|ai|robot)|is this (?:a |an )?(?:real person|human|bot|ai)|am i talking to (?:a |an )?(?:real person|human|bot|ai|machine))\b`,
  'i',
);

export function asksIfHuman(said: string): boolean {
  return ARE_YOU_HUMAN.test(said);
}

/**
 * Distress. Placement season plus twenty minutes of talking means somebody
 * will say they can't go on. Matched here, not left to a model, so it is said
 * every time. Hyperbole ("this question is killing me") is not matched; a
 * plain "I want to die" is, even when it is about a problem - asking once
 * whether they are okay costs a few seconds, and missing it costs far more.
 */
const DISTRESS = new RegExp(
  [
    String.raw`\b(?:kill|hurt|harm)\s+myself\b`,
    String.raw`\b(?:want|wanna|going)\s+to\s+die\b`,
    String.raw`\bend\s+(?:my|it all|my life)\b`,
    String.raw`\bsuicid`,
    String.raw`\bno\s+(?:point|reason)\s+(?:in\s+)?(?:living|to live|going on)\b`,
    String.raw`\bcan'?t\s+(?:go on|take (?:it|this) anymore|do this anymore)\b`,
    String.raw`\bbetter off dead\b`,
    String.raw`\bmar\s+jaana\b`,
    String.raw`\bjeena\s+nahi\b`,
  ].join('|'),
  'i',
);

export function distressed(said: string): boolean {
  return DISTRESS.test(said);
}

/**
 * What is said to somebody in distress. The coding stops. Tele-MANAS is the
 * Government of India's free mental-health line, any hour, in many languages.
 */
export const DISTRESS_LINES = [
  "Hey, I'm going to stop the coding for a second. That sounds really heavy.",
  'If any part of you means that, please talk to someone right now. Tele-MANAS is free, any time of day: one four four one six.',
  "I'm still here, and the problem can wait. Do you want to talk about what's going on, or would you rather keep going?",
];
