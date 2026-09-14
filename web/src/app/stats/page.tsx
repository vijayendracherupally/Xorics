'use client';

/**
 * Stats: every number about how Xorics is doing, for the person who runs it.
 * His ask, 13 September - "just for me, all type of analytics and visuals" -
 * and then "forget about xorics account, I'll just create a one time username
 * and password". So this page has its own login, set once in
 * supabase/admin.sql, and nothing to do with any Xorics account.
 *
 * BARE, like a room: no tabs and no Xorics sign-in strip, because it is not
 * part of the product anybody else uses. DARK, his call the same day: the
 * paper rule is about what the product says to the people using it, and
 * nobody else ever sees this page.
 *
 * ONLY COUNTS. `insights()` returns numbers and nothing else, and it refuses
 * without a live session token - checked in the database, not here. A screen
 * deciding who may look would be theatre; this one only says what the database
 * said. Closing the tab ends the session and a reload keeps it (his rules,
 * both 13 September - see the note on the token below); LOCK ends it sooner.
 *
 * ONE EXCEPTION, 14 September: write-ups taken down by reports, or reported
 * since he last looked (`writeups_waiting()` in moderation.sql), come with
 * their words, because judging one needs them - never with who wrote or who
 * reported it. His rule: a report is an opinion, and WE decide.
 *
 * Every chart holds its last answer while a new count is on its way (the page
 * dims rather than blanks), and a tap or hover on any bar reads its number out
 * above it - on a phone there is no hover, so the tap has to do it.
 */

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase-client';
import { Mark } from '@/components/Mark';
import {
  dayLabel,
  hourLabel,
  peak,
  readInsights,
  share,
  type Cohort,
  type Day,
  type Insights,
} from '@/lib/insights';

/** Vercel's visitor dashboard for this project. */
const VISITORS = 'https://vercel.com/temp-7820/honest-room/analytics';

/** A call that never comes back is a screen that never ends. */
const DEADLINE_MS = 20_000;

/* ---- the token, kept in this browser -------------------------------------- */

/**
 * HIS RULES, 13 September: close the tab and the session is over - the next
 * visit asks for the username and password again - but a RELOAD keeps it.
 *
 * So the token lives in this tab's memory, and is written down for exactly one
 * moment: when the page is going away (`pagehide`), into sessionStorage, with
 * the time. The next page load takes it back only if that load IS a reload of
 * this tab, and only within RELOAD_MS of the page going away - and removes it
 * as it does. Everything else that could find it there is refused, and the
 * database is told to forget that token:
 *  - a closed tab reopened later (Chrome restores sessionStorage with it),
 *  - a duplicated tab (it gets a copy of sessionStorage),
 *  - back/forward from another site.
 * Never localStorage and never a cookie: both outlive the tab by design.
 */
const KEY = 'xorics.stats';
const RELOAD_MS = 60_000;

const listeners = new Set<() => void>();
let held: string | null = typeof window === 'undefined' ? null : recover();

function recover(): string | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return null;
    const { token, left } = JSON.parse(raw) as { token?: unknown; left?: unknown };
    if (typeof token !== 'string') return null;
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const reload = nav?.type === 'reload';
    if (reload && typeof left === 'number' && Date.now() - left < RELOAD_MS) return token;
    forget(token);
    return null;
  } catch {
    return null;
  }
}

function stash(token: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ token, left: Date.now() }));
  } catch {
    // Storage refused: a reload asks again, which is the safe way to fail.
  }
}

function readToken(): string | null {
  return held;
}

function writeToken(token: string | null) {
  held = token;
  if (!token) {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Nothing was stored, then.
    }
  }
  listeners.forEach((fire) => fire());
}

/**
 * Tell the database a token is finished, rather than honouring one nobody
 * holds until it expires. `keepalive` lets the request outlive the page, which
 * the client library cannot do.
 */
function forget(token: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  void fetch(`${url}/rest/v1/rpc/stats_logout`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  }).catch(() => {});
}

function subscribe(fire: () => void) {
  listeners.add(fire);
  return () => {
    listeners.delete(fire);
  };
}

/* ---- asking the database -------------------------------------------------- */

type Load =
  | { kind: 'counting' }
  | { kind: 'ready'; data: Insights; at: number }
  | { kind: 'refused' }
  | { kind: 'missing' }
  | { kind: 'failed' };

