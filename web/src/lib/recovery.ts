'use client';

/**
 * Getting back into an account, and leaving one - the browser's half of
 * launch.sql. Why a code rather than email is in `code.ts`.
 *
 * Every call here can meet a database where launch.sql has not been run yet,
 * and says so as `absent` rather than as a failure: a screen that asks
 * somebody to save a code the database cannot keep would be taking it and
 * dropping it - the same reason `useIntroduced` routes nobody when its table is
 * missing.
 */

import { useEffect, useState } from 'react';
import { getSupabase } from './supabase-client';
import { normCode } from './code';
import { signIn } from './auth';

type PgError = { code?: string; message?: string } | null;

/** The function is not there: launch.sql has not been run. */
function missing(error: PgError): boolean {
  return Boolean(error) && (error?.code === 'PGRST202' || /could not find the function/i.test(error?.message ?? ''));
}

export type Kept = 'yes' | 'no' | 'absent' | 'unknown';

/** Whether the signed-in person has a recovery code kept. 'unknown' until asked. */
export function useRecoveryKept(userId: string | null): Kept {
  const [kept, setKept] = useState<{ for: string; is: Kept } | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    if (!userId || !supabase) return;
    let alive = true;
    void supabase.rpc('has_recovery_code').then(({ data, error }) => {
      if (!alive) return;
      setKept({ for: userId, is: missing(error) ? 'absent' : error ? 'unknown' : data === true ? 'yes' : 'no' });
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  return kept && kept.for === userId ? kept.is : 'unknown';
}

/** Keep (or replace) the signed-in person's code. The database stores only its hash. */
export async function keepCode(code: string): Promise<'kept' | 'absent' | 'failed'> {
  const supabase = getSupabase();
  if (!supabase) return 'absent';
  const { error } = await supabase.rpc('keep_recovery_code', { code: normCode(code) });
  if (!error) return 'kept';
  return missing(error) ? 'absent' : 'failed';
}

export type Reset = 'ok' | 'no-match' | 'too-many' | 'busy' | 'short-password' | 'absent' | 'failed';

/**
 * Set a new password with a username and a code, then sign in with it. The
 * database answers in words (see reset_with_code), so each one can be told
 * apart - except which of username and code was wrong, on purpose.
 */
export async function resetWithCode(username: string, code: string, password: string): Promise<Reset> {
  const supabase = getSupabase();
  if (!supabase) return 'absent';
  const { data, error } = await supabase.rpc('reset_with_code', {
    login_name: username,
    code: normCode(code),
    new_password: password,
  });
  if (error) return missing(error) ? 'absent' : 'failed';
  const said = String(data) as Reset;
  if (said !== 'ok') return ['no-match', 'too-many', 'busy', 'short-password'].includes(said) ? said : 'failed';
  // Straight in with the new password; the auth listener takes it from there.
  await signIn(username, password);
  return 'ok';
}

export type Left = 'ok' | 'wrong-name' | 'signed-out' | 'absent' | 'failed';

/**
 * Delete the signed-in person's account, and what this device still holds of
 * it. The database takes everything tied to the account with it (every table
 * cascades - check-launch-sql.ts), so what is left is this browser's own copy:
 * the record, drafts and seen-state kept under their id in local storage.
 */
export async function deleteMyAccount(userId: string, username: string): Promise<Left> {
  const supabase = getSupabase();
  if (!supabase) return 'absent';
  const { data, error } = await supabase.rpc('delete_my_account', { confirm_name: username });
  if (error) return missing(error) ? 'absent' : 'failed';
  const said = String(data) as Left;
  if (said !== 'ok') return said === 'wrong-name' || said === 'signed-out' ? said : 'failed';

  try {
    for (const store of [window.localStorage, window.sessionStorage]) {
      for (let i = store.length - 1; i >= 0; i -= 1) {
        const key = store.key(i);
        if (key && key.includes(userId)) store.removeItem(key);
      }
    }
  } catch {
    // Storage blocked: nothing of theirs was kept in it either.
  }
  await supabase.auth.signOut();
  return 'ok';
}
