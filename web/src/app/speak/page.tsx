'use client';

/**
 * Speak.
 *
 * The first screen of the product and the one that has to earn it. No form, no
 * topic, no level: somebody talks, and watches their own sentence get weighed
 * in front of them while the margin fills with what we think we picked up.
 *
 * ONE SURFACE, ALWAYS EDITABLE. Speaking and writing are not two modes here.
 * Recognition drops finished phrases into the same text the person can reach
 * into at any moment, so a mangled word gets fixed mid-sentence without
 * stopping the microphone. Anything else would mean choosing between being
 * heard and being understood correctly.
 *
 * Everything the system adds is marked for how sure it is, and anything it is
 * guessing at can be waved off on the spot. The system proposes; the person
 * disposes. And it never tells anybody they have said enough - the more
 * somebody says, the more there is to read.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dock } from '@/components/Dock';
import { Icon } from '@/components/Icons';
import { applyRepair, repairs, wordCount, type Notice, type Repair } from '@/lib/reading';
import { useReading } from '@/lib/understand';
import { screen, type Screen } from '@/lib/language';
import { DOUBT_HELD, doubtHeld, mostlyMash } from '@/lib/moderation';
import { forget, keep, useSpoken } from '@/lib/session';
import { clear as clearNudge, useNudge, type Nudge } from '@/lib/nudge';
import { useUser } from '@/lib/use-user';
import { mustCheck, useChecks } from '@/lib/checks';
import { mustIntroduce, useIntroduced } from '@/lib/intros';
// The one editable surface, and the caret rule that governs it. Shared with the
// debrief, because two implementations of that rule is how it drifts back into
// dragging somebody's cursor backwards mid-sentence.
import { fit, Stage, useSaying } from '@/components/Saying';
import { Panel } from '@/components/ui';

/** Past this the surface scrolls rather than pushing the footer off the page. */
const SURFACE_MAX = 'min(48vh, 460px)';

/**
 * How long the text must sit still before the draft is written down.
 *
 * Short, because the whole point is surviving something abrupt - a reload, a
 * killed tab, a mis-tap - and a long debounce is a window in which it is still
 * lost. It writes to this tab's sessionStorage and nowhere else, which is the
 * same promise `readBack` makes and for the same reason.
 */
const DRAFT_AFTER = 600;

/**
 * THE CHECKS COME HERE, where the session starts (his call, 17 September):
 * with the switch on, somebody signed in who has not given a birthday, a
 * number and an email goes to /verify first and comes back to this screen -
 * before a microphone opens or a word is spent. With the switch off (today)
 * this does nothing. Signed out is unchanged: reading already asks them to
 * sign in, and the checks belong to an account.
 */
export default function SpeakPage() {
  const router = useRouter();
  const { user } = useUser();
  const unchecked = mustCheck(useChecks(user?.id ?? null));
  // Xorics' three questions come before a doubt goes up for a person (27 Oct).
  const introduced = useIntroduced(user?.id ?? null);
  const untold = mustIntroduce(introduced, user?.id ?? null);
  const knowing = Boolean(user) && introduced === 'unknown';

  useEffect(() => {
    if (unchecked) router.replace('/verify?next=/speak');
    else if (untold) router.replace('/hello?next=/speak');
  }, [unchecked, untold, router]);

  if (unchecked || untold || knowing) return <main className="min-h-dvh" />;
  return <Speak />;
}

