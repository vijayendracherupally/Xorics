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
import { type Engine } from '@/lib/listen';
import { useReading } from '@/lib/understand';
import { screen, type Screen } from '@/lib/language';
import { DOUBT_HELD, doubtHeld, mostlyMash } from '@/lib/moderation';
import { forget, keep, useSpoken } from '@/lib/session';
import { clear as clearNudge, useNudge, type Nudge } from '@/lib/nudge';
import { useUser } from '@/lib/use-user';
import { mustCheck, useChecks } from '@/lib/checks';
// The one editable surface, and the caret rule that governs it. Shared with the
// debrief, because two implementations of that rule is how it drifts back into
// dragging somebody's cursor backwards mid-sentence.
import { fit, MicNotes, Surface, useSaying } from '@/components/Saying';

/** Past this the surface scrolls rather than pushing the footer off the page. */
const SURFACE_MAX = 'min(46vh, 420px)';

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

  useEffect(() => {
    if (unchecked) router.replace('/verify?next=/speak');
  }, [unchecked, router]);

  if (unchecked) return <main className="min-h-dvh" />;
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
  const readBack = useCallback(() => {
    speech.stop();
    // Anything waved away in the margin travels with it. Being told "that is
    // not it" here and then being shown it again one screen later would make
    // the refusal look decorative.
    const out = Array.from(new Set([...(spoken?.takenOut ?? []), ...waved]));
    keep({ text, seconds, takenOut: out });
    router.push('/understood');
  }, [speech, text, seconds, spoken, waved, router]);

  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <main className="flex min-h-screen flex-col">
      <Header
        listening={speech.listening}
        reconnecting={speech.reconnecting}
        clock={clock}
        blocked={speech.blocked}
        engine={speech.engine}
      />

      <Reminder nudge={nudge} onClear={() => user && clearNudge(user.id)} />

      <TakenOut lines={spoken?.takenOut ?? []} />

      <div className="flex flex-1 flex-col gap-10 px-5 pt-12 md:flex-row md:gap-14 md:px-16">
        {/* On a phone your own words come first; the margin is a margin, and
            reading our guesses before your own sentence gets the order of the
            whole product backwards. */}
        <aside className="order-2 w-full shrink-0 md:order-1 md:w-[246px]">
          <Margin
            notices={notices}
            empty={said === 0}
            reading={margin.reading}
            onWave={(t) => setWaved((prev) => new Set(prev).add(t))}
          />
        </aside>

        {/* flex-1 only beside the margin. Stacked on a phone it stretched this
            column to fill the screen and pushed the margin to the very bottom,
            under a band of empty black. */}
        <section className="order-1 min-w-0 md:order-2 md:flex-1">
          <Surface
            saying={saying}
            marked={flagged.marked}
            label="What you are stuck on"
            placeholder={[
              // The fixing is the hint's line under the surface; saying it
              // here as well put the same sentence on screen twice.
              'Press the microphone and just say it.',
              'Go on, then. What are you stuck on?',
            ]}
            maxHeight={SURFACE_MAX}
            type={fit(text.length + speech.interim.length)}
          />
          <Warning screen={flagged} held={held} junk={junk} />
          <Mishears repairs={mishears} onFix={fix} />
          <MicNotes speech={speech} />
        </section>
      </div>

      <Footer
        listening={speech.listening}
        supported={speech.supported}
        said={said}
        correcting={(spoken?.takenOut.length ?? 0) > 0}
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

function Header({
  listening,
  reconnecting,
  clock,
  blocked,
  engine,
}: {
  listening: boolean;
  reconnecting: boolean;
  clock: string;
  blocked: string | null;
  engine: Engine;
}) {
  const state = reconnecting
    ? 'RECONNECTING'
    : listening
      ? 'LISTENING'
      : blocked
        ? 'MICROPHONE OFF'
        : 'PAUSED';
  return (
    <header className="page-head">
      <div className="t-label">
        {/*
          THIS SCREEN WAS A DEAD END until 9 September - no link on it at all -
          and then it had one, a 15px wordmark. Since 10 September the frame
          carries every way out (the rail on a laptop, a close on a phone),
          which is safe because the sentence survives leaving; see the draft
          note in `SpeakPage`.
        */}
        <span
          className={listening ? 'breathe' : ''}
          style={{ color: listening ? 'var(--accent)' : 'var(--on-ink-drop)' }}
        >
          ●
        </span>
        {'  '}
        {state}
        {'  /  '}
        {clock}
      </div>
      <div className="t-label hidden text-right md:block" style={{ color: 'var(--on-ink-faint)' }}>
        {/* The Escape hint moved onto the microphone's own tooltip.
            "NOTHING IS KEPT" came out when doubts started outliving the tab.
            The sentence you post is now kept until you close it - that is the
            whole point of the lobby working - so the claim had to go rather
            than quietly become untrue. What is left is the part that is still
            true and the part that matters most: a room is peer to peer and
            never reaches us. */}
        {engine !== 'model'
          ? 'NOTHING YOU SAY LEAVES THIS BROWSER'
          : 'NOTHING SAID IN A ROOM EVER LEAVES'}
      </div>
    </header>
  );
}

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
  if (junk && !held && screen.level !== 'mostly') {
    return (
      <p className="settle t-label mt-10 max-w-[66ch]" style={{ color: 'var(--accent)' }}>
        THAT DOESN&rsquo;T READ AS WORDS YET.
      </p>
    );
  }
  if (held && screen.level !== 'mostly') {
    return (
      <p className="settle t-label mt-10 max-w-[66ch]" style={{ color: 'var(--accent)' }}>
        {DOUBT_HELD}
      </p>
    );
  }
  if (screen.level === 'clear') return null;

  const words = screen.flags.map((f) => `“${f.word}”`).join(', ');

  if (screen.level === 'mostly') {
    return (
      <p className="settle t-label mt-10 max-w-[66ch]" style={{ color: 'var(--accent)' }}>
        THIS IS NOT GOING TO A ROOM.
      </p>
    );
  }

  return (
    <p className="settle t-label mt-10 max-w-[66ch]" style={{ color: 'var(--accent)' }}>
      WE HEARD {words} IN THERE.
    </p>
  );
}

