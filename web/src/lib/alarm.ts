'use client';

/**
 * Getting somebody back.
 *
 * His rule, 9 September 2026: you check in, and either you are matched at that
 * moment or you wait - and while you wait you go and do your actual work in
 * another tab. The moment there is a match, a sound or a notification brings
 * you back.
 *
 * That is the difference between a lobby somebody sits and stares at and one
 * they can afford to use on a Tuesday evening. Nobody is going to watch an
 * empty list for four minutes; they will close the tab, and then the lobby is
 * empty for the next person too.
 *
 * THREE SIGNALS, BECAUSE ANY ONE OF THEM CAN BE OFF.
 *  - A sound. Needs no permission, but browsers will not make one until the
 *    person has interacted with the page, so the audio is unlocked on the same
 *    click that puts them in the lobby.
 *  - A notification. Needs permission, which is asked for on a real click and
 *    never on load - an unprompted permission box on arrival is the thing that
 *    makes people leave.
 *  - The tab's own title. Free, silent, needs nothing, and it is the one that
 *    actually works when a phone has muted everything.
 *
 * None of them is relied on. The match still happens if all three are refused;
 * these only shorten how long somebody takes to notice.
 */

let audio: AudioContext | null = null;
let originalTitle: string | null = null;
let flashing: ReturnType<typeof setInterval> | null = null;

/**
 * Unlock everything that needs a gesture, on a gesture.
 *
 * Safe to call more than once. It deliberately does NOT ask for notification
 * permission unless `ask` is true, so simply arriving in the lobby cannot
 * trigger a permission box.
 */
export function arm(ask = false): void {
  try {
    if (!audio) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) audio = new Ctor();
    }
    // Created suspended when there has been no gesture yet; this is the gesture.
    void audio?.resume();
  } catch {
    /* no audio on this machine. The title still works. */
  }

  if (ask && typeof Notification !== 'undefined' && Notification.permission === 'default') {
    void Notification.requestPermission();
  }
}

/** Whether we are able to put a notification in front of them. */
export function canNotify(): boolean {
  return typeof Notification !== 'undefined' && Notification.permission === 'granted';
}

/** Whether it is even worth offering. False once they have said no. */
export function mayAsk(): boolean {
  return typeof Notification !== 'undefined' && Notification.permission === 'default';
}

/**
 * Two short notes, rising.
 *
 * Written rather than a file: an audio asset is a network request that has to
 * succeed at exactly the moment the tab is in the background, and this is 200ms
 * of sine wave. Rising because it is good news - somebody is here.
 */
export function sound(): void {
  const ctx = audio;
  if (!ctx || ctx.state !== 'running') return;
  try {
    const at = ctx.currentTime;
    for (const [i, hz] of [660, 880].entries()) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = hz;
      // A short envelope. A square-edged tone clicks, and a click sounds broken.
      gain.gain.setValueAtTime(0, at + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.09, at + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.12 + 0.11);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at + i * 0.12);
      osc.stop(at + i * 0.12 + 0.12);
    }
  } catch {
    /* the title still works */
  }
}

/** A notification, if they have allowed one. Silent no-op otherwise. */
export function notify(title: string, body: string): void {
  if (!canNotify()) return;
  try {
    // The mark, so the notification says whose it is before anybody reads it.
    const n = new Notification(title, {
      body,
      icon: '/pwa-icon',
      tag: 'honest-room-match',
      renotify: true,
    } as NotificationOptions);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    /* the title still works */
  }
}

/**
 * Flash the tab's own title until they come back.
 *
 * The one signal that needs no permission, no audio and no service. It stops on
 * the next visibilitychange, which is the moment they have actually looked.
 */
export function flash(message: string): void {
  if (typeof document === 'undefined' || flashing) return;
  originalTitle ??= document.title;
  let on = false;
  flashing = setInterval(() => {
    document.title = on ? (originalTitle as string) : message;
    on = !on;
  }, 900);

  const stop = () => {
    if (document.visibilityState !== 'visible') return;
    unflash();
    document.removeEventListener('visibilitychange', stop);
  };
  document.addEventListener('visibilitychange', stop);
}

export function unflash(): void {
  if (flashing) clearInterval(flashing);
  flashing = null;
  if (originalTitle !== null) document.title = originalTitle;
}

/**
 * Everything at once. Called when a room opens for somebody who may be away.
 */
export function callThemBack(title: string, body: string): void {
  sound();
  notify(title, body);
  flash(title);
}
