/**
 * Simulated students talking to the voice partner (23 October). NOT a suite:
 * it calls the real models with the real keys, so it spends free allowance.
 *   node server/sim-talk.ts            every student
 *   node server/sim-talk.ts pauser     one of them
 *
 * Why it exists: on 22 Oct the partner was tested with scripted, typed lines,
 * and none of what he hit on 23 Oct (cutting in, an interrogation after "I
 * don't know", no hello) could show up that way. Here a model plays a student
 * who thinks out loud - in chunks, with the pauses a person makes - and each
 * pause goes through the SHIPPING turn rules (`guessTurn`, `waitFor`, the
 * learned pauses) and the real "have they finished?" model. Every reply comes
 * from the real `talkIt`, with the notes made beside it as the browser does.
 * It prints each conversation with its timing, and flags what he complained
 * about: a cut-in, a question answered with a question after "I don't know",
 * more than one question in a reply.
 */

import { createJiti } from 'jiti';
import path from 'node:path';

const web = path.resolve(import.meta.dirname, '..');
process.loadEnvFile(path.join(web, '.env.local'));
const jiti = createJiti(path.join(web, 'src/lib/x.ts'), { alias: { '@': path.join(web, 'src') } });
const talk = (await jiti.import(path.join(web, 'src/lib/talk.ts'))) as typeof import('../src/lib/talk.ts');
const reader = (await jiti.import(path.join(web, 'src/lib/reader.ts'))) as typeof import('../src/lib/reader.ts');

type Segment = { text: string; pause_after_ms: number };
type Said = { who: 'them' | 'it'; text: string };

/** From their voice stopping to the words being back: the 700ms phrase cut plus the speech model. */
const TEXT_LAG_MS = 1150;
/** From taking the turn to the first sound of the reply, as measured on 22 Oct. */
const REPLY_LAG_MS = 2500;

const STUDENTS: Record<string, { doubt: string; persona: string }> = {
  pauser: {
    doubt:
      "In Floyd's cycle detection, why do the slow and fast pointers have to meet if there is a loop? You've written the code many times and it works, but you don't get why fast can't just skip over slow.",
    persona:
      'You think out loud slowly, often stopping 3 to 5 seconds in the middle of a sentence to think. You want to work it out together. At least twice when the partner asks you something you cannot work out, you just say "I don\'t know" or "hmm, not sure" - twice in a row at least once.',
  },
  impatient: {
    doubt:
      'Binary search on the answer, like Koko eating bananas: why is it okay to binary search on the speed? You do not see why the answer has to be monotonic.',
    persona:
      'You are short on time before a contest and a bit impatient. Once the partner has your doubt, you say you just want it explained, not a quiz. If it asks you questions instead of explaining, you get annoyed and say so.',
  },
  chatty: {
    doubt:
      'Longest substring without repeating characters with a sliding window: when you see a repeat, why do you jump left to one past where you last saw it, and why do you need max() there?',
    persona:
      'You start with small talk: you are tired, you did five problems today and you are a bit proud of one. Only then do you bring up your doubt. You say you are frustrated with it. You are friendly and share how you feel.',
  },
  rambler: {
    doubt:
      'Coin change, fewest coins: you thought taking the biggest coin first always works, then found it fails, and you do not get how the DP version decides.',
    persona:
      'You describe your problem messily and out of order, start explaining a wrong approach, and change your mind mid-way ("no wait, actually"). You want one small hint at a time, and you say so.',
  },
};

const STUDENT_SYSTEM = (s: { doubt: string; persona: string }) => `You role-play a college student in India talking OUT LOUD to an AI study partner on a coding-help app. What you say is transcribed from speech.

YOUR DOUBT (you do not know the answer): ${s.doubt}
YOUR PERSONA: ${s.persona}

Speak like a real student thinking aloud: fillers ("like", "basically", "um"), unfinished sentences, Indian English. Stay in character and never solve the doubt faster than this student would. Keep turns short (3 to 40 words) except when you first describe your problem.

Split your turn into the chunks you would say between pauses. pause_after_ms is the silence after a chunk: 300 to 900 for a breath, 1500 to 5000 when you stop mid-thought to think. The LAST chunk has pause_after_ms 0 - that is where you hand over.
Set "leave" true only when your doubt is solved and you are wrapping up, or you want to stop.

Reply with JSON only: {"segments":[{"text":"...","pause_after_ms":1200}],"leave":false}`;

