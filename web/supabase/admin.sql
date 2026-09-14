-- The numbers behind /stats, and the one username and password that open it.
--
-- HIS CHOICE, 13 September: /stats has its own login, separate from every
-- Xorics account - one username and one password, set once, here.
--
-- HOW TO RUN IT. Do NOT type your password into this file on disk - the
-- project folder is not the place for it. Instead: Supabase dashboard -> SQL
-- Editor -> New query -> paste this whole file -> change the TWO lines marked
-- CHANGE ME, in the editor -> Run -> close that tab WITHOUT saving it. If either
-- line is left as it is, or the password is shorter than 12 characters, it
-- stops and changes nothing. Avoid the ' character inside either of them.
--
-- To change the password later, do the same again with the new one. That also
-- signs out every device that was signed in to /stats.
--
-- WHAT IS KEPT. The password only as a bcrypt hash, sessions only as SHA-256
-- hashes of their tokens, failed attempts only as a time. After 10 wrong tries
-- in 15 minutes it refuses everybody until the 15 minutes pass: a door with one
-- key has exactly one attack, which is guessing, so guessing is what is slowed.
--
-- WHAT IT RETURNS. Counts and nothing else - no username, no doubt, no
-- introduction, no message, no write-up text. `check-insights.ts` fails if a
-- column holding somebody's words ever appears in `insights()`.

create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------------- tables

create table if not exists public.stats_login (
  id            int primary key default 1 check (id = 1),
  username      text not null,
  password_hash text not null,
  set_at        timestamptz not null default now()
);

create table if not exists public.stats_sessions (
  token_hash text primary key,
  expires_at timestamptz not null
);

create table if not exists public.stats_attempts (
  at timestamptz not null default now(),
  ok boolean not null
);

-- No policies on purpose, and no grants: nothing here is readable or writable
-- over the API. Only the functions below touch these, as the owner.
alter table public.stats_login enable row level security;
alter table public.stats_sessions enable row level security;
alter table public.stats_attempts enable row level security;
revoke all on public.stats_login, public.stats_sessions, public.stats_attempts from anon, authenticated;

-- ------------------------------------------------------ the one login

do $$
declare
  chosen_username text := 'CHANGE ME: your username';
  chosen_password text := 'CHANGE ME: your password';
begin
  if chosen_username like 'CHANGE ME%' or chosen_password like 'CHANGE ME%' then
    raise exception 'Put your own username and password in the two CHANGE ME lines, then run this again.';
  end if;
  if length(trim(chosen_username)) < 3 then
    raise exception 'Use a username of at least 3 characters.';
  end if;
  if length(chosen_password) < 12 then
    raise exception 'Use a password of at least 12 characters.';
  end if;

  insert into public.stats_login (id, username, password_hash)
  values (1, lower(trim(chosen_username)), extensions.crypt(chosen_password, extensions.gen_salt('bf', 10)))
  on conflict (id) do update
    set username = excluded.username, password_hash = excluded.password_hash, set_at = now();

  -- A new password signs every device out.
  delete from public.stats_sessions where true;
end $$;

-- ------------------------------------------------------------ stats_login
--
-- The right username and password -> a token for that one tab. The page
-- throws it away and calls stats_logout when the tab closes (his rule); the
-- database stops honouring it after 12 hours whatever happens.
-- Anything else -> null, and one more failed attempt on the clock.

