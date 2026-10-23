'use client';

/**
 * Your account: who you are signed in as, a way back in, what we keep, signing
 * out, and a way out.
 *
 * WHY IT IS A PAGE OF ITS OWN. On the night of 14 September all of this was put
 * under the record on You, and he said You "became congested" - measured, it
 * was 1,310px on a laptop and 1,843px on a phone for an account with nothing on
 * its record. Every product he named keeps the profile and the settings apart -
 * a profile, and a way into the settings from it - so this is that, one press
 * from the top of You.
 *
 * REDRAWN 23 OCTOBER, NIGHT. His words: "you forgot about the account route.
 * It's just the same old look." It was caps code labels over hard-edged panels.
 * Now it is a settings screen the way people know one: you at the top, then
 * groups of rows - a coloured tile, what it is, its state in plain words - and
 * leaving set apart at the foot, where it has to be reached on purpose.
 *
 * A flow: the close on a phone, the rail on a laptop, and You stays lit.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Aurora } from '@/components/Aurora';
import { signOut } from '@/lib/auth';
import { deleteMyAccount, useRecoveryKept } from '@/lib/recovery';
import { useUser } from '@/lib/use-user';
import { useChecks } from '@/lib/checks';
import { useIntroduced } from '@/lib/intros';
import { Icon, type IconName } from '@/components/Icons';
import { initials } from '@/lib/initials';

export default function AccountPage() {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <main className="min-h-screen" />;
  return <Account userId={user.id} username={user.username} />;
}

/** One row of settings: a tile, what it is, its state. A link, a button, or just a fact. */
function Setting({
  icon,
  tone,
  title,
  state,
  due,
  href,
  onClick,
  done,
}: {
  icon: IconName;
  tone: string;
  title: string;
  state?: string;
  due?: boolean;
  href?: string;
  onClick?: () => void;
  done?: boolean;
}) {
  const inner = (
    <>
      <span className="setting-icon" style={{ ['--k' as string]: tone }} aria-hidden>
        <Icon name={icon} size={19} />
      </span>
      <span className="setting-text">
        <b>{title}</b>
        {state && <span className={due ? 'is-due' : undefined}>{state}</span>}
      </span>
      {done ? (
        <span style={{ color: '#4ade80' }}>
          <Icon name="check" size={18} />
        </span>
      ) : href || onClick ? (
        <Icon name="arrow" size={17} />
      ) : null}
    </>
  );
  if (href) {
    return (
      <Link href={href} className="setting">
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="setting">
        {inner}
      </button>
    );
  }
  return <div className="setting">{inner}</div>;
}

