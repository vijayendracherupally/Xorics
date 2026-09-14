-- Moderation: what may be put in front of people who did not choose to read it.
--
-- Run once in the Supabase SQL editor, after the other seven. Safe to run again.
--
-- WHY THIS EXISTS (14 September 2026). Write-ups are the one public thing in
-- the product - readable by anybody, signed in or not, and written by anybody
-- with an account - and nothing checked a word of what went up. The abuse
-- screen in `src/lib/language.ts` ran on a doubt and on a kept thread, in the
-- writer's own browser, and nowhere else. His words: if we do not check it and
-- whether it belongs there, "we are giving up our user".
--
-- WHAT THIS FILE ENFORCES, whatever a browser sends:
--   - a write-up with a flagged word, a phone number, an email, a handle or a
--     link that is not to a practice site does not go in (`writeups_guard`);
--     three a day per account at most; moderation columns are ours alone
--   - a doubt with a slur, or that is mostly abuse, or that carries a phone
--     number, email or handle does not go up (`doubts_guard`) - the same floor
--     the /speak screen already holds, now held by the table too
--   - a kept-thread message that is a slur or mostly abuse does not go in
--   - a reader can report a write-up; three different accounts since we last
--     looked take it down UNTIL WE HAVE LOOKED (`report_writeup`) - his rule
--     that a report is an opinion and we judge. Nothing is deleted by a report.
--   - /stats lists what is waiting for him and lets him keep it or take it
--     down (`writeups_waiting`, `decide_writeup`), behind the /stats login.
--
-- THE WORD RULES ARE A MIRROR of `language.ts` and `moderation.ts`, not a new
-- policy: `server/check-moderation-sql.ts` runs this file on real Postgres and
-- proves both answer the same on hundreds of texts. Change one, change both.
-- Where the browser is stricter (a doubt that is long but says nothing), the
-- browser holds it and this does not - this is the FLOOR, and an honest
-- browser never meets it.

-- ------------------------------------------------------------- the words

create or replace function public.mod_norm(word text)
returns text
language sql
immutable
as $$
  select regexp_replace(regexp_replace(lower(coalesce(word, '')), '[^a-z]', '', 'g'), '(.)\1{2,}', '\1\1', 'g')
$$;

-- The same three lists as language.ts, in the same order: a word on two lists
-- takes the first.
create or replace function public.mod_severity(w text)
returns text
language sql
immutable
as $$
  select case
    when w = any (array['nigger', 'nigga', 'faggot', 'fag', 'tranny', 'retard', 'retarded',
                        'chamar', 'bhangi', 'katua', 'mlecha']) then 'slur'
    when w = any (array['fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bullshit', 'bitch',
                        'bastard', 'cunt', 'asshole', 'arsehole', 'dickhead', 'moron', 'idiot',
                        'stupid', 'chutiya', 'chutiye', 'bhosdi', 'bhosdike', 'bhenchod',
                        'behenchod', 'madarchod', 'gandu', 'gaandu', 'harami', 'kamina',
                        'kaminey', 'chodu', 'jhatu', 'lodu', 'randi', 'saala', 'saale']) then 'abuse'
    when w = any (array['porn', 'sex', 'dick', 'penis', 'vagina', 'boobs', 'lauda', 'lund',
                        'chut']) then 'sexual'
  end
$$;

-- Every flagged word in a text, as `screen()` finds them: whole words only,
-- stretched vowels and spelled-out letters caught, and the mild words
-- ("stupid", "idiot") only when the text is pointed at a person - frustration
-- at a question is not abuse at somebody.
create or replace function public.mod_flags(t text)
returns table (word text, severity text)
language plpgsql
immutable
as $$
declare
  body text := coalesce(t, '');
  pointed boolean := body ~* '(^|[^A-Za-z0-9_])(you|your|u|ur|he|she|they|him|her|them|bro|bhai|guys?)($|[^A-Za-z0-9_])';
  seen text[] := '{}';
  raw text;
  plain text;
  sev text;