create or replace function public.stats_login(login_name text, login_password text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  saved public.stats_login%rowtype;
  right_password boolean;
  right_user boolean;
  token text;
begin
  delete from public.stats_attempts where "at" < now() - interval '1 day';
  if (select count(*) from public.stats_attempts
       where not ok and "at" > now() - interval '15 minutes') >= 10 then
    raise exception 'Too many wrong tries. Wait 15 minutes, then try again.';
  end if;

  select * into saved from public.stats_login where id = 1;
  if not found then
    raise exception 'No login has been set yet. Run admin.sql with your username and password.';
  end if;

  -- The password is checked even when the username is wrong, so how long the
  -- answer takes says nothing about which of the two it was.
  right_password := saved.password_hash = extensions.crypt(coalesce(login_password, ''), saved.password_hash);
  right_user := saved.username = lower(trim(coalesce(login_name, '')));

  if not (right_user and right_password) then
    insert into public.stats_attempts (ok) values (false);
    return null;
  end if;

  insert into public.stats_attempts (ok) values (true);
  delete from public.stats_sessions where expires_at < now();
  token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.stats_sessions (token_hash, expires_at)
  values (encode(extensions.digest(token, 'sha256'), 'hex'), now() + interval '12 hours');
  return token;
end;
$$;

-- ----------------------------------------------------------- stats_logout

create or replace function public.stats_logout(token text)
returns void
language sql
volatile
security definer
set search_path = public
as $$
  delete from public.stats_sessions
  where token_hash = encode(extensions.digest(token, 'sha256'), 'hex');
$$;

-- --------------------------------------------------------------- insights
--
-- "Active" means somebody DID something: posted a doubt, sat in a room, wrote
-- a write-up, answered the introduction, or wrote to somebody they kept.
-- Opening the app and looking around is recorded nowhere, on purpose. Days and
-- hours are India time.

create or replace function public.insights(token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if token is null or not exists (
    select 1 from public.stats_sessions
    where token_hash = encode(extensions.digest(token, 'sha256'), 'hex')
      and expires_at > now()
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  with
  clock as (
    select (now() at time zone 'Asia/Kolkata')::date as today,
           date_trunc('week', now() at time zone 'Asia/Kolkata')::date as this_week
  ),
  people as (
    select id, created_at from auth.users
  ),
  acts as (
    select user_id, opened_at as ts from public.doubts
    union all select user_id, began_at from public.sittings
    union all select author, created_at from public.writeups
    union all select user_id, updated_at from public.introductions
    union all select author, "at" from public.kept_notes
  ),
  act_days as (
    select distinct user_id, (ts at time zone 'Asia/Kolkata')::date as day from acts
  ),
  returned as (
    select user_id from act_days group by user_id having count(*) >= 2
  ),
  days as (
    select (select today from clock) - g as day from generate_series(0, 29) g
  ),
  cohort_users as (
    select id, date_trunc('week', created_at at time zone 'Asia/Kolkata')::date as week
    from people
    where created_at > now() - interval '8 weeks'
  ),
  act_weeks as (
    select distinct user_id, date_trunc('week', day::timestamp)::date as week from act_days
  ),
  rooms as (
    select room_id, max(seconds) as secs from public.sittings group by room_id
  )
  select jsonb_build_object(
    'at', now(),
    'people', jsonb_build_object(
      'accounts', (select count(*) from people),
      'new7', (select count(*) from people where created_at > now() - interval '7 days'),
      'newPrev7', (select count(*) from people
                    where created_at <= now() - interval '7 days'
                      and created_at > now() - interval '14 days'),
      'activeToday', (select count(distinct user_id) from act_days where day = (select today from clock)),
      'active7', (select count(distinct user_id) from act_days where day > (select today from clock) - 7),
      'active30', (select count(distinct user_id) from act_days where day > (select today from clock) - 30),
      'cameBack', (select count(*) from returned)
    ),
    'funnel', jsonb_build_object(
      'signedUp', (select count(*) from people),
      'introduced', (select count(*) from public.introductions),
      'asked', (select count(distinct user_id) from public.doubts),
      'sat', (select count(distinct user_id) from public.sittings),
      'answered', (select count(distinct user_id) from public.sittings where answered_at is not null),
      'cameBack', (select count(*) from returned)
    ),
    'daily', (
      select jsonb_agg(jsonb_build_object(
        'day', d.day,
        'accounts', (select count(*) from people u
                      where (u.created_at at time zone 'Asia/Kolkata')::date <= d.day),
        'joined', (select count(*) from people u
                    where (u.created_at at time zone 'Asia/Kolkata')::date = d.day),
        'active', (select count(distinct a.user_id) from act_days a where a.day = d.day),
        'doubts', (select count(*) from public.doubts x
                    where (x.opened_at at time zone 'Asia/Kolkata')::date = d.day),
        'rooms', (select count(distinct s.room_id) from public.sittings s
                   where (s.began_at at time zone 'Asia/Kolkata')::date = d.day),
        'writeups', (select count(*) from public.writeups w
                      where (w.created_at at time zone 'Asia/Kolkata')::date = d.day)
      ) order by d.day)
      from days d
    ),
    'hours', (
      select jsonb_agg((select count(*) from acts a
                         where a.ts > now() - interval '30 days'
                           and extract(hour from a.ts at time zone 'Asia/Kolkata') = h) order by h)
      from generate_series(0, 23) h
    ),
    'weekdays', (
      select jsonb_agg((select count(*) from acts a
                         where a.ts > now() - interval '30 days'
                           and extract(isodow from a.ts at time zone 'Asia/Kolkata') = w) order by w)
      from generate_series(1, 7) w
    ),
    'cohorts', (
      select coalesce(jsonb_agg(to_jsonb(c) order by c.week), '[]'::jsonb)
      from (
        select cu.week,
          count(*) as size,
          case when cu.week + 7 <= (select this_week from clock) then count(*) filter (
            where exists (select 1 from act_weeks aw where aw.user_id = cu.id and aw.week = cu.week + 7)) end as w1,
          case when cu.week + 14 <= (select this_week from clock) then count(*) filter (
            where exists (select 1 from act_weeks aw where aw.user_id = cu.id and aw.week = cu.week + 14)) end as w2,
          case when cu.week + 21 <= (select this_week from clock) then count(*) filter (
            where exists (select 1 from act_weeks aw where aw.user_id = cu.id and aw.week = cu.week + 21)) end as w3,
          case when cu.week + 28 <= (select this_week from clock) then count(*) filter (
            where exists (select 1 from act_weeks aw where aw.user_id = cu.id and aw.week = cu.week + 28)) end as w4
        from cohort_users cu
        group by cu.week
      ) c
    ),
    'doubts', jsonb_build_object(
      'total', (select count(*) from public.doubts),
      'open', (select count(*) from public.doubts where closed_at is null),
      'solved', (select count(*) from public.doubts where closed_why = 'solved'),
      'sat', (select count(*) from public.doubts where closed_why = 'sat'),
      'withdrew', (select count(*) from public.doubts where closed_why = 'withdrew'),
      'medianWaitMin', (select round((percentile_cont(0.5) within group (
                          order by extract(epoch from closed_at - opened_at)::float8) / 60)::numeric, 1)
                        from public.doubts where closed_why = 'sat')
    ),
    'rooms', jsonb_build_object(
      'total', (select count(*) from rooms),
      'medianMin', (select round((percentile_cont(0.5) within group (order by secs::float8) / 60)::numeric, 1)
                    from rooms),
      'answered', (select count(*) from public.sittings where answered_at is not null),
      'happened', (select count(*) from public.sittings where happened = 'yes'),
      'dropped', (select count(*) from public.sittings where happened = 'dropped'),
      'helpedYes', (select count(*) from public.sittings where helped = 'yes'),
      'helpedSome', (select count(*) from public.sittings where helped = 'some'),
      'helpedNo', (select count(*) from public.sittings where helped = 'no'),
      'again', (select count(*) from public.sittings where again is true),
      'kept', (select count(*) from public.kept),
      'notes', (select count(*) from public.kept_notes)
    ),
    'writeups', jsonb_build_object(
      'total', (select count(*) from public.writeups),
      'offered', (select count(*) from public.writeups where outcome = 'offered'),
      'rejected', (select count(*) from public.writeups where outcome = 'rejected'),
      'ghosted', (select count(*) from public.writeups where outcome = 'ghosted'),
      'withdrew', (select count(*) from public.writeups where outcome = 'withdrew'),
      'waiting', (select count(*) from public.writeups where outcome = 'waiting')
    ),
    'safety', jsonb_build_object(
      'reports', (select count(*) from public.reports),
      -- block_user writes one row for each side of a block.
      'blocks', (select count(*) from public.blocks) / 2,
      'noShows', (select count(*) from public.no_shows)
    )
  ) into result;

  return result;
end;
$$;

-- ----------------------------------------------------------------- grants
--
-- Callable signed out, because this login is not a Xorics account. What guards
-- insights() is the token, checked inside it; what guards the token is the
-- password and the 15-minute limit on guessing it.

revoke all on function public.stats_login(text, text) from public;
revoke all on function public.stats_logout(text) from public;
revoke all on function public.insights(text) from public;
grant execute on function public.stats_login(text, text) to anon, authenticated;
grant execute on function public.stats_logout(text) to anon, authenticated;
grant execute on function public.insights(text) to anon, authenticated;
