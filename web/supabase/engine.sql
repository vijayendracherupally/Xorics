-- The engine: the numbers nobody sees, who sits with whom, and what happens
-- when people are reported.
--
-- Run this once in the Supabase SQL editor, AFTER people.sql. Safe to re-run.
-- Until it is run, the product matches exactly as it did before - the browser
-- notices the functions are missing and keeps its old matcher.
--
-- WHAT HE ASKED FOR (12-13 September 2026). Matching like chess.com's: a number
-- you never see decides who you sit with. Person against PROBLEM, not person
-- against person. Hidden from everybody, the person included. Then every
-- remaining decision handed over: "be smart, and never forget to care for the
-- user." And one rule of his own about safety: a block or a report is somebody's
-- opinion, never a verdict - WE look at the whole history and decide.
--
-- WHY IT IS HERE AND NOT IN THE BROWSER. The lobby's presence list is readable
-- by anybody with developer tools, so a secret number cannot travel in it. The
-- pairing runs in this database instead, in one function every waiting browser
-- calls (`match_me`), and nothing it reads is readable by any browser.
--
-- EVERY RULE HERE IS WRITTEN TWICE, on purpose. `src/lib/engine.ts` and
-- `src/lib/trust.ts` say what must happen, purely; this file makes it happen.
-- `server/check-engine-sql.ts` runs this file on real Postgres (PGlite) and
-- feeds the same people to both, and fails if they ever disagree. Change one,
-- change both.
--
-- WHAT IT ADDS
--   doubt_facts   how each doubt was filed - area, how hard, what kind of stuck
--   skills        a rating and how sure we are, per person per area
--   skill_base    where sign-up put somebody, for areas with no games yet
--   engine_games  every game counted, exactly once, before and after
--   lobby_here    who is waiting right now, as the matcher sees it
--   proposals     a pairing, until both browsers have said yes to it
--   block_log     who blocked whom (the blocks table deliberately cannot say)
--   safety        who we are watching, and past suspensions
--   safety_log    every safety decision, with the counts behind it
-- None of these has a single policy: row level security is on and every grant
-- is taken away, so the only way in is through the functions below.
--
-- WHAT IT CHANGES
--   block_user    also writes block_log. Everything else it did stays.
--   Triggers on sittings (an answer), doubts (a post, a close), reports and
--   block_log (a judgement). Nothing is taken away from any earlier file.

-- ---------------------------------------------------------- the area list
--
-- One list, as a domain, so the two tables that hold an area cannot drift from
-- each other. `src/lib/filing.ts` holds the same list; the SQL suite reads this
-- file and fails if the two differ.

do $$ begin
  create domain public.engine_area as text check (value in (
    'basics', 'arrays', 'two-pointers', 'strings', 'binary-search', 'stacks',
    'linked-lists', 'trees', 'heaps', 'graphs', 'dp', 'greedy', 'backtracking',
    'math', 'complexity', 'design'
  ));
exception when duplicate_object then null;
end $$;

-- ------------------------------------------------------------------ tables

create table if not exists public.doubt_facts (
  doubt_id  uuid primary key references public.doubts(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  area      public.engine_area not null,
  level     text not null check (level in ('easy', 'medium', 'hard')),
  kind      text check (kind in ('idea', 'why', 'code', 'edge', 'speed', 'freeze')),
  -- Copied from the same words posted again after a room. The stuck was
  -- already counted the first time, so it is never counted again.
  carried   boolean not null default false,
  filed_at  timestamptz not null default now()
);

create table if not exists public.skills (
  user_id    uuid not null references auth.users(id) on delete cascade,
  area       public.engine_area not null,
  rating     double precision not null,
  rd         double precision not null,
  games      int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, area)
);

create table if not exists public.skill_base (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  rating    double precision not null,
  rd        double precision not null,
  seeded_at timestamptz not null default now()
);

create table if not exists public.engine_games (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  outcome    text not null,
  -- The doubt or the sitting it came from. One game per thing that happened.
  source     text not null,
  area       text not null,
  level      text not null,
  before_r   double precision,
  before_rd  double precision,
  after_r    double precision,
  after_rd   double precision,
  at         timestamptz not null default now(),
  unique (user_id, outcome, source)
);

create table if not exists public.lobby_here (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  doubt_id   uuid not null references public.doubts(id) on delete cascade,
  seen_at    timestamptz not null default now(),
  -- When they came online this time. Patience runs from here, not from the post.
  here_since timestamptz not null default now(),
  -- Pair keys they will not be put with right now: blocks, and a "not this one".
  avoid      text[] not null default '{}',
  -- Topic words from their sentence, for when nothing has been filed.
  words      text[] not null default '{}'
);

create table if not exists public.proposals (
  id      bigserial primary key,
  a       uuid not null references auth.users(id) on delete cascade,
  b       uuid not null references auth.users(id) on delete cascade,
  a_ok    boolean not null default false,
  b_ok    boolean not null default false,
  level   int not null,
  made_at timestamptz not null default now(),
  state   text not null default 'pending' check (state in ('pending', 'on', 'lapsed')),
  check (a < b)
);

create index if not exists proposals_by_state on public.proposals (state, made_at);

create table if not exists public.block_log (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  at      timestamptz not null default now(),
  primary key (blocker, blocked)
);

create table if not exists public.safety (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  watch_until timestamptz,
  -- Epoch ms of every suspension this file has imposed.
  strikes     jsonb not null default '[]'::jsonb,
  updated_at  timestamptz not null default now()
);

create table if not exists public.safety_log (
  id       bigserial primary key,
  user_id  uuid not null references auth.users(id) on delete cascade,
  at       timestamptz not null default now(),
  decided  text not null,
  until    timestamptz,
  -- Counts only. Never anybody's words, never who reported.
  evidence jsonb not null
);

-- Written out one by one rather than in a loop: the SQL editor reads the text
-- before running it, cannot see inside a loop, and warned on 14 September that
-- these tables had no row level security when they did.
alter table public.doubt_facts  enable row level security;
alter table public.skills       enable row level security;
alter table public.skill_base   enable row level security;
alter table public.engine_games enable row level security;
alter table public.lobby_here   enable row level security;
alter table public.proposals    enable row level security;
alter table public.block_log    enable row level security;
alter table public.safety       enable row level security;
alter table public.safety_log   enable row level security;

