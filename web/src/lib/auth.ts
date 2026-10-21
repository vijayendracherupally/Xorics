/**
 * Accounts: a username, a password, and an optional email for recovery.
 *
 * No real name, no college, no phone number, no photo. The username exists so
 * you can log back in and so a hidden reliability rating can follow you - never
 * so other people can identify you. Nobody in a room ever sees it.
 *
 * How this works underneath: Supabase Auth is built around email addresses, so
 * each username is registered as `username@INTERNAL_DOMAIN`. That address is
 * never emailed and never shown. Doing it this way means password hashing,
 * session handling and token refresh are Supabase's problem rather than
 * hand-written crypto, which is the last place anyone should be inventive.
 *
 * NO EMAIL IS ASKED FOR SINCE 14 SEPTEMBER. It used to be, optionally, "for
 * recovery" - and nothing ever recovered anything with it, because Supabase
 * only mails the address an account is registered under, which here is
 * username@INTERNAL_DOMAIN. Accounts made before then may still carry a
 * `recovery_email` in their metadata; nothing reads it. Getting back in is a
 * recovery code now - see `code.ts`, `recovery.ts` and launch.sql.
 */

import { getSupabase } from './supabase-client';

/**
 * Never receives mail. It exists only to satisfy the shape Supabase expects.
 *
 * It has to be a domain that genuinely resolves in DNS - Supabase rejects
 * addresses at domains nobody owns, which is why an invented one like
 * `users.honest-room.app` fails outright.
 *
 * WARNING: changing this value breaks every existing login, because each
 * account is stored against `username@THIS_DOMAIN`. If you move to your own
 * domain later, existing users have to be migrated, not just re-pointed.
 */
const INTERNAL_DOMAIN =
  process.env.NEXT_PUBLIC_AUTH_DOMAIN ?? 'honest-room.vercel.app';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 8;

const USERNAME_PATTERN = /^[a-z0-9_]+$/;

export type AuthResult = { ok: true } | { ok: false; error: string };

/** Usernames are case-insensitive; we store and compare the lowercase form. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): string | null {
  const username = normalizeUsername(raw);
  if (username.length < USERNAME_MIN) {
    return `Username needs at least ${USERNAME_MIN} characters.`;
  }
  if (username.length > USERNAME_MAX) {
    return `Username can be at most ${USERNAME_MAX} characters.`;
  }
  if (!USERNAME_PATTERN.test(username)) {
    return 'Use only letters, numbers and underscores.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN) {
    return `Password needs at least ${PASSWORD_MIN} characters.`;
  }
  return null;
}

/**
 * What the auth service says, in words that make sense to somebody who never
 * gave us an email address. Its own messages ("email rate limit exceeded",
 * "Failed to fetch") reached the sign-up form raw until 21 Oct - and with a
 * class signing up from one college network, a rate limit is the likely one.
 */
function plainly(message: string): string {
  if (/rate limit|too many|after \d+ seconds|over_request_rate_limit|429/i.test(message)) {
    return 'Too many tries from this network just now. Give it a minute and try again.';
  }
  if (/failed to fetch|network|load failed|fetch failed|timed? ?out/i.test(message)) {
    return 'We couldn’t reach the server. Check your connection and try again.';
  }
  if (/weak|pwned|leaked|known to be/i.test(message)) {
    return 'That password is too easy to guess. Try a longer one.';
  }
  return 'Something went wrong on our side. Try again in a moment.';
}

function internalEmail(username: string): string {
  return `${normalizeUsername(username)}@${INTERNAL_DOMAIN}`;
}

export async function signUp(
  rawUsername: string,
  password: string,
  recoveryEmail?: string,
): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Accounts are not configured here.' };

  const usernameError = validateUsername(rawUsername);
  if (usernameError) return { ok: false, error: usernameError };

  const passwordError = validatePassword(password);
  if (passwordError) return { ok: false, error: passwordError };

  const username = normalizeUsername(rawUsername);
  const { error } = await supabase.auth.signUp({
    email: internalEmail(username),
    password,
    options: {
      data: {
        username,
        // Empty string rather than undefined so the field always exists and can
        // be filled in later without a migration.
        recovery_email: recoveryEmail?.trim() || '',
      },
    },
  });

  if (error) {
    // Supabase reports a taken username as a duplicate registration. Translate
    // it, because "User already registered" is meaningless when the person
    // never gave us an email address.
    if (/already registered|already exists/i.test(error.message)) {
      return { ok: false, error: 'That username is taken. Try another.' };
    }
    if (/confirm/i.test(error.message)) {
      return {
        ok: false,
        error: 'Signup is not fully set up yet. Email confirmation must be turned off in Supabase.',
      };
    }
    console.warn('[auth] sign-up refused:', error.message);
    return { ok: false, error: plainly(error.message) };
  }

  return { ok: true };
}

export async function signIn(rawUsername: string, password: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Accounts are not configured here.' };

  const username = normalizeUsername(rawUsername);
  if (!username || !password) {
    return { ok: false, error: 'Enter your username and password.' };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: internalEmail(username),
    password,
  });

  if (error) {
    // Never distinguish "no such user" from "wrong password". Saying which one
    // is wrong tells anyone who asks whether a given username exists.
    if (/invalid login credentials/i.test(error.message)) {
      return { ok: false, error: 'That username and password do not match.' };
    }
    console.warn('[auth] sign-in refused:', error.message);
    return { ok: false, error: plainly(error.message) };
  }

  return { ok: true };
}

export async function signOut(): Promise<void> {
  await getSupabase()?.auth.signOut();
}

export type CurrentUser = { id: string; username: string };

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const username =
    (user.user_metadata?.username as string | undefined) ??
    user.email?.split('@')[0] ??
    'unknown';

  return { id: user.id, username };
}
