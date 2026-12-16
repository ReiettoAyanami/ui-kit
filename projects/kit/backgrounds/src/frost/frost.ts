import { Component, computed, input, numberAttribute } from '@angular/core';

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
 * The settings lenzi chose for the catalog's home: the frost starts `raise` px above the hero's foot, comes in over
 * `band` px (clear at its top, whole at its foot, a plain gradient), blurred `blur` px (Strong).
 */
export const HOME_FROST = { raise: 56, band: 100, blur: 56 } as const;

/** A deep frost's blurs, each a share of the whole one, the lightest first (each twice the last). */
export const DEEP_FROST_STEPS: readonly number[] = [1 / 32, 1 / 16, 1 / 8, 1 / 4, 1 / 2, 1];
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
export function lenziDeepFrost({ from, reach, tintFrom, tintReach, blur }: LenziDeepFrost): LenziDeepFrostLayers {
  const n = DEEP_FROST_STEPS.length;
  const layers = DEEP_FROST_STEPS.map((step, i) => ({
    blur: Math.round(blur * step * 100) / 100,
    mask: lenziFrostMask(from, (reach * i) / (n + 1), (reach * (i + 2)) / (n + 1)),
  }));
  return { layers, wash: lenziFrostMask(from, tintFrom, tintReach) };
}

/**
 * The home's frost as a piece (lenzi, 2026-12-11, the catalog's home: "tieni queste impostazioni e aggiungile alla
 * home", "blur strong"; 2026-12-15, Spowk's card: "Usa lo stesso pezzo/effetto della Home del kit, non rifarlo"):
 * what is behind it frosted (blurred Strong, more saturated, a light dark tint) with the common static grain on it,
 * coming in over `band` px from its top (0: a sharp edge). As large as what holds it puts it.
 */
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

  protected readonly tintCss = computed(() => {
    const tint = this.tint();
    return tint ? `color-mix(in srgb, ${tint} 46%, transparent)` : FROST_TINT_CSS;
  });
  protected readonly deep = computed(() => {
    const reach = this.reach();
    const tintReach = this.tintReach() ?? reach;
    if (this.from() !== 'play') return lenziDeepFrost({ from: 'top', reach, tintFrom: this.tintFrom(), tintReach, blur: this.blur() });
    // round Play: whole only near it; the tint as much later as from the top
    const scale = PLAY_FROST_WHOLE / reach;
    return lenziDeepFrost({
      from: 'play',
      reach: PLAY_FROST_WHOLE,
      tintFrom: Math.min(1, this.tintFrom() * scale),
      tintReach: Math.min(1, tintReach * scale),
      blur: this.blur(),
    });
  });
  protected readonly grain = staticGrainImage();
  protected readonly look = { saturate: FROST_SATURATE, brightness: FROST_BRIGHTNESS, tile: STATIC_GRAIN_TILE, opacity: STATIC_GRAIN_OPACITY };
}
