'use client';

/**
 * Sign up, log in, or get back in with a recovery code.
 *
 * The copy here is doing real work. Somebody arriving at an anonymous product is
 * deciding whether to trust it, and the fastest way to earn that is to say
 * plainly what we ask for and what we do not.
 *
 * NO EMAIL, SINCE 14 SEPTEMBER. The optional field said "only for password
 * recovery", and there was no password recovery - accounts are
 * `username@honest-room.vercel.app`, so a reset email had nowhere to go. It
 * promised the one thing it could not do, and asked an anonymous product's
 * users for the one thing that identifies them. A recovery code replaces it
 * (`lib/code.ts`); Home asks for one after sign-up, and FORGOT YOUR PASSWORD
 * here uses it.
 *
 * NO AGE TICK, SINCE 17 SEPTEMBER. On 15 September an "I'm 18 or older" tick
 * went here; he took it out - it read like a beginner's product, and sign-up
 * is not where the session starts. The age is asked as a date of birth, with
 * the number and the email, the first time somebody presses Speak (/verify,
 * age.ts, checks.sql). An account is a username and a password, and that is
 * all it takes to read and write.
 *
 * It sits on paper because it is the system asking somebody for something, and
 * that is what a paper ground means everywhere else in this product.
 */

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn, signUp, PASSWORD_MIN, USERNAME_MAX, validatePassword } from '@/lib/auth';
import { looksLikeCode } from '@/lib/code';
import { resetWithCode, type Reset } from '@/lib/recovery';
import { checksOn, useChecks } from '@/lib/checks';
import { Icon } from '@/components/Icons';

type Mode = 'login' | 'signup' | 'reset';

/** What each answer from reset_with_code tells the person. Never which half was wrong. */
const RESET_SAYS: Record<Exclude<Reset, 'ok'>, string> = {
  'no-match': 'That username and recovery code do not match.',
  'too-many': 'Too many tries for that username. Wait fifteen minutes.',
  busy: 'Too many resets at once right now. Try again in a minute.',
  'short-password': `Password needs at least ${PASSWORD_MIN} characters.`,
  absent: 'Password reset isn’t switched on yet.',
  failed: 'That didn’t go through. Try again.',
};

/** Where to go once signed in: a path on this site, never another site. */
function safeNext(next: string | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/home';
}

