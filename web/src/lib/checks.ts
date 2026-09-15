'use client';

/**
 * The checks before meeting anybody - the browser's half of checks.sql.
 *
 * His rule, 15 September: a username and a password are enough to read, write
 * write-ups and look round; being put in a room with another person needs a
 * checked mobile number, a checked email and "18 or older". The database
 * enforces it (checks.sql); this file asks it where things stand, sends the
 * codes, and tells the screens whether to send somebody to /verify first.
 *
 * THE NUMBER is Supabase's own phone check: `updateUser({ phone })` sends a
 * text, `verifyOtp` with `phone_change` confirms it, and it lands on the
 * account where nobody can set it by hand. THE EMAIL is checked by the
 * database itself (send_email_code / confirm_email_code): the code is made
 * and sent there, so it never reaches this browser.
 *
 * ONE ANSWER FOR EVERY SCREEN. Home, Rooms, the lobby's owner, the room page
 * and the checks page all read the same store, the way `useUser` works, so
 * finishing the checks on one screen is true on all of them at once.
 *
 * WHAT THE STATES MEAN FOR A GATE: 'absent' (checks.sql not run) and 'failed'
 * (asking did not go through) gate nothing - the database is where it is
 * enforced, and a flaky request must not close a room somebody is allowed in.
 * 'unknown' means not asked yet; a screen that must not start early (the room)
 * waits for an answer.
 */

import { useEffect, useSyncExternalStore } from 'react';
import { getSupabase } from './supabase-client';
import { asE164, cleanCode, looksLikeEmail, phoneDigits } from './contact';

type PgError = { code?: string; message?: string } | null;

/** The function is not there: checks.sql has not been run. */
function missing(error: PgError): boolean {
  return Boolean(error) && (error?.code === 'PGRST202' || /could not find the function/i.test(error?.message ?? ''));
}

export type Checks = {
  /** The switch in meeting_rules. Off, nothing is gated. */
  required: boolean;
  /** All three done, and neither contact held. */
  complete: boolean;
  adult: boolean;
  /** The last three digits of the checked number. */
  phoneEnd: string | null;
  /** The checked address, its name folded: `r•••@gmail.com`. */
  email: string | null;
  /** An address a code went to in the last ten minutes. */
  waitingEmail: string | null;
  /** The number or inbox belongs to an account deleted while suspended. */
  held: boolean;
  /** Whether the database can send an email at all yet. */
  emailOn: boolean;
};

export type ChecksState = Checks | 'unknown' | 'absent' | 'failed';

const NONE: Checks = {
  required: false,
  complete: false,
  adult: false,
  phoneEnd: null,
  email: null,
  waitingEmail: null,
  held: false,
  emailOn: false,
};

/** Signed out, the only thing worth knowing is whether the switch is on. */
const SIGNED_OUT = '';

const known = new Map<string, ChecksState>();
const asking = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function subscribe(fire: () => void) {
  listeners.add(fire);
  return () => {
    listeners.delete(fire);
  };
}

function text(v: unknown): string | null {
  return typeof v === 'string' && v ? v : null;
}

function shape(data: Record<string, unknown>): Checks {
  return {
    required: data.required === true,
    complete: data.complete === true,
    adult: data.adult === true,
    phoneEnd: text(data.phone_end),
    email: text(data.email),
    waitingEmail: text(data.waiting_email),
    held: data.held === true,
    emailOn: data.email_on === true,
  };
}

async function ask(key: string): Promise<void> {
  const supabase = getSupabase();
  let next: ChecksState;
  try {
    if (!supabase) {
      next = 'absent';
    } else if (key === SIGNED_OUT) {
      const { data, error } = await supabase.rpc('checks_on');
      next = missing(error) ? 'absent' : error ? 'failed' : { ...NONE, required: data === true };
    } else {
      const { data, error } = await supabase.rpc('my_checks');
      next =
        missing(error) ? 'absent' : error || !data || typeof data !== 'object' ? 'failed' : shape(data as Record<string, unknown>);
    }
  } catch {
    next = 'failed';
  }
  known.set(key, next);
  listeners.forEach((fire) => fire());
}

function load(key: string): Promise<void> {
  const running = asking.get(key);
  if (running) return running;
  const p = ask(key).finally(() => asking.delete(key));
  asking.set(key, p);
  return p;
}

/**
 * Where this person stands. Signed out it answers only when asked to
 * (`signedOut`), with whether the switch is on - the room page and the sign-up
 * form need that; nothing else does.
 */
export function useChecks(userId: string | null, { signedOut = false } = {}): ChecksState {
  const key = userId ?? SIGNED_OUT;
  const on = Boolean(userId) || signedOut;
  const state = useSyncExternalStore(
    subscribe,
    () => (on ? (known.get(key) ?? 'unknown') : 'unknown'),
    () => 'unknown' as const,
  );
  useEffect(() => {
    if (on && !known.has(key)) void load(key);
  }, [on, key]);
  return state;
}

/** Ask again - after a code is confirmed, so every screen hears it at once. */
export async function refreshChecks(userId: string): Promise<void> {
  await asking.get(userId);
  await load(userId);
}

