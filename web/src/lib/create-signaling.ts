/**
 * Picks the signaling transport.
 *
 * Supabase Realtime when a project is configured, the local WebSocket server
 * otherwise. That means a deployed build uses Supabase automatically, and
 * `npm run dev` keeps working on a laptop with no Supabase project at all -
 * nobody has to remember to flip a switch.
 */

import { WebSocketSignaling, type Signaling } from './signaling';
import { SupabaseSignaling } from './supabase-signaling';
import { getSupabase } from './supabase-client';

const LOCAL_SIGNALING_URL =
  process.env.NEXT_PUBLIC_SIGNALING_URL ?? 'ws://localhost:3001';

export type SignalingKind = 'supabase' | 'local';

export function signalingKind(): SignalingKind {
  return getSupabase() ? 'supabase' : 'local';
}

export function createSignaling(): Signaling {
  const supabase = getSupabase();
  // Realtime shares the authenticated client, so the socket is associated with
  // the signed-in user rather than an anonymous second connection.
  if (supabase) return new SupabaseSignaling(supabase);
  return new WebSocketSignaling(LOCAL_SIGNALING_URL);
}
