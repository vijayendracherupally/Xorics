-- Knowing people, and keeping them.
--
-- Run this once in the Supabase SQL editor, after standing.sql. Safe to re-run.
--
-- His rules, 12 September 2026:
--   1. Know the person at every stage. At sign-up we ask who they are - what
--      they are preparing for, where they are with it, how they get unstuck,
--      what they want. (`introductions`)
--   2. Feedback after every room, and it is not optional. You can close the
--      tab, but you cannot put a doubt up again until you have answered about
--      the last room. (`sittings`, `nothing_owed()`)
--   3. If both people want to sit together again, keep them - without either
--      of them ever having to hand over a phone number. They can see when the
--      other is here, knock straight into a room, and write to each other to
--      agree a time. (`kept`, `kept_notes`)
--
-- WHAT THIS CHANGES ABOUT THE PROMISE. Until now a room left nothing behind at
-- all, including who was in it. From here a room leaves a FACT behind - who you
-- sat with, how long, and what you said about it afterwards - private to you.
-- What was said INSIDE the room still never reaches us: the call and its notes
-- are peer to peer, and nothing in this file could hold them if it wanted to.
--
-- WHAT THE OTHER PERSON NEVER SEES. Your answers about them. Whether you said
-- no to sitting again - a keep only exists when both said yes, so a no is
-- indistinguishable from not having answered yet. None of it is readable by
-- anybody but the person who wrote it, and every write that has to look at the
-- other person's row goes through a function that returns nothing about it.

-- ---------------------------------------------------------- introductions

create table if not exists public.introductions (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  -- Their own words, whole. The lines below are read out of this.
  said       text not null check (char_length(said) between 1 and 12000),
  -- What they let stand after we read it back: [{text, quote?}]. jsonb for the
  -- same reason `doubts.notices` is - the shape belongs to `intro.ts`.
  lines      jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.introductions enable row level security;

drop policy if exists "read your own introduction" on public.introductions;
create policy "read your own introduction"
  on public.introductions for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "write your own introduction" on public.introductions;
create policy "write your own introduction"
  on public.introductions for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "revise your own introduction" on public.introductions;
create policy "revise your own introduction"
  on public.introductions for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- --------------------------------------------------------------- sittings
--
-- One row per person per room they were actually connected in. Written the
-- moment the call comes up, so closing the tab, a dead battery or a crash all
-- leave the same thing behind: a room you still owe two taps on.

create table if not exists public.sittings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  room_id     text not null check (char_length(room_id) between 1 and 200),
  -- Null in a room joined by code, where nobody knows who the other person is.
  partner     uuid references auth.users(id) on delete set null,
  -- What THIS person came in with, in their words. Theirs, so theirs to read.
  about       text check (char_length(about) <= 400),
  seconds     int not null default 0 check (seconds >= 0),
  began_at    timestamptz not null default now(),

  answered_at timestamptz,
  -- 'yes': it happened. 'dropped': it fell over or never really started.
  happened    text check (happened in ('yes', 'dropped')),
  helped      text check (helped in ('yes', 'some', 'no')),
  engaged     text check (engaged in ('yes', 'partly', 'no')),
  again       boolean,
  reported    boolean not null default false,

  unique (user_id, room_id),
  check (partner is distinct from user_id)
);

create index if not exists sittings_owed_idx
  on public.sittings (user_id) where answered_at is null;

alter table public.sittings enable row level security;

drop policy if exists "read your own sittings" on public.sittings;
create policy "read your own sittings"
  on public.sittings for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "open your own sitting" on public.sittings;
create policy "open your own sitting"
  on public.sittings for insert to authenticated
  with check (
    user_id = auth.uid()
    and answered_at is null
    and happened is null and helped is null and engaged is null and again is null
    and reported is false
  );