async function studentSays(s: { doubt: string; persona: string }, convo: Said[]): Promise<{ segments: Segment[]; leave: boolean }> {
  const transcript = convo.map((t) => `${t.who === 'it' ? 'PARTNER' : 'YOU'}: ${t.text}`).join('\n');
  const user = `THE CONVERSATION SO FAR:\n${transcript}\n\nYour next turn, as JSON.`;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: STUDENT_SYSTEM(s) }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: { thinkingConfig: { thinkingLevel: 'minimal' }, responseMimeType: 'application/json', temperature: 0.9 },
        }),
        signal: AbortSignal.timeout(30_000),
      });
      const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
      const text = j.candidates?.[0]?.content?.parts?.find((p) => !p.thought && p.text)?.text;
      const parsed = JSON.parse(text ?? '') as { segments: Segment[]; leave?: boolean };
      if (parsed.segments?.length) return { segments: parsed.segments, leave: parsed.leave === true };
    } catch {
      // Tried again.
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error('the student never answered');
}

type Turned = {
  said: string;
  cutIns: { at: number; pause: number; fireAt: number; verdict: string; spokeOver: boolean }[];
  endVerdict: string;
  endWait: number;
  checks: number;
};

/**
 * One turn of theirs through the shipping turn rules. At every pause long
 * enough to end a phrase, the words so far get a verdict (our guess, or the
 * small model when the words cannot say) and a wait (from their pauses so
 * far). A pause they carried on after that outlasted the wait is a cut-in.
 */
async function theirTurn(segments: Segment[], partnerSaid: string, pauses: number[]): Promise<Turned> {
  let heard = '';
  const out: Turned = { said: '', cutIns: [], endVerdict: '', endWait: 0, checks: 0 };
  for (let i = 0; i < segments.length; i += 1) {
    heard = `${heard} ${segments[i].text}`.trim();
    const last = i === segments.length - 1;
    const pause = last ? Infinity : segments[i].pause_after_ms;
    if (pause < 700) {
      if (!last && talk.isPause(pause)) pauses.push(pause);
      continue;
    }
    let verdict = talk.guessTurn(heard);
    let checkMs = 0;
    if (verdict === 'unsure') {
      const began = Date.now();
      verdict = (await reader.checkTurn(partnerSaid, heard)) ?? 'unsure';
      checkMs = Date.now() - began;
      out.checks += 1;
    }
    const fireAt = Math.max(talk.waitFor(verdict, pauses), TEXT_LAG_MS + checkMs);
    if (last) {
      out.endVerdict = verdict;
      out.endWait = fireAt;
      break;
    }
    if (pause >= fireAt) out.cutIns.push({ at: i, pause, fireAt, verdict, spokeOver: pause >= fireAt + REPLY_LAG_MS });
    if (talk.isPause(pause)) pauses.push(pause);
  }
  out.said = heard;
  return out;
}

const questions = (s: string) => (s.match(/\?/g) ?? []).length;

