'use client';

/**
 * Before your first doubt: a birthday that says 18 or over, a checked mobile
 * number, a checked email. His rule, 15 September - a username and a password
 * are enough to read and to write, not to be put in a room with a stranger.
 * And 17 September: asked when somebody first presses Speak, where the session
 * starts, rather than at sign-up - and the age as a date of birth, not a tick.
 *
 * WHY THREE AND WHY HERE. A new account used to take seconds, so a suspension
 * cost a bad actor one sign-up, and the matcher steers every newcomer to its
 * steadiest people. One number and one inbox per person makes both safe. The
 * database decides (checks.sql); this page is where the codes are typed.
 *
 * Nothing here is shown to anybody else, ever, and the copy says so once. It
 * is not a form in the product's sense - three short things, each done on its
 * own, in any order, and a way on once all three are.
 *
 * A flow; You stays lit. Ink, like /account and /recovery.
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/lib/use-user';
import {
  confirmAdult,
  confirmEmailCode,
  confirmPhoneCode,
  refreshChecks,
  sendEmailCode,
  sendPhoneCode,
  useChecks,
  type Checks,
  type EmailChecked,
  type EmailSent,
  type PhoneChecked,
  type PhoneSent,
} from '@/lib/checks';
import { cleanCode, looksLikeCode, looksLikeEmail, phoneDigits } from '@/lib/contact';
import { judgeBirthday, localDay, type AgeAnswer } from '@/lib/age';
import { Icon } from '@/components/Icons';

/** Where to go afterwards: a path on this site, never anywhere else. */
function nextPath(): string {
  try {
    const next = new URLSearchParams(window.location.search).get('next') ?? '';
    return next.startsWith('/') && !next.startsWith('//') ? next : '/lobby';
  } catch {
    return '/lobby';
  }
}

const AGAIN = 'THAT DIDN’T GO THROUGH — TRY AGAIN.';
const SLOW_DOWN = 'TOO MANY CODES FOR NOW — TRY AGAIN IN A LITTLE WHILE.';

const PHONE_SENT: Record<Exclude<PhoneSent, 'sent'>, string> = {
  'bad-number': 'TEN DIGITS, STARTING 6 TO 9.',
  taken: 'THAT NUMBER IS ALREADY ON ANOTHER ACCOUNT.',
  'too-many': SLOW_DOWN,
  'phone-off': 'TEXT MESSAGES AREN’T SWITCHED ON YET.',
  failed: AGAIN,
};

const PHONE_CHECKED: Record<Exclude<PhoneChecked, 'ok'>, string> = {
  'bad-number': 'TEN DIGITS, STARTING 6 TO 9.',
  wrong: 'THAT CODE ISN’T RIGHT, OR IT HAS RUN OUT.',
  'too-many': SLOW_DOWN,
  failed: AGAIN,
};

const EMAIL_SENT: Record<Exclude<EmailSent, 'sent'>, string> = {
  'bad-address': 'THAT DOESN’T LOOK LIKE AN EMAIL ADDRESS.',
  already: 'THAT EMAIL IS ALREADY CHECKED.',
  taken: 'THAT EMAIL IS ALREADY ON ANOTHER ACCOUNT.',
  held: 'THAT EMAIL CAN’T BE USED RIGHT NOW.',
  'too-many': SLOW_DOWN,
  busy: 'TOO MANY CODES WENT OUT TODAY — TRY AGAIN TOMORROW.',
  'email-off': 'EMAIL ISN’T SWITCHED ON YET.',
  'signed-out': 'SIGN IN AGAIN FIRST.',
  absent: 'CHECKS AREN’T SWITCHED ON YET.',
  failed: AGAIN,
};

const EMAIL_CHECKED: Record<Exclude<EmailChecked, 'ok'>, string> = {
  wrong: 'THAT CODE ISN’T RIGHT.',
  expired: 'THAT CODE HAS RUN OUT — SEND A NEW ONE.',
  'too-many': 'TOO MANY WRONG TRIES — SEND A NEW ONE.',
  'no-code': 'THERE’S NO CODE WAITING — SEND A NEW ONE.',
  taken: 'THAT EMAIL IS ALREADY ON ANOTHER ACCOUNT.',
  'signed-out': 'SIGN IN AGAIN FIRST.',
  absent: 'CHECKS AREN’T SWITCHED ON YET.',
  failed: AGAIN,
};

