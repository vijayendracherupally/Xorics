-- The record, so it follows somebody between devices.
--
-- Run this once in the Supabase SQL editor, after schema.sql.
--
-- This is the only durable thing in the product, and moving it off one browser
-- is the difference between a record and a browser profile. Nothing else about
-- it changes: `ledger.ts` stays pure, the screens keep reading the same plain
-- list, and localStorage stays the working copy so the record is instant and
-- keeps working with no network and no account.
--
-- WHAT IS NOT HERE. No audio, no transcript, no session history, nothing from a
-- room. A row is a short list of things we believe about one person, each one
-- carrying its own receipt, plus the two numbers the record shows. It is the
-- same shape that was in localStorage yesterday.
--
-- ONE ROW PER PERSON, and only that person can read it. There is no shared
-- read, no admin view, no join to anything. Our reading of somebody is theirs.

create table if not exists public.ledger (
  user_id    uuid primary key references auth.users(id) on delete cascade,

  -- The list from ledger.ts, exactly as it is serialised today. jsonb rather
  -- than a table of beliefs on purpose: the shape is the pure module's business
  -- and a schema here would be a second definition of it, drifting.
  beliefs    jsonb not null default '[]'::jsonb,

  -- How many times somebody has actually posted a doubt. The only thing counted.
  sessions   integer not null default 0,

  -- Epoch ms of the first thing we ever wrote down.
  since      bigint not null default 0,

  -- Fingerprints of beliefs this person has deleted. See the long note below.
  forgotten  jsonb not null default '[]'::jsonb,

  -- Epoch ms of the last DELETE ALL OF IT. See the long note below.
  wiped_at   bigint not null default 0,

  updated_at timestamptz not null default now()
);

-- WHY `forgotten` EXISTS, AND WHY IT HOLDS FINGERPRINTS RATHER THAN WORDS.
--
-- Rule three of the record is that wrong means gone - deleted, not down-weighted
-- and not kept for the model. Two devices break that on their own: delete a
-- belief on a laptop, and the phone still holding a copy pushes it straight back
-- up the next time somebody opens it. The person deleted it and watched it
-- return, which is worse than never having offered the delete at all.
--
-- So a deletion has to be a fact that travels, not an absence. What travels is a
-- fingerprint of the belief's id and never the belief - `fingerprintOf` in
-- ledger.ts. Storing the id itself would defeat the whole thing: ids are slugs
-- of the sentence, so `forgotten` would be a readable list of exactly the lines
-- somebody asked us to forget, sitting in our database with their name on it.
--
-- Be straight about what a fingerprint is worth: it makes the text unreadable,
-- not unrecoverable. Somebody holding this table and a list of candidate
-- sentences could hash them and look for matches. It is the honest floor for a
-- value that has to be compared and must never be read, and it is a large
-- improvement on keeping the words.

-- WHY `wiped_at` EXISTS. Same problem, larger blast radius. DELETE ALL OF IT
-- has to mean it, and a second device that still holds the old record would
-- otherwise restore all of it. A wipe is therefore a timestamp that travels:
-- any device seeing a wipe newer than the one it knows about drops what it has
-- rather than merging it.

alter table public.ledger enable row level security;

-- Yours, and only ever yours. Four policies rather than one `for all` so that
-- each says what it permits, and so a mistake in one cannot quietly widen the
-- others.

drop policy if exists "read your own record" on public.ledger;
create policy "read your own record"
  on public.ledger for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "start your own record" on public.ledger;
create policy "start your own record"
  on public.ledger for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "change your own record" on public.ledger;
create policy "change your own record"
  on public.ledger for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- DELETE ALL OF IT, on the record screen, empties this row and stamps
-- `wiped_at`. Be precise about why it is not a DELETE: the stamp is the only
-- thing that can tell a phone still holding the old copy not to put it back, so
-- removing the row outright is how a wipe gets quietly undone. What is left is
-- not a record - beliefs, sessions and since are all cleared - it is the fact
-- that somebody erased one, and nothing else.
--
-- The policy below is still a real DELETE, for the case where the row itself
-- should go: an account being removed takes it with `on delete cascade`.
drop policy if exists "delete your own record" on public.ledger;
create policy "delete your own record"
  on public.ledger for delete to authenticated
  using (user_id = auth.uid());

-- Touch `updated_at` on every write, so a later version of this can tell which
-- device wrote last without trusting a clock in a browser.
create or replace function public.ledger_touched()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists ledger_touched on public.ledger;
create trigger ledger_touched
  before update on public.ledger
  for each row execute function public.ledger_touched();

-- A fixed search path (Supabase's advisor, lint 0011).
alter function public.ledger_touched set search_path = public;
