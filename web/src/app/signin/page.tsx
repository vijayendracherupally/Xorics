'use client';

/**
 * Sign up and log in - their own page (23 October, evening).
 *
 * His words: "ironically our platform is so dumb that we included signup and
 * login page in our home page, there is nothing bigger dumb than this
 * feature." The form sat at the foot of the front page, so "Get started" and
 * SIGN IN scrolled a stranger to the bottom of a pitch, every screen that
 * needed a signed-in person sent them there too (`/#get-in`), and nothing came
 * back to where they had been. Now every one of those goes here: `?mode=login`
 * opens on Log in, `?next=` is where they go once in (a room they were let
 * into, say) - Home otherwise. Somebody already signed in goes straight on.
 */

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Aurora } from '@/components/Aurora';
import { AuthForm } from '@/components/AuthForm';
import { useUser } from '@/lib/use-user';

export default function SignInPage() {
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <SignIn />
    </Suspense>
  );
}

function SignIn() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useUser();
  const mode = params.get('mode') === 'login' ? 'login' : 'signup';
  const next = params.get('next') ?? undefined;

  useEffect(() => {
    if (user) router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/home');
  }, [user, next, router]);

  return (
    <main className="signin">
      <Aurora />
      <div className="rise w-full">
        <AuthForm key={mode} initial={mode} next={next} page />
      </div>
    </main>
  );
}
