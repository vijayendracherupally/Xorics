-- A doubt stays up until the person closes it.
--
-- Run this once in the Supabase SQL editor.
--
-- WHY THIS TABLE EXISTS. The lobby was built on presence alone, so a room
-- existed only while that browser sat on the page. Close the tab and it was
-- gone for everybody. With two users who are rarely online in the same minute -
-- which is the normal state of this product for a long time yet - that makes
-- the lobby permanently empty, and an empty lobby is the whole product failing.
--
-- Vijayendra's rule, 9 September 2026: a doubt sits in the lobby until either
-- the person marks it solved, or they sat with somebody and got it sorted.
-- Not until they close a tab.
--
-- WHAT THIS DOES AND DOES NOT CHANGE ABOUT THE PROMISE. It keeps the one
-- sentence somebody chose to post publicly, because a lobby is a public place
-- and that sentence IS the room card. It keeps nothing else. No audio, no
-- transcript of a room, nothing said once two people are talking - those are
-- peer to peer and never reach us. `/speak` used to say "nothing is kept";
-- that line had to change with this table rather than quietly become untrue.

create table if not exists public.doubts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,

  -- Their own words. This is the room card; there are no labels, no topic and
  -- no level, and there never will be.
  said       text not null,

  -- What we read out of it, so the lobby row can carry one line without every
  -- browser re-reading every sentence. Same shape as `Notice[]`.
  notices    jsonb not null default '[]'::jsonb,

  opened_at  timestamptz not null default now(),

  -- Null while it is open. The lobby is "every row where this is null".
  closed_at  timestamptz,

  -- 'solved'  - they said they had it sorted.
  -- 'sat'     - they sat with somebody, which is what the room was for.
  -- 'withdrew'- they took it down without it being solved. Kept distinct
  --             because "I gave up on this" and "I solved this" are different
  --             facts and rolling them together would flatter us.
  closed_why text check (closed_why in ('solved', 'sat', 'withdrew'))
);

-- ONE OPEN DOUBT PER PERSON. The lobby says "YOURS", singular, and the matcher
-- pairs a person rather than a list. A partial unique index says so in the one
-- place that cannot drift from the screens.
create unique index if not exists doubts_one_open_per_person
  on public.doubts (user_id)
  where closed_at is null;

-- The lobby reads this constantly, ordered by who has waited longest.
create index if not exists doubts_open_by_wait
  on public.doubts (opened_at)
  where closed_at is null;

alter table public.doubts enable row level security;

-- A LOBBY IS A PUBLIC PLACE, and this is the one thing in the product that is
-- deliberately readable by other people - somebody has to be able to read your
-- sentence and decide to walk in. Only OPEN ones, and only to people who have
-- signed in: a closed doubt is nobody's business once it is closed, and there
-- is no reason for the anonymous internet to read the lobby at all.
drop policy if exists "read the open lobby" on public.doubts;
create policy "read the open lobby"
  on public.doubts for select to authenticated
  using (closed_at is null or user_id = auth.uid());

drop policy if exists "post your own doubt" on public.doubts;
create policy "post your own doubt"
  on public.doubts for insert to authenticated
  with check (user_id = auth.uid());

-- Editing covers closing it, and editing the words. Both are the owner's, and
-- only the owner's - nobody else may mark your doubt solved on your behalf.
drop policy if exists "change your own doubt" on public.doubts;
create policy "change your own doubt"
  on public.doubts for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "delete your own doubt" on public.doubts;
create policy "delete your own doubt"
  on public.doubts for delete to authenticated
  using (user_id = auth.uid());