function Speak() {
  const router = useRouter();

  // What is already in this tab, if they have been here before in this session
  // - which is exactly what happens when they refuse a reading and come back to
  // say it again. Coming back must not cost somebody their sentence.
  const { spoken } = useSpoken();

  // What is on screen when they arrive is whatever came back with them, and the
  // microphone time they already spent is added on, because it is all time spent
  // on the same thing.
  const saying = useSaying(spoken?.text ?? '', spoken?.seconds ?? 0);
  const { text, speech, seconds, focus } = saying;

  const [waved, setWaved] = useState<Set<string>>(new Set());
  // Read it back has been pressed and is waiting for the last words. One press
  // is one read-back: a second one used to start the wait again and could lose
  // the end of the sentence.
  const [moving, setMoving] = useState(false);

  /**
   * The sentence survives leaving this screen, and survives a reload.
   *
   * It did not before: what somebody had said lived in component state until
   * they pressed *read it back*, so a reload, a phone killing a background tab,
   * a mis-tap on the back gesture or a trip to the write-ups took the whole
   * thing. That is the worst thing this screen can do, because the sentence is
   * the one somebody had to work up to saying out loud. It is also what made a
   * link out of here unsafe to offer, and the way on is above.
   *
   * `seconds` IS DELIBERATELY NOT WRITTEN HERE, and it is the trap in this.
   * `useSaying` takes the stored seconds as `carriedSeconds` and adds its own
   * ticks to them, so writing the running total back would be read as carried
   * time on the next render and counted twice, over and over. The true total is
   * written once, by `readBack`. What a reload costs is the clock, not the
   * words - the right way round.
   */
  useEffect(() => {
    if (!text.trim()) return;
    const timer = setTimeout(() => {
      keep({
        text,
        seconds: spoken?.seconds ?? 0,
        takenOut: Array.from(new Set([...(spoken?.takenOut ?? []), ...waved])),
      });
    }, DRAFT_AFTER);
    return () => clearTimeout(timer);
  }, [text, waved, spoken]);

  // The one thing we are holding for them from last time, if it is due. Read
  // once per mount rather than on a ticking clock: a reminder that appeared
  // halfway through somebody's sentence would be the product interrupting them.
  const { user } = useUser();
  const [now] = useState(() => Date.now());
  const nudge = useNudge(user?.id ?? null, now);

  const fix = useCallback(
    (repair: Repair) => {
      saying.set(applyRepair(text, repair));
    },
    [saying, text],
  );

  // Refused on the reading and carried back here, so nothing we have been told
  // is wrong comes back while they are correcting it.
  const dropped = useMemo(() => spoken?.takenOut ?? [], [spoken]);

  // The margin is the part that has to actually understand, so it asks the
  // model - but only of settled text, and only once they have paused. Sending
  // words the engine has not finished deciding on spends a call on a sentence
  // that is about to change.
  // Live: one read as soon as there is something to read, a couple more only if
  // they say something genuinely new - and then one reserved read the moment
  // they stop, which is what makes the read-back instant instead of making them
  // wait for it. The rule, and what a doubt costs under it, are in `margin.ts`.
  const margin = useReading(text, dropped, 2000, true);

  // Read on every change, which means every keystroke AND every phrase the
  // microphone finishes - somebody who said it out loud gets checked the moment
  // the words settle, not only when they press the button. Settled text only:
  // warning about a word the engine has not finished deciding on would accuse
  // people of things they did not say.
  const flagged = useMemo(() => screen(text), [text]);
  // A number, an email or a handle. Everybody in Rooms reads a doubt, and the
  // promise is that nobody here ever has to hand one over (moderation.ts).
  const held = useMemo(() => doubtHeld(text) !== null, [text]);
  // Mostly keyboard mash does not go up either: everybody in Rooms reads it.
  const junk = useMemo(() => mostlyMash(text), [text]);
  // Only the settled text is offered for repair. Suggesting a fix to words the
  // engine has not finished deciding on would be arguing with a moving target.
  const mishears = useMemo(() => repairs(text), [text]);
  const notices = margin.notices.filter((n) => !waved.has(n.text) && !dropped.includes(n.text));
  const said = wordCount(text);

  const listen = useCallback(() => {
    speech.start();
    focus();
  }, [speech, focus]);

  // Speaking and editing share a keyboard, so the microphone toggle cannot be
  // the space bar. Escape is not a character anybody types into a sentence.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (speech.listening) speech.stop();
      else listen();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [speech, listen]);

  /**
   * Hand it to the paper turn.
   *
   * The text goes into this tab's storage and nowhere else. Not the URL: that
   * would put the most personal sentence in the product into browser history
   * and into every log between here and the server, for a screen that exists
   * to say we do not keep it.
   */
  const readBack = useCallback(async () => {
    if (moving) return;
    setMoving(true);
    // Words still being heard go with it - pressing mid-sentence must not
    // cost the end of the sentence. Since 21 Oct the last phrase is still
    // with the speech model for half a second, so this waits for it.
    const tail = await speech.finish();
    const all = tail ? `${text} ${tail}`.trim() : text;
    speech.stop();
    // Pressed mid-word and nothing came of it: stay, rather than reading back nothing.
    if (!all.trim()) {
      setMoving(false);
      return;
    }
    // Anything waved away in the margin travels with it. Being told "that is
    // not it" here and then being shown it again one screen later would make
    // the refusal look decorative.
    const out = Array.from(new Set([...(spoken?.takenOut ?? []), ...waved]));
    keep({ text: all, seconds, takenOut: out });
    router.push('/understood');
  }, [moving, speech, text, seconds, spoken, waved, router]);

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <main className="flex min-h-screen flex-col">
      <header className="page-head">
        <p className="eyebrow">SAY WHAT YOU&rsquo;RE STUCK ON</p>
        {/* "NOTHING IS KEPT" came out when doubts started outliving the tab.
            The sentence you post is now kept until you close it - that is the
            whole point of the lobby working - so the claim had to go rather
            than quietly become untrue. What is left is the part that is still
            true and the part that matters most: a room is peer to peer and
            never reaches us. */}
        <p className="t-label hidden md:block md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          {/* "NOTHING YOU SAY LEAVES THIS BROWSER" stood here for the
              browser's engine until 21 Oct, and it was false: Chrome sends
              the audio to Google to be turned into text. */}
          {/* The browser's own engine sends the audio to its maker's speech
              service - so that is what is said when it is the one hearing. */}
          {speech.engine === 'model'
            ? 'WE NEVER KEEP YOUR VOICE'
            : speech.engine === 'browser'
              ? 'YOUR BROWSER’S OWN SPEECH SERVICE HEARS THIS'
              : 'TYPE IT HERE'}
        </p>
      </header>

      <div className="flex flex-col gap-4 px-5 pt-6 empty:hidden md:px-16">
        <Reminder nudge={nudge} onClear={() => user && clearNudge(user.id)} />
        <TakenOut lines={spoken?.takenOut ?? []} />
      </div>

      {/*
        THE STAGE AND THE MARGIN, 24 SEPTEMBER. His words: "the amount of space
        that is occupied for speaking... versus as we speak, there has to be
        some basic UI manners". It was a 246px column of caps on the left, the
        sentence floating on the black to its right, and the microphone a
        square far below. Now the sentence is in the framed stage every
        speaking screen shares (its head says whether it is listening, its edge
        lights while it is), and what we are picking up is a panel of its own
        beside it - a third of the width, with something to say when empty.
        On a phone your own words come first; reading our guesses before your
        own sentence gets the order of the whole product backwards.
      */}
      <div className="grid flex-1 content-start gap-5 px-5 pt-6 md:px-16 md:pt-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <section className="min-w-0">
          <Stage
            saying={saying}
            label="YOUR DOUBT"
            clock={clock}
            marked={flagged.marked}
            placeholder={[
              'Press the microphone and just say it. Or type.',
              'Go on, then. What are you stuck on?',
            ]}
            maxHeight={SURFACE_MAX}
            minHeight="min(30vh, 280px)"
            type={fit(text.length)}
            after={
              <>
                <Warning screen={flagged} held={held} junk={junk} />
                <Mishears repairs={mishears} onFix={fix} />
              </>
            }
          />
        </section>

        <aside className="min-w-0">
          <Margin
            notices={notices}
            empty={said === 0}
            reading={margin.reading}
            onWave={(t) => setWaved((prev) => new Set(prev).add(t))}
          />
        </aside>
      </div>

      <Footer
        listening={speech.listening}
        supported={speech.supported}
        said={said}
        hearing={speech.interim.length > 0}
        moving={moving}
        barred={flagged.level === 'mostly' || held || junk}
        onListen={listen}
        onStop={speech.stop}
        onRead={readBack}
        onClear={() => {
          saying.clear();
          setWaved(new Set());
          forget();
        }}
      />
    </main>
  );
}

