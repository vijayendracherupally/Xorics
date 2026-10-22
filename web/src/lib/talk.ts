/**
 * Talking a doubt through with the voice partner - the rules (22 October).
 *
 * WHY IT EXISTS. His idea, 22 Oct: somebody comes to Xorics to talk their doubt
 * out, and when no person is free they were handed a ChatGPT-style answer to
 * read. "It should always be talking, interacting... never ever the traditional
 * way." So: a voice partner that behaves like a patient peer. Talking only - no
 * code editor, no live coding ("maybe in future, not now"). His reference was
 * the AI voice interviewer at Ethos, for the time and patience it gives people.
 * The whole design is VOICE-PARTNER.md at the repo root.
 *
 * WHAT THIS FILE HOLDS, and why it is pure: when it is somebody's turn and when
 * it is ours (patience, the thing he liked about Ethos, is a set of numbers),
 * the ladder from questions-only to the whole idea, what a reply may sound
 * like, and the lines that must be said whatever a model thinks - that it is
 * an AI, and Tele-MANAS for somebody in distress. `server/check-talk.ts` pins
 * every one of them. No network, no React.
 *
 * WHAT IT IS NOT. A prompt cannot keep a secret: told "never give the answer",
 * the model gave away the key idea in its first reply (measured 22 Oct). So
 * not giving it away is a CHECK on every reply before it is spoken (`judgeIt`
 * in reader.ts, run by /api/talk), the way the humility rule has always been
 * a filter rather than a request.
 */

import { judges } from './answer.ts';

/* ---- patience: when we speak, and when we wait -------------------------- */

/**
 * A finished thought, then this much quiet, and it is our turn. Voice
 * assistants answer after half a second; somebody working something out goes
 * quiet mid-thought far more often than that, so a finished thought is not
 * enough on its own - the quiet has to agree.
 */
export const FINISHED_QUIET_MS = 1500;
/** A thought that trails off ("so then I...") is waited for this long. */
export const UNFINISHED_QUIET_MS = 8000;
/**
 * After we have asked them something, the silence is theirs: nothing is said
 * for this long, then one soft line, once (`SOFT_LINE`).
 */
export const SOFT_AFTER_MS = 60_000;
/** This long with nothing said and the microphone pauses; one tap carries on. */
export const PAUSE_AFTER_MS = 120_000;
/**
 * Their voice over ours for this long stops us. Long enough that a cough or
 * the tail of our own voice coming back through a laptop's speakers does not;
 * short enough that interrupting feels like interrupting a person.
 */
export const BARGE_IN_MS = 250;

/** Words a sentence trails off on, in Indian English as people actually say it. */
const TRAILING = new RegExp(
  String.raw`\b(?:and|but|so|or|like|because|cause|then|um+|uh+|hmm+|the|a|an|to|if|when|which|that|is|was|of|with|i|my|we|it's|its|basically|actually|matlab|toh|aur|ki)$`,
  'i',
);

/** Said at the end of a turn by people handing it over. */
const HANDING_OVER = new RegExp(
  String.raw`(?:that'?s (?:it|all|where i'?m stuck|my doubt|the problem|what i don'?t get)|you know\??|right\?|no\?|any idea\??|what do you think\??|kya\?|na\?)$`,
  'i',
);

/**
 * Whether the last thing they said reads as a finished thought. Whisper puts
 * the punctuation in, and it is good at it: a question mark or a full stop is
 * trusted, a comma or a dangling "and" is not.
 */