export function AuthForm({
  initial = 'signup',
  next,
  page = false,
}: { initial?: 'signup' | 'login'; next?: string; page?: boolean } = {}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initial);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The password in plain sight, on a press. */
  const [seen, setSeen] = useState(false);
  // Said up front only while it is true: the checks before meeting anybody.
  const meetingChecked = checksOn(useChecks(null, { signedOut: true }));

  const switchTo = (next: Mode) => {
    setMode(next);
    setError(null);
    setPassword('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    if (mode === 'reset') {
      // A typo is caught here rather than spending one of five tries on it.
      const problem = !username.trim()
        ? 'Enter your username.'
        : !looksLikeCode(code)
          ? 'A recovery code is 16 letters and digits.'
          : validatePassword(password);
      if (problem) {
        setError(problem);
        setBusy(false);
        return;
      }
      const said = await resetWithCode(username, code, password);
      if (said !== 'ok') {
        setError(RESET_SAYS[said]);
        setBusy(false);
        return;
      }
      // Signed in: into the app. The front page stays the front page.
      router.push(safeNext(next));
      return;
    }

    const result = mode === 'signup' ? await signUp(username, password) : await signIn(username, password);

    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    // Into the app, or back to where they were when something asked them to
    // sign in. A NEW ACCOUNT GOES STRAIGHT INTO ITS FIRST CONVERSATION (27
    // Oct, his words: the platform he holds us to "just doesn't ask for
    // anything" - a ready voice welcomes you and asks a few basic questions).
    // Xorics greets them and asks its three questions there; no screens first.
    router.push(mode === 'signup' && !next ? '/talk' : safeNext(next));
  };

  /*
   * LAID OUT 24 SEPTEMBER, with the rest of the product. It was one paper band
   * with a heading, three underlined fields and two caps links that swapped
   * the form under you. Now: what we ask for and what we do not on the left,
   * and the form on a card on the right, with Sign up and Log in as two tabs
   * you can see - the way every product people already trust does it.
   */
  return (
    <div className={page ? 'on-paper signin-sheet' : 'on-paper px-5 py-12 md:px-16 md:py-16'}>
      <div className="mx-auto grid max-w-[1120px] gap-10 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-center lg:gap-16">
        <div className="min-w-0">
          <p className="eyebrow">ANONYMOUS BY DEFAULT</p>
          <h2 className="screen-title max-w-[16ch]">
            {mode === 'signup' ? 'Start with a username.' : mode === 'login' ? 'Welcome back.' : 'Back in with your code.'}
          </h2>
          <p className="screen-sub max-w-[44ch]">
            {mode === 'signup'
              ? meetingChecked
                ? 'Before your first doubt we ask your birthday, a phone number and an email, checked once. Nobody you talk to ever sees any of it.'
                : 'That and a password is all it takes to start. Nobody you talk to ever sees your account.'
              : mode === 'login'
                ? 'Log in with the username you chose.'
                : 'Your username, the recovery code you saved, and a new password.'}
          </p>
          <ul className="mt-7 flex flex-col gap-2.5">
            {['NO REAL NAME, NO COLLEGE', 'NO CAMERA, EVER', 'VOICE AND SCREEN, STRAIGHT BETWEEN YOU TWO'].map((line) => (
              <li key={line} className="t-label flex items-center gap-3" style={{ color: 'var(--on-paper-label)' }}>
                <span style={{ color: 'var(--accent)' }}>
                  <Icon name="check" size={16} />
                </span>
                {line}
              </li>
            ))}
          </ul>
        </div>

        <div className="panel min-w-0">
          {mode !== 'reset' && (
            <div className="seg" role="tablist" aria-label="Sign up or log in">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchTo('signup')}
              >
                Sign up
              </button>
              <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => switchTo('login')}>
                Log in
              </button>
            </div>
          )}

          <form className="flex flex-col gap-5 p-5 md:p-7" onSubmit={submit}>
            {mode === 'reset' && (
              <button type="button" onClick={() => switchTo('login')} className="btn-quiet self-start" style={{ minHeight: 32 }}>
                <Icon name="back" size={16} />
                BACK TO LOG IN
              </button>
            )}

            <Field label="USERNAME" hint={mode === 'signup' ? 'Anything you like. Not your real name.' : undefined} htmlFor="username">
              <input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={USERNAME_MAX}
                className="field w-full"
              />
            </Field>

            {mode === 'reset' && (
              <Field label="RECOVERY CODE" htmlFor="code">
                <input
                  id="code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="ABCD-EFGH-JKLM-NPQR"
                  className="field is-code w-full"
                />
              </Field>
            )}

            <Field
              label={mode === 'reset' ? 'NEW PASSWORD' : 'PASSWORD'}
              hint={mode !== 'login' ? `At least ${PASSWORD_MIN} characters.` : undefined}
              htmlFor="password"
            >
              <span className="relative block">
                <input
                  id="password"
                  type={seen ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="field w-full"
                  style={{ paddingRight: 52 }}
                />
                <button
                  type="button"
                  onClick={() => setSeen((s) => !s)}
                  className="icon-btn absolute top-1/2 right-1 -translate-y-1/2"
                  aria-label={seen ? 'Hide the password' : 'Show the password'}
                  title={seen ? 'Hide the password' : 'Show the password'}
                >
                  <Icon name={seen ? 'eyeOff' : 'eye'} size={18} />
                </button>
              </span>
            </Field>

            {error && (
              <p className="settle t-label" style={{ color: 'var(--accent)' }}>
                {error}
              </p>
            )}

            <button type="submit" disabled={busy} className="btn btn-primary w-full disabled:opacity-60">
              {busy
                ? mode === 'signup'
                  ? 'Making your account'
                  : 'Checking'
                : mode === 'signup'
                  ? 'Create my account'
                  : mode === 'login'
                    ? 'Log in'
                    : 'Set the new password'}
              {!busy && <Icon name="arrow" size={18} />}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
              {mode === 'login' ? (
                <button type="button" onClick={() => switchTo('reset')} className="btn-quiet">
                  FORGOT YOUR PASSWORD?
                </button>
              ) : mode === 'reset' ? (
                <p className="t-label max-w-[40ch]" style={{ color: 'var(--on-paper-faint)' }}>
                  WITHOUT A SAVED CODE, A PASSWORD CAN&rsquo;T BE RESET.
                </p>
              ) : (
                <span />
              )}
              <Link href="/privacy" className="btn-quiet">
                WHAT WE KEEP
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/** A label over its field, and a line of help under it when there is one. */
function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="t-label block" style={{ color: 'var(--on-paper-label)' }}>
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && (
        <p className="t-label mt-1.5 max-w-[52ch]" style={{ color: 'var(--on-paper-faint)' }}>
          {hint.toUpperCase()}
        </p>
      )}
    </div>
  );
}
