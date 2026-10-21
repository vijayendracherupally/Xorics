-- scale.sql - the lobby for two hundred people at once (21 October 2026)
--
-- Run AFTER every other file, in the SQL editor, once. Safe to run again.
-- Safe in either order with the deploy: the site that is live today keeps
-- working on it (match_me keeps its name, its arguments and its answers), and
-- the new site falls back to what it can do without it until it has run.
--
-- WHY. He is bringing real people, maybe two hundred at once. Measured on 21
-- October (server/bench-match.ts, real Postgres in node):
--
--  1. match_me() did ALL of its work under one lock, every time anybody asked:
--     every person in the lobby against every other, once per waiting browser
--     every four seconds. With forty people waiting one call took 1.2 seconds
--     and forty of them arrived every four - a queue that never empties, and
--     every sign-in, read and post on the same database waiting behind it.
--  2. rooms_for_me() worked out every open doubt's owner in full for every
--     reader - including rooms whose owners left days ago.
--  3. The front page and Home counted the lobby by joining it live, and every
--     arrival or departure was copied to every one of them. On the free plan
--     Supabase allows 100 such messages a second for the whole project and
--     DISCONNECTS EVERYBODY past it. That half is fixed in the site (lobby.ts);
--     this file gives it the two things to ask instead: who is here
--     (rooms_now) and how many (lobby_count).
--  4. spend()'s ceiling for the whole product, 6,000 a day, is what two
--     hundred people talking a few doubts through spend by lunchtime - and then
--     the reading stops for everybody. It is 30,000 now.
--
-- WHAT CHANGES:
--  - match_me: saying "I'm here" and saying yes to a pairing are cheap and run
--    side by side. The pairing itself runs once at a time, at most every 1.5
--    seconds (and never more than a quarter of the time), over at most the 40
--    who have waited longest - and whoever asks while it runs is simply
--    counted as here. Same answers, same rules.
--  - engine_histories: what the pairs have between them (blocked, kept, "not
--    again", a pairing that lapsed), for a whole group in one go instead of one
--    pair at a time. check-scale-sql.ts proves it reads the same as
--    engine_history pair by pair.
--  - rooms_now: for the Rooms screen - who is here now and may be seen by this
--    reader, and the order best for them. Replaces rooms_for_me (left in place,
--    unchanged, for the site that is live while this runs).
--  - lobby_count: how many rooms have somebody here right now. Anybody may
--    ask; it is the number the front page already shows.
--
-- Executed on PGlite, after the whole chain, by server/check-scale-sql.ts.

-- ---------------------------------------------------------------- the clock

-- When the last pairing ran. One row. Nobody reads it but match_me.
create table if not exists public.engine_clock (
  id        boolean primary key default true check (id),
  paired_at timestamptz not null default 'epoch',
  -- How long the last run took. The next waits at least three times that, so
  -- however full the lobby gets, pairing never takes more than a quarter of
  -- the database's time.
  took_ms   double precision not null default 0
);
alter table public.engine_clock add column if not exists took_ms double precision not null default 0;
insert into public.engine_clock (id) values (true) on conflict (id) do nothing;
alter table public.engine_clock enable row level security;
revoke all on table public.engine_clock from public, anon, authenticated;

-- The pairing reads who is here by these two.
create index if not exists lobby_here_seen on public.lobby_here (seen_at);
create index if not exists proposals_people on public.proposals (a, b);

-- ------------------------------------------------- what pairs have between them

-- engine_history for every pair in `ids` at once: a jsonb object keyed by
-- engine_key, holding only the pairs that have something between them. A pair
-- with nothing is simply absent, which engine_fit reads exactly as it reads
-- {"blocked": false, "kept": false}.
create or replace function public.engine_histories(ids uuid[], t_now timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with
  people as (select distinct x::text as id from unnest(ids) x),
  blocked as (
    select distinct public.engine_key(split_part(b.pair_key, '|', 1), split_part(b.pair_key, '|', 2)) as k
      from public.blocks b
     where b.user_id = any (ids)
       and split_part(b.pair_key, '|', 1) in (select id from people)
       and split_part(b.pair_key, '|', 2) in (select id from people)
       and split_part(b.pair_key, '|', 1) <> split_part(b.pair_key, '|', 2)
  ),
  not_again as (
    select public.engine_key(s.user_id::text, s.partner::text) as k,
           max(public.engine_ms(s.answered_at)) as at
      from public.sittings s
     where s.user_id = any (ids) and s.partner = any (ids)
       and s.answered_at is not null and s.again = false
     group by 1
  ),
  kept_pairs as (
    select distinct public.engine_key(k.a::text, k.b::text) as k
      from public.kept k
     where k.a = any (ids) and k.b = any (ids)
  ),
  lapsed as (
    select public.engine_key(p.a::text, p.b::text) as k,
           max(public.engine_ms(p.made_at)) as at
      from public.proposals p
     where p.state = 'lapsed' and p.a = any (ids) and p.b = any (ids)
     group by 1
  ),
  keys as (
    select k from blocked
    union select k from not_again
    union select k from kept_pairs
    union select k from lapsed
  )
  select coalesce(jsonb_object_agg(keys.k, jsonb_strip_nulls(jsonb_build_object(
           'blocked', keys.k in (select k from blocked),
           'notAgainAt', (select n.at from not_again n where n.k = keys.k),
           'kept', keys.k in (select k from kept_pairs),
           'lapsedAt', (select l.at from lapsed l where l.k = keys.k)
         ))), '{}'::jsonb)
    from keys
$$;

-- --------------------------------------------------------- the pairing, faster

-- engine_fit, the same rule line for line, with the two things it used to look
-- up for itself handed to it: whether either side turned the other away (now
-- a jsonb membership test, not a query) and how many topic words they share
-- (counted once for the whole lobby by engine_pair_up). For forty people that
-- was 1,600 rounds of small queries; now it is arithmetic. engine_fit below
-- calls it, so there is still one rule, and check-scale-sql.ts holds the two
-- to the same answers, pair for pair, on random people.
create or replace function public.engine_fit_with(a jsonb, b jsonb, h jsonb, t_ms double precision, words int)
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
  lvl     int;
  score   double precision := 0;
  care_a  boolean;
  care_b  boolean;
begin
  if a->>'id' = b->>'id' then return '{"never": "self"}'; end if;
  if coalesce((h->>'blocked')::boolean, false) then return '{"never": "blocked"}'; end if;
  k := public.engine_key(a->>'id', b->>'id');
  if coalesce(a->'avoid', '[]'::jsonb) ? k or coalesce(b->'avoid', '[]'::jsonb) ? k then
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
  same_a := filed and coalesce(a->'file'->>'area' = b->'file'->>'area', false);
  same_k := same_a and coalesce(a->'file'->>'kind' = b->'file'->>'kind', false);
  words := coalesce(words, 0);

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

-- The one rule, as engine.sql's callers (and its suite) know it.
create or replace function public.engine_fit(a jsonb, b jsonb, h jsonb, t_ms double precision)
returns jsonb
language sql immutable as $$
  select public.engine_fit_with(a, b, h, t_ms, (
    select count(distinct x)::int
      from jsonb_array_elements_text(coalesce(a->'words', '[]')) x
     where x in (select jsonb_array_elements_text(coalesce(b->'words', '[]')))))
$$;

-- engine.sql's engine_pair_up: the same greedy walk, longest-waiting first,
-- each taking the best partner still open to them - with the topic words two
-- people share counted for the whole lobby in one query up front.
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
  shared     jsonb;
  k          text;
  result     jsonb := '[]'::jsonb;
begin
  select array_agg(p order by (p->>'openedAt')::double precision, (p->>'id') collate "C")
    into ord from jsonb_array_elements(coalesce(people, '[]'::jsonb)) p;
  n := coalesce(array_length(ord, 1), 0);

  select coalesce(jsonb_object_agg(x.k, x.c), '{}'::jsonb) into shared
    from (
      select public.engine_key(p1->>'id', p2->>'id') as k, count(distinct w)::int as c
        from jsonb_array_elements(coalesce(people, '[]'::jsonb)) p1
        cross join lateral jsonb_array_elements_text(coalesce(p1->'words', '[]')) w
        join jsonb_array_elements(coalesce(people, '[]'::jsonb)) p2
          on (p2->>'id') <> (p1->>'id')
         and coalesce(p2->'words', '[]') ? w
       group by 1
    ) x;

  for i in 1..n loop
    a := ord[i];
    continue when (a->>'id') = any (taken);
    best_j := null;
    for j in 1..n loop
      b := ord[j];
      continue when j = i or (b->>'id') = any (taken);
      k := public.engine_key(a->>'id', b->>'id');
      fit := public.engine_fit_with(a, b, coalesce(hist->k, '{}'::jsonb), t_ms, coalesce((shared->>k)::int, 0));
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

-- --------------------------------------------------------------- the matchmaker

/*
 * The same function, the same answers - see engine.sql for what each one
 * means. What changed is what runs every time and what runs once.
 *
 * EVERY TIME, and side by side with everybody else asking: already agreed? any
 * room up? allowed to wait? "I'm here". A pairing waiting on me - say yes.
 *
 * ONCE AT A TIME, AT MOST EVERY 1.5 SECONDS - or three times as long as the
 * last run took, whichever is longer: the pairing. Whoever asks while
 * one is running, or within 1.5 seconds of the last, is told 'waiting' and has
 * already been counted as here - the run that is going will see them or the
 * next one will, and a pairing nudges both people to ask straight away.
 */
create or replace function public.match_me(refusals text[] default '{}', topics text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me      uuid := auth.uid();
  t_now   timestamptz := now();
  t_ms    double precision := public.engine_ms(now());
  mine    public.doubts%rowtype;
  prop    public.proposals%rowtype;
  last    timestamptz;
  took    double precision;
  started timestamptz;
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
  values (me, mine.id, t_now, t_now, coalesce(refusals[1:200], '{}'), coalesce(topics[1:40], '{}'))
  on conflict (user_id) do update set
    doubt_id   = excluded.doubt_id,
    here_since = case when lobby_here.seen_at < t_now - interval '90 seconds' then t_now else lobby_here.here_since end,
    seen_at    = t_now,
    avoid      = excluded.avoid,
    words      = excluded.words;

  -- A pairing waiting on me, still fresh: say yes to it. `state = 'pending'`
  -- in the update too, so a pairing that lapsed (or went ahead) a moment ago
  -- is not answered twice.
  select * into prop from public.proposals
   where state = 'pending' and me in (a, b) and made_at > t_now - interval '12 seconds'
   order by made_at desc limit 1;
  if found then
    update public.proposals
       set a_ok = a_ok or a = me,
           b_ok = b_ok or b = me,
           state = case when (a_ok or a = me) and (b_ok or b = me) then 'on' else 'pending' end
     where id = prop.id and state = 'pending'
    returning * into prop;
    if found then
      partner := case when prop.a = me then prop.b else prop.a end;
      if prop.state = 'on' then
        delete from public.lobby_here where user_id in (prop.a, prop.b);
        return jsonb_build_object('state', 'go', 'partner', partner);
      end if;
      return jsonb_build_object('state', 'proposed', 'partner', partner, 'nudge', jsonb_build_array(partner));
    end if;
    -- Gone ahead between the two statements.
    select * into prop from public.proposals
     where state = 'on' and me in (a, b) and made_at > t_now - interval '2 minutes'
     order by made_at desc limit 1;
    if found then
      delete from public.lobby_here where user_id = me;
      return jsonb_build_object('state', 'go', 'partner', case when prop.a = me then prop.b else prop.a end);
    end if;
  end if;

  -- The pairing: one at a time, and not more often than every 1.5 seconds.
  if not pg_try_advisory_xact_lock(hashtext('xorics.match')) then
    return jsonb_build_object('state', 'waiting', 'nudge', '[]'::jsonb);
  end if;
  select c.paired_at, c.took_ms into last, took from public.engine_clock c where c.id;
  if last is not null
     and last > t_now - make_interval(secs => greatest(1.5, 3 * coalesce(took, 0) / 1000)) then
    return jsonb_build_object('state', 'waiting', 'nudge', '[]'::jsonb);
  end if;
  started := clock_timestamp();

  update public.proposals set state = 'lapsed'
   where state = 'pending' and made_at < t_now - interval '12 seconds';
  delete from public.proposals where made_at < t_now - interval '1 day';

  -- Everybody here now and free - the forty who have waited longest.
  select coalesce(array_agg(x.user_id order by x.here_since, x.user_id), '{}') into ids
    from (
      select h.user_id, h.here_since
        from public.lobby_here h
        join public.doubts d on d.id = h.doubt_id and d.closed_at is null
       where h.seen_at > t_now - interval '90 seconds'
         and not exists (
           select 1 from public.proposals pr
            where pr.state in ('pending', 'on') and h.user_id in (pr.a, pr.b)
              and pr.made_at > t_now - interval '2 minutes'
              and (pr.state = 'on' or pr.made_at > t_now - interval '12 seconds'))
         and public.engine_may_wait(h.user_id)
       order by h.here_since, h.user_id
       limit 40
    ) x;

  if coalesce(array_length(ids, 1), 0) < 2 then
    update public.engine_clock set paired_at = t_now, took_ms = 0 where id;
    return jsonb_build_object('state', 'waiting', 'nudge', '[]'::jsonb);
  end if;

  select jsonb_agg(public.engine_person(x, t_now)) into people from unnest(ids) x;
  hist := public.engine_histories(ids, t_now);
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

  update public.engine_clock
     set paired_at = t_now,
         took_ms = extract(epoch from clock_timestamp() - started) * 1000
   where id;

  return jsonb_build_object(
    'state', case when partner is null then 'waiting' else 'proposed' end,
    'partner', partner,
    'nudge', coalesce((select jsonb_agg(distinct n) from unnest(nudge) n where n <> me), '[]'::jsonb)
  );
end;
$$;

-- ------------------------------------------------------------------ the lobby

/*
 * The Rooms screen, for the person reading it: who is here now - with a room
 * up, heard from in the last ninety seconds, not already on their way into a
 * room - and the order that is best for this reader, the longest-waiting never
 * below second (engine_rooms_for).
 *
 * Only rooms this reader may see: never somebody they blocked or who blocked
 * them, never somebody who turned them away at a door, and only people who may
 * meet anybody at all (can_meet - the same rule the doubts table reads by).
 *
 * Returns {"here": [user ids], "order": [user ids]}. Only ids: the words are
 * read from the doubts table, under its own policy.
 */
create or replace function public.rooms_now()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me     uuid := auth.uid();
  t_now  timestamptz := now();
  here   uuid[];
  ranked uuid[];
  viewer jsonb;
  owners jsonb;
  hist   jsonb;
  ord    jsonb;
begin
  if me is null then
    raise exception 'must be signed in';
  end if;

  select coalesce(array_agg(x.user_id order by x.here_since, x.user_id), '{}') into here
    from (
      select h.user_id, h.here_since
        from public.lobby_here h
        join public.doubts d on d.id = h.doubt_id and d.closed_at is null
       where h.seen_at > t_now - interval '90 seconds'
         and h.user_id <> me
         and not (public.engine_key(me::text, h.user_id::text) = any (h.avoid))
         and not exists (
           select 1 from public.blocks b
            where b.user_id = me and b.pair_key = public.engine_key(me::text, h.user_id::text))
         and not exists (
           select 1 from public.proposals pr
            where pr.state = 'on' and h.user_id in (pr.a, pr.b) and pr.made_at > t_now - interval '2 minutes')
         and public.can_meet(h.user_id)
       order by h.here_since, h.user_id
       limit 200
    ) x;

  -- Ranked for this reader: the forty who have waited longest. Anybody past
  -- them follows in waiting order, which the screen does on its own.
  ranked := here[1:40];
  if coalesce(array_length(ranked, 1), 0) = 0 then
    return jsonb_build_object('here', '[]'::jsonb, 'order', '[]'::jsonb);
  end if;

  viewer := public.engine_person(me, t_now);
  select coalesce(jsonb_agg(public.engine_person(x, t_now)), '[]'::jsonb) into owners from unnest(ranked) x;
  hist := public.engine_histories(array[me] || ranked, t_now);
  ord := public.engine_rooms_for(viewer, owners, hist, public.engine_ms(t_now));

  return jsonb_build_object('here', to_jsonb(here), 'order', ord);
end;
$$;

/*
 * How many rooms have somebody here right now - the number the front page
 * and Home show. Anybody may ask, signed in or not: it is a count, the same
 * count the front page has always shown, and nothing about anybody.
 */
create or replace function public.lobby_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
    from public.lobby_here h
    join public.doubts d on d.id = h.doubt_id and d.closed_at is null
   where h.seen_at > now() - interval '90 seconds'
     and not exists (
       select 1 from public.proposals pr
        where pr.state = 'on' and h.user_id in (pr.a, pr.b) and pr.made_at > now() - interval '2 minutes')
     and public.can_meet(h.user_id)
$$;

-- ------------------------------------------------------------ the day's reading

-- launch.sql's spend(), with the ceiling for the whole product at 30,000 a day
-- instead of 6,000. Everything else is exactly as launch.sql wrote it.
create or replace function public.spend(kind text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  me       uuid := auth.uid();
  today    date := (now() at time zone 'Asia/Kolkata')::date;
  cap      integer;
  mine     integer;
  all_mine integer;
  everyone integer;
begin
  if me is null then
    return false;
  end if;

  -- Per person, per kind, per day. Same numbers as PER_DAY in limits.ts.
  cap := case kind
    when 'read'    then 150
    when 'debrief' then 60
    when 'intro'   then 40
    when 'writeup' then 60
    when 'assess'  then 150
    when 'listen'  then 100
  end;
  if cap is null then
    raise exception 'unknown kind of spending: %', kind using errcode = '22023';
  end if;

  -- One count at a time per person, so two tabs cannot both take the last one.
  perform pg_advisory_xact_lock(hashtext('spend:' || me::text));

  select coalesce(sum(s.n) filter (where s.what = kind), 0), coalesce(sum(s.n), 0)
    into mine, all_mine
    from public.spend_counts s
   where s.day = today and s.user_id = me;

  -- PER_PERSON is 400.
  if mine >= cap or all_mine >= 400 then
    return false;
  end if;

  -- EVERYONE is 30000: the whole product's day (6000 in launch.sql).
  select coalesce(sum(s.n), 0) into everyone from public.spend_counts s where s.day = today;
  if everyone >= 30000 then
    return false;
  end if;

  insert into public.spend_counts as s (day, user_id, what, n)
  values (today, me, kind, 1)
  on conflict (day, user_id, what) do update set n = s.n + 1;

  -- Old days are nobody's business. Tidied now and then rather than on a timer.
  if random() < 0.01 then
    delete from public.spend_counts s where s.day < today - 40;
  end if;

  return true;
end;
$$;

-- -------------------------------------------------------------------- grants

revoke all on function public.engine_histories(uuid[], timestamptz) from public, anon, authenticated;
revoke all on function public.match_me(text[], text[]) from public, anon;
grant execute on function public.match_me(text[], text[]) to authenticated;
revoke all on function public.rooms_now() from public, anon;
grant execute on function public.rooms_now() to authenticated;
revoke all on function public.lobby_count() from public;
grant execute on function public.lobby_count() to anon, authenticated;
revoke all on function public.spend(text) from public, anon;
grant execute on function public.spend(text) to authenticated;

-- The engine's arithmetic. Postgres lets PUBLIC execute every new function,
-- and engine.sql only closed the ones that read tables - so since 14 Sep anybody
-- with the public key could call these straight (found 21 Oct: engine_fit_with
-- answered an anonymous probe). They read nothing, but engine_pair_up and
-- engine_rooms_for are the expensive half of the matchmaker, and calling them
-- in a loop with a big list would spend the database the pacing above saves.
-- Every caller is a security definer function, which runs as their owner, so
-- closing them changes nothing the site does.
revoke all on function public.engine_ms(timestamptz) from public, anon, authenticated;
revoke all on function public.engine_g(double precision) from public, anon, authenticated;
revoke all on function public.engine_expected(double precision, double precision, double precision) from public, anon, authenticated;
revoke all on function public.engine_problem(text) from public, anon, authenticated;
revoke all on function public.engine_aged(double precision, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.engine_step(double precision, double precision, text, text) from public, anon, authenticated;
revoke all on function public.engine_key(text, text) from public, anon, authenticated;
revoke all on function public.engine_severity(text) from public, anon, authenticated;
revoke all on function public.engine_crack(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.engine_helps(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.engine_needs_care(jsonb) from public, anon, authenticated;
revoke all on function public.engine_decide(jsonb) from public, anon, authenticated;
revoke all on function public.engine_allowed(double precision, int) from public, anon, authenticated;
revoke all on function public.engine_fit_with(jsonb, jsonb, jsonb, double precision, int) from public, anon, authenticated;
revoke all on function public.engine_fit(jsonb, jsonb, jsonb, double precision) from public, anon, authenticated;
revoke all on function public.engine_pair_up(jsonb, jsonb, double precision) from public, anon, authenticated;
revoke all on function public.engine_rooms_for(jsonb, jsonb, jsonb, double precision) from public, anon, authenticated;

-- A fixed search path on everything this file made or remade, as engine.sql
-- does at its end: `create or replace` above drops it on every run.
alter function public.engine_fit_with(jsonb, jsonb, jsonb, double precision, int) set search_path = public;
alter function public.engine_fit(jsonb, jsonb, jsonb, double precision) set search_path = public;
alter function public.engine_pair_up(jsonb, jsonb, double precision) set search_path = public;
