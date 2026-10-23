-- Conversations with Xorics, kept (23 October 2026).
--
-- His words: "why is the conversation not kept? The entire point of the
-- conversation is also to have it... and check it out what exactly is
-- happening." So every conversation with the voice is kept on the account:
-- its words (what was said both ways, as text - never audio), a title and a
-- short note, and the note is what Xorics remembers next time.
--
-- Only the person who had it can read it, change it or delete it. Nobody
-- else can - not another account, not a signed-out visitor. Deleting the
-- account deletes all of it (on delete cascade).
--
-- Safe to run more than once. Run AFTER the other files; it needs nothing
-- from them but auth.users.

create table if not exists public.talks (
  id uuid primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title text check (title is null or char_length(title) <= 120),
  summary text check (summary is null or char_length(summary) <= 600),
  open text check (open is null or char_length(open) <= 300),
  source text not null default 'open'
    check (source in ('open', 'solved', 'stuck', 'learn', 'day', 'doubt', 'again')),
  voice text check (voice is null or char_length(voice) <= 40),
  -- [{who: 'you' | 'xo', text, at}] - the words, as text. A long conversation
  -- is a few hundred lines; 400 kB is hours of talking.
  lines jsonb not null default '[]'::jsonb
    check (jsonb_typeof(lines) = 'array' and pg_column_size(lines) <= 400000),
  seconds integer not null default 0 check (seconds >= 0 and seconds <= 86400)
);

create index if not exists talks_owner_started on public.talks (owner, started_at desc);

alter table public.talks enable row level security;

drop policy if exists "own talks: read" on public.talks;
create policy "own talks: read" on public.talks
  for select to authenticated using (owner = auth.uid());

drop policy if exists "own talks: add" on public.talks;
create policy "own talks: add" on public.talks
  for insert to authenticated with check (owner = auth.uid());

drop policy if exists "own talks: change" on public.talks;
create policy "own talks: change" on public.talks
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists "own talks: delete" on public.talks;
create policy "own talks: delete" on public.talks
  for delete to authenticated using (owner = auth.uid());

-- A signed-out visitor gets nothing at all, not even an empty answer.
revoke all on public.talks from anon;
grant select, insert, update, delete on public.talks to authenticated;