/** The switch is on and this person has not done all three. */
export function mustCheck(state: ChecksState): boolean {
  return typeof state === 'object' && state.required && !state.complete;
}

export function checksOn(state: ChecksState): boolean {
  return typeof state === 'object' && state.required;
}

/**
 * May this other person meet anybody? Asked at a door, about the person on
 * the other side of it. Where checks.sql is not run, everybody may; when the
 * question itself fails, the door stays shut - it is only asked with the
 * switch on, and a knock can always be tried again.
 */
export async function canMeet(userId: string): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return true;
  try {
    const { data, error } = await supabase.rpc('can_meet', { uid: userId });
    if (error) return missing(error);
    return data === true;
  } catch {
    return false;
  }
}

/* ---- 18 or older ---------------------------------------------------------- */

export async function confirmAdult(): Promise<'ok' | 'absent' | 'failed'> {
  const supabase = getSupabase();
  if (!supabase) return 'absent';
  const { error } = await supabase.rpc('confirm_adult');
  if (!error) return 'ok';
  return missing(error) ? 'absent' : 'failed';
}

/* ---- the number ------------------------------------------------------------ */

export type PhoneSent = 'sent' | 'bad-number' | 'taken' | 'too-many' | 'phone-off' | 'failed';
export type PhoneChecked = 'ok' | 'bad-number' | 'wrong' | 'too-many' | 'failed';

type AuthTrouble = { code?: string; message?: string; status?: number };

function trouble(error: AuthTrouble): 'taken' | 'too-many' | 'phone-off' | 'wrong' | 'failed' {
  const code = error.code ?? '';
  const m = (error.message ?? '').toLowerCase();
  if (code === 'phone_exists' || /already (been )?registered|already exists|already in use/.test(m)) return 'taken';
  if (code.startsWith('over_') || error.status === 429 || /rate limit|too many/.test(m)) return 'too-many';
  if (code === 'phone_provider_disabled' || /unsupported phone provider|provider (is )?disabled|sms provider/.test(m)) {
    return 'phone-off';
  }
  if (code === 'otp_expired' || code === 'otp_disabled' || /expired|invalid|incorrect/.test(m)) return 'wrong';
  return 'failed';
}

/** Send a code by text message to an Indian mobile number. */
export async function sendPhoneCode(raw: string): Promise<PhoneSent> {
  const digits = phoneDigits(raw);
  if (!digits) return 'bad-number';
  const supabase = getSupabase();
  if (!supabase) return 'phone-off';
  const { error } = await supabase.auth.updateUser({ phone: asE164(digits) });
  if (!error) return 'sent';
  const why = trouble(error);
  // The screen says what it can; the details are for whoever is debugging.
  if (why === 'failed') console.warn('[checks] the text message did not go:', error.code, error.message);
  return why === 'wrong' ? 'failed' : why;
}

/** Check the code that came by text. Puts the number on the account. */
export async function confirmPhoneCode(raw: string, code: string): Promise<PhoneChecked> {
  const digits = phoneDigits(raw);
  if (!digits) return 'bad-number';
  const supabase = getSupabase();
  if (!supabase) return 'failed';
  const { error } = await supabase.auth.verifyOtp({
    phone: asE164(digits),
    token: cleanCode(code),
    type: 'phone_change',
  });
  if (!error) return 'ok';
  const why = trouble(error);
  if (why === 'wrong' || why === 'too-many') return why;
  console.warn('[checks] the number was not confirmed:', error.code, error.message);
  return 'failed';
}

/* ---- the email --------------------------------------------------------------- */

export type EmailSent =
  | 'sent'
  | 'bad-address'
  | 'already'
  | 'taken'
  | 'held'
  | 'too-many'
  | 'busy'
  | 'email-off'
  | 'signed-out'
  | 'absent'
  | 'failed';

const EMAIL_SENT: EmailSent[] = ['sent', 'bad-address', 'already', 'taken', 'held', 'too-many', 'busy', 'email-off', 'signed-out'];

export async function sendEmailCode(address: string): Promise<EmailSent> {
  if (!looksLikeEmail(address)) return 'bad-address';
  const supabase = getSupabase();
  if (!supabase) return 'absent';
  const { data, error } = await supabase.rpc('send_email_code', { address: address.trim() });
  if (error) return missing(error) ? 'absent' : 'failed';
  const said = String(data) as EmailSent;
  return EMAIL_SENT.includes(said) ? said : 'failed';
}

export type EmailChecked = 'ok' | 'wrong' | 'expired' | 'too-many' | 'no-code' | 'taken' | 'signed-out' | 'absent' | 'failed';

const EMAIL_CHECKED: EmailChecked[] = ['ok', 'wrong', 'expired', 'too-many', 'no-code', 'taken', 'signed-out'];

export async function confirmEmailCode(code: string): Promise<EmailChecked> {
  const supabase = getSupabase();
  if (!supabase) return 'absent';
  const { data, error } = await supabase.rpc('confirm_email_code', { code: cleanCode(code) });
  if (error) return missing(error) ? 'absent' : 'failed';
  const said = String(data) as EmailChecked;
  return EMAIL_CHECKED.includes(said) ? said : 'failed';
}