export default function VerifyPage() {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <main className="min-h-screen" />;
  return <Verify userId={user.id} />;
}

function Verify({ userId }: { userId: string }) {
  const router = useRouter();
  const checks = useChecks(userId);

  if (checks === 'unknown') return <main className="min-h-screen" />;
  if (checks === 'absent' || checks === 'failed') return <Off failed={checks === 'failed'} />;

  const done = [checks.adult, Boolean(checks.phoneEnd), Boolean(checks.email)].filter(Boolean).length;

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow">BEFORE YOUR FIRST DOUBT</p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          {done} OF 3
        </p>
      </header>

      <div className="px-5 pt-6 md:px-16 md:pt-10">
        <h1 className="screen-title max-w-[16ch]">{checks.complete ? 'You’re set.' : 'Three quick checks.'}</h1>
        <p className="t-read mt-5 max-w-[48ch]">
          Nobody you meet ever sees these. They keep one person to one account.
        </p>
      </div>

      <div className="mt-10 flex-1 px-5 pb-10 md:px-16">
        <div className="cards max-w-[64ch]">
          <Adult done={checks.adult} userId={userId} />
          <Phone end={checks.phoneEnd} userId={userId} />
          <Email checks={checks} userId={userId} />
        </div>
        {checks.held && (
          <p className="settle t-label mt-6 max-w-[60ch]" style={{ color: 'var(--accent)' }}>
            THIS NUMBER OR EMAIL CAN&rsquo;T BE USED TO MEET PEOPLE RIGHT NOW.
          </p>
        )}
      </div>

      {checks.complete && (
        <div className="action-bar">
          <button type="button" onClick={() => router.push(nextPath())} className="btn btn-primary act-accent">
            Go on
            <Icon name="arrow" size={18} />
          </button>
        </div>
      )}
    </main>
  );
}

/* ---- the three ------------------------------------------------------------ */

/**
 * A birthday, not a tick (17 September, his call). The age is worked out in
 * this browser (`age.ts`) and only "18 or over" is sent - the date itself goes
 * nowhere, which is why there is nothing to check it against but the calendar.
 */
const BIRTHDAY_SAYS: Record<Exclude<AgeAnswer, 'adult'>, string> = {
  under: 'XORICS IS FOR PEOPLE 18 AND OVER.',
  future: 'THAT DATE HASN’T HAPPENED YET.',
  'too-old': 'THAT DOESN’T LOOK RIGHT — CHECK THE YEAR.',
  'not-a-date': 'THAT ISN’T A DATE.',
};

function Adult({ done, userId }: { done: boolean; userId: string }) {
  const [birthday, setBirthday] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  if (done) return <Step title="Your birthday" state="18 OR OVER" />;

  const check = async () => {
    setSaid(null);
    const answer = judgeBirthday(birthday, localDay(new Date()));
    if (answer !== 'adult') {
      setSaid(BIRTHDAY_SAYS[answer]);
      return;
    }
    setBusy(true);
    const result = await confirmAdult();
    if (result === 'ok') await refreshChecks(userId);
    else setSaid(result === 'absent' ? 'CHECKS AREN’T SWITCHED ON YET.' : AGAIN);
    setBusy(false);
  };

  return (
    <Step title="Your birthday">
      <form
        className="mt-4 flex flex-col gap-4 md:flex-row md:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <label className="block min-w-0 flex-1">
          <span className="t-label block">DATE OF BIRTH</span>
          <span className="mt-1 block" style={line}>
            <input
              type="date"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              autoComplete="bday"
              className="w-full bg-transparent"
              style={{ ...field, colorScheme: 'dark' }}
            />
          </span>
        </label>
        <button type="submit" disabled={busy || !birthday} className="btn btn-secondary shrink-0">
          {busy ? 'Checking…' : 'Confirm'}
        </button>
      </form>
      <p className="t-label mt-3" style={{ color: 'var(--on-ink-faint)' }}>
        ONLY WHETHER YOU&rsquo;RE 18 OR OVER IS KEPT &mdash; NEVER THE DATE.
      </p>
      {said && <Trouble>{said}</Trouble>}
    </Step>
  );
}