-- The clock is the only thing a browser may change directly. The answers go
-- through `answer_sitting` below, once, because answering "again" has to look
-- at the other person's row - which nobody can read - and because an answer
-- that could be edited afterwards would let somebody take back a "no" they
-- gave after hearing nothing back.
drop policy if exists "keep your own clock" on public.sittings;
create policy "keep your own clock"
  on public.sittings for update to authenticated
  using (user_id = auth.uid() and answered_at is null)
  with check (user_id = auth.uid());

revoke update on public.sittings from authenticated;
grant update (seconds) on public.sittings to authenticated;

-- ------------------------------------------------------------------- kept
--
-- Two people who both said yes. One row per pair, readable by both, removable
-- by either - and removing it takes the thread with it.

create table if not exists public.kept (
  id       uuid primary key default gen_random_uuid(),
  a        uuid not null references auth.users(id) on delete cascade,
  b        uuid not null references auth.users(id) on delete cascade,
  room_id  text not null,
  -- What each of them came into that room with. It was on the lobby for
  -- anybody to read, so showing it to the one person they sat with is not new.
  a_about  text,
  b_about  text,
  made_at  timestamptz not null default now(),
  check (a < b),
  unique (a, b)
);

alter table public.kept enable row level security;

drop policy if exists "see who you kept" on public.kept;
create policy "see who you kept"
  on public.kept for select to authenticated
  using (auth.uid() in (a, b));

drop policy if exists "let either go" on public.kept;
create policy "let either go"
  on public.kept for delete to authenticated
  using (auth.uid() in (a, b));

-- ------------------------------------------------------------- kept_notes
--
-- The thread. Text only, and the rules that matter are enforced HERE, not only
-- in the browser: no phone numbers and no email addresses. The whole point of
-- keeping somebody here is that neither of you ever has to hand either over.
-- `between.ts` mirrors these patterns so the screen can say why before the
-- database refuses; change one, change both, and `check-after.ts` pins them.

create table if not exists public.kept_notes (
  id     uuid primary key default gen_random_uuid(),
  pair   uuid not null references public.kept(id) on delete cascade,
  author uuid not null references auth.users(id) on delete cascade,
  text   text not null check (char_length(text) between 1 and 500),
  at     timestamptz not null default now(),
  -- An Indian mobile, however it is spaced or dashed, with or without +91.
  check (regexp_replace(text, '[\s().-]', '', 'g') !~ '(\+?91|0)?[6-9][0-9]{9}'),
  -- An email address.
  check (text !~* '[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}')
);

create index if not exists kept_notes_pair_idx on public.kept_notes (pair, at);

alter table public.kept_notes enable row level security;

drop policy if exists "read your own thread" on public.kept_notes;
create policy "read your own thread"
  on public.kept_notes for select to authenticated
  using (exists (select 1 from public.kept k where k.id = pair and auth.uid() in (k.a, k.b)));

drop policy if exists "write in your own thread" on public.kept_notes;
create policy "write in your own thread"
  on public.kept_notes for insert to authenticated
  with check (
    author = auth.uid()
    and exists (select 1 from public.kept k where k.id = pair and auth.uid() in (k.a, k.b))
  );

-- --------------------------------------------------------------- answering

/*
 * Answer about one room, once.
 *
 * Returns the pair id if this answer is the second "yes" - the moment two
 * people keep each other - and null otherwise. It never says anything about
 * the other person's answer beyond that: a null means "no", "not yet" and
 * "there was nobody to ask" alike, on purpose.
 *
 * A report is an answer. Somebody who reported the person they sat with has
 * said everything about that room they are going to, and is never kept with
 * them - report_user() blocks, and a block removes any keep between them.
 */