async function count(token: string): Promise<Load> {
  const supabase = getSupabase();
  if (!supabase) return { kind: 'failed' };
  try {
    const { data, error } = await supabase
      .rpc('insights', { token })
      .abortSignal(AbortSignal.timeout(DEADLINE_MS));
    if (error) {
      // The token is not a live session any more: expired, or signed out elsewhere.
      if (error.code === '42501') return { kind: 'refused' };
      // admin.sql has not been run, so there is no function to call.
      if (error.code === 'PGRST202') return { kind: 'missing' };
      return { kind: 'failed' };
    }
    const read = readInsights(data);
    return read ? { kind: 'ready', data: read, at: Date.now() } : { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}

export default function StatsPage() {
  // Undefined until this browser has been asked - the server cannot know.
  const token = useSyncExternalStore(subscribe, readToken, () => undefined);
  const [result, setResult] = useState<{ token: string; load: Load } | null>(null);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    if (!token) return;
    let live = true;
    void count(token).then((load) => {
      if (!live) return;
      setBusy(false);
      // A dead session goes back to the login rather than to an error.
      if (load.kind === 'refused') writeToken(null);
      else setResult({ token, load });
    });
    return () => {
      live = false;
    };
  }, [token, asked]);

  const again = () => {
    setBusy(true);
    setAsked((n) => n + 1);
  };

  // The page is going away: leave the token where only a reload can find it.
  useEffect(() => {
    if (!token) return;
    const leave = () => stash(token);
    window.addEventListener('pagehide', leave);
    return () => window.removeEventListener('pagehide', leave);
  }, [token]);

  const lock = () => {
    if (token) forget(token);
    writeToken(null);
  };

  if (token === undefined) return <main className="min-h-screen" />;
  if (token === null) return <Login />;

  const load: Load = result?.token === token ? result.load : { kind: 'counting' };

  if (load.kind === 'missing') {
    return (
      <Gate
        title="The numbers are not switched on yet."
        detail="Run web/supabase/admin.sql once in Supabase's SQL Editor."
        action={
          <button type="button" className="btn btn-primary" onClick={again} disabled={busy}>
            {busy ? 'Checking' : 'I ran it'}
          </button>
        }
      />
    );
  }

  if (load.kind === 'failed') {
    return (
      <Gate
        title="Could not count just now."
        detail="The database did not answer in time. Nothing is wrong with the numbers themselves."
        action={
          <button type="button" className="btn btn-primary" onClick={again} disabled={busy}>
            {busy ? 'Counting' : 'Count again'}
          </button>
        }
      />
    );
  }

  if (load.kind !== 'ready') {
    return (
      <main className="flex min-h-screen shrink-0 flex-col">
        <Head at={null} busy onAgain={again} onLock={lock} />
        <p className="t-label mt-10 px-5 md:px-16">COUNTING</p>
      </main>
    );
  }

  const d = load.data;
  return (
    <main
      className="flex min-h-screen shrink-0 flex-col pb-20"
      style={{ opacity: busy ? 0.55 : 1, transition: 'opacity 200ms' }}
    >
      <Head at={load.at} busy={busy} onAgain={again} onLock={lock} />
      <Review token={token} />
      <Headline d={d} />
      <Daily days={d.daily} />
      <Funnel f={d.funnel} />
      <Cohorts cohorts={d.cohorts} />
      <When hours={d.hours} weekdays={d.weekdays} />
      <Rooms r={d.rooms} />
      <Doubts q={d.doubts} />
      <Writeups w={d.writeups} />
      <Safety s={d.safety} />
      <p className="t-label mt-16 px-5 md:px-16">
        COUNTS ONLY, BUT FOR WRITE-UPS WAITING FOR YOU. NEVER A NAME.
      </p>
    </main>
  );
}

/* ---- the way in ----------------------------------------------------------- */

const field: React.CSSProperties = {
  borderBottom: '1px solid var(--on-ink-faint)',
  padding: '10px 0',
  fontSize: 'var(--fs-lede)',
  color: 'var(--on-ink)',
  caretColor: 'var(--accent)',
};