/* ---- pieces ------------------------------------------------------------ */

/**
 * A misheard phrase, offered back as a question.
 *
 * Never applied on its own. The engine got a word wrong; guessing silently at
 * what was meant would be the same failure as guessing silently about a person,
 * just one layer down.
 */
/**
 * What we would not put in front of a stranger.
 *
 * Two situations, two answers. A word inside a real doubt is a warning and a
 * chance to fix it - people swear at graph problems at one in the morning and
 * the engine mishears Indian English constantly, so this has to be survivable.
 * A passage that is only the abuse is a different thing and does not travel.
 *
 * The flagged word is always quoted back. That is the whole point: if we got it
 * wrong, the only way anybody can tell is by seeing which word we meant.
 */
function Warning({ screen, held, junk }: { screen: Screen; held: boolean; junk: boolean }) {
  const line =
    junk && !held && screen.level !== 'mostly'
      ? 'THAT DOESN’T READ AS WORDS YET.'
      : held && screen.level !== 'mostly'
        ? DOUBT_HELD
        : screen.level === 'clear'
          ? null
          : screen.level === 'mostly'
            ? 'THIS IS NOT GOING TO A ROOM.'
            : `WE HEARD ${screen.flags.map((f) => `“${f.word}”`).join(', ')} IN THERE.`;
  if (!line) return null;
  return (
    <p className="settle t-label mt-6 max-w-[66ch]" style={{ color: 'var(--accent)' }}>
      {line}
    </p>
  );
}

