/**
 * What we keep, what we send, and what we cannot see - in plain words.
 *
 * WRITTEN FROM THE CODE, NOT FROM A TEMPLATE, 14 September 2026, the day before
 * going public. Every line is something the build actually does; where it
 * changes, this page changes with it or it becomes the one lie on the site.
 * The places to check: `lib/gate.ts` (what counts), `supabase/*.sql` (what is
 * kept), `lib/listen.ts` (where audio goes), `lib/reader.ts` (what is sent to
 * a model), `components/Visits.tsx` (what page visits carry).
 *
 * No vendor is named, which is his standing rule for the whole product; each
 * one is described by what it does instead.
 *
 * A flow: the close on a phone, the rail on a laptop, the name strip signed out.
 */

import Link from 'next/link';

export const metadata = {
  title: 'Privacy — Xorics',
  description: 'What Xorics keeps, what it sends to be read, and what it cannot see.',
};

export default function PrivacyPage() {
  return (
    <main className="flex min-h-screen shrink-0 flex-col">
      <header className="page-head">
        <p className="t-label">PRIVACY</p>
        <p className="t-label md:text-right" style={{ color: 'var(--on-ink-faint)' }}>
          14 SEPTEMBER 2026
        </p>
      </header>

      <div className="px-5 pt-8 md:px-16 md:pt-12">
        <h1 className="t-display max-w-[18ch]">What we keep, and what we can&rsquo;t see.</h1>
      </div>

      <div className="mt-12 flex max-w-[76ch] flex-col gap-3 px-5 pb-16 md:px-16">
        <Part title="An account is a username and a password">
          No real name, no college, no phone number, no photo. The password is checked and stored
          by our database host, hashed &mdash; we never see it. Accounts made before 14 September
          2026 could add an email for recovery; it stays with the account and is never used to
          write to you. We don&rsquo;t ask for one any more.
        </Part>

        <Part title="A recovery code, if you make one">
          Only a one-way fingerprint of it is kept, so nobody here can read it back. It works once.
          Using it signs every other device out.
        </Part>

        <Part title="When you speak">
          Your browser turns speech into text &mdash; with its own built-in engine, or with a
          speech-to-text service it connects to directly. Audio doesn&rsquo;t pass through our
          servers and we don&rsquo;t keep it.
        </Part>

        <Part title="What gets read, and by what">
          The text of what you say on Speak, after a room, when you introduce yourself, and in a
          write-up is sent to an AI model to be read: what you are asking, the lines on your
          record, the shape of an interview. Your username is not sent with it. After a room, the
          lines already on your record go too, as text, so the same thing comes back in the same
          words. Some AI services have free plans whose terms let the provider use what is sent to
          improve their models; while we use a free plan, that applies.
        </Part>

        <Part title="What we keep">
          <ul className="mt-1 flex flex-col gap-1.5">
            <li>Your doubt, until you close it, sit with somebody, or take it down.</li>
            <li>
              Your record: what you said and what we noticed, each line with where it came from. It
              lives on this device and, signed in, in our database. Any line can be corrected or
              deleted, and all of it at once, on You.
            </li>
            <li>
              Rooms: who you sat with, when, for how long, and your answers afterwards. Never what
              was said in them.
            </li>
            <li>People you kept: the messages between the two of you, until either lets the other go.</li>
            <li>Write-ups, which are public &mdash; without your username or your college.</li>
            <li>Reports and blocks you make.</li>
            <li>
              Numbers about how you get on with kinds of problems, and how people you sat with
              answered afterwards. Used only to decide who to pair you with; never shown to anybody,
              you included.
            </li>
            <li>How much reading you used today, for the daily limit.</li>
            <li>Page visits, counted without room codes, people, or anything you typed.</li>
          </ul>
        </Part>

        <Part title="Rooms are between the two of you">
          Voice, screen and notes go from one browser to the other, encrypted. When two networks
          won&rsquo;t connect directly, a relay service passes the call along still sealed &mdash;
          it can&rsquo;t open it either. Nothing is recorded, and we can&rsquo;t hear it &mdash;
          which is also why we can&rsquo;t police it. Block and report are how you tell us.
        </Part>

        <Part title="Who sees what">
          The person you sit with sees your doubt and whatever you choose to say &mdash; never your
          username, your record, or your college. Write-ups are open to anyone. Your record is yours
          alone.
        </Part>

        <Part title="Leaving">
          Delete my account, on You, removes the account and everything tied to it: record, doubts,
          rooms, kept threads, write-ups, reports you made. It can&rsquo;t be undone.
        </Part>

        <div className="mt-6 flex flex-wrap gap-x-6">
          <Link href="/" className="btn-quiet">
            HOME
          </Link>
          <Link href="/experiences" className="btn-quiet">
            WRITE-UPS
          </Link>
        </div>
      </div>
    </main>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-6 md:p-7">
      <h2 className="t-lede" style={{ fontWeight: 600 }}>
        {title}
      </h2>
      <div className="t-read mt-2">{children}</div>
    </section>
  );
}