begin
  for raw in
    select m[1] from regexp_matches(body, '[[:alpha:][:digit:]''*@$!]+', 'g') as m
    union all
    select regexp_replace(m[1], '[^[:alpha:]]', '', 'g')
      from regexp_matches(
        body,
        '(?<![A-Za-z0-9_])[A-Za-z][-._*[:space:]](?:[[:alpha:]][-._*[:space:]])+[A-Za-z](?![A-Za-z0-9_])',
        'g') as m
  loop
    plain := public.mod_norm(raw);
    continue when plain = '';
    sev := coalesce(public.mod_severity(plain), public.mod_severity(regexp_replace(plain, '(.)\1+', '\1', 'g')));
    continue when sev is null;
    continue when plain = any (array['stupid', 'idiot', 'moron', 'shit', 'bullshit', 'sex']) and not pointed;
    if not (lower(raw) = any (seen)) then
      seen := seen || lower(raw);
      word := raw;
      severity := sev;
      return next;
    end if;
  end loop;
end;
$$;

-- The floor under a doubt or a thread message: a slur anywhere, or a flagged
-- word in something so short the insult is most of it. `screen()` calls both
-- of these 'mostly', so an honest browser has already refused them.
create or replace function public.mod_barred(t text)
returns boolean
language sql
immutable
as $$
  select exists (select 1 from public.mod_flags(t) f where f.severity = 'slur')
      or (exists (select 1 from public.mod_flags(t))
          and (select count(*) from regexp_matches(coalesce(t, ''), '[[:alpha:][:digit:]''*@$!]+', 'g')) <= 6)
$$;

-- ----------------------------------------------------- ways to find somebody

-- A phone number, an email, a profile link, or a handle beside the name of a
-- platform. The phone and email patterns are the ones people.sql already
-- enforces on the thread; `heldBack()` in after.ts is the mirror.
create or replace function public.mod_held(t text)
returns text
language sql
immutable
as $$
  select case
    when regexp_replace(coalesce(t, ''), '[\s().-]', '', 'g') ~ '(\+?91|0)?[6-9][0-9]{9}' then 'phone'
    when coalesce(t, '') ~* '[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}' then 'email'
    when coalesce(t, '') ~* '(?<![A-Za-z0-9_])(?:instagram\.com|instagr\.am|wa\.me|chat\.whatsapp\.com|t\.me|telegram\.me|snapchat\.com|discord\.gg|discord\.com/users|linkedin\.com/in|twitter\.com|x\.com)(?![A-Za-z0-9_])' then 'handle'
    when coalesce(t, '') ~* '(^|[[:space:]])@[a-z0-9_.]{3,}'
     and coalesce(t, '') ~* '(?<![A-Za-z0-9_])(?:insta|instagram|ig|snap|snapchat|telegram|discord|twitter|whatsapp|dm me)(?![A-Za-z0-9_])' then 'handle'
  end
$$;

-- A link anywhere but a practice site. `strayLink()` in moderation.ts.
create or replace function public.mod_stray_link(t text)
returns boolean
language plpgsql
immutable
as $$
declare
  found text;
  host text;
  practice text[] := array['leetcode.com', 'geeksforgeeks.org', 'hackerrank.com', 'codeforces.com',
                           'codechef.com', 'interviewbit.com', 'atcoder.jp', 'cses.fi', 'neetcode.io',
                           'takeuforward.org'];
begin
  for found in
    select m[1] from regexp_matches(
      coalesce(t, ''),
      '(?:https?://|www\.)[^\s<>()"'']+|(?:(?<![A-Za-z0-9_])[a-z0-9]|(?<=[A-Za-z0-9_])-)[a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|in|io|org|net|me|co|gg|ly|app|dev|xyz|link|info|site|online|ai|jp|fi|us|uk|to|be|cc|tv|sh|so|ru|cn|top|club|live|store|shop|tech|page|biz|pro|click|fun|space|website)/[^\s<>()"'']*',
      'gi') as m
  loop
    host := substring(regexp_replace(regexp_replace(lower(found), '^https?://', ''), '^www\.', '') from '^[^/?#:]*');
    if not (host = any (practice) or exists (select 1 from unnest(practice) p where host like '%.' || p)) then
      return true;
    end if;
  end loop;
  return false;
end;
$$;

create or replace function public.mod_contact(t text)
returns text
language sql
immutable
as $$
  select coalesce(public.mod_held(t), case when public.mod_stray_link(t) then 'link' end)
