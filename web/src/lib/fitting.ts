/**
 * How the words are set, as there get to be more of them.
 *
 * Two sentences at 52px is somebody speaking. Six hundred words at 52px is a
 * wall falling off the screen, and a measure of 22ch would make it unreadable
 * long before that. So the type steps down and the measure widens together, the
 * way it would in print.
 *
 * The floor is 21px - the reading size. It never goes below the point where a
 * person can comfortably read it back, whatever they have said. This is one role
 * adapting to its content, not a new rung on the type ramp.
 *
 * WHY THIS IS ITS OWN FILE. It lived inside `Saying.tsx` because the speaking
 * surface was the only thing that needed it. `/understood` needs it too - it
 * reads somebody's own sentence back to them while the model works - and that
 * screen has no microphone on it, so importing the component would have dragged
 * the whole speech engine into a bundle that can never use it. The ramp is a
 * pure function of a character count and has no business living behind React.
 * `Saying.tsx` re-exports both, so nothing that already imported them changed.
 */

/**
 * `size` is the laptop size and `small` the phone size, and CSS moves between
 * them with the window. There was only ever one number here, so the opening
 * sentence on a 390px phone was set at 52px - five words to a line, on the
 * device most of this audience is holding. The top of the ladder also came
 * down from 52 to 48 on 10 September, to sit with the display rung rather than
 * above it: speech is bigger than reading because it is being said, not bigger
 * than the one statement on a screen.
 */
const FITS = [
  { upTo: 150, size: 48, small: 30, measure: '22ch', leading: 1.3 },
  { upTo: 340, size: 38, small: 26, measure: '28ch', leading: 1.34 },
  { upTo: 640, size: 30, small: 22, measure: '36ch', leading: 1.42 },
  { upTo: 1150, size: 24, small: 19, measure: '44ch', leading: 1.48 },
  { upTo: Infinity, size: 21, small: 17, measure: '52ch', leading: 1.5 },
] as const;

export function fit(chars: number) {
  const f = FITS.find((step) => chars <= step.upTo) ?? FITS[FITS.length - 1];
  return {
    // Reaches the laptop size at 1440 wide and never goes under the phone one.
    // `--type-scale` is the laptop step in globals.css (0.9 on a laptop).
    fontSize: `calc(clamp(${f.small}px, ${(f.size / 14.4).toFixed(3)}vw, ${f.size}px) * var(--type-scale, 1))`,
    lineHeight: f.leading,
    maxWidth: f.measure,
    // Tracking has to loosen as the size drops, or small text set with display
    // letter-spacing reads as cramped.
    letterSpacing: f.size >= 40 ? '-0.03em' : f.size >= 30 ? '-0.022em' : '-0.012em',
  };
}

/**
 * A shorter ramp, for a surface that shares its screen with other things.
 *
 * The debrief asks for twenty seconds beside a panel of what it changes, so its
 * surface starts where the intake's second step does. Same ladder, entered
 * lower - not a new set of sizes.
 */
export function fitBeside(chars: number) {
  return fit(Math.max(chars, 151));
}