export function finishedThought(said: string): boolean {
  const t = said.trim().replace(/["')\]]+$/, '');
  if (!t) return false;
  if (HANDING_OVER.test(t)) return true;
  if (/(?:\.\.\.|…|,|;|:|-)$/.test(t)) return false;
  const bare = t.replace(/[.!?]+$/, '').trim();
  if (TRAILING.test(bare)) return false;
  if (/[?.!]$/.test(t)) return true;
  // No punctuation at all (the browser's own engine): four words or more is a
  // thought; fewer is somebody still starting one.
  return bare.split(/\s+/).length >= 4;
}

/** How long after their voice stops before it is our turn. */
export function replyAfter(lastPhrase: string): number {
  return finishedThought(lastPhrase) ? FINISHED_QUIET_MS : UNFINISHED_QUIET_MS;
}

/* ---- what they asked for ------------------------------------------------- */

export type Asked = 'answer' | 'nudge' | 'again' | null;

const WANTS_ANSWER = new RegExp(
  String.raw`\b(?:just tell me|tell me the (?:answer|solution|approach)|give me the (?:answer|solution|approach|code)|what'?s the (?:answer|solution)|i give up|show me the (?:answer|solution|code)|explain (?:it|the answer|the solution) (?:to me|fully)|batao na|bata do)\b`,
  'i',
);
// Only a request. "I'm stuck" is how half of all doubts are said, and being
// stuck is the model's to notice (`Flags.stuck`), three times before it climbs.
const WANTS_NUDGE = new RegExp(
  String.raw`\b(?:nudge|hints?|clue|help me (?:out|a bit))\b`,
  'i',
);
const WANTS_AGAIN = new RegExp(
  String.raw`\b(?:say (?:that|it) again|repeat (?:that|it)|come again|didn'?t (?:catch|get) (?:that|you)|pardon|what did you say)\b`,
  'i',
);

/**
 * Plainly stuck, in the words people use. MEASURED 22 Oct: the models marked
 * "No idea honestly" and "I don't know, it keeps going round I guess" as not
 * stuck about half the time, so the ladder never climbed for somebody saying
 * it three times running. Their own words are counted here, whatever the
 * model thought.
 */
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

/* ---- the ladder --------------------------------------------------------- */

/**
 * How much of the idea we may say. 0: questions only. 1: the first hint.
 * 2: the approach, in words. 3: the whole idea. Their choice always beats our
 * method - "just tell me" is honoured at once - and three stuck turns in a row
 * climb one rung by themselves, because patience that never gives anything is
 * not patience, it is a wall.
 */
export type Rung = 0 | 1 | 2 | 3;

/**
 * Where the conversation is. `opening`: they have not told us the doubt yet.
 * `working`: on it. `back`: they have it, and are explaining it back to us -
 * his founding idea, "or you are the one explaining", in every session.
 * `closing`: they have explained it; one line on what moved, and Solved / Not yet.
 */
export type Stage = 'opening' | 'working' | 'back' | 'closing';

export type Talk = { stage: Stage; rung: Rung; stuck: number };

export const START: Talk = { stage: 'opening', rung: 0, stuck: 0 };

/** Stuck turns in a row before the ladder climbs by itself. */
export const STUCK_CLIMB = 3;

/** What a model reports about the student's last turn. */
export type Flags = { stuck: boolean; clicked: boolean; explained: boolean; offtopic: boolean };

export const NO_FLAGS: Flags = { stuck: false, clicked: false, explained: false, offtopic: false };

const climb = (r: Rung, by = 1): Rung => Math.min(3, r + by) as Rung;

/**
 * Before we answer: what their words (or the Nudge button) ask for moves the
 * ladder now, so THIS reply is allowed to give it.
 */
export function beforeReply(t: Talk, said: string, nudged: boolean): Talk {
  const want = asked(said);
  if (want === 'answer') return { ...t, rung: 3, stuck: 0 };
  // Before we have even said the problem back there is nothing to hint at yet.
  if (t.stage === 'opening') return t;
  if (want === 'nudge' || nudged) return { ...t, rung: climb(t.rung), stuck: 0 };
  return t;
}

/** After we have answered: what the model saw in their turn moves the stage. */
export function afterReply(t: Talk, flags: Flags): Talk {
  let next = t;
  if (next.stage === 'opening') next = { ...next, stage: 'working' };
  if (flags.stuck && next.stage === 'working') {
    const stuck = next.stuck + 1;
    next = stuck >= STUCK_CLIMB ? { ...next, rung: climb(next.rung), stuck: 0 } : { ...next, stuck };
  } else if (!flags.stuck) {
    next = { ...next, stuck: 0 };
  }
  if (flags.clicked && next.stage === 'working') next = { ...next, stage: 'back' };
  else if (flags.explained && next.stage === 'back') next = { ...next, stage: 'closing' };
  return next;
}

/** Whether a reply at this point has to be checked for giving the idea away. */
export function mustGuard(t: Talk): boolean {
  return t.stage === 'working' && t.rung < 2;
}

/* ---- what a reply may sound like ---------------------------------------- */

/** Most a reply may run to, spoken. Three short sentences is a turn, not a lecture. */
export const MOST_SENTENCES = 3;
export const MOST_CHARS = 360;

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
    .replace(/[‐-‒­]/g, '-');
}

/**
 * A model's reply made fit to say out loud: no markdown, no code, no emoji,
 * no notation a voice cannot say, no empty praise, nothing that judges the
 * person, at most three sentences. Empty when nothing is left - the caller
 * has a line of its own for that.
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
  const kept = sentencesOf(flat).filter((s) => !judges(s));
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
export const KEEP_TURNS = 14;

export function transcriptFor(turns: Said[]): string {
  const kept = turns.slice(-KEEP_TURNS);
  const dropped = turns.length - kept.length;
  const lines = kept.map((t) => `${t.who === 'them' ? 'STUDENT' : 'YOU'}: ${t.text}`);
  return `${dropped > 0 ? `(${dropped} earlier turns not shown)\n` : ''}${lines.join('\n')}`;
}

/* ---- the plan: made once, never spoken ---------------------------------- */

export type Plan = {
  /** The problem, restated precisely. */
  problem: string;
  /** The one idea that unlocks it. Secret until rung 3. */
  key: string;
  /** Weakest first; the first is a question. */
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

/* ---- lines said whatever a model thinks --------------------------------- */

/** The first thing it says. It is an AI, and it says so before anything else. */
export const OPENING_LINE =
  "Hi, I'm your Xorics study partner, and I'm an AI. Tell me what's bugging you. Take as long as you like.";

/**
 * The first thing it says when it starts from a doubt they already put into
 * words (Rooms, /doubt). Still an AI before anything else - and said while the
 * plan is made, so the problem said back follows without a gap.
 */
export const CARRIED_LINE =
  "Hi, I'm your Xorics study partner, and I'm an AI. I've read your doubt, so let me say it back first.";

/** The plan for a carried doubt never came: they tell it once more, in their own time. */
export const CARRIED_LOST =
  "Sorry, I lost my train of thought there. Tell me the doubt in your own words, and take your time.";

/** Said once, after a minute of silence following one of our questions. */
export const SOFT_LINE = "Take your time. Or say nudge, and I'll give you a small hint.";

/** When every model failed this turn. Honest, and it hands the turn back. */
export const LOST_LINE = "Sorry, I lost my train of thought there. Could you say that last bit again?";

/** A reply that gave the idea away, with nothing better in the plan, is replaced by this. */
export const SAFE_QUESTION = "Let's slow down. Walk me through your example step by step. What happens first?";

/**
 * What is said instead of a reply that gave the idea away. Drawing the reply
 * again took eight seconds on 22 Oct (a second reply, a second check), which
 * is a partner gone quiet. The plan already holds lines made for exactly this
 * moment: at a hint, the hint; with questions only, the tiny example to walk
 * through. Never the line just said.
 */
export function fallbackFor(plan: Plan, rung: Rung, lastSaid: string): string {
  const said = lastSaid.trim();
  const walk = plan.example ? `Let's try a tiny one: ${plan.example.replace(/[.!?]+$/, '')}. Walk me through it - what happens first?` : '';
  const options = rung >= 1 ? [plan.hints[Math.min(rung, 3) - 1] ?? '', walk] : [walk];
  for (const o of [...options, SAFE_QUESTION]) {
    const line = speakable(o);
    if (line && line !== said) return line;
  }
  return SAFE_QUESTION;
}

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