async function simulate(name: string) {
  const s = STUDENTS[name];
  const convo: Said[] = [{ who: 'it', text: talk.OPENING_LINE }];
  const pauses: number[] = [];
  let plan: import('../src/lib/talk.ts').Plan | null = null;
  let way: import('../src/lib/talk.ts').Way | null = null;
  let plannedFrom = 0;
  const flags: string[] = [];
  let cutIns = 0;
  let spokeOver = 0;
  console.log(`\n================ ${name.toUpperCase()} ================`);
  console.log(`IT: ${talk.OPENING_LINE}`);

  for (let turn = 0; turn < 9; turn += 1) {
    const { segments, leave } = await studentSays(s, convo);
    const lastIt = convo[convo.length - 1]?.text ?? '';
    const t = await theirTurn(segments, lastIt, pauses);
    cutIns += t.cutIns.length;
    spokeOver += t.cutIns.filter((c) => c.spokeOver).length;
    const chunks = segments.map((g, i) => `${g.text}${i < segments.length - 1 ? ` [${(g.pause_after_ms / 1000).toFixed(1)}s]` : ''}`).join(' ');
    console.log(`\nTHEM: ${chunks}`);
    for (const c of t.cutIns) {
      console.log(`   !! CUT IN after chunk ${c.at + 1}: they paused ${(c.pause / 1000).toFixed(1)}s, we took it at ${(c.fireAt / 1000).toFixed(1)}s (${c.verdict})${c.spokeOver ? ' - and would have SPOKEN OVER them' : ''}`);
    }
    console.log(`   turn taken ${(t.endWait / 1000).toFixed(1)}s after they stopped (${t.endVerdict}; ${t.checks} check${t.checks === 1 ? '' : 's'})`);
    convo.push({ who: 'them', text: t.said });
    if (leave) {
      console.log('   (they leave)');
      break;
    }

    // As the browser does: no notes yet and enough said - the notes are made
    // and the doubt is said back; otherwise an ordinary reply.
    const asked = talk.asked(t.said);
    if (asked === 'answer') way = 'explain';
    const count = talk.wordCount(talk.theirWords(convo));
    const began = Date.now();
    let reply: { say: string; way: import('../src/lib/talk.ts').Way | null; wrap: boolean; by: string | null } | null = null;
    if (!plan && count >= talk.PLAN_AFTER_WORDS && count >= plannedFrom + talk.PLAN_AFTER_WORDS) {
      plannedFrom = count;
      const made = await reader.planIt(talk.theirWords(convo));
      if (made.plan && made.back) {
        plan = made.plan;
        reply = { say: made.back, way: null, wrap: false, by: `${made.reader.by ?? 'none'} (notes, said back)` };
      }
    }
    reply ??= await reader.talkIt({ plan, way, turns: convo });
    const ms = Date.now() - began;
    if (!reply) {
      console.log(`IT: (no model answered in ${ms}ms) ${talk.LOST_LINE}`);
      convo.push({ who: 'it', text: talk.LOST_LINE });
      flags.push(`turn ${turn + 1}: no model answered`);
      continue;
    }
    if (reply.way) way = reply.way;
    console.log(`IT (${(ms / 1000).toFixed(1)}s, ${reply.by}${reply.way ? `, way=${reply.way}` : ''}${reply.wrap ? ', WRAP' : ''}): ${reply.say}`);

    if (questions(reply.say) > 1) flags.push(`turn ${turn + 1}: ${questions(reply.say)} questions in one reply`);
    if (talk.soundsStuck(t.said) && reply.say.trim().endsWith('?') && reply.say.split(/[.!?]/).filter((x) => x.trim()).length <= 1) {
      flags.push(`turn ${turn + 1}: "I don't know" answered with only a question`);
    }
    if (way === 'explain' && /\?$/.test(reply.say) && reply.say.split(/[.!]/).filter((x) => x.trim()).length <= 1) {
      flags.push(`turn ${turn + 1}: asked to explain, answered with a question`);
    }
    convo.push({ who: 'it', text: reply.say });
    if (reply.wrap) break;
  }
  console.log(`\n-- ${name}: cut in ${cutIns} times (spoke over them ${spokeOver}); learned pauses ${pauses.map((p) => (p / 1000).toFixed(1)).join(' ')}`);
  console.log(`-- flags: ${flags.length ? flags.join(' | ') : 'none'}`);
  return { name, cutIns, spokeOver, flags };
}

const only = process.argv[2];
const results = [];
for (const name of Object.keys(STUDENTS)) {
  if (only && only !== name) continue;
  results.push(await simulate(name));
}
console.log('\n================ SUMMARY ================');
for (const r of results) console.log(`${r.name}: cut-ins ${r.cutIns} (spoke over ${r.spokeOver}), flags ${r.flags.length}`);