create or replace function public.answer_sitting(
  room      text,
  happened  text,
  helped    text,
  engaged   text,
  again     boolean,
  reported  boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me      uuid := auth.uid();
  them    uuid;
  mine    text;
  theirs  text;
  key     text;
  pair_id uuid;
begin
  if me is null then
    raise exception 'must be signed in';
  end if;

  update public.sittings s
     set answered_at = now(),
         happened    = answer_sitting.happened,
         helped      = answer_sitting.helped,
         engaged     = answer_sitting.engaged,
         again       = coalesce(answer_sitting.again, false) and not coalesce(answer_sitting.reported, false),
         reported    = coalesce(answer_sitting.reported, false)
   where s.user_id = me
     and s.room_id = room
     and s.answered_at is null
  returning s.partner, s.about into them, mine;

  if not found or them is null then
    return null;
  end if;

  if coalesce(reported, false) or not coalesce(again, false) then
    return null;
  end if;

  -- Their "yes", about THIS room, about ME. A row claiming a room with
  -- somebody is not enough on its own: they must have said so too.
  select s.about into theirs
    from public.sittings s
   where s.user_id = them
     and s.room_id = room
     and s.partner = me
     and s.again is true
     and s.reported is false;

  if not found then
    return null;
  end if;

  -- Never keep two people one of whom has blocked the other.
  key := least(me::text, them::text) || '|' || greatest(me::text, them::text);
  if exists (select 1 from public.blocks where pair_key = key) then
    return null;
  end if;

  insert into public.kept (a, b, room_id, a_about, b_about)
  values (
    least(me, them),
    greatest(me, them),
    room,
    case when me < them then mine else theirs end,
    case when me < them then theirs else mine end
  )
  on conflict (a, b) do update set room_id = excluded.room_id
  returning id into pair_id;

  return pair_id;
end;
$$;

revoke all on function public.answer_sitting(text, text, text, text, boolean, boolean) from public, anon;
grant execute on function public.answer_sitting(text, text, text, text, boolean, boolean) to authenticated;

/*
 * Whether this person has answered about every room they sat in.
 *
 * Gates putting a doubt up - see the policy below - because a rule the
 * browser alone enforces is a suggestion. A sitting younger than two minutes
 * does not count yet: the row is written the moment the call comes up, and a
 * doubt revised from another tab in that minute is not somebody skipping
 * feedback.
 */
create or replace function public.nothing_owed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.sittings
     where user_id = auth.uid()
       and answered_at is null
       and began_at < now() - interval '2 minutes'
  );
$$;

revoke all on function public.nothing_owed() from public, anon;
grant execute on function public.nothing_owed() to authenticated;

drop policy if exists "post your own doubt" on public.doubts;
create policy "post your own doubt"
  on public.doubts for insert to authenticated
  with check (user_id = auth.uid() and public.not_suspended() and public.nothing_owed());

/*
 * A block ends a keep. report_user() calls block_user(), so this covers both,
 * and it means nobody has to remember to do it at the call site.
 */
create or replace function public.block_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  key    text;
begin
  if caller is null then
    raise exception 'must be signed in';
  end if;
  if target = caller then
    raise exception 'cannot block yourself';
  end if;

  key := least(caller::text, target::text) || '|' || greatest(caller::text, target::text);

  insert into public.blocks (user_id, pair_key) values (caller, key)
    on conflict (user_id, pair_key) do nothing;
  insert into public.blocks (user_id, pair_key) values (target, key)
    on conflict (user_id, pair_key) do nothing;

  delete from public.kept where a = least(caller, target) and b = greatest(caller, target);
end;
$$;

revoke all on function public.block_user(uuid) from public;
grant execute on function public.block_user(uuid) to authenticated;

-- Tidy, found 12 September by probing: Supabase grants EXECUTE on new
-- functions to `anon` explicitly, so `revoke ... from public` (here and in
-- schema.sql) never took it away - a signed-out call reaches the function and
-- is refused by its own "must be signed in" check. Harmless, since both raise
-- before touching anything, but nobody signed out needs either. Re-running this
-- file applies it.
revoke all on function public.block_user(uuid) from anon;
revoke all on function public.report_user(uuid, text) from anon;
