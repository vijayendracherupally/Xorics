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
 * Speak, Write-ups, You - since 24 Oct Home, Rooms, Talk, Chats, You (each
 * place has ONE way in from the frame, and no screen repeats a tab's button).
 * Along the bottom on a phone, down the left on a laptop,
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
import { useCallback, useEffect, useSyncExternalStore, ViewTransition } from 'react';
import { Icon, type IconName } from './Icons';
import { Mark } from './Mark';
import { useWaiting } from './Waiting';
import { usePeople } from './People';
import { FollowUp } from './FollowUp';
import { lastTab, noteTab, useClaims } from '@/lib/chrome';
import { initials } from '@/lib/initials';
import { useUser } from '@/lib/use-user';
import { TALK_AGAIN } from '@/lib/talk-entry';

type Tab = {
  href: '/home' | '/lobby' | '/talk' | '/talks' | '/record';
  label: string;
  icon: IconName;
  /** Which paths light this tab up. A write-up in progress is under Write-ups. */
  owns: (path: string) => boolean;
  speak?: boolean;
};

const TABS: Tab[] = [
  // A doubt still open lives on Home, so its screens light Home.
  { href: '/home', label: 'Home', icon: 'home', owns: (p) => p === '/home' || p === '/doubt' || p === '/answer' },
  // Saying a doubt for a person is the way into Rooms, so its screens light
  // Rooms. So do write-ups since 24 Oct: people's own accounts of a round,
  // read when you want a person's view - opened from the top of Rooms.
  {
    href: '/lobby',
    label: 'Rooms',
    icon: 'rooms',
    owns: (p) =>
      p.startsWith('/lobby') ||
      p === '/speak' ||
      p === '/understood' ||
      p.startsWith('/experiences') ||
      p.startsWith('/write-up'),
  },
  // THE CENTRE IS XORICS (23 October). His words: the voice "should be
  // accessible at any way", and highlighted - and the agreed order since 22
  // Oct is the voice first, people second. One press from every screen and it
  // is talking: no start screen.
  {
    href: '/talk',
    label: 'Talk',
    icon: 'mic',
    owns: (p) => p === '/talk',
    speak: true,
  },
  // CHATS, 24 October, his pick. Conversations were in four places (Home
  // twice, You, Account) and in none of the navigation - the Talk tab "owned"
  // them but could never open them, because pressing Talk starts talking. His
  // words: "I can't really see anything for conversations tab. We just have to
  // scroll." The daily things get the tabs; write-ups moved under Rooms.
  {
    href: '/talks',
    label: 'Chats',
    icon: 'chats',
    owns: (p) => p.startsWith('/talks'),
  },
  {
    href: '/record',
    label: 'You',
    icon: 'you',
    owns: (p) =>
      p === '/record' ||
      p === '/account' ||
      p === '/recovery' ||
      p === '/verify' ||
      p === '/assessment' ||
      p === '/return' ||
      p === '/hello' ||
      p.startsWith('/people/'),
  },
];

type Place = 'tab' | 'flow' | 'bare';

/* ---- the sidebar, folded or open ---------------------------------------- */

/**
 * Whether the laptop sidebar is open or folded to icons. His call on the night
 * of 14 September - the sidebar "seems to occupy too much space" - so it can be
 * folded, the way ChatGPT's and YouTube's can, and it stays how he left it on
 * this device. A per-device convenience, so localStorage is the right home;
 * the server and the first paint say open. Only matters from 1280px; below
 * that the rail is icons whatever this says (globals.css).
 */
type RailSize = 'wide' | 'compact';
const RAIL_KEY = 'honest-room.rail';
const railListeners = new Set<() => void>();

function readRail(): RailSize {
  try {
    return window.localStorage.getItem(RAIL_KEY) === 'compact' ? 'compact' : 'wide';
  } catch {
    return 'wide';
  }
}

function onRail(fire: () => void) {
  railListeners.add(fire);
  window.addEventListener('storage', fire);
  return () => {
    railListeners.delete(fire);
    window.removeEventListener('storage', fire);
  };
}

function useRailSize(): [RailSize, () => void] {
  const size = useSyncExternalStore(onRail, readRail, () => 'wide' as const);
  const toggle = useCallback(() => {
    try {
      window.localStorage.setItem(RAIL_KEY, readRail() === 'wide' ? 'compact' : 'wide');
    } catch {
      // Blocked storage: it folds for this page and forgets, which is harmless.
    }
    railListeners.forEach((fire) => fire());
  }, []);
  return [size, toggle];
}

function placeOf(path: string): Place {
  // /stats is his own page with its own login, not part of the product.
  if (path.startsWith('/room/') || path === '/stats') return 'bare';
  if (
    path === '/home' ||
    path === '/lobby' ||
    path === '/record' ||
    path === '/talks' ||
    path.startsWith('/experiences')
  ) {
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
  const [railSize, toggleRail] = useRailSize();
  // Somebody you kept wrote to you. The same dot, on You. See People.tsx.
  const written = people.unread.size > 0;
  const dots = { waiting, written };
  // YOUR LAST ROOM, ON EVERY TAB. His rule, 13 September: somebody who owes an
  // answer is reminded continuously - no answer, no next room - and it is never
  // more than a reminder: nothing about it outlives the answer. Home and Rooms
  // already lead with it, in these same words; this covers the other two, so
  // there is no tab where it is out of sight.
  const remind = Boolean(people.owed) && place === 'tab' && path !== '/home' && path !== '/lobby';

  useEffect(() => {
    if (place === 'tab') noteTab(path);
  }, [place, path]);

  // The front page is a pitch, not an app, for everybody (19 September: `/`
  // is the front page signed in too, and Home lives at `/home`).
  if (path === '/') {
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

  // The system speaking: the read-back, and what happens to a doubt a room did
  // not solve (18 September).
  const paper = claims.paper || path === '/understood' || path === '/doubt' || path === '/answer';
  const bar = place === 'tab' && !claims.focus;
  const top = place === 'flow' && !claims.focus;

  return (
    <div
      className="shell"
      data-rail="on"
      data-rail-size={railSize}
      data-bar={bar ? 'on' : 'off'}
      data-top={top ? 'on' : 'off'}
      data-apptop={bar ? 'on' : 'off'}
      data-ground={paper ? 'paper' : 'ink'}
    >
      <Rail
        path={path}
        dots={dots}
        username={user?.username ?? null}
        size={railSize}
        onToggle={toggleRail}
      />
      <div className="shell-main">
        {bar && <AppTop path={path} />}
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
      {bar && <TabBar path={path} dots={dots} username={user?.username ?? null} />}
      {user && <FollowUp userId={user.id} />}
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

function Rail({
  path,
  dots,
  username,
  size,
  onToggle,
}: {
  path: string;
  dots: Dots;
  username: string | null;
  size: RailSize;
  onToggle: () => void;
}) {
  return (
    <nav
      aria-label="Main"
      className="rail"
      // ChatGPT's sidebar, his ask: from 1280px a press anywhere on its empty
      // space folds it or opens it, and the cursor turns into an arrow
      // pointing the way it will go (globals.css). Links and buttons inside
      // keep their own press; the toggle button is the keyboard's way.
      onClick={(e) => {
        if (!window.matchMedia('(min-width: 1280px)').matches) return;
        if ((e.target as Element).closest('a, button')) return;
        onToggle();
      }}
    >
      {/* The name, not initials. "HR" read as nothing in particular - and in a
          product about interviews it reads as the HR round. Xorics since 13 Sep.
          From 1200px the rail is a sidebar and this is a row, top left.
          It goes to the front page (24 Oct, his words: the logo and Home both
          went to /home - "why are two options redirecting to the same
          route?"). Home is the Home tab's job. */}
      <div className="rail-head">
        <Link href="/" className="rail-mark" aria-label="Xorics, the front page">
          <Mark size={30} motion="meet" />
          <span>Xorics</span>
        </Link>
        {/* ChatGPT's panel icon, no word - his call: "people are smart
            enough". It still names itself on hover and to a screen reader. */}
        <button
          type="button"
          className="rail-toggle"
          onClick={onToggle}
          aria-label={size === 'wide' ? 'Fold the sidebar' : 'Open the sidebar'}
          title={size === 'wide' ? 'Fold the sidebar' : 'Open the sidebar'}
        >
          <Icon name="sidebar" size={20} />
        </button>
      </div>
      <div className="flex flex-col gap-1">
        {TABS.slice(0, 4).map((tab) => (
          <TabLink key={tab.href} tab={tab} path={path} dots={dots} />
        ))}
      </div>
      <div className="mt-auto">
        <TabLink
          tab={TABS[4]}
          path={path}
          dots={dots}
          sub={username}
          avatar={username ? initials(username) : null}
        />
      </div>
    </nav>
  );
}

/* ---- a phone, on a tab: where you are, and the way home ----------------- */

/**
 * The top of every tab on a phone. Home was the only screen that carried the
 * name, so the other three opened on a grey caption - no name, nothing to say
 * where you were, and the way home only in the bar at the bottom. His words,
 * 14 September: the logo and the home button were "not properly placed". Every
 * product he named puts the name top left on every tab and lets it go home.
 */
function AppTop({ path }: { path: string }) {
  const tab = TABS.find((t) => t.owns(path));
  const home = path === '/home';
  return (
    <header className="app-top">
      <Link href="/" className="brand" aria-label="Xorics, the front page">
        <Mark size={24} />
        {home ? <span>Xorics</span> : null}
      </Link>
      {!home && tab && <span className="app-top-title mr-auto">{tab.label}</span>}
    </header>
  );
}

/* ---- a phone: along the bottom ------------------------------------------- */

function TabBar({ path, dots, username }: { path: string; dots: Dots; username: string | null }) {
  return (
    <nav aria-label="Main" className="tabbar">
      {TABS.map((tab) => (
        <TabLink
          key={tab.href}
          tab={tab}
          path={path}
          dots={dots}
          avatar={tab.href === '/record' && username ? initials(username) : null}
        />
      ))}
    </nav>
  );
}

function TabLink({
  tab,
  path,
  dots,
  sub,
  avatar,
}: {
  tab: Tab;
  path: string;
  dots: Dots;
  /** A second line in the wide sidebar only - who is signed in, under You. */
  sub?: string | null;
  /** Your two letters in place of the You icon, once we know who you are. */
  avatar?: string | null;
}) {
  const active = tab.owns(path);
  const live =
    (dots.waiting && tab.href === '/lobby') || (dots.written && tab.href === '/record');
  const why = tab.href === '/lobby' ? 'your room is up' : 'somebody you kept wrote to you';
  return (
    <Link
      href={tab.href}
      className={tab.speak ? 'tab is-speak' : 'tab'}
      aria-current={active ? 'page' : undefined}
      aria-label={live ? `${tab.label} - ${why}` : undefined}
      // The folded rail is icons only; each one names itself on hover.
      title={tab.label}
      // Already on Talk, with a conversation over: the press is "again" (the
      // address does not change, so the screen would not either).
      onClick={tab.href === '/talk' && path === '/talk' ? () => window.dispatchEvent(new Event(TALK_AGAIN)) : undefined}
    >
      {live && <span className="tab-dot breathe" aria-hidden />}
      {tab.speak ? (
        <span className="tab-speak">
          <Icon name="mic" size={21} />
        </span>
      ) : avatar ? (
        <span className="tab-avatar" aria-hidden>
          {avatar}
        </span>
      ) : (
        <Icon name={tab.icon} size={24} />
      )}
      <span className="tab-text">
        <span className="tab-label">{tab.label}</span>
        {sub && <span className="tab-sub">{sub}</span>}
      </span>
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
  // On the sign-in page itself, a link to it is a link to here.
  const here = usePathname() === '/signin';
  return (
    <header className="guest-top">
      <Link href="/" className="brand" aria-label="Xorics, home">
        <Mark size={24} />
        <span>Xorics</span>
      </Link>
      {!here && (
        <Link href="/signin?mode=login" className="btn-quiet" style={{ color: 'var(--accent)' }}>
          LOG IN
        </Link>
      )}
    </header>
  );
}
