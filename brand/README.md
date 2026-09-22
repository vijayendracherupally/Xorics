# Xorics logo files

Generated 22 September 2026 from `web/src/lib/mark.tsx`, which is the single
source of the geometry. **Do not redraw the mark by hand** — rerun the script and
it stays identical to what the product renders:

```bash
node server/make-logo.mjs      # from web/
```

It fails loudly if the geometry in `mark.tsx` has changed since these were made.

The mark is **"two in a room"**: code brackets with two people inside — cream for
you, accent orange for the other person, the same roles those two colours carry
everywhere else in the product. He chose it on 13 September 2026 out of five
directions, after rejecting a plain orange X. Do not swap it unasked.

## Which file to use

| File | Use it for |
|---|---|
| `xorics-icon-ink-rounded-512.png` | **Application forms asking for a logo.** Square, self-contained, reads at any size. |
| `xorics-icon-ink-512.png` | Square with hard corners — where the platform applies its own rounding. |
| `xorics-icon-ink-128.png` | Favicons, small avatars, anywhere tiny. |
| `xorics-lockup-ink.png` | **Pitch deck title slide, letterheads, anything wide.** Mark + wordmark on ink. 1651×560. |
| `xorics-lockup-cream.png` | Same lockup, transparent background — drop it on any dark ground. 1491×400. |
| `xorics-mark-cream-1024.png` | Mark alone, transparent, for dark backgrounds. |
| `xorics-mark-ink-1024.png` | Mark alone, transparent, for light backgrounds. |
| `*.svg` | Vector. Infinitely scalable, tiny. Use these wherever SVG is accepted. |

## Colours

```
ink     #0b0b0c    the ground
cream   #efebe3    you
accent  #ff4a1c    the other person
```

## Type

The wordmark is **Bricolage Grotesque 800**, letter-spacing −0.03em. The lockup
PNGs were rendered from the live site so the real font is baked in — the SVGs
contain the mark only, not the wordmark, because no font file ships in this repo.

If you need the wordmark as vectors (a printer or a designer will ask), install
Bricolage Grotesque from Google Fonts and set "Xorics" at weight 800, or ask and
it can be outlined.

## Not generated yet

A lockup with an **ink wordmark for white backgrounds**. The current lockups are
both cream-on-dark. Ask if a deck needs the light version.
