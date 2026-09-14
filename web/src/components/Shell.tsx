'use client';

/**
 * The frame every screen sits in, and the answer to "you have to go back to the
 * home page to get anywhere".
 *
 * WHAT WAS THERE BEFORE. No navigation at all. Each screen carried one link - a
 * 15px "HONEST ROOM" with a 20px-tall target - and everything went through the
 * home page, whose ways in started 812px down a 900px screen. So Rooms to
 * Write-ups was three presses and a scroll, on a product whose audience is on
 * phones. His rule, 10 September: every feature one press away, the way Reddit,
 * Instagram, WhatsApp and Uber do it.
 *
 * FIVE PLACES, AND THE MICROPHONE IN THE MIDDLE. He picked it: Home, Rooms,
 * Speak, Write-ups, You. Along the bottom on a phone, down the left on a laptop,
 * same five in the same order with the same icons, so learning one is learning
 * both.
 *
 * IT LIVES IN THE ROOT LAYOUT AND IS NEVER TORN DOWN. Moving between tabs swaps
 * what is beside it and nothing else, which is most of why it feels immediate.
 *
 * THREE KINDS OF SCREEN:
 *  - A tab (`/`, `/lobby`, `/experiences`, `/record`) gets the bar.
 *  - A flow (`/speak`, `/understood`, `/write-up`, `/debrief`, `/assessment`,
 *    `/return`) is something you are in the middle of. On a phone the bar goes
 *    and a close takes its place - Instagram's compose, WhatsApp's chat - because
 *    a pinned action bar and a tab bar stacked on a 844px screen leave nothing
 *    to talk into. On a laptop there is room for both, so the rail stays.
 *  - A room gets nothing. It is a call; the call is the whole screen.
 */

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, ViewTransition } from 'react';
import { Icon, type IconName } from './Icons';
import { Lockup, Mark } from './Mark';
import { useWaiting } from './Waiting';
import { usePeople } from './People';
import { lastTab, noteTab, useClaims } from '@/lib/chrome';
import { useUser } from '@/lib/use-user';

type Tab = {
  href: '/' | '/lobby' | '/speak' | '/experiences' | '/record';
  label: string;
  icon: IconName;
  /** Which paths light this tab up. A write-up in progress is under Write-ups. */
  owns: (path: string) => boolean;
  speak?: boolean;
};

const TABS: Tab[] = [
  { href: '/', label: 'Home', icon: 'home', owns: (p) => p === '/' },
  { href: '/lobby', label: 'Rooms', icon: 'rooms', owns: (p) => p.startsWith('/lobby') },
  {
    href: '/speak',
    label: 'Speak',
    icon: 'mic',
    owns: (p) => p === '/speak' || p === '/understood',
    speak: true,
  },
  {
    href: '/experiences',
    label: 'Write-ups',
    icon: 'writeups',
    owns: (p) => p.startsWith('/experiences') || p.startsWith('/write-up'),
  },
  {
    href: '/record',
    label: 'You',
    icon: 'you',
    owns: (p) =>
      p === '/record' ||
      p === '/assessment' ||
      p === '/return' ||
      p === '/hello' ||
      p.startsWith('/people/'),
  },
];

type Place = 'tab' | 'flow' | 'bare';

function placeOf(path: string): Place {
  // /stats is his own page with its own login, not part of the product.
  if (path.startsWith('/room/') || path === '/stats') return 'bare';
  if (path === '/' || path === '/lobby' || path === '/record' || path.startsWith('/experiences')) {
    return 'tab';
  }
  return 'flow';
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? '/';
  const { user, loading } = useUser();
  const claims = useClaims();
  const place = placeOf(path);
  // Your room is up and you are in the lobby, from any tab. See Waiting.tsx.
  const waiting = useWaiting().mode === 'waiting';
  const people = usePeople();
  // Somebody you kept wrote to you. The same dot, on You. See People.tsx.
  const written = people.unread.size > 0;
  const dots = { waiting, written };
  // YOUR LAST ROOM, ON EVERY TAB. His rule, 13 September: somebody who owes an
  // answer is reminded continuously - no answer, no next room - and it is never
  // more than a reminder: nothing about it outlives the answer. Home and Rooms
  // already lead with it, in these same words; this covers the other two, so
  // there is no tab where it is out of sight.
  const remind = Boolean(people.owed) && place === 'tab' && path !== '/' && path !== '/lobby';

  useEffect(() => {
    if (place === 'tab') noteTab(path);
  }, [place, path]);

  // The landing page is a pitch, not an app, and while we do not know yet who
  // is here `/` renders nothing either - so the frame arrives with the screen.
  if (path === '/' && (loading || !user)) {
    return <div className="shell">{children}</div>;
  }

  if (place === 'bare') {
    return <div className="shell">{children}</div>;
  }

  // Signed out somewhere other than the front door - a write-up somebody was
  // sent a link to. Nothing to navigate between yet, so the way in and the name.
  if (!loading && !user) {
    return (
      <div className="shell" data-top="on">
        <GuestTop />
        <div className="shell-main">
          <Arrive>{children}</Arrive>
        </div>
      </div>
    );
  }

  const paper = claims.paper || path === '/understood';
  const bar = place === 'tab' && !claims.focus;
  const top = place === 'flow' && !claims.focus;

  return (
    <div
      className="shell"
      data-rail="on"
      data-bar={bar ? 'on' : 'off'}
      data-top={top ? 'on' : 'off'}
      data-ground={paper ? 'paper' : 'ink'}
    >
      <Rail path={path} dots={dots} />
      <div className="shell-main">
        {top && <FlowTop />}
        {remind && (
          <Link
            href="/debrief"
            className="settle t-label block px-5 py-3.5 md:px-16"
            style={{ color: 'var(--accent)', borderBottom: '1px solid var(--ink-rule)' }}
          >
            YOUR LAST ROOM — SAY HOW IT WENT BEFORE THE NEXT ONE
          </Link>
        )}
        <Arrive>{children}</Arrive>
      </div>
      {bar && <TabBar path={path} dots={dots} />}
    </div>
  );
}

