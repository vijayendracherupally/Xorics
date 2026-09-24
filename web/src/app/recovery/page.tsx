'use client';

/**
 * A way back in: making and keeping a recovery code.
 *
 * Why a code and not an email is in `lib/code.ts`. The shape here is the one
 * every password manager and two-step login uses for backup codes, because
 * people already know it: made on a press (never on load - it is only worth
 * making when somebody is ready to save it), shown once, copied, confirmed.
 * Only after "I've saved it" does the database keep it, as a hash - so a code
 * somebody walked away from without saving is not the one that counts.
 *
 * A flow, so a phone gets the close top left and a laptop keeps the rail.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { makeCode } from '@/lib/code';
import { keepCode } from '@/lib/recovery';
import { useUser } from '@/lib/use-user';

type Step = 'start' | 'shown' | 'keeping' | 'kept' | 'absent' | 'failed';

export default function RecoveryPage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>('start');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  if (loading || !user) return <main className="min-h-screen" />;

  const make = () => {
    setCode(makeCode());
    setCopied(false);
    setStep('shown');
  };

  const keep = async () => {
    setStep('keeping');
    setStep(await keepCode(code));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // No clipboard here. It is on screen to write down, which always works.
    }
  };

  if (step === 'kept') {
    return (
      <main className="flex min-h-screen shrink-0 flex-col">
        <header className="page-head">
          <p className="eyebrow">A WAY BACK IN</p>
        </header>
        <div className="flex-1 px-5 pt-8 md:px-16 md:pt-12">
          <h1 className="settle screen-title">Kept.</h1>
          <p className="t-read mt-6 max-w-[48ch]">
            Only a one-way fingerprint of it is stored, so nobody here can read it back. Making a new
            one replaces it.
          </p>
        </div>
        <div className="action-bar">
          <Link href="/record" className="btn btn-primary">
            Back to You
          </Link>
        </div>
      </main>
    );
  }

  if (step === 'start') {
    return (
      <main className="flex min-h-screen shrink-0 flex-col">
        <header className="page-head">
          <p className="eyebrow">A WAY BACK IN</p>
        </header>
        <div className="flex-1 px-5 pt-8 md:px-16 md:pt-12">
          <h1 className="screen-title max-w-[14ch]">Keep a way back in.</h1>
          <p className="t-read mt-6 max-w-[48ch]">
            A forgotten password can only be reset with this code &mdash; it is the one thing that
            proves the account is yours. It is shown once.
          </p>
        </div>
        <div className="action-bar">
          <button type="button" onClick={make} className="btn btn-primary">
            Make my code
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="eyebrow" style={{ color: 'var(--accent)' }}>
          YOUR RECOVERY CODE &mdash; SHOWN ONCE
        </p>
      </header>

      <div className="flex-1 px-5 pt-8 md:px-16 md:pt-12">
        <div className="settle card is-yours max-w-[640px] p-6 md:p-8">
          <p
            className="select-all break-all"
            style={{
              fontFamily: 'var(--font-jetbrains), ui-monospace, Consolas, monospace',
              fontSize: 'clamp(22px, 5.4vw, 40px)',
              fontWeight: 500,
              letterSpacing: '0.08em',
              lineHeight: 1.3,
            }}
          >
            {code}
          </p>
          <button type="button" onClick={() => void copy()} className="btn-quiet mt-3">
            {copied ? 'COPIED' : 'COPY IT'}
          </button>
        </div>

        <p className="t-label mt-6 max-w-[60ch]" style={{ color: 'var(--on-ink-faint)' }}>
          SAVE IT IN A NOTES APP, A PASSWORD MANAGER, OR ON PAPER &mdash; SOMEWHERE ONLY YOU CAN SEE.
        </p>

        {step === 'failed' && (
          <p className="settle t-label mt-4" style={{ color: 'var(--accent)' }}>
            THAT DIDN&rsquo;T SAVE &mdash; TRY AGAIN.
          </p>
        )}
        {step === 'absent' && (
          <p className="settle t-label mt-4" style={{ color: 'var(--accent)' }}>
            RECOVERY ISN&rsquo;T SWITCHED ON YET &mdash; THIS CODE WAS NOT KEPT.
          </p>
        )}
      </div>

      <div className="action-bar">
        <button type="button" onClick={make} className="btn btn-secondary" disabled={step === 'keeping'}>
          Make a different one
        </button>
        <button
          type="button"
          onClick={() => void keep()}
          className="btn btn-primary"
          disabled={step === 'keeping' || step === 'absent'}
        >
          {step === 'keeping' ? 'Keeping it…' : 'I’ve saved it'}
        </button>
      </div>
    </main>
  );
}
