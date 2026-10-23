/**
 * Light that moves, behind the things that are alive - Home's hero, the
 * conversation, signing in (globals.css, "light that moves"). Three slow
 * blurred lights in the brand's warm colours, drifting; still under reduced
 * motion. Decoration only: hidden from screen readers, never pressable.
 */
export function Aurora({ className }: { className?: string }) {
  return (
    <div className={`aurora${className ? ` ${className}` : ''}`} aria-hidden>
      <i />
      <i />
      <i />
    </div>
  );
}
