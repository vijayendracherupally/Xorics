-- Safety: reports and blocks.
--
-- Run this once in the Supabase SQL editor.
--
-- These are the first tables in the project, and they are deliberately the
-- smallest ones that can work. Note what is NOT here: no audio, no transcript,
-- no record of what was said, no session history. A report stores the fact that
-- one person reported another and why, and nothing else.
--
-- That is the whole moderation model. Evidence is impossible by design, because
-- calls go peer to peer and are never recorded. What replaces it is repetition:
-- several independent reports, from strangers who have never met each other and
-- cannot coordinate, is strong signal on its own.

-- ---------------------------------------------------------------- reports

create table if not exists public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null references auth.users(id) on delete cascade,
  reported_id  uuid not null references auth.users(id) on delete cascade,
  reason       text not null check (char_length(reason) between 1 and 500),
  created_at   timestamptz not null default now()
);

create index if not exists reports_reported_id_idx on public.reports (reported_id);

alter table public.reports enable row level security;

-- Signed-in people may file a report as themselves, against someone else.
-- Nobody can read reports back: there is no select policy on purpose, so the
-- table is write-only to every user and readable only via the service role.
-- Without that, anyone could check whether they had been reported, and a
-- reporter could be identified by the person they reported.
drop policy if exists "file a report as yourself" on public.reports;
create policy "file a report as yourself"
  on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and reported_id <> auth.uid());

-- ----------------------------------------------------------------- blocks
--
-- A block is symmetric and stored as a shared key: the two user ids, sorted and
-- joined. One row per participant, so each side can load its own keys.
--
-- Symmetry is not a nicety, it is what keeps matching correct. Every browser
-- computes the pairing from the same waiting list; if only one side knew about
-- a block, the two would compute different answers and people would be sent to
-- rooms where nobody else ever arrives.
--
-- Neither side can tell who did the blocking, only that a block exists.

create table if not exists public.blocks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  pair_key   text not null,
  created_at timestamptz not null default now(),
  unique (user_id, pair_key)
);

alter table public.blocks enable row level security;

drop policy if exists "read your own blocks" on public.blocks;
create policy "read your own blocks"
  on public.blocks for select to authenticated
  using (user_id = auth.uid());

-- Blocking writes a row for the other person too, which row level security
-- rightly forbids from the client. It goes through this function instead, which
-- runs with elevated rights but can only ever create the symmetric pair for the
-- caller and one other person.
--
-- The key is computed here rather than accepted from the caller. If the client
-- supplied it, someone could forge a key for two unrelated people and quietly
-- stop them ever matching with each other.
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
end;
$$;

revoke all on function public.block_user(uuid) from public;
grant execute on function public.block_user(uuid) to authenticated;

-- Reporting also blocks, because someone who reports a person should never be
-- put back in a room with them. Doing it in one function means that guarantee
-- cannot be forgotten by a caller.
create or replace function public.report_user(target uuid, reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'must be signed in';
  end if;
  if target = auth.uid() then
    raise exception 'cannot report yourself';
  end if;

  insert into public.reports (reporter_id, reported_id, reason)
  values (auth.uid(), target, left(coalesce(nullif(trim(reason), ''), 'no reason given'), 500));

  perform public.block_user(target);
end;
$$;

revoke all on function public.report_user(uuid, text) from public;
grant execute on function public.report_user(uuid, text) to authenticated;