$$;

-- ------------------------------------------------------------- write-ups

alter table public.writeups add column if not exists hidden_why text;
alter table public.writeups add column if not exists hidden_at timestamptz;
alter table public.writeups add column if not exists reviewed_at timestamptz;

-- How many write-ups the person asking has posted in the last day - and only
-- the person asking. The guard below runs as them, and nobody can read
-- `author` (writeups.sql), so the count is made here, as the owner.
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

-- NOT security definer, on purpose: `current_user` has to be the person
-- writing, so the moderation columns can be theirs to leave alone and ours to
-- change (report_writeup and decide_writeup run as the owner).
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

drop trigger if exists writeups_guard on public.writeups;
create trigger writeups_guard
  before insert or update on public.writeups
  for each row execute function public.writeups_guard();

-- --------------------------------------------------------------- doubts

create or replace function public.doubts_guard()
returns trigger
language plpgsql
as $$
declare
  n jsonb;
begin
  if tg_op = 'UPDATE' and new.said is not distinct from old.said and new.notices is not distinct from old.notices then
    return new;
  end if;
  if public.mod_barred(new.said) then
    raise exception 'doubt:words' using errcode = 'P0001';
  end if;
  if public.mod_held(new.said) is not null then
    raise exception 'doubt:contact' using errcode = 'P0001';
  end if;
  -- The titles ride in `notices`. Our reading writes them; a hand-made client
  -- could write anything, and they are the biggest words on a card.
  if jsonb_typeof(new.notices) = 'array' then
    for n in select * from jsonb_array_elements(new.notices) loop
      if jsonb_typeof(n) = 'object' and public.mod_barred(n ->> 'text') then
        raise exception 'doubt:words' using errcode = 'P0001';
      end if;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists doubts_guard on public.doubts;
create trigger doubts_guard
  before insert or update on public.doubts
  for each row execute function public.doubts_guard();

-- ----------------------------------------------------------- kept threads

create or replace function public.kept_notes_guard()
returns trigger
language plpgsql
as $$
begin
  if public.mod_barred(new.text) then
    raise exception 'note:words' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists kept_notes_guard on public.kept_notes;
create trigger kept_notes_guard
  before insert or update on public.kept_notes
  for each row execute function public.kept_notes_guard();

-- ------------------------------------------------------ reporting a write-up

