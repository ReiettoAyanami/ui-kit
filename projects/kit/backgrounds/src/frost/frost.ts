import { Component, DestroyRef, Directive, ElementRef, afterNextRender, booleanAttribute, computed, effect, inject, input, numberAttribute, signal, untracked, viewChild } from '@angular/core';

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
 * How near the screen a frost is drawn, px (lenzi, 2026-12-19: "lagga tutto"): farther, its blurs, tint and grain are
 * not drawn at all, nothing of them seen. Every blur of a deep frost is a layer of its own with its mask: a home of 48
 * cards had about 940 layers, recomposed at every frame (measured: 54% of the frames dropped scrolling, 1280 px), though
 * only 8 cards were on the screen. Near enough that a fast scroll finds it drawn.
 */
export const LENZI_FROST_NEAR = 200;
/**
 * How far past what shows of a scroller of its own (a strip that goes on sideways) it stays drawn, px: there, drawing
 * and hiding its layers while the strip scrolls cost more than it saved (measured 2026-12-19, CPU slowed four times:
 * the strip at 13 fps that way, 23 fps kept drawn), and a strip holds a few cards.
 */
export const LENZI_FROST_NEAR_SCROLLER = 1600;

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
 * The settings lenzi chose for the catalog's home: the frost starts `raise` px above the hero's foot, comes in over
 * `band` px (clear at its top, whole at its foot, a plain gradient), blurred `blur` px (Strong).
 */
export const HOME_FROST = { raise: 56, band: 100, blur: 56 } as const;

/** A deep frost's blurs, each a share of the whole one, the lightest first (each twice the last). */
export const DEEP_FROST_STEPS: readonly number[] = [1 / 32, 1 / 16, 1 / 8, 1 / 4, 1 / 2, 1];

/**
 * A deep frost's blurs when it is drawn with `count` of them (`LenziFrost`'s `layers`; lenzi, 2026-12-19: "lagga
 * tutto", proposals on the catalog's Spowk frost cost page): from the same lightest to the whole, evenly as the eye sees
 * a blur (each the same times the last); six, the deep frost's own; one, the whole blur alone.
 */
export function lenziFrostSteps(count: number): readonly number[] {
  const n = Math.max(1, Math.round(count));
  if (n === DEEP_FROST_STEPS.length) return DEEP_FROST_STEPS;
  if (n === 1) return [1];
  const lightest = DEEP_FROST_STEPS[0]!;
  return Array.from({ length: n }, (_, i) => Math.pow(lightest, (n - 1 - i) / (n - 1)));
}
/** How far round Play a frost reaches, % of the way to the card's farthest corner (as the other curves). */
export const PLAY_FROST_REACH = 88;
/**
 * Round Play, a deep frost is whole only near it, the last fifth of the way in (as the eased one: whole out to about a
 * fifth of its round), the cover showing over most of a small square; its tint and grain the same share later.
 */
export const PLAY_FROST_WHOLE = 0.8;
/** How many stops a mask's ease curve is drawn with. */
const EASE_STOPS = 8;

/** The smooth S curve (smoothstep): 0 at 0, 1 at 1, flat at both ends, so no edge shows where it starts or ends. */
export function lenziSmoothstep(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}

/** Where a deep frost comes in: its blur whole at `reach`, its tint and grain from `tintFrom` to `tintReach`. */
export interface LenziDeepFrost {
  from: 'top' | 'play';
  /** Share of its height (round Play: of its reach) where the blur is whole; above, it grows from nothing. */
  reach: number;
  /** Share where the tint and the grain start, and where they are whole. */
  tintFrom: number;
  tintReach: number;
  /** The whole blur, px. */
  blur: number;
  /** Its blurs, each a share of the whole one, the lightest first (`DEEP_FROST_STEPS` when not said). */
  steps?: readonly number[];
}

/** A deep frost's layers: each blur with its own mask, then the mask of its tint and grain. */
export interface LenziDeepFrostLayers {
  layers: { blur: number; mask: string }[];
  wash: string;
}

/**
 * A mask coming in, from clear to whole between two depths (shares of the way in: 0 its top, or the edge of its round,
 * 1 its foot, or Play), on the S curve; whole after it. From its top: a linear gradient over its height; round Play: a
 * radial one out to `PLAY_FROST_REACH`.
 */
