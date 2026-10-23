import { Icon, type IconName } from '@/components/Icons';
import type { Intent } from '@/lib/live-talk';
import { KINDS } from '@/lib/talk-list';

/** The picture for what somebody came in for (globals.css `.talk-icon`, `.kind`). */
const KIND_ICON: Record<Intent, IconName> = {
  solved: 'check',
  stuck: 'flag',
  learn: 'writeups',
  day: 'notes',
  doubt: 'info',
  again: 'back',
  open: 'mic',
};

/** A tile with the kind's picture, in its colour. */
export function KindIcon({ kind, size = 20 }: { kind: Intent; size?: number }) {
  return (
    <span className="talk-icon" data-k={kind} aria-hidden>
      <Icon name={KIND_ICON[kind]} size={size} />
    </span>
  );
}

/** A small pill naming the kind, with its colour as a dot. */
export function KindTag({ kind, className }: { kind: Intent; className?: string }) {
  return (
    <span className={`kind${className ? ` ${className}` : ''}`} data-k={kind}>
      <i />
      {KINDS[kind].short}
    </span>
  );
}