revoke all on table public.doubt_facts  from public, anon, authenticated;
revoke all on table public.skills       from public, anon, authenticated;
revoke all on table public.skill_base   from public, anon, authenticated;
revoke all on table public.engine_games from public, anon, authenticated;
revoke all on table public.lobby_here   from public, anon, authenticated;
revoke all on table public.proposals    from public, anon, authenticated;
revoke all on table public.block_log    from public, anon, authenticated;
revoke all on table public.safety       from public, anon, authenticated;
revoke all on table public.safety_log   from public, anon, authenticated;

-- -------------------------------------------------------------- the maths
--
-- Glicko, as engine.ts writes it. Pure functions of their arguments.

create or replace function public.engine_ms(t timestamptz)
returns double precision language sql immutable as $$
  select (extract(epoch from t) * 1000)::double precision
$$;

create or replace function public.engine_g(rd double precision)
returns double precision language sql immutable as $$
  select 1 / sqrt(1 + 3 * power(ln(10::double precision) / 400, 2) * rd * rd / power(pi(), 2))
$$;

create or replace function public.engine_expected(r double precision, opp double precision, rd double precision)
returns double precision language sql immutable as $$
  select 1 / (1 + power(10::double precision, -public.engine_g(rd) * (r - opp) / 400))
$$;

create or replace function public.engine_problem(lvl text)
returns double precision language sql immutable as $$
  select (case lvl when 'easy' then 1200 when 'hard' then 1800 else 1500 end)::double precision
$$;

-- Uncertainty comes back with time away: 35 per square-root day, capped.
create or replace function public.engine_aged(rd double precision, since timestamptz, t_now timestamptz)
returns double precision language sql immutable as $$
  select least(350, sqrt(rd * rd + 35 * 35 * greatest(0, extract(epoch from (t_now - since)) / 86400)))::double precision
$$;

-- One game against a problem. A room never counts against you: for the
-- outcomes marked `f`, the score is raised to what was expected.
create or replace function public.engine_step(
  r double precision, rd double precision, lvl text, outcome text,
  out new_r double precision, out new_rd double precision
)
language plpgsql immutable as $$
declare
  s     double precision;
  w     double precision;
  fl    boolean;
  cl    boolean;
  q     double precision := ln(10::double precision) / 400;
  gg    double precision := public.engine_g(150);
  opp   double precision := public.engine_problem(lvl);
  e     double precision;
  score double precision;
  info  double precision;
  prec  double precision;
begin
  -- f: a floor (a room never counts against you). c: a ceiling (asking can only
  -- ever teach the number downwards - found when asking about a hard problem
  -- turned out to RAISE it).
  select o.s, o.w, o.f, o.c into s, w, fl, cl
    from (values
      ('asked',     0.25::double precision, 0.6::double precision,  false, true),
      ('helped',    0.75, 0.5,  true,  false),
      ('some',      0.5,  0.35, true,  false),
      ('solved',    1.0,  1.0,  false, false),
      ('gave',      1.0,  0.5,  false, false),
      ('gave-some', 0.75, 0.35, true,  false)
    ) as o(k, s, w, f, c)
   where o.k = outcome;
  if not found then
    raise exception 'unknown outcome %', outcome;
  end if;
  e := public.engine_expected(r, opp, 150);
  score := case when fl then greatest(s, e) when cl then least(s, e) else s end;
  info := q * q * gg * gg * e * (1 - e) * w;
  prec := 1 / (rd * rd) + info;
  new_r := r + (q / prec) * gg * (score - e) * w;
  new_rd := greatest(60, sqrt(1 / prec));
end;
$$;

-- ------------------------------------------------------- one person's numbers

create or replace function public.engine_skill(
  uid uuid, a text, t_now timestamptz,
  out r double precision, out rd double precision
)
language plpgsql stable security definer set search_path = public as $$
begin
  select s.rating, public.engine_aged(s.rd, s.updated_at, t_now) into r, rd
    from public.skills s where s.user_id = uid and s.area = a;
  if found then return; end if;
  select b.rating, public.engine_aged(b.rd, b.seeded_at, t_now) into r, rd
    from public.skill_base b where b.user_id = uid;
  if found then return; end if;
  r := 1500;
  rd := 350;
end;
$$;

