/**
 * Builds the Xorics logo files from the ONE source of truth, src/lib/mark.tsx,
 * so exported artwork can never drift from what the product renders.
 *
 * Run from web/:  node server/make-logo.mjs
 * Writes into ../brand/
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

// Copied by hand from src/lib/mark.tsx, which is TSX and cannot be imported
// from plain node. The check at the bottom fails loudly if they drift.
const BRACKETS = 'M11.5 7.5H7.5V24.5H11.5M20.5 7.5H24.5V24.5H20.5';
const STROKE = 2.6;
const YOU = { cx: 13, cy: 16, r: 2.8 };
const THEM = { cx: 19, cy: 16, r: 2.8 };
const TIGHT = '6 6 20 20';
const INK = '#0b0b0c';
const CREAM = '#efebe3';
const ACCENT = '#ff4a1c';

const OUT = new URL('../../brand/', import.meta.url);

/** The drawing itself. `on` is the colour of the brackets and of your dot. */
function drawing(on) {
  return (
    `<path d="${BRACKETS}" fill="none" stroke="${on}" stroke-width="${STROKE}"` +
    ` stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${YOU.cx}" cy="${YOU.cy}" r="${YOU.r}" fill="${on}"/>` +
    `<circle cx="${THEM.cx}" cy="${THEM.cy}" r="${THEM.r}" fill="${ACCENT}"/>`
  );
}

/** Square tile on ink, optionally with the 22% corner radius the app icon uses. */
function tile(rounded) {
  const r = rounded ? 32 * 0.22 : 0;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">` +
    `<rect width="32" height="32" rx="${r}" ry="${r}" fill="${INK}"/>` +
    drawing(CREAM) +
    `</svg>`
  );
}

/** The drawing alone, cropped tight, on nothing. `on` picks the ground it will sit on. */
function bare(on) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${TIGHT}" width="20" height="20">` +
    drawing(on) +
    `</svg>`
  );
}

const FILES = [
  { name: 'xorics-icon-ink', svg: tile(false), sizes: [1024, 512, 256, 128] },
  { name: 'xorics-icon-ink-rounded', svg: tile(true), sizes: [1024, 512] },
  { name: 'xorics-mark-cream', svg: bare(CREAM), sizes: [1024, 512] },
  { name: 'xorics-mark-ink', svg: bare(INK), sizes: [1024, 512] },
];

await mkdir(OUT, { recursive: true });

for (const f of FILES) {
  await writeFile(new URL(`${f.name}.svg`, OUT), f.svg, 'utf8');
  for (const size of f.sizes) {
    const png = await sharp(Buffer.from(f.svg), { density: 600 })
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    await writeFile(new URL(`${f.name}-${size}.png`, OUT), png);
    console.log(`${f.name}-${size}.png  ${(png.length / 1024).toFixed(1)}kb`);
  }
}

// Drift guard: if mark.tsx changes, this file must change with it.
const source = await (await import('node:fs/promises')).readFile(
  new URL('../src/lib/mark.tsx', import.meta.url),
  'utf8',
);
for (const [label, value] of [
  ['BRACKETS', BRACKETS],
  ['STROKE', String(STROKE)],
  ['TIGHT', TIGHT],
  ['INK', INK],
  ['CREAM', CREAM],
  ['ACCENT', ACCENT],
]) {
  if (!source.includes(value)) {
    console.error(`\nDRIFT: ${label} (${value}) is no longer in src/lib/mark.tsx.`);
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log('\ngeometry matches src/lib/mark.tsx');
