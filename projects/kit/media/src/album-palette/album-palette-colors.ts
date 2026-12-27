/*
 * Written by hand (no schematic makes a module of functions): the colour science of the album palette (lenzi,
 * 2026-12-15, Spowk: "fai adattare il pulsante play ecc all'album. Hai presente la cosa del pixel di generare delle
 * palette automaticamente con l'immagine dello sfondo?"). Material You's way, without its library: the cover's pixels
 * are gathered into clusters, the cluster that is both common and colourful is the source (Material's Score), and the
 * roles are tones of its hue for a dark theme (Material's Tonal Spot), computed in OKLCH. No dependency.
 */

import { lenziDecoded, lenziPictureTurn } from '../picture-turns';


/** A cover's palette: the roles a player colours with, as hex colours for the dark theme. */
export interface LenziPalette {
  /** The cover's own colour the palette grew from, as it is in the picture. */
  source: string;
  /** A light fill for Play, progress or an accent. */
  primary: string;
  /** What lies on `primary` (Play's icon): dark, at least 4.5:1 on it. */
  onPrimary: string;
  /** A quiet fill: a ring's track, a chip, a chosen row. */
  container: string;
  /** What lies on `container`. */
  onContainer: string;
  /** A tint for a background (a hero, a bar's surface): dark, a little of the hue. */
  tint: string;
  /** The contrast of `onPrimary` on `primary` (WCAG), 4.5 or more. */
  contrast: number;
  /** What had to be corrected: a dark source lifted, a greyish one made more colourful. */
  corrected: readonly ('dark' | 'grey')[];
  /** The source's hue in OKLCH degrees. Ignored for a neutral palette. */
  hue: number;
  /** Grey artwork keeps zero chroma in every role, including extra tones for scene lighting. */
  neutral?: boolean;
}

/** The side, in px, a cover is reduced to before it is read: 64 × 64 = 4096 pixels, under a millisecond. */
export const LENZI_PALETTE_SIZE = 64;

/** The contrast Play's icon keeps on its fill, at least (WCAG AA for its size). */
export const LENZI_PALETTE_MIN_CONTRAST = 4.5;

// --- colour spaces: sRGB (0-255) <-> linear <-> OKLab / OKLCH -------------------------------------------------

const LINEAR = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

type Triple = [number, number, number];