function Account({ userId, username }: { userId: string; username: string }) {
  const router = useRouter();
  const kept = useRecoveryKept(userId);
  const checks = useChecks(userId);
  const introduced = useIntroduced(userId);
  const [leaving, setLeaving] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  const leave = async () => {
    setBusy(true);
    setSaid(null);
    const result = await deleteMyAccount(userId, typed);
    if (result === 'ok') {
      router.push('/');
      return;
    }
    setBusy(false);
    setSaid(
      result === 'wrong-name'
        ? 'That isn’t your username.'
        : result === 'absent'
          ? 'Deleting isn’t switched on yet.'
          : result === 'signed-out'
            ? 'Sign in again first.'
            : 'That didn’t go through. Try again.',
    );
  };

  return (
    <main className="profile flex min-h-screen shrink-0 flex-col pb-16">
      <section className="profile-hero">
        <Aurora />
        <div className="profile-id rise">
          <span className="profile-avatar" aria-hidden>
            <span>{initials(username)}</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="profile-sub" style={{ marginTop: 0, marginBottom: 4 }}>
              Account
            </p>
            <h1 className="profile-name">{username}</h1>
          </div>
          {/* A phone has the frame's close for this; a laptop keeps the rail, so it gets a way back. */}
          <span className="hidden shrink-0 self-start md:block">
            <Link href="/record" className="pill-btn" aria-label="Back to your profile">
              <Icon name="back" size={16} />
              You
            </Link>
          </span>
        </div>
      </section>

      <div className="profile-body" style={{ maxWidth: 'calc(760px + 2 * var(--gutter))' }}>
        <section className="card profile-card rise rise-1">
          <div className="section-head">
            <h2 className="section-title">You on Xorics</h2>
          </div>
          <div className="settings">
            <Setting
              icon="you"
              tone="#c084fc"
              title="About you"
              state={
                introduced === 'yes'
                  ? 'What Xorics knows when you talk to it'
                  : introduced === 'no'
                    ? 'Not done yet · four quick questions'
                    : 'Four quick questions'
              }
              due={introduced === 'no'}
              href={introduced === 'yes' ? '/record' : '/hello'}
            />
            <Setting icon="mic" tone="var(--accent)" title="Conversations" state="Everything you talked through with Xorics" href="/talks" />
            <Setting icon="rooms" tone="#60a5fa" title="Rooms" state="Talk a doubt through with a person" href="/lobby" />
          </div>
        </section>

        {/* Only once the database has answered - a row that appears and then
            vanishes when it turns out recovery is not switched on is worse than
            a row that waits. */}
        {(kept === 'yes' || kept === 'no' || typeof checks === 'object') && (
          <section className="card profile-card rise rise-2">
            <div className="section-head">
              <h2 className="section-title">Signing in safely</h2>
            </div>
            <div className="settings">
              {(kept === 'yes' || kept === 'no') && (
                <Setting
                  icon="info"
                  tone="var(--amber)"
                  title="Recovery code"
                  state={kept === 'yes' ? 'Saved · make a new one' : 'Not made yet · your way back in'}
                  due={kept === 'no'}
                  href="/recovery"
                />
              )}
              {/* Whether or not the switch is on: somebody may do them early. */}
              {typeof checks === 'object' &&
                (checks.complete ? (
                  <Setting icon="check" tone="#4ade80" title="Number and email" state="Checked · nobody you meet sees them" done />
                ) : (
                  <Setting
                    icon="flag"
                    tone="#4ade80"
                    title="Number and email"
                    state={checks.adult || checks.phoneEnd || checks.email ? 'Part done' : 'Not done yet'}
                    due
                    href="/verify?next=/account"
                  />
                ))}
            </div>
          </section>
        )}

        <section className="card profile-card rise rise-3">
          <div className="section-head">
            <h2 className="section-title">Xorics</h2>
          </div>
          <div className="settings">
            {/* The front page - since 19 September it is `/` for everybody, so
                this is one more way to it, not the only one. */}
            <Setting icon="home" tone="var(--on-ink-read)" title="About Xorics" href="/" />
            <Setting icon="eye" tone="var(--on-ink-read)" title="What we keep" state="Privacy, in plain words" href="/privacy" />
            <Setting
              icon="leave"
              tone="var(--on-ink-read)"
              title="Sign out"
              onClick={() => {
                void signOut().then(() => router.push('/'));
              }}
            />
          </div>
        </section>

        <section className="profile-erase rise rise-4" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          {!leaving ? (
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="font-semibold" style={{ color: 'var(--on-ink)' }}>
                  Delete your account
                </p>
                <p className="text-[14px]" style={{ color: 'var(--on-ink-faint)' }}>
                  Everything tied to it goes with it.
                </p>
              </div>
              <button type="button" onClick={() => setLeaving(true)} className="pill-btn self-start md:self-auto">
                <Icon name="trash" size={16} />
                Delete my account
              </button>
            </div>
          ) : (
            <div className="settle">
              <p className="font-semibold" style={{ color: 'var(--on-ink)' }}>
                Delete your account?
              </p>
              <p className="mt-1 text-[15px] leading-relaxed" style={{ color: 'var(--on-ink-label)' }}>
                Everything tied to it goes: your record, doubts, rooms, conversations, kept threads and write-ups. It
                can&rsquo;t be undone.
              </p>
              <label htmlFor="confirm-name" className="mt-5 block text-[14px] font-semibold" style={{ color: 'var(--on-ink-read)' }}>
                Type your username to confirm
              </label>
              <input
                id="confirm-name"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className="field mt-2 w-full max-w-[32ch]"
              />
              {said && (
                <p className="settle mt-3 text-[14px] font-semibold" style={{ color: 'var(--accent-lit)' }}>
                  {said}
                </p>
              )}
              <div className="actions mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setLeaving(false);
                    setTyped('');
                    setSaid(null);
                  }}
                  className="btn btn-secondary"
                >
                  Keep my account
                </button>
                <button
                  type="button"
                  onClick={() => void leave()}
                  disabled={busy || typed.trim().toLowerCase() !== username.toLowerCase()}
                  className="btn btn-primary"
                >
                  {busy ? 'Deleting' : 'Delete it for good'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
