-- checks.sql - before you meet anybody, 15 September 2026.
--
-- His rule, 15 September: a username and a password are enough to read and
-- write write-ups and to look round, but NOT to be put in a room with another
-- person. For that, three things first:
--
--   1. 18 or older, said once.
--   2. A mobile number, checked with a code by text message. Supabase Auth
--      sends and checks it (`updateUser({ phone })`, then `verifyOtp` with
--      `phone_change`), so it lands in auth.users.phone - which Supabase keeps
--      unique - and nobody can mark it checked by hand.
--   3. An email address, checked with a code sent from HERE (pg_net, with the
--      sending key in Supabase's Vault). The code never goes to the browser;
--      only its bcrypt hash is kept, for ten minutes, five tries.
--
-- WHY. Until now a new account took seconds, so a suspension cost somebody who
-- deserved one a new sign-up - and every newcomer is steered to the steadiest
-- people (engine.sql, "care"), so a throwaway account got the best partners.
-- One number and one inbox per person makes a suspension stick, and makes the
-- care rule safe: nobody unchecked is ever matched.
--
-- WHAT NOBODY SEES. The person you meet sees neither, ever; nor does anything
-- sent to a model. We keep them to keep one person to one account. If an
-- account is deleted while it is suspended or watched, a one-way fingerprint
-- of the number and the inbox is kept until that ends, and nothing else - so
-- deleting is not a way round a suspension.
--
-- IT IS SWITCHED OFF UNTIL HE TURNS IT ON. `meeting_rules.checks_required` is
-- false after this file runs: nothing changes for anybody, the checks page
-- works for whoever wants to do it early. Once the text messages and the email
-- both work for him:
--
--   update public.meeting_rules set checks_required = true, changed_at = now();
--
-- WHERE IT IS ENFORCED, all in this database: putting a room up (the doubts
-- insert policy), being matched (engine_may_wait, which match_me asks for both
-- people), and being seen in the lobby (the doubts read policy). The browser
-- also checks at a door and before a call opens. A call itself runs over
-- Realtime and is not gated here - see the note at the end.
--
-- Run it in the SQL editor after the other files. Safe to run twice.
-- Needs pgcrypto (Supabase keeps it in `extensions`), and for email pg_net and
-- Vault, which Supabase has.

do $$
begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net is not available here (%): email codes cannot be sent from this database', sqlerrm;
end
$$;

-- ---- the switch -----------------------------------------------------------

create table if not exists public.meeting_rules (
  id              boolean primary key default true check (id),
  checks_required boolean not null default false,
  changed_at      timestamptz not null default now()
);
insert into public.meeting_rules (id) values (true) on conflict (id) do nothing;

alter table public.meeting_rules enable row level security;
revoke all on public.meeting_rules from public, anon, authenticated;

create or replace function public.checks_required()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select m.checks_required from public.meeting_rules m where m.id), false)
$$;

revoke all on function public.checks_required() from public, anon, authenticated;

-- The same answer for anybody, signed out included - the room page has to know
-- whether to ask a signed-out visitor to sign in before a call opens.
create or replace function public.checks_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.checks_required()
$$;

revoke all on function public.checks_on() from public;
grant execute on function public.checks_on() to anon, authenticated;

-- ---- what is kept ---------------------------------------------------------

create table if not exists public.person_checks (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  adult_at  timestamptz,
  -- The address as they typed it (lower case), and the inbox it reaches.
  email     text,
  email_key text,
  email_at  timestamptz
);
-- One inbox, one account.
create unique index if not exists person_checks_one_inbox
  on public.person_checks (email_key) where email_key is not null;

alter table public.person_checks enable row level security;
revoke all on public.person_checks from public, anon, authenticated;

create table if not exists public.email_codes (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  email     text not null,
  email_key text not null,
  code_hash text not null,
  made_at   timestamptz not null default now(),
  tries     integer not null default 0
);

alter table public.email_codes enable row level security;
revoke all on public.email_codes from public, anon, authenticated;

-- Every code sent, for the limits. `set null` on delete, so the product's own
-- daily count survives an account going.
create table if not exists public.email_sends (
  id        bigint generated always as identity primary key,
  user_id   uuid references auth.users(id) on delete set null,
  email_key text not null,
  at        timestamptz not null default now()
);
create index if not exists email_sends_at on public.email_sends (at);

alter table public.email_sends enable row level security;
revoke all on public.email_sends from public, anon, authenticated;

-- A fingerprint of a number or an inbox that may not meet anybody until
-- `ends_at`. Written only when a suspended or watched account is deleted.
create table if not exists public.held_contacts (
  what    text primary key,
  ends_at timestamptz not null
);

