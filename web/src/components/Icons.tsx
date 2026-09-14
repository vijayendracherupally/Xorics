/**
 * The icons. One stroke weight, one grid, drawn here rather than pulled from a
 * library, because there are a dozen of them and each is four lines.
 *
 * They sit beside words, never instead of them - except on the microphone,
 * which is the one glyph everybody on earth already knows.
 */

export type IconName =
  | 'home'
  | 'rooms'
  | 'mic'
  | 'micOff'
  | 'pause'
  | 'writeups'
  | 'you'
  | 'close'
  | 'share'
  | 'leave'
  | 'arrow'
  | 'back'
  | 'sidebar'
  | 'plus';

const PATHS: Record<IconName, React.ReactNode> = {
  home: <path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />,
  rooms: (
    <>
      <path d="M6 20V4h12v16" />
      <path d="M3.5 20h17" />
      <path d="M14.5 12.2v.6" strokeWidth={2.6} />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21" />
    </>
  ),
  micOff: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21" />
      <path d="M4 4l16 16" />
    </>
  ),
  pause: (
    <>
      <path d="M9 5.5v13" strokeWidth={2.4} />
      <path d="M15 5.5v13" strokeWidth={2.4} />
    </>
  ),
  writeups: (
    <>
      <path d="M6 3h9l3 3v15H6z" />
      <path d="M9 10h6M9 14h6M9 18h3.5" />
    </>
  ),
  you: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  share: (
    <>
      <rect x="3" y="4" width="18" height="13" />
      <path d="M12 14V8M9 10.5 12 7.5l3 3" />
      <path d="M8 21h8" />
    </>
  ),
  leave: (
    <>
      <path d="M14 4h5v16h-5" />
      <path d="M10 8l-4 4 4 4M6 12h9" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  // The sidebar's own toggle: a panel with its edge, the way ChatGPT draws it.
  sidebar: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M9.5 4.5v15" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
};

export function Icon({
  name,
  size = 24,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