create table if not exists public.writeup_reports (
  writeup  uuid not null references public.writeups(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade,
  why      text not null check (why in ('abusive', 'personal', 'spam', 'fake', 'other')),
  "at"     timestamptz not null default now(),
  primary key (writeup, reporter)
);

-- Nobody reads this but us, through the two functions below. Who reported
-- what is never shown to anybody, the writer included.
alter table public.writeup_reports enable row level security;
revoke all on public.writeup_reports from public, anon, authenticated;

-- One account, one say, on each write-up. Signed-in only: an anonymous
-- report would let one person take down anything by reloading. Three
-- different accounts since we last looked take it down until we decide.
create or replace function public.report_writeup(target uuid, why text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  w public.writeups%rowtype;
  n int;
begin
  if me is null then
    raise exception 'must be signed in' using errcode = 'P0001';
  end if;
  if why is null or why not in ('abusive', 'personal', 'spam', 'fake', 'other') then
    raise exception 'writeup:why' using errcode = 'P0001';
  end if;

  select * into w from public.writeups where id = target;
  if not found or w.hidden then
    return 'gone';
  end if;
  if w.author = me then
    return 'yours';
  end if;

  insert into public.writeup_reports (writeup, reporter, why)
  values (target, me, why)
  on conflict (writeup, reporter) do update set why = excluded.why, "at" = now();

  select count(*) into n from public.writeup_reports
   where writeup = target and "at" > coalesce(w.reviewed_at, '-infinity'::timestamptz);

  if n >= 3 then
    update public.writeups
       set hidden = true, hidden_why = 'reports', hidden_at = now()
     where id = target;
    return 'hidden';
  end if;
  return 'noted';
end;
$$;

revoke all on function public.report_writeup(uuid, text) from public, anon;
grant execute on function public.report_writeup(uuid, text) to authenticated;

-- ------------------------------------------------------------ for /stats

-- The /stats login's token, checked the way insights() checks it. Built-in
-- sha256 rather than pgcrypto's digest: the same hex for the same token, and
-- one fewer thing this file needs.
create or replace function public.stats_allowed(token text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return token is not null and exists (
    select 1 from public.stats_sessions
    where token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex')
      and expires_at > now()
  );
end;
$$;

revoke all on function public.stats_allowed(text) from public, anon, authenticated;

-- Everything waiting for him: taken down by reports, or reported since he
-- last looked. The text is here so he can judge it; who wrote it and who
-- reported it are not.
create or replace function public.writeups_waiting(token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.stats_allowed(token) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(x order by (x ->> 'hidden') desc, (x ->> 'posted') desc)
    from (
      select jsonb_build_object(
        'id', w.id,
        'company', w.company,
        'role', w.role,
        'package', w.package,
        'happened', w.happened,
        'rounds', w.rounds,
        'advice', w.advice,
        'posted', w.created_at,
        'hidden', w.hidden,
        'hidden_why', w.hidden_why,
        'reports', coalesce((
          select jsonb_object_agg(why, n) from (
            select r.why, count(*) as n
            from public.writeup_reports r
            where r.writeup = w.id and r."at" > coalesce(w.reviewed_at, '-infinity'::timestamptz)
            group by r.why
          ) t
        ), '{}'::jsonb)
      ) as x
      from public.writeups w
      where (w.hidden and coalesce(w.hidden_why, '') <> 'removed')
         or (not w.hidden and exists (
              select 1 from public.writeup_reports r
              where r.writeup = w.id and r."at" > coalesce(w.reviewed_at, '-infinity'::timestamptz)))
    ) s
  ), '[]'::jsonb);
end;
$$;

-- Keep it (back up, and the reports so far are answered) or take it down.
-- Taking down hides; nothing is deleted, so a wrong call can be undone.
create or replace function public.decide_writeup(token text, target uuid, keep boolean)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.stats_allowed(token) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if keep then
    update public.writeups
       set hidden = false, hidden_why = null, hidden_at = null, reviewed_at = now()
     where id = target;
  else
    update public.writeups
       set hidden = true, hidden_why = 'removed', hidden_at = coalesce(hidden_at, now()), reviewed_at = now()
     where id = target;
  end if;
end;
$$;

-- The token is the gate, as with insights().
revoke all on function public.writeups_waiting(text) from public;
grant execute on function public.writeups_waiting(text) to anon, authenticated;
revoke all on function public.decide_writeup(text, uuid, boolean) from public;
grant execute on function public.decide_writeup(text, uuid, boolean) to anon, authenticated;

-- ----------------------------------------------------------------- grants

-- The word rules run inside the triggers as the person writing, so signed-in
-- people need to be able to call them. Nobody signed out does.
revoke all on function public.mod_norm(text) from public, anon;
revoke all on function public.mod_severity(text) from public, anon;
revoke all on function public.mod_flags(text) from public, anon;
revoke all on function public.mod_barred(text) from public, anon;
revoke all on function public.mod_held(text) from public, anon;
revoke all on function public.mod_stray_link(text) from public, anon;
revoke all on function public.mod_contact(text) from public, anon;
grant execute on function public.mod_norm(text) to authenticated;
grant execute on function public.mod_severity(text) to authenticated;
grant execute on function public.mod_flags(text) to authenticated;
grant execute on function public.mod_barred(text) to authenticated;
grant execute on function public.mod_held(text) to authenticated;
grant execute on function public.mod_stray_link(text) to authenticated;
grant execute on function public.mod_contact(text) to authenticated;

revoke all on function public.writeups_guard() from public, anon, authenticated;
revoke all on function public.doubts_guard() from public, anon, authenticated;
revoke all on function public.kept_notes_guard() from public, anon, authenticated;

-- The guard calls it as the person writing; it only ever counts their own.
revoke all on function public.writeups_by_me_today() from public, anon;
grant execute on function public.writeups_by_me_today() to authenticated;

-- A fixed search path on every function in this file, so no caller's path can
-- change what a name inside one means (Supabase's advisor, lint 0011). Here at
-- the end because `create or replace` above drops it on every re-run.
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
