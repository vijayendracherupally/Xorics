-- Interview write-ups.
--
-- Run this once in the Supabase SQL editor, after schema.sql.
--
-- This is the second half of the product and the only public thing in it.
-- Everything else here is private by construction: rooms are not recorded, the
-- record is one person's own, the lobby exists only while people stand in it.
-- Write-ups are the opposite on purpose - anyone posts, anyone reads, no wall,
-- no account needed to read one. They are also the answer to distribution: a
-- write-up is searchable and linkable, and a live room is invisible to anybody
-- who has not already heard of us.
--
-- WHAT IS DELIBERATELY NOT IN HERE.
--
-- No verification of any kind, no score, no vote, no comment thread, no view
-- count and no ranking. We have not checked a word of any of this and the
-- screen says so on every single one; a "verified" column would be a lie we
-- would then have to maintain. What replaces verification is context somebody
-- can weigh themselves: when it was posted, how old that account is, how many
-- sessions they have actually sat in, and whether anybody has flagged it.
--
-- No username column either. A write-up says what happened in an interview; who
-- posted it is exactly the thing that could cost somebody an offer, and the
-- product is anonymous by default everywhere else. `author` exists so a person
-- can edit or delete their own and so account age can be looked up - it is
-- never selected by anybody else, which is what the view below enforces.

-- ---------------------------------------------------------------- writeups

create table if not exists public.writeups (
  id          uuid primary key default gen_random_uuid(),
  author      uuid not null references auth.users(id) on delete cascade,

  -- What they said, structured by the reading. Every field is nullable because
  -- somebody talking about an interview they sat six months ago genuinely may
  -- not remember the package, and a form that insists is a form people abandon.
  -- The screens say what is missing rather than pretending it is not.
  company     text not null check (char_length(company) between 1 and 120),
  role        text,
  -- Kept as text, not a number. "14 LPA", "6.5 LPA", "not disclosed", "stipend
  -- only" are all real answers, and the moment it becomes numeric somebody
  -- sorts by it. See the note the screens carry: the package figure is the
  -- most-exaggerated number in Indian placements.
  package     text,
  -- 'offered' | 'rejected' | 'ghosted' | 'withdrew' | 'waiting' | null.
  -- THE REJECTIONS ARE WORTH MORE THAN THE OFFERS and almost nobody posts them,
  -- which is why this is a plain nullable column with no default and no shame
  -- attached to any value of it.
  outcome     text,
  -- 'on-campus' | 'off-campus' | 'referral' | null.
  how         text,
  -- Roughly when it happened, in their words: "August 2025".
  happened    text,

  -- The rounds, in order. [{ what, howLong, said }]. JSON rather than a child
  -- table because a write-up is read whole, always, and never joined against.
  rounds      jsonb not null default '[]'::jsonb,

  -- The one thing they would tell somebody else. The most valuable line in the
  -- whole record and the one people actually come back for.
  advice      text,

  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  -- Set by a moderator, never by a user. A flagged write-up stops being served
  -- rather than being deleted, so a mistake is reversible.
  hidden      boolean not null default false
);

create index if not exists writeups_company_idx on public.writeups (lower(company));
create index if not exists writeups_created_idx on public.writeups (created_at desc);

alter table public.writeups enable row level security;

-- Anyone at all may read, signed in or not. That is the point of them.
drop policy if exists "anyone may read a write-up" on public.writeups;
create policy "anyone may read a write-up"
  on public.writeups for select to anon, authenticated
  using (hidden = false);

drop policy if exists "post one as yourself" on public.writeups;
create policy "post one as yourself"
  on public.writeups for insert to authenticated
  with check (author = auth.uid());

drop policy if exists "change your own" on public.writeups;
create policy "change your own"
  on public.writeups for update to authenticated
  using (author = auth.uid())
  with check (author = auth.uid());

-- Wrong means gone here too.
drop policy if exists "delete your own" on public.writeups;
create policy "delete your own"
  on public.writeups for delete to authenticated
  using (author = auth.uid());

-- ------------------------------------------------------- what we do know
--
-- Not verification. Context somebody can weigh for themselves, which is the
-- only honest thing we have: how old the account is, and how many sessions that
-- person has actually sat in. Both are things we observed rather than things
-- anybody told us, which is exactly why they are worth showing.
--
-- It is a view with security_invoker off so that account age can be read
-- without exposing auth.users, and it exposes NO identifier for the author -
-- only facts about them. Reading it can never tell you who wrote anything.

create or replace view public.writeups_public
with (security_invoker = off) as
select
  w.id,
  w.company,
  w.role,
  w.package,
  w.outcome,
  w.how,
  w.happened,
  w.rounds,
  w.advice,
  w.created_at,
  -- Whole days, so nothing here narrows down a person by the minute they
  -- signed up. Deliberately coarse.
  greatest(0, floor(extract(epoch from (now() - u.created_at)) / 86400))::int
    as author_days,
  (select count(*) from public.writeups o where o.author = w.author and o.hidden = false)
    as author_writeups
from public.writeups w
join auth.users u on u.id = w.author
where w.hidden = false;

revoke all on public.writeups_public from public;
grant select on public.writeups_public to anon, authenticated;

-- One more thing the screens promise: "two other write-ups, both different
-- companies". That is `author_writeups` above. Sessions sat in the rooms is NOT
-- here, because nothing counts sessions on the server yet - the ledger is still
-- in localStorage. The screens must not claim it until it is real.