alter table public.held_contacts enable row level security;
revoke all on public.held_contacts from public, anon, authenticated;

-- ---- reading an address ---------------------------------------------------

-- Same rules as looksLikeEmail() and emailKey() in src/lib/contact.ts.
create or replace function public.looks_like_email(address text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select length(a) <= 254
     and a ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'
     and split_part(a, '@', 2) <> 'honest-room.vercel.app'
     and split_part(split_part(a, '@', 1), '+', 1) ~ '[a-z0-9]'
    from (select lower(trim(coalesce(address, ''))) as a) x
$$;

create or replace function public.email_key(address text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
           when split_part(a, '@', 2) in ('gmail.com', 'googlemail.com')
             then replace(split_part(split_part(a, '@', 1), '+', 1), '.', '') || '@gmail.com'
           else split_part(split_part(a, '@', 1), '+', 1) || '@' || split_part(a, '@', 2)
         end
    from (select lower(trim(coalesce(address, ''))) as a) x
$$;

revoke all on function public.looks_like_email(text) from public, anon, authenticated;
revoke all on function public.email_key(text) from public, anon, authenticated;

-- A one-way fingerprint, so a held number is never kept as a number.
create or replace function public.contact_print(kind text, value text)
returns text
language sql
immutable
set search_path = public
as $$
  select encode(extensions.digest(kind || ':' || value, 'sha256'), 'hex')
$$;

revoke all on function public.contact_print(text, text) from public, anon, authenticated;

-- ---- who may meet people --------------------------------------------------

create or replace function public.contact_held(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.held_contacts h
     where h.ends_at > now()
       and h.what in (
         (select public.contact_print('phone', regexp_replace(u.phone, '[^0-9]', '', 'g'))
            from auth.users u where u.id = uid and coalesce(u.phone, '') <> ''),
         (select public.contact_print('email', c.email_key)
            from public.person_checks c where c.user_id = uid and c.email_key is not null)
       )
  )
$$;

revoke all on function public.contact_held(uuid) from public, anon, authenticated;

-- Whether this account has done all three, whatever the switch says.
create or replace function public.checks_complete(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select uid is not null
     -- A Xorics account (username@that domain): an account made some other way
     -- - a bare phone sign-up straight at the auth API - never meets anybody.
     and exists (
       select 1 from auth.users u
        where u.id = uid
          and u.phone_confirmed_at is not null
          and coalesce(u.phone, '') <> ''
          and lower(coalesce(u.email, '')) like '%@honest-room.vercel.app'
     )
     and exists (
       select 1 from public.person_checks c
        where c.user_id = uid and c.adult_at is not null and c.email_at is not null
     )
     and not public.contact_held(uid)
$$;

revoke all on function public.checks_complete(uuid) from public, anon, authenticated;

-- May this person be put with somebody? Always yes while the switch is off.
-- Signed-in callers may ask it about anybody: the lobby's read policy runs it
-- as them, and a door asks it about the person knocking. It says yes or no and
-- nothing else.
create or replace function public.can_meet(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not public.checks_required() or public.checks_complete(uid)
$$;

revoke all on function public.can_meet(uuid) from public, anon;
grant execute on function public.can_meet(uuid) to authenticated;

-- ---- the signed-in person's own state ---------------------------------------

-- What the checks page and the gates read. Never the whole number or address:
-- the last three digits, and the address with its name folded.
create or replace function public.my_checks()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  me     uuid := auth.uid();
  digits text;
  c      public.person_checks%rowtype;
  p      public.email_codes%rowtype;
  on_    boolean := false;
begin
  if me is null then
    raise exception 'must be signed in' using errcode = '42501';
  end if;

  select regexp_replace(u.phone, '[^0-9]', '', 'g') into digits
    from auth.users u
   where u.id = me and u.phone_confirmed_at is not null and coalesce(u.phone, '') <> '';
  select * into c from public.person_checks where user_id = me;
  select * into p from public.email_codes where user_id = me and made_at > now() - interval '10 minutes';

  begin
    select exists (select 1 from vault.decrypted_secrets s where s.name = 'resend_api_key') into on_;
  exception when others then
    on_ := false;
  end;

  return jsonb_build_object(
    'required', public.checks_required(),
    'complete', public.checks_complete(me),
    'adult', c.adult_at is not null,
    'phone_end', case when digits is null then null else right(digits, 3) end,
    'email', case when c.email_at is null then null
                  else left(c.email, 1) || '•••@' || split_part(c.email, '@', 2) end,
    'waiting_email', case when p.user_id is null then null
                          else left(p.email, 1) || '•••@' || split_part(p.email, '@', 2) end,
    'held', public.contact_held(me),
    'email_on', on_
  );
end;
$$;

revoke all on function public.my_checks() from public, anon;
grant execute on function public.my_checks() to authenticated;

create or replace function public.confirm_adult()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'must be signed in' using errcode = '42501';
  end if;
  insert into public.person_checks as c (user_id, adult_at)
  values (me, now())
  on conflict (user_id) do update set adult_at = coalesce(c.adult_at, now());
end;
$$;

revoke all on function public.confirm_adult() from public, anon;
grant execute on function public.confirm_adult() to authenticated;

-- ---- an email code --------------------------------------------------------

-- Send a six-digit code to an address. Answers a word rather than raising,
-- so the count of sends survives a refusal (the reason reset_with_code does).
--   'sent' | 'bad-address' | 'already' | 'taken' | 'held' | 'too-many'
--   | 'busy' | 'email-off' | 'signed-out'
--
-- Limits: five codes an hour per account, five a day per inbox, and 95 a day
-- for the whole product - the sending service's free plan is 100 a day. Raise
-- that last one with the plan.
create or replace function public.send_email_code(address text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me      uuid := auth.uid();
  addr    text := lower(trim(coalesce(address, '')));
  inbox   text;
  api_key text;
  sender  text;
  b       bytea;
  code    text;
begin
  if me is null then
    return 'signed-out';
  end if;
  if not public.looks_like_email(addr) then
    return 'bad-address';
  end if;
  inbox := public.email_key(addr);

  if exists (select 1 from public.person_checks c
              where c.user_id = me and c.email_key = inbox and c.email_at is not null) then
    return 'already';
  end if;
  if exists (select 1 from public.person_checks c
              where c.user_id <> me and c.email_key = inbox and c.email_at is not null) then
    return 'taken';
  end if;
  if exists (select 1 from public.held_contacts h
              where h.what = public.contact_print('email', inbox) and h.ends_at > now()) then
    return 'held';
  end if;

  perform pg_advisory_xact_lock(hashtext('email-code:' || me::text));
  if (select count(*) from public.email_sends s
       where s.user_id = me and s.at > now() - interval '1 hour') >= 5 then
    return 'too-many';
  end if;
  if (select count(*) from public.email_sends s
       where s.email_key = inbox and s.at > now() - interval '1 day') >= 5 then
    return 'too-many';
  end if;
  if (select count(*) from public.email_sends s where s.at > now() - interval '1 day') >= 95 then
    return 'busy';
  end if;

  begin
    select s.decrypted_secret into api_key from vault.decrypted_secrets s where s.name = 'resend_api_key' limit 1;
    select s.decrypted_secret into sender from vault.decrypted_secrets s where s.name = 'email_from' limit 1;
  exception when others then
    api_key := null;
  end;
  if coalesce(api_key, '') = '' then
    return 'email-off';
  end if;

  b := extensions.gen_random_bytes(4);
  code := lpad(((get_byte(b, 0)::bigint * 16777216 + get_byte(b, 1) * 65536
                 + get_byte(b, 2) * 256 + get_byte(b, 3)) % 1000000)::text, 6, '0');

  begin
    perform net.http_post(
      url := 'https://api.resend.com/emails',
      body := jsonb_build_object(
        'from', coalesce(nullif(sender, ''), 'Xorics <codes@xorics.com>'),
        'to', jsonb_build_array(addr),
        'subject', code || ' is your Xorics code',
        'text', code || E' is your Xorics code. It works for ten minutes.\n\n'
                     || E'If you didn''t ask for it, ignore this email - nothing happens without the code.'
      ),
      headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json')
    );
  exception when others then
    return 'email-off';
  end;

  insert into public.email_codes as e (user_id, email, email_key, code_hash, made_at, tries)
  values (me, addr, inbox, extensions.crypt(code, extensions.gen_salt('bf', 8)), now(), 0)
  on conflict (user_id) do update
    set email = excluded.email, email_key = excluded.email_key,
        code_hash = excluded.code_hash, made_at = excluded.made_at, tries = 0;
  insert into public.email_sends (user_id, email_key) values (me, inbox);

  return 'sent';
end;
$$;

revoke all on function public.send_email_code(text) from public, anon;
grant execute on function public.send_email_code(text) to authenticated;

-- Check the code that was sent.
--   'ok' | 'wrong' | 'expired' | 'too-many' | 'no-code' | 'taken' | 'signed-out'
create or replace function public.confirm_email_code(code text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me    uuid := auth.uid();
  typed text := regexp_replace(coalesce(code, ''), '[^0-9]', '', 'g');
  p     public.email_codes%rowtype;
begin
  if me is null then
    return 'signed-out';
  end if;

  select * into p from public.email_codes where user_id = me for update;
  if not found then
    return 'no-code';
  end if;
  if p.made_at < now() - interval '10 minutes' then
    delete from public.email_codes where user_id = me;
    return 'expired';
  end if;
  if p.tries >= 5 then
    delete from public.email_codes where user_id = me;
    return 'too-many';
  end if;
  if extensions.crypt(typed, p.code_hash) <> p.code_hash then
    update public.email_codes set tries = tries + 1 where user_id = me;
    return 'wrong';
  end if;

  delete from public.email_codes where user_id = me;
  if exists (select 1 from public.person_checks c
              where c.user_id <> me and c.email_key = p.email_key and c.email_at is not null) then
    return 'taken';
  end if;

  begin
    insert into public.person_checks as c (user_id, email, email_key, email_at)
    values (me, p.email, p.email_key, now())
    on conflict (user_id) do update
      set email = excluded.email, email_key = excluded.email_key, email_at = excluded.email_at;
  exception when unique_violation then
    return 'taken';
  end;
  return 'ok';
end;
$$;

revoke all on function public.confirm_email_code(text) from public, anon;
grant execute on function public.confirm_email_code(text) to authenticated;

-- ---- where it is enforced -------------------------------------------------

-- Putting a room up. People.sql's rule, plus the checks.
drop policy if exists "post your own doubt" on public.doubts;
create policy "post your own doubt"
  on public.doubts for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.not_suspended()
    and public.nothing_owed()
    and public.can_meet(auth.uid())
  );

-- Being seen in the lobby. Your own, always; somebody else's only if they may
-- meet people - a room put up before the switch went on stays out of sight
-- until its owner has done the checks.
drop policy if exists "read the open lobby" on public.doubts;
create policy "read the open lobby"
  on public.doubts for select to authenticated
  using (user_id = auth.uid() or (closed_at is null and public.can_meet(user_id)));

-- Being matched. engine.sql's rule, plus the checks: match_me asks this about
-- the caller (and answers 'held') and about everybody it might pair.
create or replace function public.engine_may_wait(uid uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
      (select st.suspended_until is null or st.suspended_until <= public.engine_ms(now())::bigint
         from public.standing st where st.user_id = uid),
      true)
    and not exists (
      select 1 from public.sittings s
       where s.user_id = uid and s.answered_at is null and s.began_at < now() - interval '2 minutes'
    )
    and public.can_meet(uid);
$$;

revoke all on function public.engine_may_wait(uuid) from public, anon, authenticated;

-- ---- leaving does not end a suspension -------------------------------------

-- launch.sql's delete_my_account, plus one step: an account that is suspended
-- or watched leaves the fingerprints of its number and inbox behind until that
-- ends. Nothing else of it is kept.
create or replace function public.delete_my_account(confirm_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me         uuid := auth.uid();
  mine       text;
  held_until timestamptz;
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

  select greatest(
           (select to_timestamp(st.suspended_until / 1000.0) from public.standing st
             where st.user_id = me and st.suspended_until is not null),
           (select sf.watch_until from public.safety sf where sf.user_id = me)
         )
    into held_until;

  if held_until is not null and held_until > now() then
    insert into public.held_contacts as h (what, ends_at)
    select x.what, held_until
      from (
        select public.contact_print('phone', regexp_replace(u.phone, '[^0-9]', '', 'g')) as what
          from auth.users u where u.id = me and coalesce(u.phone, '') <> ''
        union all
        select public.contact_print('email', c.email_key)
          from public.person_checks c where c.user_id = me and c.email_key is not null
      ) x
    on conflict (what) do update set ends_at = greatest(h.ends_at, excluded.ends_at);
  end if;

  delete from auth.users where id = me;
  return 'ok';
end;
$$;

revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

-- ---- what this does not reach ---------------------------------------------
--
-- A call is two browsers finding each other over Realtime broadcast on
-- `room:<id>`, and Realtime channels here are public: somebody with the public
-- key and a room's id could join its signalling without passing any of this.
-- A room's id is known only to the two people in it (or shared by them, for a
-- room by code), and the browser refuses to open a call before the checks - but
-- a hand-made client does not ask the browser. Closing that for good is
-- Realtime Authorization (private channels, policies on realtime.messages), a
-- change to the lobby and the room together, not done here.
