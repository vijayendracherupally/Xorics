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
 * 15 SEPTEMBER: 18 OR OLDER, TICKED AT SIGN-UP. And a number and an email are
 * now checked - but never here, and never to sign in: only before somebody
 * meets another person (/verify, checks.sql). An account is still a username
 * and a password, and that is all it takes to read and write.
 *
 * It sits on paper because it is the system asking somebody for something, and
 * that is what a paper ground means everywhere else in this product.
 */

import { useState } from 'react';
import Link from 'next/link';
import { signIn, signUp, PASSWORD_MIN, USERNAME_MAX, validatePassword } from '@/lib/auth';
import { looksLikeCode } from '@/lib/code';
import { resetWithCode, type Reset } from '@/lib/recovery';
import { checksOn, confirmAdult, useChecks } from '@/lib/checks';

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

export function AuthForm() {
  const [mode, setMode] = useState<Mode>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      }
      // On 'ok' it has signed in, and the auth listener swaps this screen out.
      return;
    }

    if (mode === 'signup' && !adult) {
      setError('Xorics is for people 18 and over.');
      setBusy(false);
      return;
    }

    const result = mode === 'signup' ? await signUp(username, password) : await signIn(username, password);

    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
    // What they ticked, kept - so the checks page does not ask it twice.
    // Best effort: where it does not land, that page asks.
    if (mode === 'signup') void confirmAdult();
    // On success the auth listener swaps this screen out, so there is nothing
    // to do here and deliberately no redirect to race with it.
  };

  return (
    <div className="on-paper px-5 py-9 md:px-14 md:py-12">
      <div className="max-w-[46ch]">
        <p className="t-label" style={{ color: 'var(--accent)' }}>
          ANONYMOUS BY DEFAULT
        </p>
        <h2 className="t-statement mt-3 t-head" style={{ fontWeight: 700 }}>
          {mode === 'signup' ? 'Make an account.' : mode === 'login' ? 'Welcome back.' : 'Back in with your code.'}
        </h2>
        <p className="t-read mt-3">
          {mode === 'signup'
            ? meetingChecked
              ? 'A username and a password. Before you meet anybody, a phone number and an email, checked once. Nobody you talk to ever sees any of it.'
              : 'A username and a password. No real name, no college. Nobody you talk to ever sees any of it.'
            : mode === 'login'
              ? 'Log in with the username you chose.'
              : 'Your username, the recovery code you saved, and a new password.'}
        </p>

        <form className="mt-8 flex flex-col gap-6" onSubmit={submit}>
          <Field label="USERNAME">
            <input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              maxLength={USERNAME_MAX}
              className="w-full bg-transparent outline-none"
              style={paperInput}
            />
          </Field>

          {mode === 'reset' && (
            <Field label="RECOVERY CODE">
              <input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="ABCD-EFGH-JKLM-NPQR"
                className="w-full bg-transparent outline-none"
                style={{ ...paperInput, letterSpacing: '0.06em' }}
              />
            </Field>
          )}

          <Field
            label={mode === 'reset' ? 'NEW PASSWORD' : 'PASSWORD'}
            hint={mode !== 'login' ? `At least ${PASSWORD_MIN} characters.` : undefined}
          >
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="w-full bg-transparent outline-none"
              style={paperInput}
            />
          </Field>

          {mode === 'signup' && (
            <label
              className="flex cursor-pointer items-center gap-3"
              style={{ color: 'var(--on-paper)', fontSize: 'var(--fs-read)', minHeight: 44 }}
            >
              <input
                type="checkbox"
                checked={adult}
                onChange={(e) => setAdult(e.target.checked)}
                style={{ accentColor: 'var(--accent)', width: 20, height: 20, flexShrink: 0 }}
              />
              <span>I&rsquo;m 18 or older.</span>
            </label>
          )}

          {error && (
            <p className="settle t-label" style={{ color: 'var(--accent)' }}>
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn btn-ink self-start disabled:opacity-50">
            {busy
              ? 'Working…'
              : mode === 'signup'
                ? 'Create the account'
                : mode === 'login'
                  ? 'Log in'
                  : 'Set the new password'}
          </button>
        </form>

        <div className="mt-5 flex flex-col items-start gap-1">
          {mode === 'login' && (
            <button type="button" onClick={() => switchTo('reset')} className="btn-quiet">
              FORGOT YOUR PASSWORD?
            </button>
          )}
          {mode === 'reset' && (
            <p className="t-label max-w-[46ch]" style={{ color: 'var(--on-paper-faint)' }}>
              WITHOUT A SAVED CODE, A PASSWORD CAN&rsquo;T BE RESET.
            </p>
          )}
          <button
            type="button"
            onClick={() => switchTo(mode === 'signup' ? 'login' : mode === 'login' ? 'signup' : 'login')}
            className="t-label cursor-pointer underline decoration-1 underline-offset-4"
            style={{ color: 'var(--on-paper-label)', minHeight: 44 }}
          >
            {mode === 'signup' ? 'I ALREADY HAVE AN ACCOUNT' : mode === 'login' ? 'I NEED TO MAKE AN ACCOUNT' : 'BACK TO LOG IN'}
          </button>
          <Link href="/privacy" className="btn-quiet">
            WHAT WE KEEP
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Fields are a label, a line and the text on it. No boxes anywhere else either. */
function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="t-label" style={{ color: 'var(--on-paper-label)' }}>
        {label}
      </p>
      <div className="mt-1" style={{ borderBottom: '1px solid var(--paper-rule)' }}>
        {children}
      </div>
      {hint && (
        <p className="t-label mt-2 max-w-[52ch]" style={{ color: 'var(--on-paper-faint)' }}>
          {hint}
        </p>
      )}
    </div>
  );
}

const paperInput: React.CSSProperties = {
  fontSize: 'var(--fs-read)',
  lineHeight: 1.5,
  paddingBottom: 6,
  color: 'var(--on-paper)',
};
