/**
 * The home's frost (lenzi, 2026-12-11, on the Home frost mockup: "tieni queste impostazioni e aggiungile alla home",
 * then "blur strong"): from a little above the hero's foot the background turns to frosted glass, coming in along a
 * plain gradient (Plain blur), blurred Strong, with the common static grain on it. The look's numbers are shared with
 * the mockup (`pages/home-frost-page`), where the other choices stay to be tried.
 */

/** The frost's look: `saturate(1.5)`, then a light dark tint over it ("una leggera tinta scura"). */
export const FROST_SATURATE = 1.5;
export const FROST_BRIGHTNESS = 1;
/** The tint, sRGB 0..255, and how much of it lies over the frost. */
export const FROST_TINT: readonly [number, number, number] = [8, 8, 14];
export const FROST_TINT_ALPHA = 0.2;
/** The tint as CSS. */
export const FROST_TINT_CSS = `rgb(${FROST_TINT.join(' ')} / ${FROST_TINT_ALPHA})`;

/** The static grain's tile, px, and its share over the frost (blended into it, overlay). */
export const STATIC_GRAIN_TILE = 200;
export const STATIC_GRAIN_OPACITY = 0.45;

/**
 * The common static grain, not ours (lenzi, 2026-12-11: "Fammi un opzione unica per il grain statico non nostro
 * grain"): a tile of SVG fractal noise, grey and opaque (the noise's own alpha would lay it unevenly, and not as an
 * overlay, over the frost), the same wherever it lies; laid over the frost on a layer of its own.
 */
export function staticGrainImage(): string {
  const t = STATIC_GRAIN_TILE;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}">` +
    `<filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/>` +
    `<feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1"/>` +
    `</filter>` +
    `<rect width="100%" height="100%" filter="url(#n)"/>` +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * The settings lenzi chose for the home: the frost starts `raise` px above the hero's foot, comes in over `band` px
 * (clear at its top, whole at its foot, a plain gradient), blurred `blur` px (Strong).
 */
export const HOME_FROST = { raise: 56, band: 100, blur: 56 } as const;
