'use client';

/**
 * Sign up or log in.
 *
 * The copy here is doing real work. Somebody arriving at an anonymous product is
 * deciding whether to trust it, and the fastest way to earn that is to say
 * plainly what we ask for and what we do not - including the genuine downside
 * of leaving the email blank, rather than quietly letting people lock
 * themselves out later.
 *
 * It sits on paper because it is the system asking somebody for something, and
 * that is what a paper ground means everywhere else in this product.
 */

import { useState } from 'react';
import { signIn, signUp, PASSWORD_MIN, USERNAME_MAX } from '@/lib/auth';

type Mode = 'login' | 'signup';

export function AuthForm() {
  const [mode, setMode] = useState<Mode>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const result =
      mode === 'signup'
        ? await signUp(username, password, email)
        : await signIn(username, password);

    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }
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
          {mode === 'signup' ? 'Make an account.' : 'Welcome back.'}
        </h2>
        <p className="t-read mt-3">
          {mode === 'signup'
            ? 'A username and a password. No real name, no college, no phone number. Nobody you talk to ever sees any of it.'
            : 'Log in with the username you chose.'}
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

          <Field
            label="PASSWORD"
            hint={mode === 'signup' ? `At least ${PASSWORD_MIN} characters.` : undefined}
          >
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              className="w-full bg-transparent outline-none"
              style={paperInput}
            />
          </Field>

          {mode === 'signup' && (
            <Field
              label="EMAIL — OPTIONAL"
              hint="Leave it blank if you want. Be aware that if you do, a forgotten password means the account is gone for good — we will have no way to prove it was yours."
            >
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="only for password recovery"
                className="w-full bg-transparent outline-none"
                style={paperInput}
              />
            </Field>
          )}

          {error && (
            <p className="t-label" style={{ color: 'var(--accent)' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn btn-ink self-start disabled:opacity-50"
          >
            {busy ? 'Working…' : mode === 'signup' ? 'Create the account' : 'Log in'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === 'signup' ? 'login' : 'signup');
            setError(null);
          }}
          className="t-label mt-5 cursor-pointer underline decoration-1 underline-offset-4"
          style={{ color: 'var(--on-paper-label)' }}
        >
          {mode === 'signup' ? 'I ALREADY HAVE AN ACCOUNT' : 'I NEED TO MAKE AN ACCOUNT'}
        </button>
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