export function lenziFrostMask(from: 'top' | 'play', start: number, end: number): string {
  const stops: string[] = [];
  for (let i = 0; i <= EASE_STOPS; i++) {
    const u = i / EASE_STOPS;
    const alpha = Math.round(lenziSmoothstep(u) * 1000) / 1000;
    const depth = start + u * (end - start);
    const at = from === 'top' ? depth * 100 : PLAY_FROST_REACH * (1 - depth);
    stops.push(`rgb(0 0 0 / ${alpha}) ${Math.round(at * 100) / 100}%`);
  }
  if (from === 'top') return `linear-gradient(to bottom, ${stops.join(', ')})`;
  return `radial-gradient(circle at calc(100% - 30px) calc(100% - 30px), ${stops.reverse().join(', ')})`;
}

/**
 * A deep frost (lenzi, 2026-12-15: "i blur sono ancora dei muri"): as high as the others, but the blur grows from
 * nothing at its top to whole only at `reach`, as a progressive blur: six blurs, each twice the last, each coming in
 * over its own window of the way, the windows overlapping, so no line shows; the tint and the grain on the same S curve
 * (or a later one), never a sharp edge.
 */
export function lenziDeepFrost({ from, reach, tintFrom, tintReach, blur, steps = DEEP_FROST_STEPS }: LenziDeepFrost): LenziDeepFrostLayers {
  const n = steps.length;
  const layers = steps.map((step, i) => ({
    blur: Math.round(blur * step * 100) / 100,
    mask: lenziFrostMask(from, (reach * i) / (n + 1), (reach * (i + 2)) / (n + 1)),
  }));
  return { layers, wash: lenziFrostMask(from, tintFrom, tintReach) };
}

/** The smoother S curve (smootherstep): flat at both ends to its second derivative, so its start shows less still. */
export function lenziSmootherstep(u: number): number {
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (x * (6 * x - 15) + 10);
}

/** How many stops an even frost's masks are drawn with: enough that the curve has no knee. */
const EVEN_STOPS = 24;

/** An even frost's layers: each blur with its own mask, then one mask for its tint and its grain. */
export interface LenziEvenFrostLayers {
  layers: { blur: number; mask: string }[];
  /** The tint's and the grain's mask: the same curve as the blur. */
  wash: string;
  /** The curve itself, 0 at its top edge to 1 where it is whole, at a share of the way in. */
  curve: (depth: number) => number;
}

/** A mask from a curve over the way in (0 its top, or the edge of its round; 1 its foot, or Play), many stops. */
export function lenziFrostCurveMask(from: 'top' | 'play', curve: (depth: number) => number, end = 1): string {
  const stops: string[] = [];
  for (let i = 0; i <= EVEN_STOPS; i++) {
    const depth = (i / EVEN_STOPS) * end;
    const alpha = Math.round(curve(depth) * 1000) / 1000;
    const at = from === 'top' ? depth * 100 : PLAY_FROST_REACH * (1 - depth);
    stops.push(`rgb(0 0 0 / ${alpha}) ${Math.round(at * 100) / 100}%`);
  }
  if (from === 'top') return `linear-gradient(to bottom, ${stops.join(', ')})`;
  return `radial-gradient(circle at calc(100% - 30px) calc(100% - 30px), ${stops.reverse().join(', ')})`;
}

/**
 * An even frost (lenzi, 2026-12-19: "la fine del blur, la sfumatura dello stesso e quanto questa é netta devono essere le
 * stesse, troppo netta"; before, "il fade/blur si estende più del grain che dovrebbe fadare di più"): the blur, the tint
 * and the grain on one curve, the smoother S from nothing at its top edge to whole at `reach`, so none of them starts
 * before the others or ends sharper. The blur follows it as the eye sees a blur, by its log: at a tenth of the curve
 * half a px, at half of it a seventh of the whole; each of the six blurs takes over where the last one is whole.
 * One blur alone (`layers` 1, lenzi 2026-12-20: "get the least costing one") has no lighter blur to grow through: on
 * the log its mask stayed nearly clear down to half the way (a seventh at half), the cover sharp under a tint and a
 * grain already there, then came in steeply; so it lies on the curve itself, the tint's and the grain's very mask.
 */
