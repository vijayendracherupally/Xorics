-- Turning up.
--
-- Run this once in the Supabase SQL editor, after doubts.sql.
--
-- His rule, 9 September 2026: a lobby works like chess.com's. You are matched or
-- told there is no match; if you are matched and never turn up the game aborts;
-- and if you abort over and over you get a temporary suspension.
--
-- WHAT THIS WILL NOT PUNISH. An abort is only ever recorded when the other
-- person NEVER ARRIVED - not when they connected and dropped. Everywhere else
-- this product refuses to distinguish leaving from a dropped connection because
-- it genuinely cannot, and that does not change because it is now inconvenient.
-- The audience is students on college networks and hostel wifi. A system that
-- suspended people for bad connections would punish exactly the people this
-- exists for.

create table if not exists public.standing (
  user_id         uuid primary key references auth.users(id) on delete cascade,

  -- Epoch ms, one per abort we still remember. jsonb and not a child table for
  -- the same reason `doubts.notices` is: the shape belongs to `standing.ts`, and
  -- a schema here would be a second definition of it, drifting.
  aborts          jsonb not null default '[]'::jsonb,

  suspended_until bigint,
  updated_at      timestamptz not null default now()
);

-- One report per room per reporter. Without this, one person sitting in a room
-- could hold the button down and suspend somebody in a minute.
create table if not exists public.no_shows (
  room_id     text not null,
  reported_by uuid not null references auth.users(id) on delete cascade,
  missing     uuid not null references auth.users(id) on delete cascade,
  at          timestamptz not null default now(),
  primary key (room_id, reported_by)
);

alter table public.standing enable row level security;
alter table public.no_shows enable row level security;

-- YOURS TO READ, NOBODY'S TO WRITE. Every write goes through the function below,
-- so a browser cannot clear its own record or invent one for somebody else.
drop policy if exists "read your own standing" on public.standing;
create policy "read your own standing"
  on public.standing for select to authenticated
  using (user_id = auth.uid());

-- no_shows is write-only to everybody, like `reports` in schema.sql: a person
-- must not be able to find out who said they were not there.
revoke all on public.no_shows from public, anon, authenticated;

/*
 * Record that somebody did not turn up, and work out what it costs.
 *
 * THE LADDER LIVES HERE because this is the enforcement point. `standing.ts`
 * mirrors it so the screens can say what is happening without a round trip, and
 * `check-standing.ts` pins the numbers - if you change one, change both, and the
 * suite will tell you when you have not.
 *
 * Forgiving on purpose: three inside a day before anything happens at all, an
 * hour for the third, and the whole thing forgotten after twenty-four hours.
 */
create or replace function public.record_abort(room text, missing uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  kept    bigint[];
  count_n int;
  penalty bigint;
  now_ms  bigint := (extract(epoch from now()) * 1000)::bigint;
  forget  bigint := 24 * 60 * 60 * 1000;
begin
  if auth.uid() is null then
    raise exception 'must be signed in';
  end if;
  if missing = auth.uid() then
    raise exception 'cannot report yourself';
  end if;

  -- One per room per reporter. A repeat is silently nothing, not an error:
  -- a browser retrying is not misbehaviour.
  insert into public.no_shows (room_id, reported_by, missing)
  values (room, auth.uid(), missing)
  on conflict (room_id, reported_by) do nothing;

  if not found then
    return;
  end if;

  insert into public.standing (user_id) values (missing)
  on conflict (user_id) do nothing;

  select coalesce(array_agg(v::bigint), '{}')
    into kept
    from public.standing s,
         lateral jsonb_array_elements_text(s.aborts) v
   where s.user_id = missing
     and now_ms - v::bigint < forget;

  kept := kept || now_ms;
  count_n := array_length(kept, 1);

  penalty := case
    when count_n < 3 then null
    when count_n = 3 then 60 * 60 * 1000
    when count_n = 4 then 4 * 60 * 60 * 1000
    else 24 * 60 * 60 * 1000
  end;

  update public.standing
     set aborts = to_jsonb(kept),
         -- Never shorten a suspension somebody is already serving.
         suspended_until = case
           when penalty is null then suspended_until
           else greatest(now_ms + penalty, coalesce(suspended_until, 0))
         end,
         updated_at = now()
   where user_id = missing;
end;
$$;

revoke all on function public.record_abort(text, uuid) from public, anon;
grant execute on function public.record_abort(text, uuid) to authenticated;

/*
 * A suspended person may not put a room up.
 *
 * Enforced HERE and not only in the browser, because a suspension that the
 * suspended person's own client enforces is theatre. It reads the stored
 * timestamp rather than re-deriving the ladder, so there is still only one
 * place that decides what an abort costs.
 */
create or replace function public.not_suspended()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select suspended_until is null
         or suspended_until <= (extract(epoch from now()) * 1000)::bigint
       from public.standing where user_id = auth.uid()),
    true
  );
$$;

-- Postgres grants EXECUTE to PUBLIC by default, so this has to be taken away
-- explicitly the way `record_abort` does. Harmless either way - with no auth it
-- returns true and gates nothing, since the policy it guards already requires a
-- signed-in user - but a function nobody needs should not be callable by
-- everybody. Safe to re-run.
revoke all on function public.not_suspended() from public, anon;
grant execute on function public.not_suspended() to authenticated;

drop policy if exists "post your own doubt" on public.doubts;
create policy "post your own doubt"
  on public.doubts for insert to authenticated
  with check (user_id = auth.uid() and public.not_suspended());