function Phone({ end, userId }: { end: string | null; userId: string }) {
  const [number, setNumber] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  if (end) return <Step title="Mobile number" state={`+91 ••••• ••${end}`} />;

  const send = async () => {
    setBusy(true);
    setSaid(null);
    const result = await sendPhoneCode(number);
    setBusy(false);
    if (result === 'sent') {
      setSentTo(number);
      setCode('');
      return;
    }
    setSaid(PHONE_SENT[result]);
  };

  const check = async () => {
    if (!sentTo) return;
    setBusy(true);
    setSaid(null);
    const result = await confirmPhoneCode(sentTo, code);
    if (result === 'ok') {
      await refreshChecks(userId);
      setBusy(false);
      return;
    }
    setBusy(false);
    setSaid(PHONE_CHECKED[result]);
  };

  const digits = sentTo ? phoneDigits(sentTo) : null;

  return (
    <Step title="Mobile number">
      {!sentTo || !digits ? (
        <form
          className="mt-4 flex flex-col gap-4 md:flex-row md:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label className="block min-w-0 flex-1">
            <span className="t-label block">INDIAN MOBILE NUMBER</span>
            <span className="mt-1 flex items-baseline gap-2" style={line}>
              <span style={{ ...field, color: 'var(--on-ink-faint)' }}>+91</span>
              <input
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="98765 43210"
                maxLength={16}
                className="min-w-0 flex-1 bg-transparent"
                style={field}
              />
            </span>
          </label>
          <button type="submit" disabled={busy || !phoneDigits(number)} className="btn btn-secondary shrink-0">
            {busy ? 'Sending…' : 'Send a code'}
          </button>
        </form>
      ) : (
        <>
          <CodeForm
            label={`THE CODE TEXTED TO +91 ${digits.slice(0, 5)} ${digits.slice(5)}`}
            code={code}
            busy={busy}
            onCode={setCode}
            onCheck={() => void check()}
          />
          <div className="mt-2 flex flex-wrap gap-x-6">
            <button type="button" onClick={() => void send()} disabled={busy} className="btn-quiet">
              SEND IT AGAIN
            </button>
            <button
              type="button"
              onClick={() => {
                setSentTo(null);
                setCode('');
                setSaid(null);
              }}
              className="btn-quiet"
            >
              A DIFFERENT NUMBER
            </button>
          </div>
        </>
      )}
      {said && <Trouble>{said}</Trouble>}
    </Step>
  );
}