function Mishears({ repairs, onFix }: { repairs: Repair[]; onFix: (r: Repair) => void }) {
  if (repairs.length === 0) return null;
  return (
    <ul className="mt-9 flex flex-col gap-3">
      {repairs.map((r) => (
        <li key={r.heard} className="settle flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
            HEARD &ldquo;{r.heard}&rdquo; &mdash; DID YOU MEAN
          </span>
          <button
            type="button"
            onClick={() => onFix(r)}
            className="t-label cursor-pointer underline decoration-1 underline-offset-4"
            style={{ color: 'var(--accent)' }}
          >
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
    <div className="mt-9 px-5 pt-7 md:px-16" style={{ borderTop: '1px solid var(--ink-rule)' }}>
      <p className="t-label" style={{ color: 'var(--accent)' }}>
        AFTER YOUR LAST ROOM, YOU ASKED TO BE REMINDED OF THIS
      </p>
      <p
        className="mt-3 max-w-[24ch] t-head"
        style={{ lineHeight: 1.1, letterSpacing: '-0.03em', fontWeight: 700 }}
      >
        {nudge.what}
      </p>
      {nudge.because && (
        <p className="t-label mt-2 max-w-[74ch]" style={{ color: 'var(--on-ink-label)' }}>
          {nudge.because}
        </p>
      )}
      <button
        type="button"
        onClick={onClear}
        className="t-label mt-2 cursor-pointer underline decoration-1 underline-offset-4"
        style={{ color: 'var(--on-ink-faint)' }}
      >
        DONE WITH THIS
      </button>
    </div>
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
    <div className="mt-9 px-5 pt-7 md:px-16" style={{ borderTop: '1px solid var(--ink-rule)' }}>
      <p className="t-label">TAKEN OUT</p>
      <p
        className="mt-3 max-w-[34ch] t-head"
        style={{
          lineHeight: 1.15,
          letterSpacing: '-0.028em',
          color: 'var(--on-ink-faint)',
          textDecoration: 'line-through',
          textDecorationColor: 'var(--accent)',
          textDecorationThickness: '2px',
        }}
      >
        {latest}
      </p>
      {earlier > 0 && (
        <p className="t-label mt-3" style={{ color: 'var(--on-ink-faint)' }}>
          {earlier} OTHER{earlier === 1 ? '' : 'S'} BEFORE IT
        </p>
      )}
    </div>
  );
}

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
    <div>
      <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
        WHAT WE ARE PICKING UP
        {reading && (
          <>
            {'  '}
            <span className="breathe" style={{ color: 'var(--accent)' }}>
              ●
            </span>
          </>
        )}
      </p>

      {empty && (
        <p className="t-label mt-6" style={{ color: 'var(--on-ink-drop)' }}>
          nothing yet
        </p>
      )}

      <ul className="mt-6 flex flex-col gap-7">
        {notices.map((n) => (
          <li key={n.text} className="settle">
            <p
              className="t-label"
              style={{ color: n.wall ? 'var(--accent)' : 'var(--on-ink-label)' }}
            >
              {n.text}
            </p>
            {n.detail && (
              <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
                {n.detail}
              </p>
            )}
            {!n.confident && (
              <button
                type="button"
                onClick={() => onWave(n.text)}
                className="t-label mt-1 cursor-pointer underline decoration-1 underline-offset-4"
                style={{ color: 'var(--on-ink-faint)' }}
              >
                that is not it
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The foot of the screen: one line of what to do, and the microphone dock.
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
  correcting,
  barred,
  onListen,
  onStop,
  onRead,
  onClear,
}: {
  listening: boolean;
  supported: boolean;
  said: number;
  correcting: boolean;
  /** Abuse rather than a doubt, or a number, email or handle in it. It does not go to a room. */
  barred: boolean;
  onListen: () => void;
  onStop: () => void;
  onRead: () => void;
  onClear: () => void;
}) {
  // Barred is not "you have not said enough" - that judgement is never ours.
  // It is that there is a person on the other end of this.
  const ready = said > 0 && !barred;

  return (
    <>
      {/* One line, and only when it tells them something: they have just said
          we got it wrong. The running commentary that used to sit here -
          "the more you say, the more there is to read" - was us talking. */}
      {correcting ? (
        <p className="t-label px-5 pb-4 pt-10 md:px-16" style={{ color: 'var(--on-ink-label)' }}>
          SO WHAT IS IT? SAY THE PART WE GOT WRONG.
        </p>
      ) : (
        <div className="pt-10" />
      )}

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
          <button type="button" disabled={!ready} onClick={onRead} className="btn btn-primary">
            Read it back
            <Icon name="arrow" size={18} />
          </button>
        }
      />
    </>
  );
}
