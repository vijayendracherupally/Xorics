/**
 * Home's scene: what Xorics says to you first, and what you could say back
 * (24 October, night). Pure - no React, no storage - so `check-home.ts` can
 * drive it.
 *
 * HIS WORDS, AFTER I STRIPPED HOME TO A STATUS PAGE: "right after the sign up,
 * when you see the blank home screen... how does the user even know that
 * there is a voice agent present out there?... when the user comes in, you
 * just need to give the complete vibe of having a conversation." So Home opens
 * on the two of you, Xorics already talking: a line in its own bubble that
 * fits where you are (the first time, something left open, your room up, the
 * hour), a microphone to answer it, and things you could say, in your own
 * bubbles. Each one STARTS THAT CONVERSATION - it is carried in as your first
 * words and Xorics answers it - which is what the four starter buttons never
 * did (they only changed Xorics' first sentence, and went for it).
 */

export type SceneCtx = {
  /** Their name the way it is shown, or ''. */
  name: string;
  /** The local hour, 0-23. */
  hour: number;
  /** How many conversations with Xorics they have had. */
  talks: number;
  /** The newest conversation that ended with something left open. */
  leftOpen: { id: string; open: string } | null;
  /** Whole days since their last conversation, when there was one. */
  daysAway: number | null;
  /** Their doubt is up for a person, in their words. */
  room: { said: string; asks: string[] } | null;
  /**
   * They have never told Xorics who they are (27 Oct): its three questions
   * come first, said out loud in the next conversation - here, it says so.
   */
  untold?: boolean;
};

/**
 * What Xorics says, and what answering it does: pick up a conversation
 * (`pick`), carry their room's doubt in (`room`), or start fresh.
 */
export type XoLine = { text: string; pick?: string; room?: boolean };

/** How long ago counts as "it's been a while" - one missed day is not news. */
export const AWAY_DAYS = 3;

export function xoLine(c: SceneCtx): XoLine {
  const hi = c.name ? `Hey ${c.name}!` : 'Hey!';
  // The first time, before anything else: who it is, and that it talks.
  if (c.talks === 0) {
    return {
      text: c.untold
        ? `${hi} I'm Xorics, an AI you can talk to out loud. Three quick questions first, so I can help you properly. Ready?`
        : `${hi} I'm Xorics, an AI you can talk to out loud. What are you working on? Messy is fine.`,
    };
  }
  // A person comes first: while they wait, Xorics offers to think it through.
  if (c.room) {
    return { text: 'Your doubt is up for a person. Want to think it through with me while you wait?', room: true };
  }
  // Getting to know them is not optional; asked before anything left open.
  if (c.untold) {
    return { text: `${hi} Three quick questions before anything else, so I can help you properly and find you the right people.` };
  }
  if (c.leftOpen) {
    return { text: `Last time we stopped at ${trimmed(c.leftOpen.open, 70)}. Want to pick it up?`, pick: c.leftOpen.id };
  }
  if (c.daysAway !== null && c.daysAway >= AWAY_DAYS) {
    return { text: `${hi} It's been ${c.daysAway} days. What have you been coding?` };
  }
  const h = c.hour;
  if (h < 5) return { text: 'Up late? Tell me what’s keeping you up - code or otherwise.' };
  if (h < 12) return { text: 'Morning! What are we cracking today?' };
  if (h < 17) return { text: 'What are you working on this afternoon?' };
  if (h < 21) return { text: 'Evening! How did today’s coding go?' };
  return { text: 'Winding down? Talk me through what you did today - it sticks better out loud.' };
}

/** A lower-case start, no closing stop: it sits inside Xorics' sentence. */
function trimmed(s: string, n: number): string {
  let t = s.replace(/\s+/g, ' ').trim().replace(/[.?!]+$/, '');
  if (t.length > n) t = `${t.slice(0, n - 1).trimEnd()}…`;
  return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

/**
 * Things a student says to a friend who codes - in their voice, not ours.
 * Four kinds, so three of them always show the range: stuck on something,
 * wanting something explained, sharing what they did, and what next. Never
 * interview or placement prep (his 17 Sep correction), never one language.
 */
export const SAY: Record<'stuck' | 'explain' | 'share' | 'next', string[]> = {
  stuck: [
    'I’m stuck on sliding window. When do I shrink it?',
    'My DP is right but way too slow',
    'I keep getting TLE and I don’t know why',
    'Why does my recursion never stop?',
    'My binary search loops forever on some inputs',
  ],
  explain: [
    'Explain recursion like I’m five',
    'Why is binary search log n?',
    'When do I use BFS and when DFS?',
    'What is a hash map actually doing?',
    'Why do the fast and slow pointers meet?',
  ],
  share: [
    'I solved one today. Let me walk you through it',
    'I finally get two pointers. Let me explain it to you',
    'The contest went badly today',
    'I’ve been stuck on the same problem for two days',
  ],
  next: [
    'What should I learn after arrays?',
    'Quiz me on linked lists',
    'Give me a problem to think through',
    'How do I get better at graphs?',
  ],
};

const KINDS = ['stuck', 'explain', 'share', 'next'] as const;

/**
 * Three lines, each from a different kind, the same all day for the same
 * `seed` (the day) and different after each shuffle (`turn`).
 */
export function sayLines(seed: number, turn = 0, n = 3): string[] {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const kind = KINDS[(seed + turn + i) % KINDS.length];
    const pool = SAY[kind];
    out.push(pool[(seed * 7 + turn * 3 + i * 5) % pool.length]);
  }
  return out;
}

/** The day number in India, so the lines change at India's midnight. */
export function dayOf(ms: number): number {
  return Math.floor((ms + 5.5 * 3600_000) / 86_400_000);
}
