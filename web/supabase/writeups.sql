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
-- never selected by anybody, the writer included, which the column grants
-- below enforce.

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

-- ------------------------------------------------------- who wrote it
--
-- NOBODY READS `author`, NOT EVEN ITS WRITER. Until 14 September the policy
-- above let anybody holding the public key select every column of this table -
-- `author` included - straight past the view below, which existed to keep it
-- private. A person you sat with has your id (it is in the room's address), so
-- they could have listed every write-up you ever posted. Found when Supabase's
-- advisor pointed at the view and a probe of the table answered. Now the
-- readable columns are named one by one; `author` and the moderation columns
-- (moderation.sql adds them later, and they are not granted either) are not
-- among them. Posting does not read anything back (writeups.ts).

revoke select on public.writeups from anon, authenticated;
grant select (id, company, role, package, outcome, how, happened, rounds, advice,
              created_at, updated_at, hidden)
  on public.writeups to anon, authenticated;

-- ------------------------------------------------------- what we do know
--
-- Not verification. Context somebody can weigh for themselves, which is the
-- only honest thing we have: how old the account is, and how many sessions that
-- person has actually sat in. Both are things we observed rather than things
-- anybody told us, which is exactly why they are worth showing.
--
-- Account age lives in auth.users, which no reader may touch, so it comes from
-- one function that runs as the owner and answers for a single write-up that
-- anybody can already read - never a hidden one, never with an identifier. The
-- view runs as whoever is reading (`security_invoker = on`), so the policy and
-- the column grants above hold through it. It used to run as its owner and
-- join auth.users itself - the two CRITICAL rows in the advisor.

create or replace function public.writeup_about(
  w uuid, out author_days int, out author_writeups bigint
)
language sql
stable
security definer
set search_path = public
as $$
  -- Whole days, so nothing here narrows down a person by the minute they
  -- signed up. Deliberately coarse.
  select greatest(0, floor(extract(epoch from (now() - u.created_at)) / 86400))::int,
         (select count(*) from public.writeups o where o.author = x.author and o.hidden = false)
    from public.writeups x
    join auth.users u on u.id = x.author
   where x.id = w and x.hidden = false
$$;

revoke all on function public.writeup_about(uuid) from public;
grant execute on function public.writeup_about(uuid) to anon, authenticated;

create or replace view public.writeups_public
with (security_invoker = on) as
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
  a.author_days,
  a.author_writeups
from public.writeups w
cross join lateral public.writeup_about(w.id) a
where w.hidden = false;

revoke all on public.writeups_public from public;
grant select on public.writeups_public to anon, authenticated;

-- One more thing the screens promise: "two other write-ups, both different
-- companies". That is `author_writeups` above. Sessions sat in the rooms is NOT
-- here, because nothing counts sessions on the server yet - the ledger is still
-- in localStorage. The screens must not claim it until it is real.