export function lenziEvenFrost({ from, reach, blur, steps = DEEP_FROST_STEPS }: { from: 'top' | 'play'; reach: number; blur: number; steps?: readonly number[] }): LenziEvenFrostLayers {
  const curve = (depth: number) => lenziSmootherstep(depth / reach);
  const wash = lenziFrostCurveMask(from, curve, reach);
  if (steps.length === 1) return { layers: [{ blur: Math.round(blur * steps[0]! * 100) / 100, mask: wash }], wash, curve };
  const blurs = steps.map((step) => blur * step);
  /** The blur the eye should see at a point of the curve: (1 + whole)^curve − 1, px. */
  const radius = (depth: number) => Math.pow(1 + blur, curve(depth)) - 1;
  const layers = blurs.map((b, i) => {
    const below = i === 0 ? 0 : blurs[i - 1]!;
    const share = (depth: number) => Math.min(1, Math.max(0, (radius(depth) - below) / (b - below)));
    return { blur: Math.round(b * 100) / 100, mask: lenziFrostCurveMask(from, share, reach) };
  });
  return { layers, wash, curve };
}

/**
 * The grain coming in as specks rather than all of it fainter (`grainIn` dissolve): a mask of noise held against the
 * curve, a speck there where the noise is under it, so at a tenth of the way a tenth of the grain is there, whole, and
 * none of it fainter; the specks a few px, their edges soft. As large as the frost (no view box: its px are the page's).
 * From its top, or round Play (`round`, the frost's size, px: the circle's middle 30 px in from its bottom right corner,
 * out to `PLAY_FROST_REACH` % of the way to its farthest corner, as the blur's and the tint's radial masks).
 */
