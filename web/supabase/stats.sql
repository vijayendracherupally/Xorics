-- How many people, and are they coming back. READ-ONLY: this changes nothing and
-- can be run any time, as often as you like. It is not a migration.
--
-- Supabase dashboard -> SQL Editor -> New query -> paste ONE of the two queries
-- below -> Run. (The editor only shows the result of the last statement, so run
-- them one at a time, or save each as its own snippet.)
--
-- "Active" means somebody DID something: posted a doubt, sat in a room, wrote
-- a write-up or answered the introduction. Somebody who only opened the app
-- and looked around is not counted - nothing records that, on purpose.
-- Days are India time.

-- ------------------------------------------------------------------ totals

with acts as (
  select user_id, opened_at as ts from public.doubts
  union all select user_id, began_at from public.sittings
  union all select author, created_at from public.writeups
  union all select user_id, updated_at from public.introductions
)
select
  (select count(*) from auth.users) as accounts,
  (select count(*) from auth.users where created_at > now() - interval '7 days') as new_this_week,
  (select count(distinct user_id) from acts where ts > now() - interval '7 days') as active_this_week,
  -- The number the first test is about: people who did something on two or
  -- more different days, i.e. came back.
  (select count(*) from (
     select user_id from acts
     group by user_id
     having count(distinct (ts at time zone 'Asia/Kolkata')::date) >= 2
   ) returned) as came_back,
  (select count(*) from public.doubts) as doubts,
  (select count(distinct room_id) from public.sittings) as rooms,
  (select count(*) from public.writeups) as writeups;

-- ------------------------------------------------- the last 30 days, by day

with acts as (
  select user_id, opened_at as ts from public.doubts
  union all select user_id, began_at from public.sittings
  union all select author, created_at from public.writeups
  union all select user_id, updated_at from public.introductions
),
days as (
  select generate_series(
    (now() at time zone 'Asia/Kolkata')::date - 29,
    (now() at time zone 'Asia/Kolkata')::date,
    interval '1 day'
  )::date as day
)
select
  d.day,
  (select count(*) from auth.users u
    where (u.created_at at time zone 'Asia/Kolkata')::date = d.day) as new_accounts,
  (select count(distinct a.user_id) from acts a
    where (a.ts at time zone 'Asia/Kolkata')::date = d.day) as active_people,
  (select count(*) from public.doubts x
    where (x.opened_at at time zone 'Asia/Kolkata')::date = d.day) as doubts,
  -- A room writes one sittings row per person, so count rooms, not rows.
  (select count(distinct s.room_id) from public.sittings s
    where (s.began_at at time zone 'Asia/Kolkata')::date = d.day) as rooms
from days d
-- Oldest first, so a chart of it reads left to right.
order by d.day;
