-- What Supabase's advisor found on 14 September, and the fixes.
--
-- RUN IT ONCE, IN THE SQL EDITOR, AFTER THE NEW SITE IS DEPLOYED. The new site
-- posts a write-up without asking the table to hand the row back; the old one
-- asks, and part 1 below may refuse that. Safe to run twice.
--
-- Nothing here is new: every change is also written into writeups.sql,
-- moderation.sql, engine.sql or ledger.sql, so a project built from those files
-- gets the same database without this one. check-advisor-sql.ts proves it -
-- the files as he ran them plus this file equal the files as they are now,
-- function for function, grant for grant, view for view.
--
-- THE ADVISOR'S ROWS, ONE BY ONE
--
-- CRITICAL "Exposed Auth Users" and "Security Definer View" (writeups_public).
--   Real - and the table under the view was worse: anybody with the public key
--   could read `writeups.author` straight from the table, the one thing the
--   view existed to keep private. Somebody you sat with has your id (it is in
--   the room's address), so they could list every write-up you posted. Part 1.
-- WARN "Function Search Path Mutable" (27). Low risk here - none of the 27
--   runs as the owner - but a fixed path costs nothing. Part 3.
-- WARN "Public Can Execute SECURITY DEFINER Function".
--   report_user, not_suspended: closed to signed-out callers. Part 4.
--   reset_with_code: open ON PURPOSE - a forgotten password is signed out.
--   insights, stats_login, stats_logout, writeups_waiting, decide_writeup:
--   open ON PURPOSE - /stats has its own login, and its token is the gate.
--   writeup_about (new, part 1): open ON PURPOSE - it is how the public shelf
--   shows account age, and it answers only for write-ups anybody can read.
-- WARN "Signed-In Users Can Execute SECURITY DEFINER Function": the product's
--   own calls (match_me, answer_sitting, spend...), and each one checks who is
--   asking inside. Expected; writeups_by_me_today (part 2) joins them.
-- INFO "RLS Enabled No Policy" (17): the hidden tables - the engine's numbers,
--   the daily counts, recovery codes, reports. No policy means nobody reads them
--   directly; only the functions do. Expected, and the point.
-- WARN "Leaked Password Protection Disabled": a dashboard switch, not SQL.

-- ---------------------------------------- 1. nobody reads who wrote a write-up

revoke select on public.writeups from anon, authenticated;
grant select (id, company, role, package, outcome, how, happened, rounds, advice,
              created_at, updated_at, hidden)
  on public.writeups to anon, authenticated;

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

-- ------------------------- 2. three a day, counted without reading `author`

create or replace function public.writeups_by_me_today()
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int from public.writeups
   where author = auth.uid() and created_at > now() - interval '1 day'
$$;

revoke all on function public.writeups_by_me_today() from public, anon;
grant execute on function public.writeups_by_me_today() to authenticated;

create or replace function public.writeups_guard()
returns trigger
language plpgsql
as $$
declare
  fields text[];
  f text;
  writer boolean := current_user in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if writer then
      new.hidden := false;
      new.hidden_why := null;
      new.hidden_at := null;
      new.reviewed_at := null;
      -- Counted by writeups_by_me_today(): this trigger runs as the person
      -- writing, and nobody can read `author` (writeups.sql).
      if public.writeups_by_me_today() >= 3 then
        raise exception 'writeup:too-many' using errcode = 'P0001';
      end if;
    end if;
  else
    if writer and (new.hidden, new.hidden_why, new.hidden_at, new.reviewed_at)
         is distinct from (old.hidden, old.hidden_why, old.hidden_at, old.reviewed_at) then
      raise exception 'writeup:not-yours' using errcode = 'P0001';
    end if;
    if (new.company, new.role, new.package, new.happened, new.advice, new.rounds)
         is not distinct from (old.company, old.role, old.package, old.happened, old.advice, old.rounds) then
      return new;
    end if;
  end if;

  -- One field at a time, exactly as the browser screens them: "you" in one
  -- round must not point "stupid" in another at somebody.
  fields := array[new.company, new.role, new.package, new.happened, new.advice]
    || coalesce((
      select array_agg(x)
      from jsonb_array_elements(case when jsonb_typeof(new.rounds) = 'array' then new.rounds else '[]'::jsonb end) r,
           lateral unnest(array[r ->> 'what', r ->> 'howLong', r ->> 'said']) x
    ), '{}');

  foreach f in array fields loop
    continue when f is null or btrim(f) = '';
    if exists (select 1 from public.mod_flags(f)) then
      raise exception 'writeup:words' using errcode = 'P0001';
    end if;
    if public.mod_contact(f) is not null then
      raise exception 'writeup:contact' using errcode = 'P0001';
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.writeups_guard() from public, anon, authenticated;

-- ---------------------------------------------- 3. a fixed search path, 27 times

alter function public.engine_ms set search_path = public;
alter function public.engine_g set search_path = public;
alter function public.engine_expected set search_path = public;
alter function public.engine_problem set search_path = public;
alter function public.engine_aged set search_path = public;
alter function public.engine_step set search_path = public;
alter function public.engine_key set search_path = public;
alter function public.engine_crack set search_path = public;
alter function public.engine_helps set search_path = public;
alter function public.engine_needs_care set search_path = public;
alter function public.engine_fit set search_path = public;
alter function public.engine_allowed set search_path = public;
alter function public.engine_pair_up set search_path = public;
alter function public.engine_rooms_for set search_path = public;
alter function public.engine_severity set search_path = public;
alter function public.engine_decide set search_path = public;
alter function public.ledger_touched set search_path = public;
alter function public.mod_norm set search_path = public;
alter function public.mod_severity set search_path = public;
alter function public.mod_flags set search_path = public;
alter function public.mod_barred set search_path = public;
alter function public.mod_held set search_path = public;
alter function public.mod_stray_link set search_path = public;
alter function public.mod_contact set search_path = public;
alter function public.writeups_guard set search_path = public;
alter function public.doubts_guard set search_path = public;
alter function public.kept_notes_guard set search_path = public;

-- ------------------------------------ 4. closed to anybody signed out

-- Both were already written into people.sql and standing.sql after those
-- files were run, so his project never got them.
revoke all on function public.report_user(uuid, text) from anon;
revoke all on function public.block_user(uuid) from anon;
revoke all on function public.not_suspended() from public, anon;
grant execute on function public.not_suspended() to authenticated;