/**
 * Moving between places, 14 September ("a few quality and suitable
 * animations"). A navigation is a transition, so the screen inside this
 * settles in (`.arrive` in globals.css) while the frame around it - rail, tab
 * bar - stays exactly where it is. Nothing else triggers it: an ordinary state
 * change is not a transition, and `default="none"` keeps it still for anything
 * that is not an update to what this holds.
 */
function Arrive({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition update="arrive" default="none">
      {children}
    </ViewTransition>
  );
}

type Dots = { waiting: boolean; written: boolean };

/* ---- a laptop: down the left ----------------------------------------------- */

function Rail({ path, dots }: { path: string; dots: Dots }) {
  return (
    <nav aria-label="Main" className="rail">
      {/* The name, not initials. "HR" read as nothing in particular - and in a
          product about interviews it reads as the HR round. Xorics since 13 Sep. */}
      <Link href="/" className="rail-mark" aria-label="Xorics, home">
        <Mark size={30} motion="meet" />
        <span>Xorics</span>
      </Link>
      <div className="flex flex-col gap-1">
        {TABS.slice(0, 4).map((tab) => (
          <TabLink key={tab.href} tab={tab} path={path} dots={dots} />
        ))}
      </div>
      <div className="mt-auto">
        <TabLink tab={TABS[4]} path={path} dots={dots} />
      </div>
    </nav>
  );
}

/* ---- a phone: along the bottom ------------------------------------------- */

function TabBar({ path, dots }: { path: string; dots: Dots }) {
  return (
    <nav aria-label="Main" className="tabbar">
      {TABS.map((tab) => (
        <TabLink key={tab.href} tab={tab} path={path} dots={dots} />
      ))}
    </nav>
  );
}

function TabLink({ tab, path, dots }: { tab: Tab; path: string; dots: Dots }) {
  const active = tab.owns(path);
  const live =
    (dots.waiting && tab.href === '/lobby') || (dots.written && tab.href === '/record');
  const why = tab.href === '/lobby' ? 'your room is up' : 'somebody you kept wrote to you';
  return (
    <Link
      href={tab.href}
      className="tab"
      aria-current={active ? 'page' : undefined}
      aria-label={live ? `${tab.label} - ${why}` : undefined}
    >
      {live && <span className="tab-dot breathe" aria-hidden />}
      {tab.speak ? (
        <span className="tab-speak">
          <Icon name="mic" size={21} />
        </span>
      ) : (
        <Icon name={tab.icon} size={24} />
      )}
      <span className="tab-label">{tab.label}</span>
    </Link>
  );
}

/* ---- a flow, on a phone: the way out ------------------------------------- */

function FlowTop() {
  const router = useRouter();
  return (
    <div className="flow-top">
      <button
        type="button"
        className="flow-close"
        aria-label="Close"
        onClick={() => router.push(lastTab())}
      >
        <Icon name="close" size={22} />
      </button>
    </div>
  );
}

/* ---- signed out --------------------------------------------------------- */

function GuestTop() {
  return (
    <header className="guest-top">
      <Link href="/" className="t-label" style={{ color: 'var(--on-ink)' }} aria-label="Xorics, home">
        <Lockup size={18} caps />
      </Link>
      <Link href="/#get-in" className="btn-quiet" style={{ color: 'var(--accent)' }}>
        SIGN IN
      </Link>
    </header>
  );
}
