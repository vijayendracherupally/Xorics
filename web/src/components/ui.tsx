/**
 * The small pieces every screen is built from, since 24 September - the front
 * page's vocabulary, made the app's. His words: only the front page felt
 * professional, so "put in that amount of creativity... to every feature".
 *
 * Styles live in globals.css ("one standard, every screen"); these only put
 * the right classes in the right order so no screen re-invents a heading.
 */

/** A sentence with one phrase in the accent - the front page's "till it clicks." */
export function Lit({ text, lit }: { text: string; lit?: string }) {
  if (!lit) return <>{text}</>;
  const at = text.lastIndexOf(lit);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span style={{ color: 'var(--accent)' }}>{lit}</span>
      {text.slice(at + lit.length)}
    </>
  );
}

/**
 * The top of a screen: a mono eyebrow in the accent, one heading, one line
 * under it, and anything that belongs on the right (a button, a count).
 */
export function ScreenHead({
  eyebrow,
  title,
  sub,
  right,
  as: Tag = 'h1',
}: {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  right?: React.ReactNode;
  as?: 'h1' | 'h2';
}) {
  return (
    <header className="screen-head">
      <div className="stagger min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <Tag className="screen-title">{title}</Tag>
        {sub && <p className="screen-sub">{sub}</p>}
      </div>
      {right && <div className="mt-6 flex shrink-0 items-center gap-3 md:mt-0">{right}</div>}
    </header>
  );
}

/** Where somebody is in a few steps, as segments. */
export function Steps({ count, at, label }: { count: number; at: number; label?: string }) {
  return (
    <div className="steps" role="img" aria-label={label ?? `Step ${Math.min(at + 1, count)} of ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={i < at ? 'is-done' : i === at ? 'is-now' : ''} />
      ))}
    </div>
  );
}

/** A panel: a card with a header row, for anything that sits beside the main thing. */
export function Panel({
  title,
  meta,
  children,
  className,
  paper,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  paper?: boolean;
}) {
  return (
    <section className={`panel${paper ? ' on-paper' : ''}${className ? ` ${className}` : ''}`}>
      <div className="panel-head">
        <span>{title}</span>
        {meta && <span className="inline-flex items-center gap-2">{meta}</span>}
      </div>
      {children}
    </section>
  );
}