function Login() {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [trying, setTrying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !password) {
      setError('Enter the username and the password.');
      return;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setError('The database is not configured here.');
      return;
    }
    setTrying(true);
    setError(null);
    try {
      const { data, error: refused } = await supabase
        .rpc('stats_login', { login_name: name, login_password: password })
        .abortSignal(AbortSignal.timeout(DEADLINE_MS));
      if (refused) {
        setError(
          refused.code === 'PGRST202'
            ? 'The stats login is not set up yet. Run web/supabase/admin.sql once in Supabase.'
            : refused.code === 'P0001'
              ? refused.message
              : 'Could not reach the database. Try again.',
        );
      } else if (typeof data === 'string' && data) {
        writeToken(data);
        return;
      } else {
        setError('That username and password do not match.');
      }
    } catch {
      setError('Could not reach the database. Try again.');
    }
    setTrying(false);
  };

  return (
    <main className="flex min-h-screen flex-col">
      <header className="page-head">
        <p className="t-label" style={{ color: 'var(--on-ink)' }}>
          <Link href="/" className="lockup"><Mark size={18} />XORICS</Link> &nbsp;/&nbsp; STATS
        </p>
      </header>
      <form onSubmit={submit} className="mt-16 flex max-w-[440px] flex-col gap-8 px-5 md:mt-24 md:px-16">
        <h1 className="t-head" style={{ fontWeight: 700 }}>
          Stats
        </h1>
        <label className="flex flex-col gap-1">
          <span className="t-label">USERNAME</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className="w-full bg-transparent outline-none"
            style={field}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="t-label">PASSWORD</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="w-full bg-transparent outline-none"
            style={field}
          />
        </label>
        {error && (
          <p className="t-label" style={{ color: 'var(--accent)' }} role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary" disabled={trying}>
          {trying ? 'Opening' : 'Open stats'}
        </button>
      </form>
    </main>
  );
}

/* ---- the frame of the page ------------------------------------------------ */

function Head({
  at,
  busy,
  onAgain,
  onLock,
}: {
  at: number | null;
  busy: boolean;
  onAgain: () => void;
  onLock: () => void;
}) {
  return (
    <header className="page-head">
      <p className="t-label" style={{ color: 'var(--on-ink)' }}>
        <Link href="/" className="lockup"><Mark size={18} />XORICS</Link> &nbsp;/&nbsp; STATS
      </p>
      <p className="t-label flex flex-wrap items-center gap-x-6 md:justify-end">
        {at !== null && <span>COUNTED {clock(at)}</span>}
        <button type="button" className="btn-quiet" onClick={onAgain} disabled={busy}>
          {busy ? 'COUNTING' : 'COUNT AGAIN'}
        </button>
        <a href={VISITORS} target="_blank" rel="noreferrer" className="btn-quiet">
          VISITORS ↗
        </a>
        <button type="button" className="btn-quiet" onClick={onLock}>
          LOCK
        </button>
      </p>
    </header>
  );
}

function Gate({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col justify-between gap-12">
      <p className="t-label px-5 pt-11 md:px-16" style={{ color: 'var(--on-ink)' }}>
        <Link href="/" className="lockup"><Mark size={18} />XORICS</Link> &nbsp;/&nbsp; STATS
      </p>
      <div className="px-5 md:px-16">
        <h1 className="t-head max-w-[26ch]" style={{ fontWeight: 700 }}>
          {title}
        </h1>
        {detail && <p className="t-read mt-4 max-w-[52ch]">{detail}</p>}
      </div>
      {action ? <div className="action-bar">{action}</div> : <div />}
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-14 px-5 md:px-16">
      <h2 className="t-label rule-top pt-4" style={{ color: 'var(--on-ink)' }}>
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Tile({
  label,
  value,
  unit,
  note,
  strong = false,
}: {
  label: string;
  value: number | null;
  unit?: string;
  note?: string;
  strong?: boolean;
}) {
  return (
    <div
      className="pt-4"
      style={{ borderTop: `${strong ? 2 : 1}px solid ${strong ? 'var(--accent)' : 'var(--ink-edge)'}` }}
    >
      <p className="t-label">{label}</p>
      <p className="t-head mt-1" style={{ fontWeight: 700, color: 'var(--on-ink)' }}>
        {value === null ? '—' : fmt(value)}
        {unit && value !== null && (
          <span className="t-label" style={{ marginLeft: 6 }}>
            {unit}
          </span>
        )}
      </p>
      {note && <p className="t-label mt-1">{note}</p>}
    </div>
  );
}

/* ---- people --------------------------------------------------------------- */

function Headline({ d }: { d: Insights }) {
  const p = d.people;
  const came = share(p.cameBack, p.accounts);
  return (
    <section className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 px-5 md:mt-10 md:grid-cols-3 md:px-16">
      <Tile label="PEOPLE" value={p.accounts} note={`+${fmt(p.new7)} THIS WEEK`} />
      <Tile label="ACTIVE TODAY" value={p.activeToday} />
      <Tile label="ACTIVE THIS WEEK" value={p.active7} />
      <Tile label="ACTIVE THIS MONTH" value={p.active30} />
      <Tile
        label="CAME BACK"
        value={p.cameBack}
        note={came === null ? 'ON 2+ DIFFERENT DAYS' : `${came}% OF EVERYONE, ON 2+ DAYS`}
        strong
      />
      <Tile label="NEW THIS WEEK" value={p.new7} note={`${fmt(p.newPrev7)} THE WEEK BEFORE`} />
    </section>
  );
}

const SERIES = [
  { key: 'active', label: 'ACTIVE' },
  { key: 'joined', label: 'NEW' },
  { key: 'accounts', label: 'ALL ACCOUNTS' },
  { key: 'doubts', label: 'DOUBTS' },
  { key: 'rooms', label: 'ROOMS' },
  { key: 'writeups', label: 'WRITE-UPS' },
] as const;

type SeriesKey = (typeof SERIES)[number]['key'];

function Daily({ days }: { days: Day[] }) {
  const [series, setSeries] = useState<SeriesKey>('active');
  const [at, setAt] = useState<number | null>(null);
  const values = days.map((d) => d[series]);
  const last = values.length - 1;
  const shown = at ?? last;
  const day = days[shown];

  return (
    <Section title="EVERY DAY, LAST 30 DAYS">
      <div className="flex flex-wrap gap-x-6">
        {SERIES.map((s) => (
          <button
            key={s.key}
            type="button"
            className="btn-quiet"
            aria-pressed={series === s.key}
            onClick={() => {
              setSeries(s.key);
              setAt(null);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="t-label mt-3" style={{ color: 'var(--on-ink)' }} aria-live="polite">
        {day ? `${shown === last ? 'TODAY' : dayLabel(day.day).toUpperCase()}  ·  ${fmt(values[shown])}` : 'NOTHING YET'}
      </p>
      <Bars
        values={values}
        labels={days.map((d) => dayLabel(d.day))}
        at={shown}
        onPoint={setAt}
        height={160}
      />
      <div className="t-label mt-2 flex justify-between">
        <span>{days[0] ? dayLabel(days[0].day).toUpperCase() : ''}</span>
        <span>TODAY</span>
      </div>
    </Section>
  );
}

/**
 * Vertical bars, one per point, the highlighted one in the accent. A zero is a
 * hairline stub rather than nothing, so an empty day still reads as a day.
 */
function Bars({
  values,
  labels,
  at,
  onPoint,
  height,
}: {
  values: number[];
  labels: string[];
  at: number | null;
  onPoint: (i: number | null) => void;
  height: number;
}) {
  const max = Math.max(1, ...values);
  return (
    <div
      className="mt-3 flex items-end gap-[2px]"
      style={{ height, borderBottom: '1px solid var(--ink-edge)' }}
      onMouseLeave={() => onPoint(null)}
    >
      {values.map((v, i) => (
        <button
          key={i}
          type="button"
          aria-label={`${labels[i]}: ${v}`}
          onMouseEnter={() => onPoint(i)}
          onFocus={() => onPoint(i)}
          onClick={() => onPoint(i)}
          className="flex h-full min-w-0 flex-1 items-end"
          style={{ background: 'none', border: 0, padding: 0, cursor: 'default' }}
        >
          <span
            className="block w-full"
            style={{
              height: v > 0 ? `${Math.max(3, (v / max) * 100)}%` : 2,
              background: v > 0 ? (i === at ? 'var(--accent)' : 'var(--on-ink)') : 'var(--ink-edge)',
              borderRadius: v > 0 ? '3px 3px 0 0' : 0,
            }}
          />
        </button>
      ))}
    </div>
  );
}

function Funnel({ f }: { f: Insights['funnel'] }) {
  const steps: [string, number][] = [
    ['SIGNED UP', f.signedUp],
    ['ANSWERED THE INTRO', f.introduced],
    ['ASKED A DOUBT', f.asked],
    ['SAT IN A ROOM', f.sat],
    ['ANSWERED AFTER A ROOM', f.answered],
    ['CAME BACK', f.cameBack],
  ];
  const top = Math.max(1, f.signedUp);
  return (
    <Section title="FROM SIGN-UP TO COMING BACK">
      <ol className="flex flex-col gap-4">
        {steps.map(([label, n], i) => {
          const pct = i > 0 ? share(n, f.signedUp) : null;
          return (
            <li key={label}>
              <div className="t-label flex justify-between gap-4">
                <span style={{ color: 'var(--on-ink)' }}>{label}</span>
                <span>
                  {fmt(n)}
                  {pct !== null && `  ·  ${pct}%`}
                </span>
              </div>
              <div className="mt-1 h-[10px]" style={{ background: 'var(--ink-edge)' }}>
                <div
                  className="h-full"
                  style={{
                    width: `${(n / top) * 100}%`,
                    background: i === steps.length - 1 ? 'var(--accent)' : 'var(--on-ink)',
                  }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

function Cohorts({ cohorts }: { cohorts: Cohort[] }) {
  return (
    <Section title="DO THEY COME BACK, BY THE WEEK THEY JOINED">
      {cohorts.length === 0 ? (
        <p className="t-label">NOBODY HAS JOINED IN THE LAST 8 WEEKS</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="t-label w-full min-w-[480px] border-collapse text-left">
            <thead>
              <tr>
                {['WEEK OF', 'PEOPLE', 'WEEK 1', 'WEEK 2', 'WEEK 3', 'WEEK 4'].map((h) => (
                  <th key={h} className="pb-2 pr-3 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cohorts.map((c) => (
                <tr key={c.week} className="rule-top">
                  <td className="py-2 pr-3" style={{ color: 'var(--on-ink)' }}>
                    {dayLabel(c.week).toUpperCase()}
                  </td>
                  <td className="py-2 pr-3" style={{ color: 'var(--on-ink)' }}>
                    {fmt(c.size)}
                  </td>
                  {c.later.map((n, i) => {
                    const pct = n === null ? null : share(n, c.size);
                    return (
                      <td key={i} className="py-2 pr-3">
                        <span
                          className="inline-block min-w-[4.5em] px-2 py-1"
                          style={{
                            background:
                              pct === null
                                ? 'transparent'
                                : `color-mix(in srgb, var(--accent) ${Math.round(pct * 0.8)}%, transparent)`,
                            color: pct === null ? 'var(--on-ink-faint)' : 'var(--on-ink)',
                          }}
                        >
                          {pct === null ? '—' : `${pct}%`}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

function When({ hours, weekdays }: { hours: number[]; weekdays: number[] }) {
  const [h, setH] = useState<number | null>(null);
  const [w, setW] = useState<number | null>(null);
  const busiestHour = peak(hours);
  const busiestDay = peak(weekdays);
  return (
    <Section title="WHEN PEOPLE ARE HERE, LAST 30 DAYS, INDIA TIME">
      <div className="grid gap-10 md:grid-cols-[2fr_1fr]">
        <div>
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            {h !== null
              ? `${hourLabel(h)}  ·  ${fmt(hours[h])}`
              : busiestHour === null
                ? 'NOTHING YET'
                : `BUSIEST AT ${hourLabel(busiestHour)}`}
          </p>
          <Bars
            values={hours}
            labels={hours.map((_, i) => hourLabel(i))}
            at={h ?? busiestHour}
            onPoint={setH}
            height={110}
          />
          <div className="t-label mt-2 flex justify-between">
            <span>12 AM</span>
            <span>12 PM</span>
            <span>11 PM</span>
          </div>
        </div>
        <div>
          <p className="t-label" style={{ color: 'var(--on-ink)' }}>
            {w !== null
              ? `${WEEKDAYS[w]}  ·  ${fmt(weekdays[w])}`
              : busiestDay === null
                ? 'NOTHING YET'
                : `BUSIEST ON ${WEEKDAYS[busiestDay]}`}
          </p>
          <Bars values={weekdays} labels={WEEKDAYS} at={w ?? busiestDay} onPoint={setW} height={110} />
          <div className="t-label mt-2 flex justify-between">
            <span>MON</span>
            <span>SUN</span>
          </div>
        </div>
      </div>
    </Section>
  );
}

/* ---- what they did -------------------------------------------------------- */

/**
 * One whole split into its parts, with every part named and counted underneath
 * - the colour is never the only way to tell them apart.
 */
function Stack({ title, parts }: { title: string; parts: [string, number, string][] }) {
  const total = parts.reduce((sum, [, n]) => sum + n, 0);
  return (
    <div className="mt-8">
      <p className="t-label">
        {title}
        {total > 0 && `  ·  ${fmt(total)}`}
      </p>
      <div className="mt-2 flex h-[14px] gap-[2px]" style={{ background: total ? 'transparent' : 'var(--ink-edge)' }}>
        {total > 0 &&
          parts
            .filter(([, n]) => n > 0)
            .map(([label, n, colour]) => (
              <div key={label} style={{ flex: `${n} 1 0`, background: colour }} title={`${label}: ${n}`} />
            ))}
      </div>
      <p className="t-label mt-2 flex flex-wrap gap-x-6">
        {parts.map(([label, n, colour]) => (
          <span key={label} className="inline-flex items-center gap-2">
            <span aria-hidden className="inline-block h-[10px] w-[10px]" style={{ background: colour }} />
            {label} {fmt(n)}
            {total > 0 && ` · ${share(n, total)}%`}
          </span>
        ))}
      </p>
    </div>
  );
}

function Rooms({ r }: { r: Insights['rooms'] }) {
  return (
    <Section title="ROOMS">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
        <Tile label="ROOMS" value={r.total} />
        <Tile label="MEDIAN LENGTH" value={r.medianMin} unit="MIN" />
        <Tile label="WOULD SIT AGAIN" value={r.again} note={`OF ${fmt(r.answered)} ANSWERS`} />
        <Tile label="KEPT EACH OTHER" value={r.kept} note={`${fmt(r.notes)} MESSAGES`} />
      </div>
      <Stack
        title="DID IT HAPPEN"
        parts={[
          ['IT HAPPENED', r.happened, 'var(--on-ink)'],
          ['FELL OVER', r.dropped, 'var(--on-ink-faint)'],
        ]}
      />
      <Stack
        title="DID IT HELP"
        parts={[
          ['YES', r.helpedYes, 'var(--on-ink)'],
          ['SOME', r.helpedSome, 'var(--on-ink-label)'],
          ['NO', r.helpedNo, 'var(--on-ink-faint)'],
        ]}
      />
    </Section>
  );
}

function Doubts({ q }: { q: Insights['doubts'] }) {
  return (
    <Section title="DOUBTS">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
        <Tile label="ASKED" value={q.total} />
        <Tile label="OPEN NOW" value={q.open} />
        <Tile label="MEDIAN WAIT FOR A ROOM" value={q.medianWaitMin} unit="MIN" />
      </div>
      <Stack
        title="HOW THEY CLOSED"
        parts={[
          ['SAT WITH SOMEBODY', q.sat, 'var(--on-ink)'],
          ['SOLVED', q.solved, 'var(--on-ink-label)'],
          ['TAKEN DOWN', q.withdrew, 'var(--on-ink-faint)'],
        ]}
      />
    </Section>
  );
}

function Writeups({ w }: { w: Insights['writeups'] }) {
  const said = w.offered + w.rejected + w.ghosted + w.withdrew + w.waiting;
  const outcomes: [string, number][] = [
    ['OFFERED', w.offered],
    ['REJECTED', w.rejected],
    ['GHOSTED', w.ghosted],
    ['WITHDREW', w.withdrew],
    ['WAITING', w.waiting],
    ['NOT SAID', Math.max(0, w.total - said)],
  ];
  return (
    <Section title="WRITE-UPS">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
        <Tile label="POSTED" value={w.total} />
      </div>
      <p className="t-label mt-6 flex flex-wrap gap-x-6">
        {outcomes.map(([label, n]) => (
          <span key={label}>
            {label} <span style={{ color: 'var(--on-ink)' }}>{fmt(n)}</span>
          </span>
        ))}
      </p>
    </Section>
  );
}

function Safety({ s }: { s: Insights['safety'] }) {
  return (
    <Section title="SAFETY">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
        <Tile label="REPORTS" value={s.reports} />
        <Tile label="BLOCKS" value={s.blocks} />
        <Tile label="NO-SHOWS" value={s.noShows} />
      </div>
    </Section>
  );
}

/* ---- write-ups waiting for him --------------------------------------------- */

type Waiting = {
  id: string;
  company: string;
  role: string | null;
  package: string | null;
  happened: string | null;
  rounds: { what?: string; howLong?: string; said?: string }[] | null;
  advice: string | null;
  hidden: boolean;
  reports: Record<string, number>;
};

type Queue =
  | { kind: 'loading' }
  | { kind: 'ready'; items: Waiting[] }
  | { kind: 'missing' }
  | { kind: 'failed' };

async function waitingFor(token: string): Promise<Queue> {
  const supabase = getSupabase();
  if (!supabase) return { kind: 'failed' };
  try {
    const { data, error } = await supabase
      .rpc('writeups_waiting', { token })
      .abortSignal(AbortSignal.timeout(DEADLINE_MS));
    if (error) return error.code === 'PGRST202' ? { kind: 'missing' } : { kind: 'failed' };
    return { kind: 'ready', items: Array.isArray(data) ? (data as Waiting[]) : [] };
  } catch {
    return { kind: 'failed' };
  }
}

/**
 * Write-ups for him to judge: taken down by three reports, or reported since
 * he last looked. Keeping one puts it back and answers the reports so far;
 * taking it down hides it - nothing is deleted, so a wrong call can be undone.
 * Says nothing at all when nothing is waiting.
 */
function Review({ token }: { token: string }) {
  const [queue, setQueue] = useState<{ token: string; q: Queue } | null>(null);
  const [asked, setAsked] = useState(0);
  const [deciding, setDeciding] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void waitingFor(token).then((q) => {
      if (live) setQueue({ token, q });
    });
    return () => {
      live = false;
    };
  }, [token, asked]);

  const decide = async (id: string, keep: boolean) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setDeciding(id);
    await supabase.rpc('decide_writeup', { token, target: id, keep });
    setDeciding(null);
    setAsked((n) => n + 1);
  };

  const q: Queue = queue?.token === token ? queue.q : { kind: 'loading' };

  if (q.kind === 'missing') {
    return (
      <Section title="WRITE-UPS WAITING FOR YOU">
        <p className="t-label">SWITCHED OFF — RUN web/supabase/moderation.sql ONCE IN SUPABASE.</p>
      </Section>
    );
  }
  if (q.kind !== 'ready' || q.items.length === 0) return null;

  return (
    <Section title={`WRITE-UPS WAITING FOR YOU  ·  ${q.items.length}`}>
      <ul className="flex flex-col gap-12">
        {q.items.map((w) => {
          const why = Object.entries(w.reports)
            .map(([k, n]) => `${k.toUpperCase()} ${n}`)
            .join('  ·  ');
          return (
            <li key={w.id}>
              <p className="t-label" style={{ color: w.hidden ? 'var(--accent)' : 'var(--on-ink)' }}>
                {w.hidden ? 'DOWN UNTIL YOU DECIDE' : 'STILL UP'}
                {why && `  ·  REPORTED: ${why}`}
              </p>
              <p className="t-head mt-2" style={{ fontWeight: 700, color: 'var(--on-ink)' }}>
                {w.company}
              </p>
              <p className="t-label mt-1">
                {[w.role, w.package, w.happened].filter(Boolean).join('  /  ').toUpperCase()}
              </p>
              {(w.rounds ?? []).map((r, i) => (
                <div key={i} className="mt-4 max-w-[70ch]">
                  <p className="t-label" style={{ color: 'var(--accent)' }}>
                    ROUND {i + 1}
                    {r.what ? `  ·  ${r.what.toUpperCase()}` : ''}
                  </p>
                  <p className="t-read" style={{ color: 'var(--on-ink)' }}>
                    {r.said}
                  </p>
                </div>
              ))}
              {w.advice && (
                <div className="mt-4 max-w-[70ch]">
                  <p className="t-label">WHAT THEY WOULD TELL SOMEBODY</p>
                  <p className="t-read" style={{ color: 'var(--on-ink)' }}>
                    {w.advice}
                  </p>
                </div>
              )}
              <div className="actions mt-6">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={deciding === w.id}
                  onClick={() => void decide(w.id, false)}
                >
                  Take it down
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={deciding === w.id}
                  onClick={() => void decide(w.id, true)}
                >
                  Keep it up
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/* ---- formatting ------------------------------------------------------------ */

function fmt(n: number): string {
  return n.toLocaleString('en-IN');
}

function clock(at: number): string {
  return new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase();
}
