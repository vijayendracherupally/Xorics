/**
 * Reporting and blocking.
 *
 * There are no recordings to attach to a report, because calls go directly
 * between two browsers and are never captured. So a report says only who
 * reported whom, and why, in the reporter's own words.
 *
 * That sounds weak and is not. Several independent reports about the same
 * person, from strangers who have never met and cannot coordinate, is strong
 * evidence on its own - and it costs nothing in privacy to collect.
 *
 * Reporting always blocks as well. Someone who felt the need to report a person
 * should never be handed back to them by the matcher, and making that automatic
 * means it cannot be forgotten.
 */

import { getSupabase } from './supabase-client.ts';

export type SafetyResult = { ok: true } | { ok: false; error: string };

export const REPORT_REASONS = [
  'They were abusive or harassing',
  'They shared something sexual',
  'They were trying to sell or promote something',
  'They were wasting my time',
  'Something else',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

/**
 * The pair keys this user must not be matched on.
 *
 * Loaded before joining the queue and published with their presence, so every
 * browser computing the pairing sees the same exclusions.
 */
export async function loadAvoidKeys(): Promise<string[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase.from('blocks').select('pair_key');
  if (error || !data) return [];
  return data.map((row) => row.pair_key as string);
}

export async function blockUser(targetId: string): Promise<SafetyResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Not available here.' };

  const { error } = await supabase.rpc('block_user', { target: targetId });
  if (error) return { ok: false, error: translate(error.message) };
  return { ok: true };
}

export async function reportUser(
  targetId: string,
  reason: string,
  detail?: string,
): Promise<SafetyResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Not available here.' };

  const text = detail?.trim() ? `${reason} - ${detail.trim()}` : reason;
  const { error } = await supabase.rpc('report_user', {
    target: targetId,
    reason: text.slice(0, 500),
  });
  if (error) return { ok: false, error: translate(error.message) };
  return { ok: true };
}

function translate(message: string): string {
  if (/not been set up|does not exist|schema cache/i.test(message)) {
    return 'Reporting is not set up on this server yet.';
  }
  if (/must be signed in/i.test(message)) {
    return 'You need to be signed in to do that.';
  }
  return message;
}
