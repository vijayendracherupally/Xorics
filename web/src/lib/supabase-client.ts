/**
 * The one Supabase client for the whole browser session.
 *
 * Auth and Realtime have to share a client. Two clients means the realtime
 * socket authenticates as a different user than the rest of the app, which
 * fails in ways that are miserable to diagnose.
 *
 * Both values below are safe in browser code. The anon key is designed to be
 * public and is shipped to every visitor. The service role key is a real secret
 * and must never appear anywhere in this directory.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let client: SupabaseClient | null = null;

/**
 * Returns the shared client, or null when Supabase is not configured - which is
 * the case on a laptop running `npm run dev` with no .env.local. The app falls
 * back to the local signaling server there, so development never requires a
 * Supabase project.
 */
export function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
      realtime: { params: { eventsPerSecond: 20 } },
    });
  }
  return client;
}
