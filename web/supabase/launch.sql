-- launch.sql - what going public needs, 14 September 2026.
--
-- Three things, each small, all of them about somebody the product has never
-- met being able to use it safely:
--
--   1. A CEILING ON SPENDING. Every route that asks a model now wants a
--      signed-in person, and `spend()` counts what each person uses per day
--      (India's day). The route refuses once it says no. Mirrored in
--      src/lib/limits.ts - change one, change both; check-launch-sql.ts
--      proves they agree by spending until this says no.
--
--   2. A WAY BACK IN WITHOUT EMAIL. Accounts are username@honest-room.vercel.app,
--      an address nobody can read, so a reset email goes nowhere. Instead each
--      person can keep a recovery code: shown once in their browser, stored
--      here only as a bcrypt hash, used up when it works. Resetting signs every
--      other device out. Five tries per username per fifteen minutes.
--
--   3. A WAY OUT. `delete_my_account()` removes the account; every table that
--      points at an account does so `on delete cascade` (or `set null` for a
--      partner's name on a room), which check-launch-sql.ts verifies.
--
-- Run it in the SQL editor after the other files. Safe to run twice.
-- Needs pgcrypto, which Supabase keeps in the `extensions` schema.

-- ---- 1. spending ---------------------------------------------------------

create table if not exists public.spend_counts (
  day     date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  what    text not null,
  n       integer not null default 0,
  primary key (day, user_id, what)
);

alter table public.spend_counts enable row level security;
-- No policies: nobody reads or writes this but spend() itself.
revoke all on public.spend_counts from public, anon, authenticated;

create or replace function public.spend(kind text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  me       uuid := auth.uid();
  today    date := (now() at time zone 'Asia/Kolkata')::date;
  cap      integer;
  mine     integer;
  all_mine integer;
  everyone integer;
begin
  if me is null then
    return false;
  end if;

  -- Per person, per kind, per day. Same numbers as PER_DAY in limits.ts.
  cap := case kind
    when 'read'    then 150
    when 'debrief' then 60
    when 'intro'   then 40
    when 'writeup' then 60
    when 'assess'  then 150
    when 'listen'  then 100
  end;
  if cap is null then
    raise exception 'unknown kind of spending: %', kind using errcode = '22023';
  end if;

  -- One count at a time per person, so two tabs cannot both take the last one.
  perform pg_advisory_xact_lock(hashtext('spend:' || me::text));

  select coalesce(sum(s.n) filter (where s.what = kind), 0), coalesce(sum(s.n), 0)
    into mine, all_mine
    from public.spend_counts s
   where s.day = today and s.user_id = me;

  -- PER_PERSON is 400.
  if mine >= cap or all_mine >= 400 then
    return false;
  end if;

  -- EVERYONE is 6000: the whole product's day.
  select coalesce(sum(s.n), 0) into everyone from public.spend_counts s where s.day = today;
  if everyone >= 6000 then
    return false;
  end if;

  insert into public.spend_counts as s (day, user_id, what, n)
  values (today, me, kind, 1)
  on conflict (day, user_id, what) do update set n = s.n + 1;

  -- Old days are nobody's business. Tidied now and then rather than on a timer.
  if random() < 0.01 then
    delete from public.spend_counts s where s.day < today - 40;
  end if;

  return true;
end;
$$;

revoke all on function public.spend(text) from public, anon;
grant execute on function public.spend(text) to authenticated;

-- ---- 2. a way back in ----------------------------------------------------

create table if not exists public.recovery_codes (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null,
  made_at   timestamptz not null default now()
);

alter table public.recovery_codes enable row level security;
revoke all on public.recovery_codes from public, anon, authenticated;

create table if not exists public.recovery_tries (
  id    bigint generated always as identity primary key,
  login text not null,
  at    timestamptz not null default now()
);
create index if not exists recovery_tries_login_at on public.recovery_tries (login, at);

alter table public.recovery_tries enable row level security;
revoke all on public.recovery_tries from public, anon, authenticated;

-- Letters and digits only, upper case - dashes and spaces never matter. The
-- same rule as normCode() in src/lib/code.ts.
create or replace function public.recovery_norm(code text)
returns text
language sql
immutable
set search_path = public
as $$
  select upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

revoke all on function public.recovery_norm(text) from public, anon, authenticated;

-- Keep (or replace) the signed-in person's code. Only its hash is stored.
create or replace function public.keep_recovery_code(code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me    uuid := auth.uid();
  clean text := public.recovery_norm(code);
begin
  if me is null then
    raise exception 'must be signed in' using errcode = '42501';
  end if;
  if length(clean) <> 16 then
    raise exception 'a recovery code is 16 letters and digits' using errcode = '22023';
  end if;

  insert into public.recovery_codes as r (user_id, code_hash)
  values (me, extensions.crypt(clean, extensions.gen_salt('bf', 10)))
  on conflict (user_id) do update set code_hash = excluded.code_hash, made_at = now();
end;
$$;

revoke all on function public.keep_recovery_code(text) from public, anon;
grant execute on function public.keep_recovery_code(text) to authenticated;

create or replace function public.has_recovery_code()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.recovery_codes r where r.user_id = auth.uid())
$$;

revoke all on function public.has_recovery_code() from public, anon;
grant execute on function public.has_recovery_code() to authenticated;

-- Set a new password with a username and a recovery code. Signed out, so
-- anybody may call it - which is why it is slow (bcrypt), limited per username,
-- and answers 'no-match' whether the username or the code was wrong.
--
-- Answers with a word rather than raising, on purpose: an exception would roll
-- back the try it just recorded, and a limit on tries that forgets every
-- failed try is not a limit.
--   'ok' | 'no-match' | 'too-many' | 'busy' | 'short-password'
create or replace function public.reset_with_code(login_name text, code text, new_password text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  name  text := lower(trim(coalesce(login_name, '')));
  who   uuid;
  saved text;
begin
  -- Not a guess at anything, so it does not cost a try. PASSWORD_MIN in auth.ts.
  if length(coalesce(new_password, '')) < 8 then
    return 'short-password';
  end if;

  delete from public.recovery_tries t where t.at < now() - interval '1 day';

  if (select count(*) from public.recovery_tries t where t.at > now() - interval '1 minute') >= 120 then
    return 'busy';
  end if;
  if (select count(*) from public.recovery_tries t
       where t.login = name and t.at > now() - interval '15 minutes') >= 5 then
    return 'too-many';
  end if;

  insert into public.recovery_tries (login) values (name);

  -- NEXT_PUBLIC_AUTH_DOMAIN in auth.ts. Changing that breaks every login anyway.
  select u.id into who from auth.users u where lower(u.email) = name || '@honest-room.vercel.app';
  if who is not null then
    select r.code_hash into saved from public.recovery_codes r where r.user_id = who;
  end if;

  if saved is null or extensions.crypt(public.recovery_norm(code), saved) <> saved then
    return 'no-match';
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf', 10)),
         updated_at = now()
   where id = who;

  -- Used up. They make a new one once they are back in.
  delete from public.recovery_codes r where r.user_id = who;
  delete from public.recovery_tries t where t.login = name;

  -- Every other device is signed out: whoever had the old password does not
  -- keep the account. Best effort - if these tables ever move, the reset
  -- itself must still work.
  begin
    delete from auth.refresh_tokens where user_id = who::text;
  exception when others then
    null;
  end;
  begin
    delete from auth.sessions where user_id = who;
  exception when others then
    null;
  end;

  return 'ok';
end;
$$;

revoke all on function public.reset_with_code(text, text, text) from public;
grant execute on function public.reset_with_code(text, text, text) to anon, authenticated;

-- ---- 3. a way out --------------------------------------------------------

-- Remove the signed-in person's account and, by cascade, everything that is
-- theirs: record, doubts, rooms, kept threads, write-ups, reports they made.
-- They type their username to confirm, so a stray call cannot do it.
--   'ok' | 'wrong-name' | 'signed-out'
-- checks.sql (15 Sep) redefines this: an account deleted while suspended or
-- watched leaves one-way fingerprints of its number and inbox until that ends.
create or replace function public.delete_my_account(confirm_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me   uuid := auth.uid();
  mine text;
begin
  if me is null then
    return 'signed-out';
  end if;

  select split_part(lower(u.email), '@', 1) into mine from auth.users u where u.id = me;
  if mine is null then
    return 'signed-out';
  end if;
  if lower(trim(coalesce(confirm_name, ''))) <> mine then
    return 'wrong-name';
  end if;

  delete from auth.users where id = me;
  return 'ok';
end;
$$;

revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
