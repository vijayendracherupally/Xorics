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
  | 'chats'
  | 'again'
  | 'you'
  | 'close'
  | 'share'
  | 'leave'
  | 'arrow'
  | 'back'
  | 'sidebar'
  | 'plus'
  | 'edit'
  | 'check'
  | 'flag'
  | 'volume'
  | 'volumeOff'
  | 'eye'
  | 'eyeOff'
  | 'info'
  | 'trash'
  | 'notes'
  | 'search'
  | 'play';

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
  // Round again: deal three more.
  again: (
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5" />
      <path d="M19.5 4.5v4.5H15" />
    </>
  ),
  // Two speech bubbles, yours and Xorics', one behind the other.
  chats: (
    <>
      <path d="M3.5 4.5h12v8.5H8.5l-3.5 3v-3H3.5z" />
      <path d="M18.5 8.5h2v8.5H19v3l-3.5-3H10v-1.5" />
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
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  // The sidebar's own toggle: a panel with its edge, the way ChatGPT draws it.
  sidebar: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M9.5 4.5v15" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13.5 6.5l4 4" />
    </>
  ),
  check: <path d="M5 12.5 10 17.5 19 7" />,
  flag: (
    <>
      <path d="M5.5 21V4" />
      <path d="M5.5 4.5h11l-2.5 4 2.5 4h-11" />
    </>
  ),
  volume: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  volumeOff: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  eye: (
    <>
      <path d="M3 12s3.5-6.5 9-6.5S21 12 21 12s-3.5 6.5-9 6.5S3 12 3 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3 12s3.5-6.5 9-6.5S21 12 21 12s-3.5 6.5-9 6.5S3 12 3 12z" />
      <circle cx="12" cy="12" r="2.8" />
      <path d="M4 4l16 16" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5" />
      <path d="M12 7.6v.4" strokeWidth={2.4} />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15" />
      <path d="M9.5 7V4.5h5V7" />
      <path d="M6.5 7l1 13h9l1-13" />
    </>
  ),
  notes: (
    <>
      <path d="M4 5h16v11H9l-5 4z" />
      <path d="M8 9.5h8M8 12.5h5" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5 5" />
    </>
  ),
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
      data-icon={name}
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