-- Count one game, once. Idempotent on (person, outcome, source).
-- `what` and not `outcome`: a parameter named like a column is ambiguous inside
-- ON CONFLICT, and Postgres refuses to guess. Found by running it.
create or replace function public.engine_play(uid uuid, a text, lvl text, what text, src text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  cur_r  double precision;
  cur_rd double precision;
  nr     double precision;
  nrd    double precision;
begin
  if uid is null or a is null then return; end if;
  insert into public.engine_games (user_id, outcome, source, area, level)
  values (uid, what, src, a, lvl)
  on conflict (user_id, outcome, source) do nothing;
  if not found then return; end if;

  select k.r, k.rd into cur_r, cur_rd from public.engine_skill(uid, a, now()) k;
  select st.new_r, st.new_rd into nr, nrd from public.engine_step(cur_r, cur_rd, lvl, what) st;

  insert into public.skills (user_id, area, rating, rd, games, updated_at)
  values (uid, a, nr, nrd, 1, now())
  on conflict (user_id, area) do update
    set rating = excluded.rating, rd = excluded.rd, games = skills.games + 1, updated_at = now();

  update public.engine_games
     set before_r = cur_r, before_rd = cur_rd, after_r = nr, after_rd = nrd
   where user_id = uid and engine_games.outcome = what and source = src;
end;
$$;

-- --------------------------------------------------------------- events

/*
 * File a doubt. Called by the browser straight after posting, with what the
 * model read out of it. Only the person's own open doubt; an area we do not
 * recognise files nothing (the domain refuses it). Asking about it is being
 * stuck on it - counted once per doubt, and never for words carried over.
 *
 * THE FILING COMES FROM THE PERSON'S OWN BROWSER, so somebody determined could
 * misfile their own doubt. The only thing that changes is who THEY are matched
 * with, and the private answers of the people they sit with correct it. Worth
 * knowing; not worth a secret to guard.
 */
create or replace function public.file_doubt(doubt uuid, area text, level text, kind text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  me  uuid := auth.uid();
  lvl text := case when level in ('easy', 'medium', 'hard') then level else 'medium' end;
  k   text := case when kind in ('idea', 'why', 'code', 'edge', 'speed', 'freeze') then kind else null end;
  was boolean;
begin
  if me is null then
    raise exception 'must be signed in';
  end if;
  if not exists (select 1 from public.doubts d where d.id = doubt and d.user_id = me and d.closed_at is null) then
    return;
  end if;
  begin
    insert into public.doubt_facts (doubt_id, user_id, area, level, kind)
    values (doubt, me, lower(trim(area)), lvl, k)
    on conflict (doubt_id) do update
      set area = excluded.area, level = excluded.level, kind = excluded.kind, filed_at = now()
    returning carried into was;
  exception when check_violation or not_null_violation then
    return;
  end;
  if not was then
    perform public.engine_play(me, lower(trim(area)), lvl, 'asked', doubt::text);
  end if;
end;
$$;

-- The same words posted again after a room (or after nobody came) keep their
-- filing, marked carried, so the stuck is not counted twice.
create or replace function public.engine_carry()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  f public.doubt_facts%rowtype;
begin
  select df.* into f
    from public.doubts d
    join public.doubt_facts df on df.doubt_id = d.id
   where d.user_id = new.user_id
     and d.id <> new.id
     and d.closed_at > now() - interval '1 day'
     and d.said = new.said
   order by d.closed_at desc
   limit 1;
  if found then
    insert into public.doubt_facts (doubt_id, user_id, area, level, kind, carried)
    values (new.id, new.user_id, f.area, f.level, f.kind, true)
    on conflict (doubt_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists engine_carry on public.doubts;
create trigger engine_carry after insert on public.doubts
  for each row execute function public.engine_carry();

-- Taking a doubt down as sorted, on your own, is beating the problem.
create or replace function public.engine_after_close()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  f public.doubt_facts%rowtype;
begin
  if old.closed_at is null and new.closed_at is not null and new.closed_why = 'solved' then
    select * into f from public.doubt_facts where doubt_id = new.id;
    if found then
      perform public.engine_play(new.user_id, f.area, f.level, 'solved', new.id::text);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists engine_after_close on public.doubts;
create trigger engine_after_close after update on public.doubts
  for each row execute function public.engine_after_close();

/*
 * An answer about a room. A room never counts against you: "it helped" and "it
 * helped some" can only raise your number, "it didn't" counts for nothing. And
 * the person who explained it gets credit, against your problem, at half.
 */
create or replace function public.engine_after_answer()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  f public.doubt_facts%rowtype;
begin
  if old.answered_at is not null or new.answered_at is null then return new; end if;
  if new.happened is distinct from 'yes' then return new; end if;

  -- The doubt THIS person brought: it came down as `sat` the moment the
  -- match was made, just before the call came up.
  select df.* into f
    from public.doubts d
    join public.doubt_facts df on df.doubt_id = d.id
   where d.user_id = new.user_id
     and d.closed_why = 'sat'
     and d.closed_at between new.began_at - interval '10 minutes' and new.began_at + interval '2 minutes'
   order by d.closed_at desc
   limit 1;
  if not found then return new; end if;

  if new.helped = 'yes' then
    perform public.engine_play(new.user_id, f.area, f.level, 'helped', new.id::text);
  elsif new.helped = 'some' then
    perform public.engine_play(new.user_id, f.area, f.level, 'some', new.id::text);
  end if;

  if new.partner is not null and not new.reported then
    if new.helped = 'yes' then
      perform public.engine_play(new.partner, f.area, f.level, 'gave', new.id::text);
    elsif new.helped = 'some' then
      perform public.engine_play(new.partner, f.area, f.level, 'gave-some', new.id::text);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists engine_after_answer on public.sittings;
create trigger engine_after_answer after update on public.sittings
  for each row execute function public.engine_after_answer();

/*
 * Where sign-up puts somebody. Once - the introduction is a starting point,
 * never a way to reset what rooms have shown since - and an area that already
 * has games keeps them.
 */
create or replace function public.seed_skills(level text, strong text[] default '{}', weak text[] default '{}')
returns void
language plpgsql security definer set search_path = public as $$
declare
  me   uuid := auth.uid();
  r    double precision := case level when 'new' then 1300 when 'solid' then 1700 else 1500 end;
  rd   double precision := case when level in ('new', 'some', 'solid') then 300 else 350 end;
  a    text;
  good text[] := coalesce(strong, '{}');
begin
  if me is null then
    raise exception 'must be signed in';
  end if;
  if exists (select 1 from public.skill_base where user_id = me) then return; end if;
  insert into public.skill_base (user_id, rating, rd) values (me, r, rd);
  foreach a in array good[1:3] loop
    begin
      insert into public.skills (user_id, area, rating, rd) values (me, lower(a), r + 150, 300)
      on conflict (user_id, area) do nothing;
    exception when check_violation then null;
    end;
  end loop;
  foreach a in array (coalesce(weak, '{}'::text[]))[1:3] loop
    continue when lower(a) = any (select lower(x) from unnest(good[1:3]) x);
    begin
      insert into public.skills (user_id, area, rating, rd) values (me, lower(a), r - 150, 300)
      on conflict (user_id, area) do nothing;
    exception when check_violation then null;
    end;
  end loop;
end;
$$;

-- ------------------------------------------------ a person, as the matcher sees them

-- Suspended, or owing an answer about the last room (with the same two-minute
-- grace nothing_owed() gives): neither is matched until it is sorted, and
-- neither is a mark that lasts one second past that.
-- checks.sql (15 Sep) redefines this with a third: the checks before meeting
-- anybody (can_meet). This is the version engine.sql's own suite runs.
create or replace function public.engine_may_wait(uid uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
      (select st.suspended_until is null or st.suspended_until <= public.engine_ms(now())::bigint
         from public.standing st where st.user_id = uid),
      true)
    and not exists (
      select 1 from public.sittings s
       where s.user_id = uid and s.answered_at is null and s.began_at < now() - interval '2 minutes'
    );
$$;

create or replace function public.engine_person(uid uuid, t_now timestamptz)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  d       public.doubts%rowtype;
  h       public.lobby_here%rowtype;
  f       public.doubt_facts%rowtype;
  skills  jsonb;
  base    jsonb;
  sum_e   double precision;
  n_e     int;
  ns      int;
  rel     double precision;
  mood    text;
  real_n  int;
  bad_n   int;
  good_n  int;
  last_n  int;
  giving  int := 0;
  r       record;
begin
  select * into d from public.doubts where user_id = uid and closed_at is null;
  select * into h from public.lobby_here where user_id = uid;
  if d.id is not null then
    select * into f from public.doubt_facts where doubt_id = d.id;
  end if;

  select coalesce(jsonb_object_agg(s.area, jsonb_build_object(
           'r', s.rating, 'rd', public.engine_aged(s.rd, s.updated_at, t_now))), '{}'::jsonb)
    into skills from public.skills s where s.user_id = uid;

  select jsonb_build_object('r', b.rating, 'rd', public.engine_aged(b.rd, b.seeded_at, t_now))
    into base from public.skill_base b where b.user_id = uid;
  base := coalesce(base, jsonb_build_object('r', 1500, 'rd', 350));

  -- What the people they sat with privately said, shrunk toward a kind prior.
  select coalesce(sum(case s.engaged when 'yes' then 1 when 'partly' then 0.5 else 0 end), 0), count(*)
    into sum_e, n_e
    from public.sittings s
   where s.partner = uid and s.happened = 'yes' and s.engaged is not null
     and s.answered_at > t_now - interval '90 days';
  select count(*) into ns from public.no_shows ns_ where ns_.missing = uid and ns_.at > t_now - interval '30 days';
  rel := greatest(0, least(1, (sum_e + 2 * 0.75) / (n_e + 2) - 0.1 * ns));

  -- How their last few rooms went, in their own answers. The last ten.
  select count(*) filter (where x.happened = 'yes') into real_n
    from (select s.happened from public.sittings s
           where s.user_id = uid and s.answered_at is not null
           order by s.answered_at desc limit 10) x;
  select count(*) filter (where x.helped = 'no' or x.happened = 'dropped'),
         count(*) filter (where x.happened = 'yes' and x.helped = 'yes'),
         count(*)
    into bad_n, good_n, last_n
    from (select s.happened, s.helped from public.sittings s
           where s.user_id = uid and s.answered_at is not null
           order by s.answered_at desc limit 3) x;
  mood := case
    when real_n < 2 then 'new'
    when bad_n >= 2 then 'bad'
    when last_n = 3 and good_n = 3 then 'good'
    else 'steady'
  end;

  -- Rooms in a row where they gave and did not get.
  for r in
    select coalesce(p.helped = 'yes', false) as gave, coalesce(s.helped = 'yes', false) as got
      from public.sittings s
      left join public.sittings p
        on p.room_id = s.room_id and p.user_id = s.partner and p.partner = s.user_id
     where s.user_id = uid and s.answered_at is not null
     order by s.answered_at desc
     limit 10
  loop
    exit when not r.gave or r.got;
    giving := giving + 1;
  end loop;

  return jsonb_build_object(
    'id', uid,
    'openedAt', coalesce(public.engine_ms(d.opened_at), public.engine_ms(t_now)),
    'hereSince', coalesce(public.engine_ms(h.here_since), public.engine_ms(d.opened_at), public.engine_ms(t_now)),
    'avoid', to_jsonb(coalesce(h.avoid, '{}'::text[])),
    'words', to_jsonb(coalesce(h.words, '{}'::text[])),
    'file', case when f.doubt_id is null then 'null'::jsonb
                 else jsonb_build_object('area', f.area::text, 'level', f.level, 'kind', f.kind) end,
    'skills', skills,
    'base', base,
    'reliability', rel,
    'mood', mood,
    'giving', giving,
    'watch', exists (select 1 from public.safety sf where sf.user_id = uid and sf.watch_until > t_now)
  );
end;
$$;

create or replace function public.engine_key(x text, y text)
returns text language sql immutable as $$
  select least(x collate "C", y collate "C") || '|' || greatest(x collate "C", y collate "C")
$$;

create or replace function public.engine_history(x uuid, y uuid, t_now timestamptz)
returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'blocked', exists (select 1 from public.blocks bl where bl.pair_key = public.engine_key(x::text, y::text)),
    'notAgainAt', (select max(public.engine_ms(s.answered_at)) from public.sittings s
                    where ((s.user_id = x and s.partner = y) or (s.user_id = y and s.partner = x))
                      and s.answered_at is not null and s.again = false),
    'kept', exists (select 1 from public.kept k where k.a = least(x, y) and k.b = greatest(x, y)),
    'lapsedAt', (select max(public.engine_ms(p.made_at)) from public.proposals p
                  where p.a = least(x, y) and p.b = greatest(x, y) and p.state = 'lapsed')
  ));
$$;

-- ---------------------------------------------------- who sits with whom (pure)

create or replace function public.engine_crack(p jsonb, q jsonb)
returns double precision language sql immutable as $$
  select case
    when coalesce(jsonb_typeof(q->'file'), 'null') <> 'object' then null
    else public.engine_expected(
      (coalesce(p->'skills'->(q->'file'->>'area'), p->'base')->>'r')::double precision,
      public.engine_problem(q->'file'->>'level'),
      sqrt(power((coalesce(p->'skills'->(q->'file'->>'area'), p->'base')->>'rd')::double precision, 2) + 150 * 150)
    )
  end
$$;

-- Only somebody we know something about in that area counts as able to help
-- there. A stranger at the average rating is not anybody's expert.
create or replace function public.engine_helps(p jsonb, q jsonb)
returns boolean language sql immutable as $$
  select coalesce(jsonb_typeof(q->'file'), 'null') = 'object'
     and coalesce(public.engine_crack(p, q) >= 0.62, false)
     and (coalesce(p->'skills'->(q->'file'->>'area'), p->'base')->>'rd')::double precision <= 300
$$;

create or replace function public.engine_needs_care(p jsonb)
returns boolean language sql immutable as $$
  select p->>'mood' in ('new', 'bad') or (p->>'reliability')::double precision < 0.5
$$;

create or replace function public.engine_fit(a jsonb, b jsonb, h jsonb, t_ms double precision)
returns jsonb
language plpgsql immutable as $$
declare
  k       text;
  pa      double precision;
  pb      double precision;
  a_helps boolean;
  b_helps boolean;
  filed   boolean;
  same_a  boolean;
  same_k  boolean;
  words   int;
  lvl     int;
  score   double precision := 0;
  care_a  boolean;
  care_b  boolean;
begin
  if a->>'id' = b->>'id' then return '{"never": "self"}'; end if;
  if coalesce((h->>'blocked')::boolean, false) then return '{"never": "blocked"}'; end if;
  k := public.engine_key(a->>'id', b->>'id');
  if exists (select 1 from jsonb_array_elements_text(coalesce(a->'avoid', '[]')) x where x = k)
     or exists (select 1 from jsonb_array_elements_text(coalesce(b->'avoid', '[]')) x where x = k) then
    return '{"never": "refused"}';
  end if;
  if h ? 'lapsedAt' and t_ms - (h->>'lapsedAt')::double precision < 60000 then
    return '{"never": "lapsed"}';
  end if;
  if h ? 'notAgainAt' and t_ms - (h->>'notAgainAt')::double precision < 7 * 86400000::double precision then
    return '{"never": "not-again"}';
  end if;
  if (coalesce((a->>'watch')::boolean, false) and b->>'mood' = 'new')
     or (coalesce((b->>'watch')::boolean, false) and a->>'mood' = 'new') then
    return '{"never": "watch-new"}';
  end if;

  pa := public.engine_crack(a, b);
  pb := public.engine_crack(b, a);
  a_helps := public.engine_helps(a, b);
  b_helps := public.engine_helps(b, a);
  filed := coalesce(jsonb_typeof(a->'file'), 'null') = 'object' and coalesce(jsonb_typeof(b->'file'), 'null') = 'object';
  -- coalesce, because NULL = 'edge' is NULL rather than false - and a NULL
  -- here fell silently through two levels. Found by the parity check.
  same_a := filed and coalesce(a->'file'->>'area' = b->'file'->>'area', false);
  same_k := same_a and coalesce(a->'file'->>'kind' = b->'file'->>'kind', false);
  select count(distinct x) into words
    from jsonb_array_elements_text(coalesce(a->'words', '[]')) x
   where x in (select jsonb_array_elements_text(coalesce(b->'words', '[]')));

  lvl := case
    when a_helps and b_helps and not same_k then 1
    when a_helps or b_helps then 2
    when (filed and same_a and not same_k) or (not filed and words >= 2) then 3
    when (filed and same_k) or (not filed and words = 1) then 4
    when least((a->>'reliability')::double precision, (b->>'reliability')::double precision) >= 0.6 then 5
    else 6
  end;

  if lvl = 2 and ((a_helps and not b_helps and (a->>'giving')::int >= 2)
                  or (b_helps and not a_helps and (b->>'giving')::int >= 2)) then
    lvl := 3;
  end if;
  if h ? 'notAgainAt' and t_ms - (h->>'notAgainAt')::double precision < 30 * 86400000::double precision then
    lvl := 6;
  end if;

  if lvl = 1 then
    score := score + (coalesce(pa, 0) + coalesce(pb, 0)) / 2;
  end if;
  if lvl = 2 or (lvl = 3 and (a_helps or b_helps)) then
    score := score + greatest(
      case when b_helps then 1 - abs(coalesce(pb, 0) - case when a->>'mood' = 'good' then 0.85 else 0.72 end) else 0 end,
      case when a_helps then 1 - abs(coalesce(pa, 0) - case when b->>'mood' = 'good' then 0.85 else 0.72 end) else 0 end
    );
  end if;
  care_a := public.engine_needs_care(a);
  care_b := public.engine_needs_care(b);
  if care_a and not care_b then score := score + 0.5 * (b->>'reliability')::double precision; end if;
  if care_b and not care_a then score := score + 0.5 * (a->>'reliability')::double precision; end if;
  if care_a and care_b then score := score - 0.3; end if;
  if coalesce((h->>'kept')::boolean, false) then score := score + 0.5; end if;
  score := score + 0.05 * least(words, 4);

  return jsonb_build_object('level', lvl, 'score', score);
end;
$$;

create or replace function public.engine_allowed(waited double precision, crowd int)
returns int language sql immutable as $$
  select max(t.i)::int
    from unnest(case
      when crowd <= 2 then array[0, 0, 0, 2, 4, 6]
      when crowd <= 5 then array[0, 0, 8, 15, 22, 30]
      when crowd <= 12 then array[0, 0, 20, 40, 60, 90]
      else array[0, 0, 30, 60, 100, 150]
    end) with ordinality as t(s, i)
   where waited >= t.s
$$;

-- Longest-waiting first, each taking the best partner still open to them.
create or replace function public.engine_pair_up(people jsonb, hist jsonb, t_ms double precision)
returns jsonb
language plpgsql immutable as $$
declare
  ord        jsonb[];
  n          int;
  a          jsonb;
  b          jsonb;
  taken      text[] := '{}';
  best_j     int;
  best_level int;
  best_score double precision;
  fit        jsonb;
  lvl        int;
  sc         double precision;
  waited     double precision;
  result     jsonb := '[]'::jsonb;
begin
  select array_agg(p order by (p->>'openedAt')::double precision, (p->>'id') collate "C")
    into ord from jsonb_array_elements(coalesce(people, '[]'::jsonb)) p;
  n := coalesce(array_length(ord, 1), 0);
  for i in 1..n loop
    a := ord[i];
    continue when (a->>'id') = any (taken);
    best_j := null;
    for j in 1..n loop
      b := ord[j];
      continue when j = i or (b->>'id') = any (taken);
      fit := public.engine_fit(a, b, coalesce(hist->public.engine_key(a->>'id', b->>'id'), '{}'::jsonb), t_ms);
      continue when fit ? 'never';
      lvl := (fit->>'level')::int;
      sc := (fit->>'score')::double precision;
      waited := greatest(t_ms - (a->>'hereSince')::double precision, t_ms - (b->>'hereSince')::double precision) / 1000;
      continue when lvl > public.engine_allowed(waited, n);
      if best_j is null or lvl < best_level or (lvl = best_level and sc > best_score) then
        best_j := j;
        best_level := lvl;
        best_score := sc;
      end if;
    end loop;
    if best_j is not null then
      b := ord[best_j];
      taken := taken || array[a->>'id', b->>'id'];
      result := result || jsonb_build_array(jsonb_build_object(
        'a', least((a->>'id') collate "C", (b->>'id') collate "C"),
        'b', greatest((a->>'id') collate "C", (b->>'id') collate "C"),
        'level', best_level));
    end if;
  end loop;
  return result;
end;
$$;

-- The Rooms list, best for the reader first, the longest-waiting never below second.
create or replace function public.engine_rooms_for(viewer jsonb, owners jsonb, hist jsonb, t_ms double precision)
returns jsonb
language plpgsql immutable as $$
declare
  ids    text[];
  oldest text;
  pos    int;
begin
  select array_agg(x.id order by x.lvl, x.sc desc, x.opened, x.id collate "C")
    into ids
    from (
      select o->>'id' as id,
             (o->>'openedAt')::double precision as opened,
             case when f ? 'never' then 7 else (f->>'level')::int end as lvl,
             case when f ? 'never' then 0 else (f->>'score')::double precision end as sc
        from jsonb_array_elements(coalesce(owners, '[]'::jsonb)) o,
             lateral (select public.engine_fit(viewer, o,
                        coalesce(hist->public.engine_key(viewer->>'id', o->>'id'), '{}'::jsonb), t_ms) as f) ff
       where o->>'id' <> viewer->>'id'
         and coalesce(f->>'never', '') <> 'blocked'
    ) x;
  ids := coalesce(ids, '{}');
  if array_length(ids, 1) > 2 then
    select o->>'id' into oldest
      from jsonb_array_elements(owners) o
     where (o->>'id') = any (ids)
     order by (o->>'openedAt')::double precision, (o->>'id') collate "C"
     limit 1;
    pos := array_position(ids, oldest);
    if pos > 2 then
      ids := array[ids[1], oldest] || array_remove(ids[2:array_length(ids, 1)], oldest);
    end if;
  end if;
  return to_jsonb(ids);
end;
$$;

-- -------------------------------------------------------------- the matchmaker

/*
 * Called by every waiting browser: when it arrives, when somebody else does,
 * when nudged, and every few seconds while it waits. It is also how the matcher
 * knows who is here - a browser not heard from in ninety seconds is not here.
 *
 * A PAIRING IS A PROPOSAL UNTIL BOTH BROWSERS SAY YES, and a browser says yes by
 * calling this. Somebody whose tab has closed never says yes, the proposal
 * lapses after twelve seconds, and nothing is recorded against anybody - the
 * room never began. The one who is waiting loses twelve seconds, not a no-show.
 *
 * Returns {state}: 'go' with a partner (both said yes - go to the room),
 * 'proposed' with a partner (waiting for them), 'waiting', 'held' (suspended or
 * owing an answer about the last room), or 'none' (no room up). `nudge` lists
 * the people this call paired, so the browser can tell them to look now.
 */
create or replace function public.match_me(refusals text[] default '{}', topics text[] default '{}')
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me      uuid := auth.uid();
  t_now   timestamptz := now();
  t_ms    double precision := public.engine_ms(now());
  mine    public.doubts%rowtype;
  prop    public.proposals%rowtype;
  ids     uuid[];
  people  jsonb;
  hist    jsonb;
  pairs   jsonb;
  p       jsonb;
  partner uuid;
  nudge   uuid[] := '{}';
begin
  if me is null then
    raise exception 'must be signed in';
  end if;
  -- One matchmaker at a time. At this size, simplicity beats throughput.
  perform pg_advisory_xact_lock(hashtext('xorics.match'));

  update public.proposals set state = 'lapsed'
   where state = 'pending' and made_at < t_now - interval '12 seconds';
  delete from public.proposals where made_at < t_now - interval '1 day';

  -- Already agreed: the answer, however it was reached.
  select * into prop from public.proposals
   where state = 'on' and me in (a, b) and made_at > t_now - interval '2 minutes'
   order by made_at desc limit 1;
  if found then
    delete from public.lobby_here where user_id = me;
    return jsonb_build_object('state', 'go', 'partner', case when prop.a = me then prop.b else prop.a end);
  end if;

  select * into mine from public.doubts where user_id = me and closed_at is null;
  if not found then
    delete from public.lobby_here where user_id = me;
    return jsonb_build_object('state', 'none');
  end if;

  if not public.engine_may_wait(me) then
    delete from public.lobby_here where user_id = me;
    return jsonb_build_object('state', 'held');
  end if;

  insert into public.lobby_here (user_id, doubt_id, seen_at, here_since, avoid, words)
  values (me, mine.id, t_now, t_now, coalesce(refusals, '{}'), coalesce(topics[1:40], '{}'))
  on conflict (user_id) do update set
    doubt_id   = excluded.doubt_id,
    here_since = case when lobby_here.seen_at < t_now - interval '90 seconds' then t_now else lobby_here.here_since end,
    seen_at    = t_now,
    avoid      = excluded.avoid,
    words      = excluded.words;

  -- A pairing waiting on me: say yes to it.
  select * into prop from public.proposals
   where state = 'pending' and me in (a, b)
   order by made_at desc limit 1;
  if found then
    update public.proposals
       set a_ok = a_ok or a = me,
           b_ok = b_ok or b = me,
           state = case when (a_ok or a = me) and (b_ok or b = me) then 'on' else 'pending' end
     where id = prop.id
    returning * into prop;
    partner := case when prop.a = me then prop.b else prop.a end;
    if prop.state = 'on' then
      delete from public.lobby_here where user_id in (prop.a, prop.b);
      return jsonb_build_object('state', 'go', 'partner', partner);
    end if;
    return jsonb_build_object('state', 'proposed', 'partner', partner, 'nudge', jsonb_build_array(partner));
  end if;

  -- Everybody here now and free.
  select coalesce(array_agg(h.user_id), '{}') into ids
    from public.lobby_here h
    join public.doubts d on d.id = h.doubt_id and d.closed_at is null
   where h.seen_at > t_now - interval '90 seconds'
     and not exists (select 1 from public.proposals pr where pr.state = 'pending' and h.user_id in (pr.a, pr.b))
     and public.engine_may_wait(h.user_id);

  if coalesce(array_length(ids, 1), 0) < 2 then
    return jsonb_build_object('state', 'waiting');
  end if;

  select jsonb_agg(public.engine_person(x, t_now)) into people from unnest(ids) x;
  select coalesce(jsonb_object_agg(public.engine_key(x::text, y::text), public.engine_history(x, y, t_now)), '{}'::jsonb)
    into hist
    from unnest(ids) x, unnest(ids) y
   where x < y;

  pairs := public.engine_pair_up(people, hist, t_ms);

  for p in select * from jsonb_array_elements(pairs) loop
    insert into public.proposals (a, b, level, a_ok, b_ok)
    values ((p->>'a')::uuid, (p->>'b')::uuid, (p->>'level')::int,
            (p->>'a')::uuid = me, (p->>'b')::uuid = me);
    nudge := nudge || array[(p->>'a')::uuid, (p->>'b')::uuid];
    if me in ((p->>'a')::uuid, (p->>'b')::uuid) then
      partner := case when (p->>'a')::uuid = me then (p->>'b')::uuid else (p->>'a')::uuid end;
    end if;
  end loop;

  return jsonb_build_object(
    'state', case when partner is null then 'waiting' else 'proposed' end,
    'partner', partner,
    'nudge', coalesce((select jsonb_agg(distinct n) from unnest(nudge) n where n <> me), '[]'::jsonb)
  );
end;
$$;

/*
 * Stepping out of the lobby: a door opened, the tab is leaving. Anything still
 * waiting on this person lapses at once, so nobody else waits twelve seconds
 * on somebody who is already busy.
 */
create or replace function public.step_out()
returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return; end if;
  delete from public.lobby_here where user_id = me;
  update public.proposals set state = 'lapsed' where state = 'pending' and me in (a, b);
end;
$$;

-- The Rooms list, in the order best for the person reading it. Ids only.
create or replace function public.rooms_for_me()
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me     uuid := auth.uid();
  t_now  timestamptz := now();
  viewer jsonb;
  owners jsonb;
  hist   jsonb;
begin
  if me is null then
    raise exception 'must be signed in';
  end if;
  viewer := public.engine_person(me, t_now);
  select coalesce(jsonb_agg(public.engine_person(d.user_id, t_now)), '[]'::jsonb),
         coalesce(jsonb_object_agg(public.engine_key(me::text, d.user_id::text), public.engine_history(me, d.user_id, t_now)), '{}'::jsonb)
    into owners, hist
    from public.doubts d
   where d.closed_at is null and d.user_id <> me;
  return public.engine_rooms_for(viewer, owners, hist, public.engine_ms(t_now));
end;
$$;

-- ------------------------------------------------------------------ safety

create or replace function public.engine_severity(reason text)
returns text language sql immutable as $$
  select case
    when lower(btrim(reason)) like 'they were abusive%' or lower(btrim(reason)) like 'they shared something sexual%' then 'severe'
    when lower(btrim(reason)) like 'they were trying to sell%' then 'spam'
    when lower(btrim(reason)) like 'they were wasting my time%' then 'time'
    else 'other'
  end
$$;

-- What trust.ts decides, from the evidence and nothing else.
create or replace function public.engine_decide(e jsonb)
returns jsonb
language plpgsql immutable as $$
declare
  rooms   int := coalesce((e->>'rooms')::int, 0);
  bump    int;
  severe  double precision;
  serious double precision;
  days    int[] := array[1, 7, 30];
  last_at double precision := case when jsonb_typeof(e->'lastStrikeAt') = 'number' then (e->>'lastStrikeAt')::double precision end;
begin
  bump := case when rooms >= 12 and (e->>'answered')::int > 0
                    and (e->>'good')::double precision >= 0.75 * (e->>'answered')::double precision
               then 1 else 0 end;

  select coalesce(sum((r->>'credible')::double precision) filter (where r->>'severity' = 'severe'), 0),
         coalesce(sum((r->>'credible')::double precision) filter (where r->>'severity' <> 'time'), 0)
    into severe, serious
    from jsonb_array_elements(coalesce(e->'reports', '[]'::jsonb)) r
   where last_at is null or (r->>'at')::double precision > last_at;

  if severe >= 3 + bump
     or (severe >= 2 + bump and rooms <= 6)
     or (serious >= 4 + bump and serious >= 0.25 * greatest(rooms, 1)) then
    return jsonb_build_object('state', 'suspend',
      'days', days[least(coalesce((e->>'strikes')::int, 0), 2) + 1]);
  end if;

  select coalesce(sum((r->>'credible')::double precision) filter (where r->>'severity' = 'severe'), 0),
         coalesce(sum((r->>'credible')::double precision) filter (where r->>'severity' <> 'time'), 0)
    into severe, serious
    from jsonb_array_elements(coalesce(e->'reports', '[]'::jsonb)) r;

  if severe >= 1 or serious >= 2 or coalesce((e->>'blockers')::int, 0) >= 3 then
    return '{"state": "watch"}';
  end if;
  return '{"state": "clear"}';
end;
$$;

-- Everything we know about somebody, as trust.ts's Evidence. Counts only.
create or replace function public.engine_evidence(target uuid)
returns jsonb
language sql stable security definer set search_path = public as $$
  with mine as (
    select r.reporter_id,
           max(case public.engine_severity(r.reason) when 'severe' then 3 when 'time' then 1 else 2 end) as rank,
           max(public.engine_ms(r.created_at)) as at
      from public.reports r
     where r.reported_id = target and r.created_at > now() - interval '30 days'
     group by r.reporter_id
  ),
  judged as (
    select m.reporter_id, m.at,
           case m.rank when 3 then 'severe' when 1 then 'time' else 'other' end as severity,
           case when f.filed >= 3 and f.filed > 0.5 * f.rooms then 0.5 else 1 end as credible
      from mine m,
           lateral (
             select (select count(distinct r2.reported_id) from public.reports r2
                      where r2.reporter_id = m.reporter_id and r2.created_at > now() - interval '60 days') as filed,
                    (select count(*) from public.sittings s2
                      where s2.user_id = m.reporter_id and s2.began_at > now() - interval '60 days') as rooms
           ) f
  ),
  strikes as (
    select coalesce(jsonb_agg(v) filter (where v::double precision > public.engine_ms(now() - interval '90 days')), '[]'::jsonb) as recent
      from public.safety sf, lateral jsonb_array_elements_text(sf.strikes) v
     where sf.user_id = target
  )
  select jsonb_build_object(
    'reports', coalesce((select jsonb_agg(jsonb_build_object(
                  'reporter', j.reporter_id, 'severity', j.severity, 'at', j.at, 'credible', j.credible))
                from judged j), '[]'::jsonb),
    'blockers', (select count(*) from public.block_log bl
                  where bl.blocked = target and bl.at > now() - interval '30 days'
                    and not exists (select 1 from public.reports r
                                     where r.reporter_id = bl.blocker and r.reported_id = target)),
    'rooms', (select count(*) from public.sittings s
               where s.user_id = target and s.began_at > now() - interval '60 days'),
    'answered', (select count(*) from public.sittings s
                  where s.partner = target and s.answered_at > now() - interval '90 days' and s.happened = 'yes'),
    'good', (select count(*) from public.sittings s
              where s.partner = target and s.answered_at > now() - interval '90 days' and s.engaged = 'yes'),
    'strikes', (select jsonb_array_length(recent) from strikes),
    'lastStrikeAt', (select max(v::double precision) from strikes, lateral jsonb_array_elements_text(recent) v)
  );
$$;

/*
 * Look at somebody again, from the whole of it, and act on what we find.
 * Runs on every report and every block. A suspension lands in `standing`, so
 * the gates that already exist - not_suspended(), the Rooms screen - enforce
 * and explain it without learning anything new.
 */
create or replace function public.engine_judge(target uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  ev      jsonb := public.engine_evidence(target);
  d       jsonb := public.engine_decide(ev);
  -- NOT rounded. A report's time keeps its microseconds, and a strike rounded
  -- down to the millisecond came out EARLIER than the report that caused it -
  -- so the block that follows every report judged the same reports "fresh" and
  -- suspended the person a second time, for a week. PGlite's clock stops at the
  -- millisecond and hid it; Supabase's does not.
  now_ms  double precision := public.engine_ms(now());
  until   timestamptz;
begin
  insert into public.safety (user_id) values (target) on conflict (user_id) do nothing;

  if d->>'state' = 'suspend' then
    until := now() + make_interval(days => (d->>'days')::int);
    insert into public.standing (user_id) values (target) on conflict (user_id) do nothing;
    update public.standing
       set suspended_until = greatest(coalesce(suspended_until, 0), public.engine_ms(until)::bigint),
           updated_at = now()
     where user_id = target;
    update public.safety
       set strikes = strikes || to_jsonb(now_ms),
           watch_until = greatest(coalesce(watch_until, now()), until + interval '30 days'),
           updated_at = now()
     where user_id = target;
  elsif d->>'state' = 'watch' then
    until := now() + interval '30 days';
    update public.safety
       set watch_until = greatest(coalesce(watch_until, now()), until), updated_at = now()
     where user_id = target;
  end if;

  insert into public.safety_log (user_id, decided, until, evidence)
  values (target, d->>'state', until, ev - 'reports' || jsonb_build_object(
    'reporters', jsonb_array_length(ev->'reports'),
    'severe', (select count(*) from jsonb_array_elements(ev->'reports') r where r->>'severity' = 'severe')));
  return d->>'state';
end;
$$;

create or replace function public.engine_on_report()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.engine_judge(new.reported_id);
  return new;
end;
$$;

drop trigger if exists engine_on_report on public.reports;
create trigger engine_on_report after insert on public.reports
  for each row execute function public.engine_on_report();

create or replace function public.engine_on_block()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.engine_judge(new.blocked);
  return new;
end;
$$;

drop trigger if exists engine_on_block on public.block_log;
create trigger engine_on_block after insert on public.block_log
  for each row execute function public.engine_on_block();

-- block_user, as people.sql left it, plus the one line that says who did it.
-- The blocks table deliberately cannot tell; this private log can, and only
-- the judgement above ever reads it.
create or replace function public.block_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  key    text;
begin
  if caller is null then
    raise exception 'must be signed in';
  end if;
  if target = caller then
    raise exception 'cannot block yourself';
  end if;

  key := least(caller::text, target::text) || '|' || greatest(caller::text, target::text);

  insert into public.blocks (user_id, pair_key) values (caller, key)
    on conflict (user_id, pair_key) do nothing;
  insert into public.blocks (user_id, pair_key) values (target, key)
    on conflict (user_id, pair_key) do nothing;

  delete from public.kept where a = least(caller, target) and b = greatest(caller, target);

  insert into public.block_log (blocker, blocked) values (caller, target)
    on conflict (blocker, blocked) do nothing;
end;
$$;

-- ------------------------------------------------------------------ grants
--
-- Supabase grants EXECUTE on every new function to anon and authenticated, so
-- each one is taken away explicitly. Four are for signed-in browsers; the rest
-- are the engine's own and nobody outside this file may call them.

revoke all on function public.file_doubt(uuid, text, text, text) from public, anon;
revoke all on function public.seed_skills(text, text[], text[]) from public, anon;
revoke all on function public.match_me(text[], text[]) from public, anon;
revoke all on function public.step_out() from public, anon;
revoke all on function public.rooms_for_me() from public, anon;
grant execute on function public.file_doubt(uuid, text, text, text) to authenticated;
grant execute on function public.seed_skills(text, text[], text[]) to authenticated;
grant execute on function public.match_me(text[], text[]) to authenticated;
grant execute on function public.step_out() to authenticated;
grant execute on function public.rooms_for_me() to authenticated;

revoke all on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;

revoke all on function public.engine_skill(uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.engine_play(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.engine_carry() from public, anon, authenticated;
revoke all on function public.engine_after_close() from public, anon, authenticated;
revoke all on function public.engine_after_answer() from public, anon, authenticated;
revoke all on function public.engine_may_wait(uuid) from public, anon, authenticated;
revoke all on function public.engine_person(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.engine_history(uuid, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.engine_evidence(uuid) from public, anon, authenticated;
revoke all on function public.engine_judge(uuid) from public, anon, authenticated;
revoke all on function public.engine_on_report() from public, anon, authenticated;
revoke all on function public.engine_on_block() from public, anon, authenticated;

-- A fixed search path on the pure helpers too, so no caller's path can change
-- what a name inside one means (Supabase's advisor, lint 0011; the functions
-- that run as the owner already carry one). Here at the end because
-- `create or replace` above drops it on every re-run.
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
