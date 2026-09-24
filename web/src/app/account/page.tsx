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
import { Panel } from '@/components/ui';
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

  // Grouped 24 September the way every settings screen people know is: your
  // way back in, the product, and leaving - each group one panel of rows.
  return (
    <main className="flex min-h-screen shrink-0 flex-col pb-12">
      <header className="page-head">
        <Link href="/record" className="btn-quiet">
          <Icon name="back" size={18} />
          YOU
        </Link>
      </header>

      <div className="stagger flex items-center gap-5 px-5 pt-6 md:px-16 md:pt-8">
        <span className="avatar is-large" aria-hidden>
          {initials(username)}
        </span>
        <div className="min-w-0">
          <p className="eyebrow">ACCOUNT</p>
          <h1 className="screen-title break-all" style={{ marginTop: 4 }}>
            {username}
          </h1>
        </div>
      </div>

      <div className="mt-10 flex max-w-[72ch] flex-col gap-5 px-5 md:px-16">
        {/* Only once the database has answered - a row that appears and then
            vanishes when it turns out recovery is not switched on is worse than
            a row that waits. */}
        {(kept === 'yes' || kept === 'no' || typeof checks === 'object') && (
          <Panel title="SIGNING IN SAFELY">
            <div className="rows">
              {(kept === 'yes' || kept === 'no') && (
                <Link href="/recovery" className="row-link">
                  <span className="min-w-0">
                    <span className="t-read block" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                      Recovery code
                    </span>
                    <span
                      className="t-label block"
                      style={{ color: kept === 'no' ? 'var(--accent)' : 'var(--on-ink-faint)' }}
                    >
                      {kept === 'yes' ? 'SAVED · MAKE A NEW ONE' : 'NOT MADE YET · YOUR WAY BACK IN'}
                    </span>
                  </span>
                  <Icon name="arrow" size={18} className="shrink-0" />
                </Link>
              )}
              {/* Whether or not the switch is on: somebody may do them early. */}
              {typeof checks === 'object' &&
                (checks.complete ? (
                  <div className="flex items-center justify-between gap-4 px-5 py-4">
                    <span className="min-w-0">
                      <span className="t-read block" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                        Number and email
                      </span>
                      <span className="t-label block" style={{ color: 'var(--on-ink-faint)' }}>
                        CHECKED · NOBODY YOU MEET SEES THEM
                      </span>
                    </span>
                    <span style={{ color: 'var(--accent)' }}>
                      <Icon name="check" size={18} />
                    </span>
                  </div>
                ) : (
                  <Link href="/verify?next=/account" className="row-link">
                    <span className="min-w-0">
                      <span className="t-read block" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                        Number and email
                      </span>
                      <span className="t-label block" style={{ color: 'var(--accent)' }}>
                        {checks.adult || checks.phoneEnd || checks.email ? 'PART DONE' : 'NOT DONE YET'}
                      </span>
                    </span>
                    <Icon name="arrow" size={18} className="shrink-0" />
                  </Link>
                ))}
            </div>
          </Panel>
        )}

        <Panel title="XORICS">
          <div className="rows">
            {/* The front page - since 19 September it is `/` for everybody, so
                this is one more way to it, not the only one. */}
            <Link href="/" className="row-link">
              <span className="t-read" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                About Xorics
              </span>
              <Icon name="arrow" size={18} className="shrink-0" />
            </Link>
            <Link href="/privacy" className="row-link">
              <span className="t-read" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                What we keep
              </span>
              <Icon name="arrow" size={18} className="shrink-0" />
            </Link>
            <button
              type="button"
              onClick={() => {
                void signOut().then(() => router.push('/'));
              }}
              className="row-link w-full text-left"
            >
              <span className="t-read" style={{ color: 'var(--on-ink)', fontWeight: 600 }}>
                Sign out
              </span>
              <Icon name="leave" size={18} className="shrink-0" />
            </button>
          </div>
        </Panel>

        <Panel title={<span style={{ color: 'var(--accent)' }}>LEAVING</span>}>
          {!leaving ? (
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <span className="t-read" style={{ color: 'var(--on-ink-label)' }}>
                Delete your account and everything tied to it.
              </span>
              <button type="button" onClick={() => setLeaving(true)} className="btn-quiet shrink-0">
                <Icon name="trash" size={16} />
                DELETE MY ACCOUNT
              </button>
            </div>
          ) : (
            <div className="settle panel-body">
              <p className="t-read" style={{ color: 'var(--on-ink)' }}>
                Everything tied to it goes: your record, doubts, rooms, kept threads and write-ups. It
                can&rsquo;t be undone.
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
                className="field mt-1.5 w-full max-w-[32ch]"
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
                  {busy ? 'Deleting' : 'Delete it for good'}
                </button>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </main>
  );
}