function Email({ checks, userId }: { checks: Checks; userId: string }) {
  const [address, setAddress] = useState('');
  // A code sent in the last ten minutes is still waiting, reload or not.
  const [stage, setStage] = useState<'address' | 'code'>(checks.waitingEmail ? 'code' : 'address');
  const [sentTo, setSentTo] = useState<string | null>(checks.waitingEmail);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  if (checks.email) return <Step title="Email" state={checks.email} />;

  if (!checks.emailOn) {
    return (
      <Step title="Email">
        <p className="t-label mt-2" style={{ color: 'var(--accent)' }}>
          EMAIL ISN&rsquo;T SWITCHED ON YET.
        </p>
      </Step>
    );
  }

  const send = async (to: string) => {
    setBusy(true);
    setSaid(null);
    const result = await sendEmailCode(to);
    setBusy(false);
    if (result === 'sent') {
      setSentTo(to.trim().toLowerCase());
      setStage('code');
      setCode('');
      return;
    }
    if (result === 'already') await refreshChecks(userId);
    setSaid(EMAIL_SENT[result]);
  };

  const check = async () => {
    setBusy(true);
    setSaid(null);
    const result = await confirmEmailCode(code);
    if (result === 'ok') {
      await refreshChecks(userId);
      setBusy(false);
      return;
    }
    setBusy(false);
    if (result === 'expired' || result === 'too-many' || result === 'no-code' || result === 'taken') {
      setStage('address');
      setCode('');
    }
    setSaid(EMAIL_CHECKED[result]);
  };

  return (
    <Step title="Email">
      {stage === 'address' ? (
        <form
          className="mt-4 flex flex-col gap-4 md:flex-row md:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void send(address);
          }}
        >
          <label className="block min-w-0 flex-1">
            <span className="t-label block">EMAIL ADDRESS</span>
            <span className="mt-1 block" style={line}>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                type="email"
                inputMode="email"
                autoComplete="email"
                spellCheck={false}
                maxLength={254}
                className="w-full bg-transparent"
                style={field}
              />
            </span>
          </label>
          <button type="submit" disabled={busy || !looksLikeEmail(address)} className="btn btn-secondary shrink-0">
            {busy ? 'Sending…' : 'Send a code'}
          </button>
        </form>
      ) : (
        <>
          <CodeForm
            label={`THE CODE SENT TO ${(sentTo ?? '').toUpperCase()}`}
            code={code}
            busy={busy}
            onCode={setCode}
            onCheck={() => void check()}
          />
          <p className="t-label mt-2" style={{ color: 'var(--on-ink-faint)' }}>
            NOT THERE? LOOK IN SPAM.
          </p>
          <div className="mt-1 flex flex-wrap gap-x-6">
            {address && looksLikeEmail(address) && (
              <button type="button" onClick={() => void send(address)} disabled={busy} className="btn-quiet">
                SEND IT AGAIN
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setStage('address');
                setCode('');
                setSaid(null);
              }}
              className="btn-quiet"
            >
              A DIFFERENT EMAIL
            </button>
          </div>
        </>
      )}
      {said && <Trouble>{said}</Trouble>}
    </Step>
  );
}

/* ---- pieces ---------------------------------------------------------------- */

function Step({ title, state, children }: { title: string; state?: string; children?: React.ReactNode }) {
  return (
    <section className="card p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="t-lede" style={{ fontWeight: 600 }}>
          {title}
        </p>
        {state && (
          <p className="settle t-label break-all" style={{ color: 'var(--on-ink-label)' }}>
            {state}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

function CodeForm({
  label,
  code,
  busy,
  onCode,
  onCheck,
}: {
  label: string;
  code: string;
  busy: boolean;
  onCode: (code: string) => void;
  onCheck: () => void;
}) {
  return (
    <form
      className="settle mt-4 flex flex-col gap-4 md:flex-row md:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        if (looksLikeCode(code)) onCheck();
      }}
    >
      <label className="block min-w-0 flex-1">
        <span className="t-label block break-all">{label}</span>
        <span className="mt-1 block" style={line}>
          <input
            value={code}
            onChange={(e) => onCode(cleanCode(e.target.value))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            className="w-full bg-transparent"
            style={{ ...field, letterSpacing: '0.3em' }}
          />
        </span>
      </label>
      <button type="submit" disabled={busy || !looksLikeCode(code)} className="btn btn-primary shrink-0">
        {busy ? 'Checking…' : 'Check it'}
      </button>
    </form>
  );
}

function Trouble({ children }: { children: React.ReactNode }) {
  return (
    <p className="settle t-label mt-3" style={{ color: 'var(--accent)' }}>
      {children}
    </p>
  );
}

function Off({ failed }: { failed: boolean }) {
  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow">BEFORE YOUR FIRST DOUBT</p>
      </header>
      <div className="px-5 pt-6 md:px-16 md:pt-10">
        <h1 className="screen-title max-w-[16ch]">{failed ? 'That didn’t load.' : 'Not switched on yet.'}</h1>
        <p className="t-read mt-5 max-w-[48ch]">
          {failed ? 'Check the connection and open this again.' : 'Rooms work without it for now.'}
        </p>
      </div>
    </main>
  );
}

const line: React.CSSProperties = { borderBottom: '1px solid var(--ink-edge)' };

// 44px tall: the product's floor for anything a thumb has to hit.
const field: React.CSSProperties = {
  fontSize: 'var(--fs-read)',
  lineHeight: 1.5,
  minHeight: 44,
  paddingBottom: 4,
  color: 'var(--on-ink)',
};