function linearToOklab(r: number, g: number, b: number): Triple {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklchToLinear(lightness: number, chroma: number, hue: number): Triple {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = ([r, g, b]: Triple) => [r, g, b].every((c) => c >= -1e-4 && c <= 1 + 1e-4);

/** An OKLCH colour brought into sRGB by lowering its chroma only (its lightness and hue kept), as linear RGB. */
function toGamut(lightness: number, chroma: number, hue: number): Triple {
  let rgb = oklchToLinear(lightness, chroma, hue);
  if (inGamut(rgb)) return rgb;
  let low = 0;
  let high = chroma;
  for (let i = 0; i < 18; i++) {
    const mid = (low + high) / 2;
    if (inGamut(oklchToLinear(lightness, mid, hue))) low = mid;
    else high = mid;
  }
  rgb = oklchToLinear(lightness, low, hue);
  return rgb;
}

const clamp01 = (c: number) => Math.min(1, Math.max(0, c));

function hex([r, g, b]: Triple): string {
  const channel = (c: number) => {
    const v = clamp01(c);
    const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(s * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

const luminance = ([r, g, b]: Triple) => 0.2126 * clamp01(r) + 0.7152 * clamp01(g) + 0.0722 * clamp01(b);

/** The WCAG contrast of two colours given as linear RGB. */
function contrastOf(a: Triple, b: Triple): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The WCAG contrast of two hex colours (#rrggbb). */
export function lenziContrast(a: string, b: string): number {
  const linear = (h: string): Triple => [1, 3, 5].map((i) => LINEAR[parseInt(h.slice(i, i + 2), 16)]!) as Triple;
  return contrastOf(linear(a), linear(b));
}

// --- the source: Material's Score, in OKLCH ---------------------------------------------------------------------

/** Below this chroma a cluster is grey: it never becomes the source. */
const MIN_SOURCE_CHROMA = 0.04;
/** Below this a cluster contributes only lightness to a neutral cover. */
const MIN_HUE_CHROMA = 0.015;
/** OKLCH chroma to HCT's, roughly, for Material's scoring constants. */
const TO_HCT_CHROMA = 350;

interface Cluster {
  n: number;
  l: number;
  a: number;
  b: number;
}

/** The cover's clusters: its pixels gathered in boxes of OKLab, 10 of lightness, 21 × 21 of colour. */
function clustersOf(pixels: ArrayLike<number>): { clusters: Cluster[]; total: number } {
  const boxes = new Map<number, Cluster>();
  let total = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    const [l, a, b] = linearToOklab(LINEAR[pixels[i]!]!, LINEAR[pixels[i + 1]!]!, LINEAR[pixels[i + 2]!]!);
    const key =
      Math.min(9, Math.floor(l * 10)) * 441 +
      Math.min(20, Math.max(0, Math.round(a / 0.04) + 10)) * 21 +
      Math.min(20, Math.max(0, Math.round(b / 0.04) + 10));
    const box = boxes.get(key);
    if (box) {
      box.n++;
      box.l += l;
      box.a += a;
      box.b += b;
    } else boxes.set(key, { n: 1, l, a, b });
    total++;
  }
  const clusters = [...boxes.values()].map(({ n, l, a, b }) => ({ n, l: l / n, a: a / n, b: b / n }));
  return { clusters, total };
}

const chromaOf = (c: Cluster) => Math.hypot(c.a, c.b);
const hueOf = (c: Cluster) => ((Math.atan2(c.b, c.a) * 180) / Math.PI + 360) % 360;

/** The source colour of a cover's pixels (Material's Score). Only an empty or transparent cover has no source. */
function sourceOf(pixels: ArrayLike<number>): { l: number; c: number; h: number } | null {
  const { clusters, total } = clustersOf(pixels);
  if (total === 0) return null;
  // how much of the cover each hue is (the colourful part of it)
  const hues = new Float64Array(360);
  for (const cluster of clusters) {
    if (chromaOf(cluster) >= MIN_HUE_CHROMA) hues[Math.round(hueOf(cluster)) % 360]! += cluster.n / total;
  }
  let best: Cluster | null = null;
  let bestScore = -Infinity;
  for (const cluster of clusters) {
    const chroma = chromaOf(cluster);
    if (chroma < MIN_SOURCE_CHROMA) continue;
    const hue = Math.round(hueOf(cluster));
    let share = 0;
    for (let d = -15; d <= 15; d++) share += hues[(hue + d + 360) % 360]!;
    if (share < 0.01) continue;
    const hct = chroma * TO_HCT_CHROMA;
    const score = share * 100 * 0.7 + (hct - 48) * (hct < 48 ? 0.1 : 0.3);
    if (score > bestScore) [best, bestScore] = [cluster, score];
  }
  if (best) return { l: best.l, c: chromaOf(best), h: hueOf(best) };
  // a greyish cover: its faint hue, if a twentieth of it has one
  let [weight, sumA, sumB, sumL] = [0, 0, 0, 0];
  for (const cluster of clusters) {
    if (chromaOf(cluster) < MIN_HUE_CHROMA) continue;
    [weight, sumA, sumB, sumL] = [weight + cluster.n, sumA + cluster.a * cluster.n, sumB + cluster.b * cluster.n, sumL + cluster.l * cluster.n];
  }
  if (weight / total >= 0.05) {
    const muted = { n: weight, l: sumL / weight, a: sumA / weight, b: sumB / weight };
    if (chromaOf(muted) >= MIN_HUE_CHROMA) return { l: muted.l, c: chromaOf(muted), h: hueOf(muted) };
  }
  // "Grey is a color too" (lenzi, 2026-12-15). Keep the mean lightness of all visible pixels, without inventing a hue.
  const lightness = clusters.reduce((sum, cluster) => sum + cluster.n * cluster.l, 0) / total;
  return { l: lightness, c: 0, h: 0 };
}

// --- the roles: Material's Tonal Spot for a dark theme, in OKLCH ------------------------------------------------

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * A cover's palette from its pixels (RGBA, as a canvas gives them; reduce the picture to LENZI_PALETTE_SIZE first).
 * Monochrome artwork gives a neutral palette. Null only when there are no pixels with alpha of at least 128.
 */
export function lenziPaletteOf(pixels: ArrayLike<number>): LenziPalette | null {
  const source = sourceOf(pixels);
  return source ? paletteOfSource(source) : null;
}

/** An OKLCH colour from CSS: `oklch(L C H)` (L 0..1 or a %) or `#rrggbb`; null when it is neither. */
function oklchOf(colour: string): { l: number; c: number; h: number } | null {
  const oklch = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i.exec(colour.trim());
  if (oklch) return { l: Number(oklch[1]) / (oklch[2] ? 100 : 1), c: Number(oklch[3]), h: Number(oklch[4]) };
  const hexColour = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(colour.trim());
  if (!hexColour) return null;
  const [L, a, b] = linearToOklab(...([1, 2, 3].map((i) => LINEAR[parseInt(hexColour[i]!, 16)]!) as Triple));
  return { l: L, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/**
 * The palette of a cover drawn from colours, not read from pixels (lenzi, 2026-12-15: "ogni card deve usare i suoi
 * colori per il play"): a Type cover's two tones (`lenziTypeTones`, as `LenziCoverArt` draws it), the most colourful
 * of them the source, the same roles and the same 4.5:1 as a picture's. Null when none has a colour.
 */
export function lenziPaletteOfColours(...colours: readonly string[]): LenziPalette | null {
  const sources = colours.map(oklchOf).filter((source) => source !== null && source.c >= MIN_SOURCE_CHROMA);
  if (!sources.length) return null;
  return paletteOfSource(sources.reduce((best, source) => (source!.c > best!.c ? source : best))!);
}

function paletteOfSource({ l, c, h }: { l: number; c: number; h: number }): LenziPalette {
  const corrected: ('dark' | 'grey')[] = [];
  if (l < 0.45) corrected.push('dark');
  if (c > 0 && c < 0.08) corrected.push('grey');

  const tone = (lightness: number, chroma: number) => toGamut(lightness, c === 0 ? 0 : chroma, h);
  const primary = tone(0.8, between(c, 0.1, 0.17));
  // Play's icon: dark, its hue a little; darker still until it reads at 4.5:1
  let onLightness = 0.26;
  let onPrimary = tone(onLightness, Math.min(c, 0.07));
  while (contrastOf(primary, onPrimary) < LENZI_PALETTE_MIN_CONTRAST && onLightness > 0.05) {
    onLightness -= 0.03;
    onPrimary = tone(onLightness, Math.min(c, 0.07));
  }
  return {
    source: hex(toGamut(l, c, h)),
    primary: hex(primary),
    onPrimary: hex(onPrimary),
    container: hex(tone(0.34, between(c * 0.6, 0.05, 0.1))),
    onContainer: hex(tone(0.9, 0.05)),
    tint: hex(tone(0.25, between(c * 0.35, 0.02, 0.05))),
    contrast: Math.round(contrastOf(primary, onPrimary) * 10) / 10,
    corrected,
    hue: Math.round(h * 10) / 10,
    neutral: c === 0,
  };
}

/** An extra tone for a lamp or glow. Pass the palette to keep greys neutral, or a numeric hue for a specific colour. */
export function lenziPaletteTone(palette: LenziPalette | number, lightness: number, chroma: number): string {
  if (typeof palette === 'number') return hex(toGamut(lightness, chroma, palette));
  return hex(toGamut(lightness, palette.neutral ? 0 : chroma, palette.hue));
}

// --- the CSS: the variables a piece reads -------------------------------------------------------------------------

/** The variables of a palette, as a style binding takes them. Null: the theme's cyan (its tertiary roles). */
export function lenziPaletteStyle(palette: LenziPalette | null): Record<string, string> {
  if (!palette) {
    return {
      '--lenzi-album-primary': 'var(--mat-sys-tertiary)',
      '--lenzi-album-on-primary': 'var(--mat-sys-on-tertiary)',
      '--lenzi-album-container': 'var(--mat-sys-tertiary-container)',
      '--lenzi-album-on-container': 'var(--mat-sys-on-tertiary-container)',
      '--lenzi-album-tint': 'color-mix(in srgb, var(--mat-sys-tertiary) 10%, var(--mat-sys-surface-container-lowest))',
    };
  }
  return {
    '--lenzi-album-primary': palette.primary,
    '--lenzi-album-on-primary': palette.onPrimary,
    '--lenzi-album-container': palette.container,
    '--lenzi-album-on-container': palette.onContainer,
    '--lenzi-album-tint': palette.tint,
  };
}

// --- reading a cover ------------------------------------------------------------------------------------------------

/** Palettes already read, by the cover's address: a cover is read once a page's life (the last 100 kept). */
const CACHE = new Map<string, Promise<LenziPalette | null>>();
const CACHE_SIZE = 100;
/** Addresses whose picture did not load (an error, nothing there): their cover art draws its Type cover instead. */
const FAILED = new Set<string>();

/**
 * Whether the picture at this address failed to load when its palette was read (lenzi, 2026-12-15: "ogni card deve
 * usare i suoi colori per il play"): the cover art shows its Type cover then, so the palette is the Type cover's.
 * A picture that loads but cannot be read (no CORS) is not a failure: it shows, and its palette is the theme's cyan.
 */
export function lenziCoverFailed(url: string): boolean {
  return FAILED.has(url);
}

/** How long the last covers took to read, in ms (drawing, reading the pixels, the palette): for a catalog's measures. */
export const lenziPaletteTimings = new Map<string, number>();

function cached(key: string, make: () => Promise<LenziPalette | null>): Promise<LenziPalette | null> {
  const known = CACHE.get(key);
  if (known) {
    // most recently used last
    CACHE.delete(key);
    CACHE.set(key, known);
    return known;
  }
  const made = make();
  CACHE.set(key, made);
  if (CACHE.size > CACHE_SIZE) {
    const oldest = CACHE.keys().next().value!;
    CACHE.delete(oldest);
    FAILED.delete(oldest);
  }
  return made;
}

/** A decoded picture's palette, null for transparent pixels and undefined when the canvas cannot read the picture. */
function read(image: CanvasImageSource, document: Document, key: string): LenziPalette | null | undefined {
  try {
    const start = performance.now();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = LENZI_PALETTE_SIZE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return undefined;
    context.drawImage(image, 0, 0, LENZI_PALETTE_SIZE, LENZI_PALETTE_SIZE);
    const palette = lenziPaletteOf(context.getImageData(0, 0, LENZI_PALETTE_SIZE, LENZI_PALETTE_SIZE).data);
    lenziPaletteTimings.set(key, performance.now() - start);
    return palette;
  } catch {
    return undefined;
  }
}

/** A picture loaded from its address for reading (CORS anonymous); null when it fails. */
function load(url: string, document: Document): Promise<LenziPalette | null> {
  return new Promise((resolve) => {
    const image = new (document.defaultView?.Image ?? Image)();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    // decoded off the page's thread, then read at its turn: never many in one frame of a scroll
    image.onload = () => void lenziDecoded(image).then(() => lenziPictureTurn(() => resolve(read(image, document, url) ?? null)));
    image.onerror = () => {
      FAILED.add(url);
      resolve(null);
    };
    image.src = url;
  });
}

/**
 * The palette of a cover, from its address or from an `<img>` already on the page: read once (cached by address),
 * reduced to 64 px. A missing, unreadable or transparent picture gives null and uses the theme's cyan.
 */
export function lenziPaletteFrom(source: string | HTMLImageElement, document: Document): Promise<LenziPalette | null> {
  if (typeof source === 'string') return source ? cached(source, () => load(source, document)) : Promise.resolve(null);
  const url = source.currentSrc || source.src;
  if (!url) return Promise.resolve(null);
  return cached(url, () => {
    // a picture already decoded is read as it is; one the canvas may not read (another origin, no CORS) is loaded again
    if (source.complete && source.naturalWidth > 0) {
      const palette = read(source, document, url);
      if (palette !== undefined) return Promise.resolve(palette);
    }
    return load(url, document);
  });
}