export function lenziDissolveMask(curve: (depth: number) => number, reach: number, round?: { width: number; height: number }): string {
  const stops: string[] = [];
  let gradient: string;
  if (round) {
    // round Play: an offset o of the circle is the depth 1 − o (Play at its middle, whole; clear at its edge and past it)
    for (let i = 0; i <= EVEN_STOPS; i++) {
      const offset = i / EVEN_STOPS;
      const grey = Math.round(curve(1 - offset) * 255);
      stops.push(`<stop offset="${Math.round(offset * 10000) / 10000}" stop-color="rgb(${grey},${grey},${grey})"/>`);
    }
    const cx = round.width - 30;
    const cy = round.height - 30;
    const farthest = Math.hypot(Math.max(cx, round.width - cx), Math.max(cy, round.height - cy));
    const r = Math.round(farthest * PLAY_FROST_REACH) / 100;
    gradient = `<radialGradient id="c" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stops.join('')}</radialGradient>`;
  } else {
    for (let i = 0; i <= EVEN_STOPS; i++) {
      const depth = (i / EVEN_STOPS) * reach;
      const grey = Math.round(curve(depth) * 255);
      stops.push(`<stop offset="${Math.round(depth * 10000) / 10000}" stop-color="rgb(${grey},${grey},${grey})"/>`);
    }
    gradient = `<linearGradient id="c" x1="0" y1="0" x2="0" y2="1">${stops.join('')}</linearGradient>`;
  }
  // the curve (0..1) in the source, the noise (about 0.5 ± 0.1) in the other: 12 noise + 7.2 curve − 9.1, clamped, is a
  // soft threshold (width a twelfth of the noise), clear where the curve is 0, whole where it is 1, half way at half
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">` +
    `<defs>${gradient}` +
    `<filter id="d" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="7" result="n"/>` +
    `<feColorMatrix in="n" type="matrix" values="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1" result="g"/>` +
    `<feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0" k2="7.2" k3="12" k4="-9.1"/>` +
    `</filter></defs>` +
    `<rect width="100%" height="100%" fill="url(#c)" filter="url(#d)"/>` +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * One blur, or two, with no double picture (lenzi, 2026-12-20, B chosen: "get the least costing one"; then the double
 * seen close up: one 38 px blur coming in over two thirds of the frost is the sharp cover and the blurred one laid one
 * over the other behind the title, its grain and tint there before it). Proposals on the catalog's Spowk frost cost
 * page, until lenzi chooses; B, the frost's own one blur, stays the default.
 * - `soft`: one lighter blur (16 px), whole where the title starts: a light blur laid half over the sharp cover shows
 *   no second picture, the two are too alike, and behind the title nothing is sharp.
 * - `early`: the whole blur alone, whole just before the title starts (8 px above); a little more tint under the title.
 * - `two`: two blurs (6 and 24 px), whole a little into the title, to compare what a second one costs.
 * All of them: blur, tint and grain on one curve (the smoother S, from nothing at the frost's top edge to whole
 * `past` px below its `band`, where a media card's title starts), so none ends past the others or sharper; the tint a
 * hair darker (4 points).
 */
export type LenziFrostLookKey = 'soft' | 'early' | 'two';
export interface LenziFrostLookPlan {
  /** The whole blur, px (null: the frost's own). */
  blur: number | null;
  /** Its blurs, each a share of the whole one, the lightest first. */
  steps: readonly number[];
  /** How far below where its title starts (the frost's `band`) all of it is whole, px. */
  past: number;
  /** How much darker its tint is (added to its alpha, 0..1). */
  shade: number;
  /** A tint more under the title (its alpha, 0..1), coming in over `LENZI_FROST_UNDER_IN` px from where all is whole. */
  under: number;
}
export const LENZI_FROST_LOOKS: Readonly<Record<LenziFrostLookKey, LenziFrostLookPlan>> = {
  soft: { blur: 16, steps: [1], past: 0, shade: 0.04, under: 0 },
  early: { blur: null, steps: [1], past: -8, shade: 0.04, under: 0.1 },
  two: { blur: 24, steps: [1 / 4, 1], past: 8, shade: 0.04, under: 0 },
};
/** Over how many px the tint under the title comes in. */
export const LENZI_FROST_UNDER_IN = 40;

/** A mask from a curve over px from its top (0 at its top edge), whole from `whole` px on; many stops. */
export function lenziFrostPxMask(curve: (px: number) => number, whole: number, from = 0): string {
  const stops: string[] = [];
  for (let i = 0; i <= EVEN_STOPS; i++) {
    const px = from + (i / EVEN_STOPS) * (whole - from);
    stops.push(`rgb(0 0 0 / ${Math.round(curve(px) * 1000) / 1000}) ${Math.round(px * 100) / 100}px`);
  }
  return `linear-gradient(to bottom, ${stops.join(', ')})`;
}

/** A frost's layers for a look: each blur with its mask, the tint's and grain's mask, the tint under the title's. */
export interface LenziFrostLookLayers {
  layers: { blur: number; mask: string }[];
  wash: string;
  under: string | null;
}

/**
 * A look's layers, whole at `whole` px from its top: one blur on the curve itself (the tint's and the grain's very
 * mask); two, as the even frost's, by the blur the eye sees ((1 + whole)^curve − 1), each taking over where the one under
 * it is whole.
 */
export function lenziFrostLookLayers(plan: LenziFrostLookPlan, whole: number, ownBlur: number): LenziFrostLookLayers {
  const end = Math.max(1, whole);
  const curve = (px: number) => lenziSmootherstep(px / end);
  const wash = lenziFrostPxMask(curve, end);
  const blur = plan.blur ?? ownBlur;
  const blurs = plan.steps.map((step) => blur * step);
  const radius = (px: number) => Math.pow(1 + blur, curve(px)) - 1;
  const layers =
    blurs.length === 1
      ? [{ blur: Math.round(blurs[0]! * 100) / 100, mask: wash }]
      : blurs.map((b, i) => {
          const below = i === 0 ? 0 : blurs[i - 1]!;
          const share = (px: number) => Math.min(1, Math.max(0, (radius(px) - below) / (b - below)));
          return { blur: Math.round(b * 100) / 100, mask: lenziFrostPxMask(share, end) };
        });
  const under = plan.under > 0 ? lenziFrostPxMask((px) => lenziSmootherstep((px - end) / LENZI_FROST_UNDER_IN), end + LENZI_FROST_UNDER_IN, end) : null;
  return { layers, wash, under };
}

/**
 * Sets the look of every deep frost from its top inside it (`LENZI_FROST_LOOKS`; round Play and the others as they
 * are): on a page, a section, the home that holds the cards. None, or null: the frost's own.
 */
@Directive({ selector: '[lenziFrostLook]' })
export class LenziFrostLook {
  readonly lenziFrostLook = input<LenziFrostLookKey | null | ''>(null);
}

/**
 * The home's frost as a piece (lenzi, 2026-12-11, the catalog's home: "tieni queste impostazioni e aggiungile alla
 * home", "blur strong"; 2026-12-15, Spowk's card: "Usa lo stesso pezzo/effetto della Home del kit, non rifarlo"):
 * what is behind it frosted (blurred Strong, more saturated, a light dark tint) with the common static grain on it,
 * coming in over `band` px from its top (0: a sharp edge). As large as what holds it puts it.
 */
/**
 * What is behind a frost, when it stands still: an element all of whose box it fills, and how it is drawn (a card's
 * cover: `LenziCoverArt.picture`).
 */
export interface LenziFrostPicture {
  /** The element it fills, in the same positioned box as the frost. */
  element: HTMLElement;
  /** Draws it over 0, 0 to `width`, `height` (CSS px; the context is scaled for them). */
  draw(context: CanvasRenderingContext2D, width: number, height: number): void;
}

/** A still blur is drawn with its blur this many px wide: stretched, it is as smooth, with few px. */
const STILL_BLUR = 5;
/** The same over a whole window, where the change from the live blur must not be seen: more px. */
const SCREEN_BLUR = 14;
/**
 * And its radius there, for each px of the live one. Chrome's `backdrop-filter` blurs a picture it has halved until the
 * radius is small, and just past a halving it comes out a little less wide: at 56 px on a screen of density 1.25 (70 of
 * its px) a canvas matches it at 0.9 (measured: 0.4 levels of 255 apart, 1.1 at 1), at densities 1, 1.5 and 2 at 1.
 */
export function lenziScreenRadius(blur: number, density: number): number {
  const px = blur * density;
  return px > 0 && px / 2 ** Math.floor(Math.log2(px)) < 1.2 ? 0.9 : 1;
}

/** This browser blurs what it draws on a canvas (not Safari: there the frost stays live). */
export const lenziCanvasBlurs = () => typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;

/** Where an element's box is from `top`'s, in the layout's px: a scale or a move of what holds both does not count. */
function placeIn(element: HTMLElement): { x: number; y: number } {
  const at = { x: 0, y: 0 };
  for (let one: HTMLElement | null = element; one; one = one.offsetParent as HTMLElement | null) {
    at.x += one.offsetLeft;
    at.y += one.offsetTop;
  }
  return at;
}

/**
 * Blurs a small picture as `backdrop-filter` does what is behind it: past its edges it is its own mirror image, then the
 * frost's saturation and brightness. It keeps its canvases, so a picture that changes a few times a second makes none.
 */
export class LenziMirrorBlur {
  private small: HTMLCanvasElement | null = null;
  private wide: HTMLCanvasElement | null = null;

  /** A picture as large as `width` by `height` CSS px, blurred `blur` px, small, on `canvas`; false: nothing drawn. */
  draw(canvas: HTMLCanvasElement, picture: HTMLCanvasElement, width: number, height: number, blur: number): boolean {
    const target = canvas.getContext('2d', { alpha: false });
    if (!target || !width || !height || !picture.width || !picture.height) return false;
    const scale = blur > 0 ? Math.min(1, SCREEN_BLUR / blur) : 1;
    this.small ??= canvas.ownerDocument.createElement('canvas');
    sized(this.small, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
    const small = this.small.getContext('2d', { alpha: false })!;
    small.imageSmoothingQuality = 'high';
    small.drawImage(picture, 0, 0, this.small.width, this.small.height);
    this.spread(canvas, target, this.small, blur * scale * lenziScreenRadius(blur, canvas.ownerDocument.defaultView?.devicePixelRatio || 1));
    return true;
  }

  /** `under` blurred `blur` of its own px on `canvas`, as large as it. */
  spread(canvas: HTMLCanvasElement, target: CanvasRenderingContext2D, under: HTMLCanvasElement, blur: number): void {
    const { width: w, height: h } = under;
    // with its mirror images round it, as far as the blur reaches
    const reach = Math.ceil(3 * blur);
    this.wide ??= canvas.ownerDocument.createElement('canvas');
    sized(this.wide, w + 2 * reach, h + 2 * reach);
    const mirrors = this.wide.getContext('2d', { willReadFrequently: target.getContextAttributes?.().willReadFrequently ?? false })!;
    const columns = Math.ceil(reach / w);
    const rows = Math.ceil(reach / h);
    for (let i = -columns; i <= columns; i++) {
      for (let j = -rows; j <= rows; j++) {
        const flipX = i % 2 !== 0;
        const flipY = j % 2 !== 0;
        mirrors.setTransform(flipX ? -1 : 1, 0, 0, flipY ? -1 : 1, reach + (flipX ? i + 1 : i) * w, reach + (flipY ? j + 1 : j) * h);
        mirrors.drawImage(under, 0, 0);
      }
    }
    sized(canvas, w, h);
    target.filter = `blur(${blur}px) saturate(${FROST_SATURATE}) brightness(${FROST_BRIGHTNESS})`;
    target.drawImage(this.wide, -reach, -reach);
  }
}

/** A canvas of this size, cleared only when it has another. */
function sized(canvas: HTMLCanvasElement, width: number, height: number): void {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

/**
 * The picture under `frost`, blurred as `backdrop-filter` does (what is past the frost's edges is its own picture
 * mirrored), small, on `canvas`.
 */
function drawStill(canvas: HTMLCanvasElement, frost: HTMLElement, picture: LenziFrostPicture, blur: number): void {
  const width = frost.offsetWidth;
  const height = frost.offsetHeight;
  if (!width || !height) return;
  const scale = Math.min(1, STILL_BLUR / blur);
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  // the part of the picture under the frost
  const under = frost.ownerDocument.createElement('canvas');
  under.width = w;
  under.height = h;
  const context = under.getContext('2d', { willReadFrequently: true });
  // drawn by the page's thread, kept as a plain picture in its card's own layer (not a layer of the GPU's each)
  const target = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || !target) return;
  const a = placeIn(frost);
  const b = placeIn(picture.element);
  context.setTransform(w / width, 0, 0, h / height, ((b.x - a.x) * w) / width, ((b.y - a.y) * h) / height);
  context.imageSmoothingQuality = 'high';
  picture.draw(context, picture.element.offsetWidth, picture.element.offsetHeight);
  new LenziMirrorBlur().spread(canvas, target, under, blur * scale);
}

@Component({
  selector: 'lenzi-frost',
  templateUrl: './frost.html',
  styleUrl: './frost.css',
  host: {
    'aria-hidden': 'true',
    '[attr.data-from]': 'from()',
    '[attr.data-curve]': 'curve()',
    '[style.--lenzi-frost-blur.px]': 'blur()',
    '[style.--lenzi-frost-band.px]': 'band()',
    '[style.--lenzi-frost-tint]': 'tintCss()',
    '[style.--lenzi-frost-grain]': 'grain',
    '[style.--lenzi-frost-saturate]': 'look.saturate',
    '[style.--lenzi-frost-brightness]': 'look.brightness',
    '[style.--lenzi-frost-grain-tile.px]': 'look.tile',
    '[style.--lenzi-frost-grain-opacity]': 'look.opacity',
    '[style.--lenzi-frost-veil]': 'veil()',
  },
})
export class LenziFrost {
  /** How much what is behind is blurred, px; the home's Strong when not said. */
  readonly blur = input(HOME_FROST.blur, { transform: numberAttribute });
  /** Over how many px from its top it comes in (clear to whole); 0: a sharp edge. */
  readonly band = input(0, { transform: numberAttribute });
  /**
   * The side it comes in from: its top (a foot's frost), its right (a column's beside a picture: a low media card,
   * lenzi 2026-12-15, "questi mostrano troppo poco l'immagine"), or round from its bottom right corner, where a card's
   * Play is (`play`: a small square card, lenzi 2026-12-15, "un radiale che parte dal play"; `band` not used).
   */
  readonly from = input<'top' | 'right' | 'play'>('top');
  /**
   * How it comes in over its band (from the top, or round Play): as the home's (`home`: clear, then whole from the
   * band's last third), on an ease curve, no edge to it (`eased`: lenzi 2026-12-15, "è troppo netta così"), or as a
   * progressive blur (`progressive`: lenzi 2026-12-15, "il blur deve sì arrivare alla stessa altezza, ma il blur deve
   * essere meno netto"): the blur itself grows, an eighth, a quarter, half, whole, each step a little further in, the
   * tint and the grain on the ease curve. Never higher than `home`: the same band.
   */
  readonly curve = input<'home' | 'eased' | 'progressive' | 'deep'>('home');
  /**
   * A deep frost's reach (`curve` deep; lenzi, 2026-12-15: "i blur sono ancora dei muri"): the share of its height
   * (round Play: of its round) where its blur is whole; above, it grows from nothing, from its top edge.
   */
  readonly reach = input(0.6, { transform: numberAttribute });
  /** A deep frost's tint and grain: where they start coming in and where they are whole (shares, as `reach`). */
  readonly tintFrom = input(0, { transform: numberAttribute });
  readonly tintReach = input<number | null>(null);
  /**
   * How much of a deep frost's tint and grain lies over it, 0..1 (lenzi, 2026-12-15: "abbassa i blur per permetter che
   * si veda l'immagine", "non esagerato troppo"): less, and the cover shows through, its shapes and colours.
   */
  readonly veil = input(1, { transform: numberAttribute });
  /** A colour over the frost (a cover's, for a featured item), or the home's light dark tint. */
  readonly tint = input<string | null>(null);
  /**
   * A deep frost's blur, tint and grain on one curve (lenzi, 2026-12-19: "la fine del blur, la sfumatura dello stesso e
   * quanto questa é netta devono essere le stesse"): `lenziEvenFrost`, whole at `reach`; `tintFrom` and `tintReach` not
   * used. Its tint as strong as `shade`, its grain as `veil`.
   */
  readonly even = input(false, { transform: booleanAttribute });
  /**
   * An even frost's grain: fainter towards its top (`fade`), or fewer specks of it, each whole (`dissolve`). Round Play
   * the specks need the frost's size: it is measured (a ResizeObserver, only then), and until it is known, or with
   * nothing to measure it with, the grain fades.
   */
  readonly grainIn = input<'fade' | 'dissolve'>('fade');
  /** How much of its tint lies over it, 0..1: the home's 0.2 of its dark tint, 0.46 of a colour, when not said. */
  readonly shade = input<number | null>(null);
  /**
   * How many blurs a deep frost is drawn with (lenzi, 2026-12-19: "lagga tutto"; proposals on the catalog's Spowk frost
   * cost page, until lenzi chooses): each is a layer of its own the browser draws again at every frame of a scroll.
   * Six, as chosen, when not said; fewer, from the same lightest to the same whole (`lenziFrostSteps`).
   */
  readonly layers = input(DEEP_FROST_STEPS.length, { transform: numberAttribute });

  /**
   * What is behind it, when that stands still and is all there is (a card's cover): a deep frost of one blur then blurs
   * it once, not live (2026-12-21, "lagga troppo": a live blur is worked out again at every picture of the page, more
   * than half of the GPU's work on Spowk's home). It looks the same. None, more blurs, or a browser that cannot: live.
   */
  readonly picture = input<LenziFrostPicture | null>(null);

  protected readonly tintCss = computed(() => {
    const tint = this.tint();
    const shade = this.shade();
    if (tint) return `color-mix(in srgb, ${tint} ${Math.round((shade ?? 0.46) * 1000) / 10}%, transparent)`;
    return shade === null ? FROST_TINT_CSS : `rgb(${FROST_TINT.join(' ')} / ${shade})`;
  });
  /** An even frost's layers and masks (its grain's a dissolve from its top when asked). */
  protected readonly evenFrost = computed(() => {
    const from = this.from() === 'play' ? 'play' : 'top';
    const reach = from === 'play' ? PLAY_FROST_WHOLE : this.reach();
    const frost = lenziEvenFrost({ from, reach, blur: this.blur(), steps: lenziFrostSteps(this.layers()) });
    const size = this.size();
    const round = from === 'play' && size && size.width > 0 && size.height > 0 ? size : undefined;
    const dissolve = this.grainIn() === 'dissolve' && (from === 'top' || !!round);
    return { ...frost, grain: dissolve ? lenziDissolveMask(frost.curve, reach, round) : frost.wash, dissolve };
  });
  /** The look set round it (`LenziFrostLook`), for a deep frost from its top: its layers, its tint a hair darker. */
  private readonly lookHolder = inject(LenziFrostLook, { optional: true });
  protected readonly lookFrost = computed(() => {
    const key = this.lookHolder?.lenziFrostLook();
    if (!key || this.curve() !== 'deep' || this.from() !== 'top') return null;
    const plan = LENZI_FROST_LOOKS[key];
    const frost = lenziFrostLookLayers(plan, this.band() + plan.past, this.blur());
    const tint = this.tint();
    const shade = this.shade();
    const tintCss = tint
      ? `color-mix(in srgb, ${tint} ${Math.round(((shade ?? 0.46) + plan.shade) * 1000) / 10}%, transparent)`
      : `rgb(${FROST_TINT.join(' ')} / ${Math.round(((shade ?? FROST_TINT_ALPHA) + plan.shade) * 1000) / 1000})`;
    return { ...frost, tintCss, underCss: `rgb(${FROST_TINT.join(' ')} / ${plan.under})` };
  });
  /** Its size, px, measured only for an even frost whose grain scatters round Play (its specks are drawn for it). */
  private readonly size = signal<{ width: number; height: number } | null>(null);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let observer: ResizeObserver | null = null;
    effect(() => {
      const needed = this.curve() === 'deep' && this.even() && this.grainIn() === 'dissolve' && this.from() === 'play';
      if (needed && !observer && typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(([entry]) => {
          const box = entry!.contentRect;
          const width = Math.round(box.width);
          const height = Math.round(box.height);
          const last = untracked(this.size);
          if (!last || last.width !== width || last.height !== height) this.size.set({ width, height });
        });
        observer.observe(host);
      } else if (!needed && observer) {
        observer.disconnect();
        observer = null;
      }
    });
    inject(DestroyRef).onDestroy(() => observer?.disconnect());
    // a still blur: drawn when its box or the picture's has a size, and again when either changes
    effect((onCleanup) => {
      const canvas = this.stillCanvas()?.nativeElement;
      const picture = this.picture();
      const blur = this.still();
      if (!canvas || !picture || blur === null || typeof ResizeObserver === 'undefined') return;
      const sizes = new ResizeObserver(() => drawStill(canvas, host, picture, blur));
      sizes.observe(host);
      sizes.observe(picture.element);
      onCleanup(() => sizes.disconnect());
    });
    // far from the screen (or the strip it is in), not drawn: an attribute, not a binding, so no change detection
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const View = host.ownerDocument.defaultView?.IntersectionObserver;
      if (!View) return;
      const seen = new View((entries) => host.toggleAttribute('data-away', !(entries.at(-1)?.isIntersecting ?? true)), {
        rootMargin: `${LENZI_FROST_NEAR}px`,
        scrollMargin: `${LENZI_FROST_NEAR_SCROLLER}px`,
      } as IntersectionObserverInit);
      seen.observe(host);
      destroyRef.onDestroy(() => seen.disconnect());
    });
  }
  protected readonly deep = computed(() => {
    const reach = this.reach();
    const tintReach = this.tintReach() ?? reach;
    const steps = lenziFrostSteps(this.layers());
    if (this.from() !== 'play') return lenziDeepFrost({ from: 'top', reach, tintFrom: this.tintFrom(), tintReach, blur: this.blur(), steps });
    // round Play: whole only near it; the tint as much later as from the top
    const scale = PLAY_FROST_WHOLE / reach;
    return lenziDeepFrost({
      from: 'play',
      reach: PLAY_FROST_WHOLE,
      tintFrom: Math.min(1, this.tintFrom() * scale),
      tintReach: Math.min(1, tintReach * scale),
      blur: this.blur(),
      steps,
    });
  });
  /** Its one blur, px, blurred once from `picture`; null: live. */
  protected readonly still = computed(() => {
    if (!this.picture() || this.curve() !== 'deep' || this.from() === 'right' || !lenziCanvasBlurs()) return null;
    const layers = this.lookFrost()?.layers ?? (this.even() ? this.evenFrost().layers : this.deep().layers);
    return layers.length === 1 && layers[0]!.blur > 0 ? layers[0]!.blur : null;
  });
  private readonly stillCanvas = viewChild<ElementRef<HTMLCanvasElement>>('stillCanvas');
  protected readonly grain = staticGrainImage();
  protected readonly look = { saturate: FROST_SATURATE, brightness: FROST_BRIGHTNESS, tile: STATIC_GRAIN_TILE, opacity: STATIC_GRAIN_OPACITY };
}