function Mishears({ repairs, onFix }: { repairs: Repair[]; onFix: (r: Repair) => void }) {
  if (repairs.length === 0) return null;
  return (
    <ul className="mt-6 flex flex-wrap gap-2">
      {repairs.map((r) => (
        <li key={r.heard} className="settle">
          <button type="button" onClick={() => onFix(r)} className="chip is-accent" style={{ cursor: 'pointer' }}>
            <span style={{ color: 'var(--on-ink-faint)' }}>&ldquo;{r.heard}&rdquo; &rarr;</span>
            &ldquo;{r.meant}&rdquo;?
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * The one thing we said we would remind them of.
 *
 * From the debrief, and it is the only thing in the product that carries over
 * from one visit to the next besides the record itself. There is exactly one,
 * it expires on its own after four days, and nothing about it is counted -
 * no streak, no missed, no tally. See `nudge.ts`: the moment this becomes a
 * backlog it is a to-do app with a guilt counter, and the product's one rule
 * is that there is nothing to scroll.
 */
function Reminder({ nudge, onClear }: { nudge: Nudge | null; onClear: () => void }) {
  if (!nudge) return null;

  return (
    <section className="card settle flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
      <div className="min-w-0">
        <p className="eyebrow">AFTER YOUR LAST ROOM, YOU ASKED TO BE REMINDED</p>
        <p className="t-lede mt-1.5" style={{ fontWeight: 650 }}>
          {nudge.what}
        </p>
        {nudge.because && (
          <p className="t-read mt-1" style={{ color: 'var(--on-ink-label)' }}>
            {nudge.because}
          </p>
        )}
      </div>
      <button type="button" onClick={onClear} className="btn-quiet shrink-0">
        <Icon name="check" size={16} />
        DONE WITH THIS
      </button>
    </section>
  );
}

/**
 * What we said, now taken out.
 *
 * Somebody who has just refused a reading lands back here with the microphone
 * waiting, and the first thing they have to see is that the refusal actually
 * landed. A correction that leaves no trace asks them to take our word for it,
 * on the one screen where our word is the thing in question.
 */
function TakenOut({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;

  const latest = lines[lines.length - 1];
  const earlier = lines.length - 1;

  return (
    <section className="card settle px-5 py-4 md:px-6">
      <p className="eyebrow">
        TAKEN OUT {earlier > 0 && <b>+{earlier} BEFORE IT</b>}
      </p>
      <p
        className="t-lede mt-1.5"
        style={{
          color: 'var(--on-ink-faint)',
          textDecoration: 'line-through',
          textDecorationColor: 'var(--accent)',
          textDecorationThickness: '2px',
        }}
      >
        {latest}
      </p>
      <p className="t-label mt-1">SO WHAT IS IT? SAY THE PART WE GOT WRONG.</p>
    </section>
  );
}

/**
 * What we are picking up, beside the stage. A panel of its own with something
 * to say when there is nothing yet - it was "nothing yet" in dim caps at the
 * top of an empty column. Every guess keeps its way to say no.
 */
function Margin({
  notices,
  empty,
  reading,
  onWave,
}: {
  notices: Notice[];
  empty: boolean;
  /** A read is out. The dot breathes; nothing else says anything about it. */
  reading: boolean;
  onWave: (text: string) => void;
}) {
  return (
    <Panel
      title="WHAT WE’RE PICKING UP"
      meta={reading ? <i className="live-dot is-on" aria-label="Reading" /> : null}
    >
      {empty ? (
        <div className="panel-empty">
          <span className="grid h-9 w-9 place-items-center" style={{ border: '1px solid var(--ink-edge)', color: 'var(--on-ink-faint)' }}>
            <Icon name="notes" size={18} />
          </span>
          <span>As you talk, what you&rsquo;re asking and where it seems to go wrong show up here.</span>
        </div>
      ) : notices.length === 0 ? (
        <p className="panel-empty">{reading ? 'Reading what you said…' : 'Keep going. The question in it shows up here.'}</p>
      ) : (
        <ul className="rows">
          {notices.map((n) => (
            <li key={n.text} className="settle px-5 py-4">
              {n.wall && (
                <p className="t-label" style={{ color: 'var(--accent)' }}>
                  WHERE IT BREAKS{n.confident ? '' : ' · A GUESS'}
                </p>
              )}
              <p
                className="t-read"
                style={{ color: 'var(--on-ink)', lineHeight: 1.4, fontWeight: n.wall ? 600 : 400 }}
              >
                {n.text.charAt(0).toUpperCase() + n.text.slice(1)}
              </p>
              {n.detail && (
                <p className="t-read mt-0.5" style={{ color: 'var(--on-ink-label)', lineHeight: 1.4 }}>
                  {n.detail}
                </p>
              )}
              {!n.confident && (
                <button type="button" onClick={() => onWave(n.text)} className="btn-quiet" style={{ minHeight: 34 }}>
                  THAT&rsquo;S NOT IT
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/**
 * The foot of the screen: the microphone dock.
 *
 * THERE WERE TWO MICROPHONES HERE. A caps START THE MICROPHONE above, and a
 * 44px square at the far left of a 1149px bar below it, beside READ IT BACK TO
 * ME in 15px caps - the primary action of the first screen in the product set
 * in its smallest type. One control now, bottom centre, the same on every
 * screen where somebody talks. See Dock.tsx.
 *
 * The line along the dock's top edge is how much has been said, and it is
 * deliberately not a progress bar: it approaches the full width and never
 * arrives, because there is no point at which somebody has said enough.
 */
function Footer({
  listening,
  supported,
  said,
  hearing,
  moving,
  barred,
  onListen,
  onStop,
  onRead,
  onClear,
}: {
  listening: boolean;
  supported: boolean;
  said: number;
  /** Words still on their way from the speech model - pressing now waits for them. */
  hearing: boolean;
  /** Pressed, and waiting for the last words. */
  moving: boolean;
  /** Abuse rather than a doubt, or a number, email or handle in it. It does not go to a room. */
  barred: boolean;
  onListen: () => void;
  onStop: () => void;
  onRead: () => void;
  onClear: () => void;
}) {
  // Barred is not "you have not said enough" - that judgement is never ours.
  // It is that there is a person on the other end of this.
  const ready = (said > 0 || hearing) && !barred;

  return (
    <>
      <div aria-hidden className="h-8 shrink-0" />
      <Dock
        listening={listening}
        supported={supported}
        onMic={listening ? onStop : onListen}
        said={said}
        left={
          ready ? (
            <button type="button" onClick={onClear} className="btn-quiet">
              CLEAR IT
            </button>
          ) : null
        }
        right={
          <button type="button" disabled={!ready || moving} onClick={onRead} className="btn btn-primary">
            {moving ? 'Reading it…' : 'Read it back'}
            <Icon name="arrow" size={18} />
          </button>
        }
      />
    </>
  );
}
