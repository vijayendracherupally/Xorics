/**
 * Real Postgres, inside node, with Supabase's auth stubbed - so the SQL files
 * he pastes into the editor can be EXECUTED here before he ever sees them.
 *
 * Until 13 September every SQL file in this project was checked by reading it,
 * and later by the Postgres parser, and never run before it reached his
 * project. A parser proves the grammar; it cannot prove that a function does
 * what it says, that a trigger fires, or that a table nobody should read really
 * refuses a signed-in user. PGlite is the real Postgres engine compiled to
 * WebAssembly, so this can.
 *
 * WHAT IS STUBBED, and it is deliberately the minimum Supabase provides:
 *  - the `anon` and `authenticated` roles, with Supabase's DEFAULT GRANTS on the
 *    public schema (every table and function granted to both, RLS doing the
 *    gating). Getting this right matters: a hidden table that is only hidden
 *    because the stub forgot to grant it would prove nothing.
 *  - `auth.users`, and `auth.uid()` read from `request.jwt.claim.sub`, which is
 *    how Supabase's own helper works.
 *
 * `as(uid, fn)` runs a query as that signed-in person, the way PostgREST does:
 * inside a transaction, `set local role authenticated`, the claim set.
 */

import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SQL_DIR = join(HERE, '..', 'supabase');

/** The order he runs them in. admin.sql needs pgcrypto and is not part of this chain. */
export const CHAIN = [
  'schema.sql',
  'writeups.sql',
  'ledger.sql',
  'doubts.sql',
  'standing.sql',
  'people.sql',
  'engine.sql',
  'moderation.sql',
  'launch.sql',
  // 14 Sep: the advisor's fixes for his live project. Changes nothing on a
  // database built from the files above - check-advisor-sql.ts proves it.
  'advisor.sql',
  // 15 Sep: a checked number, inbox and age before anybody meets anybody.
  'checks.sql',
  // 21 Oct: the lobby for two hundred people at once - a cheap matchmaker,
  // who is here from the table, and a higher ceiling on the day's reading.
  'scale.sql',
];

// launch.sql (14 Sep) needs what Supabase has and the earlier files did not:
// pgcrypto in the `extensions` schema, a password column on auth.users, and
// the two tables a sign-in lives in - the reset signs every device out.
const STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema extensions;
  create extension if not exists pgcrypto schema extensions;

  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    encrypted_password text,
    -- checks.sql (15 Sep) reads the number Supabase checked by text message.
    -- Unique, as Supabase keeps it.
    phone text unique,
    phone_confirmed_at timestamptz,
    updated_at timestamptz,
    created_at timestamptz not null default now()
  );
  create table auth.refresh_tokens (
    id bigint generated always as identity primary key,
    user_id varchar(255)
  );
  create table auth.sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  -- checks.sql sends email codes through pg_net with a key from Vault. Here a
  -- request is written down instead of sent, so a check can read the code
  -- back out of it, and Vault is a table.
  create schema net;
  create table net.requests (
    id bigint generated always as identity primary key,
    url text,
    body jsonb,
    headers jsonb
  );
  create function net.http_post(
    url text,
    body jsonb default '{}'::jsonb,
    params jsonb default '{}'::jsonb,
    headers jsonb default '{}'::jsonb,
    timeout_milliseconds integer default 5000
  ) returns bigint language sql as $$
    insert into net.requests (url, body, headers) values ($1, $2, $4) returning id
  $$;
  create schema vault;
  create table vault.decrypted_secrets (name text primary key, decrypted_secret text);

  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;

  -- Supabase's default privileges: everything granted, RLS decides.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`;

export type Db = PGlite;

export function sqlFile(name: string): string {
  return readFileSync(join(SQL_DIR, name), 'utf8');
}

/**
 * A fresh database with the chain run up to and including `until`. `read`
 * supplies each file - the files on disk unless told otherwise (the advisor
 * check reads the versions he actually ran, out of git).
 */
export async function boot(until = 'engine.sql', read: (name: string) => string = sqlFile): Promise<Db> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(STUBS);
  for (const name of CHAIN) {
    try {
      await db.exec(read(name));
    } catch (error) {
      throw new Error(`${name} did not run: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (name === until) break;
  }
  return db;
}

/** Make a signed-up person. Returns their id. */
export async function person(db: Db, id?: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    id ? 'insert into auth.users (id) values ($1) returning id' : 'insert into auth.users default values returning id',
    id ? [id] : [],
  );
  return rows[0].id;
}

/**
 * Run something as a signed-in person, exactly as PostgREST would: the
 * `authenticated` role, their id in the claim, all inside one transaction.
 * A null uid runs it as `anon` with no claim.
 */
export async function as<T>(db: Db, uid: string | null, fn: (q: Q) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
    if (uid) await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
    return fn((sql, params) => tx.query(sql, params).then((r) => r.rows as Row[]));
  });
}

export type Row = Record<string, unknown>;
export type Q = (sql: string, params?: unknown[]) => Promise<Row[]>;

/** As the database owner - what the SQL editor and security definer functions run as. */
export async function owner(db: Db, sql: string, params: unknown[] = []): Promise<Row[]> {
  const { rows } = await db.query(sql, params);
  return rows as Row[];
}

/** Whether a promise rejects, and with what. */
export async function refused(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
