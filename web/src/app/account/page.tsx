'use client';

/**
 * Your account: who you are signed in as, a way back in, what we keep, signing
 * out, and a way out.
 *
 * WHY IT IS A PAGE OF ITS OWN. On the night of 14 September all of this was put
 * under the record on You, and he said You "became congested" - measured, it
 * was 1,310px on a laptop and 1,843px on a phone for an account with nothing on
 * its record: the record, its paper band, its own delete bar, then an account
 * section and another delete. Every product he named keeps the profile and the
 * settings apart - a profile, and a way into the settings from it - so this is
 * that, one press from the top of You.
 *
 * A flow: the close on a phone, the rail on a laptop, and You stays lit.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut } from '@/lib/auth';
import { deleteMyAccount, useRecoveryKept } from '@/lib/recovery';
import { useUser } from '@/lib/use-user';
import { useChecks } from '@/lib/checks';
import { Icon } from '@/components/Icons';

export default function AccountPage() {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <main className="min-h-screen" />;
  return <Account userId={user.id} username={user.username} />;
}

function Account({ userId, username }: { userId: string; username: string }) {
  const router = useRouter();
  const kept = useRecoveryKept(userId);
  const checks = useChecks(userId);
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
        ? 'THAT ISN’T YOUR USERNAME.'
        : result === 'absent'
          ? 'DELETING ISN’T SWITCHED ON YET.'
          : result === 'signed-out'
            ? 'SIGN IN AGAIN FIRST.'
            : 'THAT DIDN’T GO THROUGH — TRY AGAIN.',
    );
  };

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <Link href="/record" className="btn-quiet">
          <Icon name="back" size={18} />
          YOU
        </Link>
      </header>

      <div className="px-5 pt-6 md:px-16 md:pt-10">
        <p className="t-label" style={{ color: 'var(--on-ink-faint)' }}>
          SIGNED IN AS
        </p>
        <h1 className="t-head mt-1 break-all" style={{ fontWeight: 700 }}>
          {username}
        </h1>
      </div>

      <div className="mt-10 px-5 md:px-16">
        <div className="cards max-w-[64ch]">
          {/* Only once the database has answered - a card that appears and then
              vanishes when it turns out recovery is not switched on is worse
              than a card that waits. */}
          {(kept === 'yes' || kept === 'no') && (
            <div className="card flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
              <div className="min-w-0">
                <p className="t-lede" style={{ fontWeight: 600 }}>
                  Recovery code
                </p>
                <p
                  className="t-label mt-0.5"
                  style={{ color: kept === 'no' ? 'var(--accent)' : 'var(--on-ink-label)' }}
                >
                  {kept === 'yes' ? 'SAVED' : kept === 'no' ? 'NOT MADE YET' : ' '}
                </p>
              </div>
              <Link href="/recovery" className="btn btn-secondary shrink-0">
                {kept === 'yes' ? 'Make a new one' : 'Make a code'}
              </Link>
            </div>
          )}

          {/* Whether or not the switch is on: somebody may do them early. */}
          {typeof checks === 'object' && (
            <div className="card flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
              <div className="min-w-0">
                <p className="t-lede" style={{ fontWeight: 600 }}>
                  Number and email
                </p>
                <p
                  className="t-label mt-0.5"
                  style={{ color: checks.complete ? 'var(--on-ink-label)' : 'var(--accent)' }}
                >
                  {checks.complete
                    ? 'CHECKED — NOBODY YOU MEET SEES THEM'
                    : checks.adult || checks.phoneEnd || checks.email
                      ? 'PART DONE'
                      : 'NOT DONE YET'}
                </p>
              </div>
              {!checks.complete && (
                <Link href="/verify?next=/account" className="btn btn-secondary shrink-0">
                  Do the checks
                </Link>
              )}
            </div>
          )}

          {/* The landing, which signed-in people could never reach again
              (his report, 19 September). About sits in settings in every
              product he named. */}
          <Link href="/about" className="card flex items-center justify-between gap-4 p-5 md:p-6">
            <span className="t-lede" style={{ fontWeight: 600 }}>
              About Xorics
            </span>
            <Icon name="arrow" size={18} />
          </Link>

          <Link href="/privacy" className="card flex items-center justify-between gap-4 p-5 md:p-6">
            <span className="t-lede" style={{ fontWeight: 600 }}>
              What we keep
            </span>
            <Icon name="arrow" size={18} />
          </Link>

          <button
            type="button"
            onClick={() => {
              void signOut().then(() => router.push('/'));
            }}
            className="card flex items-center justify-between gap-4 p-5 md:p-6"
          >
            <span className="t-lede" style={{ fontWeight: 600 }}>
              Sign out
            </span>
            <Icon name="leave" size={18} />
          </button>
        </div>
      </div>

      <div className="mt-12 flex-1 px-5 pb-12 md:px-16">
        <div className="max-w-[64ch]">
          {!leaving ? (
            <button type="button" onClick={() => setLeaving(true)} className="btn-quiet">
              DELETE MY ACCOUNT
            </button>
          ) : (
            <div className="settle card p-5 md:p-6">
              <p className="t-read" style={{ color: 'var(--on-ink)' }}>
                Everything tied to it goes: your record, doubts, rooms, kept threads and write-ups.
                It can&rsquo;t be undone.
              </p>
              <label htmlFor="confirm-name" className="t-label mt-5 block">
                TYPE YOUR USERNAME TO CONFIRM
              </label>
              <input
                id="confirm-name"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className="mt-1 w-full max-w-[28ch] bg-transparent"
                style={{
                  borderBottom: '1px solid var(--ink-edge)',
                  fontSize: 'var(--fs-read)',
                  paddingBottom: 4,
                  color: 'var(--on-ink)',
                }}
              />
              {said && (
                <p className="settle t-label mt-3" style={{ color: 'var(--accent)' }}>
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
                  {busy ? 'Deleting…' : 'Delete it for good'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
