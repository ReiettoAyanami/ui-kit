// The Liquid Glass of one element, as a plain object: its filter drawn for its size and corners, its edge lit by the
// light under it. `lenziLiquidGlass` makes one for its element; `provideLenziLiquidGlass()` one for every surface of the
// app (2026-11-25). A plain module (no schematic makes one).
import { LenziGlassSurface, LenziLiquidGlassMaps, LenziLiquidGlassShape, largestShift, liquidGlassMaps, liquidGlassOutlineMaps } from './liquid-glass-maps';

const SVG = 'http://www.w3.org/2000/svg';
/** How many frames apart the glass looks at its corners again (about half a second), when `check` is called each frame. */
const RADIUS_FRAMES = 30;
/** How often a glass looks at its corners again, ms (`look`): about twice a second, by a timer, never a frame. */
export const LENZI_GLASS_LOOK_EVERY = 500;

/**
 * Where the glass takes each pixel from, in px of the screen past the point it bends to (a tap: the map moved that far).
 * Chromium's bending takes the pixel whose top left corner is at or before that point, never a mix of two, nor the
 * nearest: what a glass bent came out half a px up and left, and a thumb showed more of what lies over a track than
 * under it (lenzi, 2026-12-01, a switch held: a dark bar on one side only; measured, three rows over and a half under,
 * as even as the px allow once the taps were moved half a px down and right). So every glass takes from half a px down
 * and right of the point: the pixel nearest it (FLAT_TAPS).
 */
export const FLAT_TAPS: readonly (readonly [number, number])[] = [[0.5, 0.5]];

/**
 * Where a dome takes each pixel from, twice, round the point it bends to (half a px past it, FLAT_TAPS): a GPU's 2×
 * antialiasing (lenzi, 2026-11-27, of a slider's lens on a screen of density 1: "è normale che il vetro sotto sta
 * pixelato?", then "ma perchè è pixelato?"). A dome magnifies (a slider's lens up to 1.8 times), so some pixels came out
 * twice and some once, steps on every slanted edge. The two averaged, a point between two pixels is a mix of them.
 * Measured with the slider lens's map over a wave, against the same bent smoothly (0 to 255): one pixel 13.5 off,
 * blurred 0.8 px after it 15.9 (soft, still stepped), these two 8.9, four 7.5. On an Intel UHD, 60 lenses: two cost what
 * that blur did (38 frames a second against 39), four half as much again (25).
 */
export const DOME_TAPS: readonly (readonly [number, number])[] = [
  [0.25, 0.25],
  [0.75, 0.75],
];

/**
 * Where a glass takes each pixel from while it is seen whole (a thumb held: lenzi, 2026-12-01, on a screen of density 1:
 * "l'effetto dei piccoli pomelli rimane fatto male e sgranato"; then, of a copy of the rail drawn sharp in the lens
 * instead, "vedi che l'effetto sui pomelli non si vede?", "Prediligi solo la qualità adesso"): sixteen points spread
 * evenly over a whole pixel of the screen past the point it bends to (FLAT_TAPS), averaged. Each takes the pixel its
 * point lies in, and over a whole pixel they mix the pixels round the point as near as it is to each: what is behind
 * bent as smoothly as a picture the GPU enlarges, in sixteenths. Two taps (DOME_TAPS) reached across half a pixel only:
 * three shades between two pixels, steps. Only while it is seen (`fine`): sixteen bendings a frame for each lens.
 */
export const FINE_TAPS: readonly (readonly [number, number])[] = [0.125, 0.375, 0.625, 0.875].flatMap((y) =>
  [0.125, 0.375, 0.625, 0.875].map((x) => [x, y] as const),
);
let made = 0;

/**
 * The dynamic highlights of Liquid Glass (the light under its edge, at every frame, and its rim's reflection): off in the
 * kit (lenzi, 2026-12-04: "togli anche highlight dinamici"; the glass is a gimmick, 2026-12-03: "alleggerire
 * l'interfaccia per poter permettere a tutti"); on in an app of Liquid Glass (`provideLenziLiquidGlass()`) or with
 * `provideLenziDynamicLight()`. Read when a glass draws its filter.
 */
let glassHighlights = false;

/** Turns the dynamic highlights of Liquid Glass on or off, for the glass drawn from now on. */
export function lenziGlassHighlights(on: boolean): void {
  glassHighlights = on;
}

/** How the glass bends and shines (the directive's inputs). */
export interface LenziLiquidGlassSettings {
  bezel: number;
  thickness: number;
  ior: number;
  refraction: number;
  surface: LenziGlassSurface;
  blur: number;
  saturation: number;
  /**
   * How bright the edge gets where the light under it is full, 0 to 1 (kube.io's "specular opacity"): the light of what
   * is under the glass, on the side it is on (lenzi, 2026-11-26: "la direzione della luce deve cambiare rispetto a quello
   * che sta sotto, no il mouse").
   */
  specularOpacity: number;
  /** How saturated the copy of what is behind is, on the edge (kube.io's "specular saturation"): the edge takes its colour. */
  specularSaturation: number;
  /** How far round each point of the edge the light under it is gathered, px: wider, a light farther in lights the edge. */
  lightReach: number;
  /**
   * How much of the edge's light it has with nothing bright under it, 0 to 1 (LIGHT_BASE, 0.1: the shape just reads). A
   * small control over a dark glass panel takes more, the same all round, so it shows as glass (lenzi, 2026-11-26: "la barra di ricerca nella overview non é glass e non il pomello del toggle ancora non lo é, o comunque si vede poco"); the light
   * under it adds to it as on any glass.
   */
  lightBase: number;
  /**
   * 0: the edge's light is what is under it, bright past the page's dark colour (a panel's: over the dark page a light
   * under it lights it). More: what is under it brighter than what lies round it, gathered over that many px (a control's;
   * lenzi, 2026-11-27, "sti cazzo di bordi non sono come ti ho chiesto ieri": a capsule on its light track was lit all
   * round, a ring again, while a slider's bright wave under a thumb's edge lit nothing): a light thing under its edge
   * lights it there, the surface it sits on never.
   */
  lightAround?: number;
  /**
   * How much it disperses light, 0 to 1 (ybouane's "chromatic aberration", lenzi 2026-11-26): blue bent a little more
   * than the rest, red a little less, each by its own refractive index (`colourShares`; 1: Abbe number 10, ABBE_AT_FULL),
   * so where the light under its edge ends it ends in a fringe of colour. 0: none (and no cost).
   */
  chromaticAberration: number;
  /** Brighter or darker than what is behind, -0.5 to 0.5 (ybouane's "brightness"). 0: as it is. */
  brightness: number;
  /** A fine ripple all over it, 0 to 1 (ybouane's "distortion": rough glass). 0: smooth. */
  distortion: number;
  /**
   * Curved all over, a dome, as a real pill (lenzi, 2026-11-26: "le pillole così voglio che siano più rotonde sopra come
   * una pillola vera, senza che si tagli a metà"): its bezel reaches its middle (half its smaller side), no flat middle
   * where what is behind shows cut in two (a slider's thumb: the filled rail on one side, the empty on the other), and a
   * circle's profile (a pill's), not the squircle's flat top. The kit's thumbs and capsules. ybouane's "dome" bevel.
   */
  dome: boolean;
  /**
   * Each pixel of what it bends from sixteen points (FINE_TAPS; lenzi, 2026-12-01: "Prediligi solo la qualità adesso"):
   * true, always (a small glass always seen: the search field); `'held'`, while it is seen whole (a thumb: `fine()`);
   * none, one point (two for a dome). Sixteen bendings a frame: never a panel's.
   */
  fine?: boolean | 'held';
  /**
   * kube.io's specular layer (lenzi, 2026-12-01, of kube.io's slider: "come mai il nostro non ha questa specie di
   * riflesso?"): its edge shows, all round, what the glass shows there, saturated (`specularSaturation`), as much as this
   * (0 to 1): a thumb over a blue rail has a blue rim, over the dark page none. Before the light under it lights the
   * edge (as every glass's). 0: none (the panels').
   */
  reflection?: number;
  /**
   * Its bezel may take from as far in as its middle (`bendLimit` as a distance: feDisplacementMap moves a pixel half its
   * scale at most, and the limit was a scale, half of that). A slider's knob, whose rim must reach the rail under its
   * middle (kube.io's slider: its rim blue all round). Every other glass keeps the half it was tuned with.
   */
  reachMiddle?: boolean;
  glassPath: string | null;
  glassViewBox: string;
  /** Its dynamic highlights (the light on its edge, its rim's reflection); unset: the app's (`lenziGlassHighlights`). */
  highlights?: boolean;
  /**
   * What it shows in its own CSS `color`, each pixel's lightness kept (white stays white, black black, a grey icon takes
   * the colour): the tab bar's lens, whose tabs under it show in the accent as the App Store's (lenzi, 2026-12-05: "Fallo
   * come la barra del play store, vedi come viene?"). Unset: what is behind in its own colours.
   */
  inColour?: boolean;
}

export const LIQUID_GLASS_SETTINGS: LenziLiquidGlassSettings = {
  bezel: 28,
  thickness: 56,
  ior: 1.5,
  refraction: 1,
  surface: 'squircle',
  blur: 0.2,
  saturation: 1,
  specularOpacity: 0.5,
  specularSaturation: 6,
  lightReach: 24,
  lightBase: 0,
  lightAround: 0,
  chromaticAberration: 0,
  brightness: 0,
  distortion: 0,
  dome: false,
  glassPath: null,
  glassViewBox: '0 0 100 100',
};

/** A piece of one of a glass's maps: a picture (a data URL) and where it lies in the glass, px (stretched to fit). */
export interface LenziGlassTile {
  href: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A glass's map as pieces to lay in its filter (red and green its bending, blue the line on its edge), and the largest
 * shift (the bending's scale). One map, not three: every picture the filter lays is drawn again at every frame the page
 * draws, as large as the glass (measured 2026-11-26: three maps of whole pictures under six cards took the page from 200
 * to 51 frames a second, nine pieces of each to 118).
 */
export interface LenziGlassTiles {
  map: LenziGlassTile[];
  scale: number;
}

/**
 * A glass larger than this, px², has its map made in pieces (lenziGlassPage's pane is as tall as its page; and every
 * card of a page is glass, lenzi, 2026-11-26: "Non c'è ancora nulla che sia stato convertito in liquid glass, come i
 * pannelli"): the pieces of one corner's radius are drawn once and shared by every glass with those corners, and the
 * filter draws a few small pictures instead of one as large as the glass. Small glass too (2026-11-26, every panel glass,
 * the previews of the Components page: one picture each took the page from 5 to 10 ms a frame on the RTX, in pieces 7):
 * only a glass too small or narrow for its corners is one picture.
 */
export const SLICE_AREA = 4_000;

/** The pictures of the pieces, by what they are made of (the corners, the bezel, the optics): shared by every glass. */
const PIECES = new Map<string, { map: string[]; scale: number }>();
const MOST_PIECES = 64;

/** Pixels (RGBA, `width` a row) as a data URL. */
function pictureOf(document: Document, data: Uint8ClampedArray, width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  return canvas.toDataURL();
}

/** The map, one picture as large as the glass. */
function wholeTiles(maps: LenziLiquidGlassMaps, document: Document): LenziGlassTiles {
  return { map: [{ href: pictureOf(document, maps.displacement, maps.width, maps.height), x: 0, y: 0, width: maps.width, height: maps.height }], scale: maps.scale };
}

/** The maps of glass of any shape (a path), by size, optics and path: a knob's blob turns through a few of them, again and again. */
const OUTLINES = new Map<string, LenziGlassTiles>();

/**
 * Pictures the browser has decoded already: a filter is given a new one only once it is (2026-11-26: a filter pointed at
 * a picture not decoded yet is drawn a frame without it, bent by nothing: the flicker of a glass drawn again).
 */
const DECODED = new Set<string>();
const MOST_DECODED = 512;

/** Every picture decoded, then `then` (at once when they are, or when this browser cannot say). */
function whenDecoded(document: Document, hrefs: readonly string[], then: () => void): void {
  const View = document.defaultView?.Image;
  const fresh = hrefs.filter((href) => !DECODED.has(href));
  if (!fresh.length || !View || typeof View.prototype.decode !== 'function') {
    then();
    return;
  }
  void Promise.all(
    fresh.map((href) => {
      const picture = new View();
      picture.src = href;
      return picture.decode().catch(() => undefined);
    }),
  ).then(() => {
    for (const href of fresh) {
      if (DECODED.size >= MOST_DECODED) DECODED.delete(DECODED.values().next().value!);
      DECODED.add(href);
    }
    then();
  });
}

/**
 * A glass's corners (lenzi, 2026-11-26: "i border-radius qui sono impostati male. Usa la formula giusta per ogni tipo
 * arrotondazione differente"): their radii across and down, px (an ellipse's when the gaps round what it holds differ),
 * and their shape, CSS corner-shape's: `round` a circle's or an ellipse's arc, `squircle` a superellipse of exponent 4.
 */
export interface LenziGlassCorner {
  rx: number;
  ry: number;
  shape: 'round' | 'squircle';
}

/**
 * How many times the gap a corner d px inside another has its radius shrink, to be concentric with it: the gap is d
 * across the corner too, where it is widest (the diagonal). (1 − 2^−1/2) / (1 − 2^−1/n), n the corner's exponent: 1 for
 * a round corner (R − d), 1.84 for a squircle (its curve is flatter, it reaches nearer its corner).
 */
export const SQUIRCLE_CONCENTRIC = (1 - 2 ** -0.5) / (1 - 2 ** -0.25);

export function concentric(shape: LenziGlassCorner['shape']): number {
  return shape === 'squircle' ? SQUIRCLE_CONCENTRIC : 1;
}

/** The corners of an element of this size, from its computed style (its top left corner: one for all four). */
export function cornerOf(style: CSSStyleDeclaration | undefined, width: number, height: number): LenziGlassCorner {
  const [across = '0', down = across] = (style?.borderTopLeftRadius || '0').trim().split(/\s+/);
  const length = (value: string, of: number) => (value.endsWith('%') ? (parseFloat(value) / 100) * of : parseFloat(value)) || 0;
  const shapeName = `${style?.getPropertyValue('corner-top-left-shape') ?? ''} ${style?.getPropertyValue('corner-shape') ?? ''}`;
  const rx = Math.max(0, length(across, width));
  const ry = Math.max(0, length(down, height));
  // radii larger than the box are scaled down together, by one factor, as CSS does (a 999px radius is a pill, never an
  // ellipse: lenzi, 2026-12-05, the tab lens held: "diventa un ovale non una pillola")
  const fit = Math.min(1, rx > 0 ? width / (2 * rx) : 1, ry > 0 ? height / (2 * ry) : 1);
  return {
    rx: rx * fit,
    ry: ry * fit,
    shape: /squircle|superellipse\(2\)/.test(shapeName) ? 'squircle' : 'round',
  };
}

export function cornerKey(corner: LenziGlassCorner): string {
  return `${corner.shape} ${corner.rx.toFixed(2)} ${corner.ry.toFixed(2)}`;
}

/** What a box of this size and these corners covers, one alpha a pixel, drawn by a canvas; null without one. */
function boxInside(document: Document, width: number, height: number, corner: LenziGlassCorner): Uint8ClampedArray | null {
  const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
  if (!context) return null;
  const { rx, ry } = corner;
  // a corner's quarter, centred on (cx, cy), from angle a: an ellipse's, or a superellipse of exponent 4
  // (|x/rx|^4 + |y/ry|^4 = 1)
  const curve = (cx: number, cy: number, a: number) => {
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t = a + ((Math.PI / 2) * i) / steps;
      const c = Math.cos(t);
      const n = Math.sin(t);
      const x = corner.shape === 'squircle' ? Math.sign(c) * Math.sqrt(Math.abs(c)) : c;
      const y = corner.shape === 'squircle' ? Math.sign(n) * Math.sqrt(Math.abs(n)) : n;
      context.lineTo(cx + x * rx, cy + y * ry);
    }
  };
  context.beginPath();
  curve(width - rx, ry, -Math.PI / 2);
  curve(width - rx, height - ry, 0);
  curve(rx, height - ry, Math.PI / 2);
  curve(rx, ry, Math.PI);
  context.closePath();
  context.fill();
  const pixels = context.getImageData(0, 0, width, height).data;
  const inside = new Uint8ClampedArray(width * height);
  for (let i = 0; i < inside.length; i++) inside[i] = pixels[i * 4 + 3]!;
  return inside;
}

/**
 * The maps of a box with these corners: a round corner of one radius from its exact distance (liquidGlassMaps), any
 * other (an ellipse's, a squircle's) from its outline drawn into pixels, as the cat's: the bezel follows the corner the
 * browser draws.
 */
function boxMaps(width: number, height: number, corner: LenziGlassCorner, optics: Omit<LenziLiquidGlassShape, 'width' | 'height' | 'radius'>, document: Document): LenziLiquidGlassMaps {
  if (corner.shape === 'round' && Math.abs(corner.rx - corner.ry) < 0.5) return liquidGlassMaps({ width, height, radius: corner.rx, ...optics });
  const inside = boxInside(document, width, height, corner);
  return inside ? liquidGlassOutlineMaps({ width, height, inside, ...optics }) : liquidGlassMaps({ width, height, radius: Math.min(corner.rx, corner.ry), ...optics });
}

/**
 * The whole map of a box, made once for every glass of that size, corners and optics (2026-11-26: every card's preview
 * of the Components page is a glass now, fifty of one size; each made its own, 275 ms each in headless Chrome).
 */
const WHOLES = new Map<string, LenziGlassTiles>();

function sharedWholeTiles(width: number, height: number, corner: LenziGlassCorner, optics: Omit<LenziLiquidGlassShape, 'width' | 'height' | 'radius'>, document: Document): LenziGlassTiles {
  const key = `${width}x${height}|${cornerKey(corner)}|${optics.bezel}|${optics.thickness}|${optics.ior}|${optics.surface}|${optics.line ?? 1}`;
  let tiles = WHOLES.get(key);
  if (!tiles) {
    tiles = wholeTiles(boxMaps(width, height, corner, optics, document), document);
    if (WHOLES.size >= MOST_PIECES) WHOLES.delete(WHOLES.keys().next().value!);
    WHOLES.set(key, tiles);
  }
  return tiles;
}

/**
 * The map of a large rounded box in nine pieces (lenzi, 2026-11-25: "I pannelli dietro ... devono essere in vetro": a
 * page's pane is thousands of px tall, its map would be millions of px drawn in script): the map of a small box with the
 * same corners and bezel, cut into its four corners, its four sides (one px across, stretched along the glass) and its
 * middle (one px, stretched). Past the corners the glass is the same all along its sides, so the pieces are the same
 * map. Each piece overlaps the next by one px of the same colours (opaque: the upper one is all there is): no seam where
 * they meet. Null when the glass is small (one picture) or too narrow for its corners.
 */
export function slicedTiles(
  width: number,
  height: number,
  corner: LenziGlassCorner,
  optics: Omit<LenziLiquidGlassShape, 'width' | 'height' | 'radius'>,
  document: Document,
): LenziGlassTiles | null {
  const cuts = glassCuts(width, height, Math.max(corner.rx, corner.ry), optics.bezel);
  if (!cuts) return null;
  const side = cuts.side;
  const key = `${side}|${cornerKey(corner)}|${optics.bezel}|${optics.thickness}|${optics.ior}|${optics.surface}|${optics.line ?? 1}`;
  let pictures = PIECES.get(key);
  if (!pictures) {
    const maps = boxMaps(side, side, corner, optics, document);
    const map = cuts.pieces.map(([fx, fy, fw, fh]) => {
      const piece = new Uint8ClampedArray(fw * fh * 4);
      for (let row = 0; row < fh; row++) piece.set(maps.displacement.subarray(((fy + row) * side + fx) * 4, ((fy + row) * side + fx + fw) * 4), row * fw * 4);
      return pictureOf(document, piece, fw, fh);
    });
    pictures = { map, scale: maps.scale };
    if (PIECES.size >= MOST_PIECES) PIECES.delete(PIECES.keys().next().value!);
    PIECES.set(key, pictures);
  }
  return { map: cuts.pieces.map(([, , , , x, y, w, h], k) => ({ href: pictures.map[k]!, x, y, width: w, height: h })), scale: pictures.scale };
}

/**
 * Where the nine pieces of a large glass come from and go: the small box's side (px), and for each piece, the middle
 * first and the corners last, `[from x, from y, width, height]` in the small box's maps and `[x, y, width, height]` in
 * the glass. Null when the glass is not larger than SLICE_AREA, or too narrow for its corners.
 */
export function glassCuts(width: number, height: number, radius: number, bezel: number): { side: number; pieces: [number, number, number, number, number, number, number, number][] } | null {
  const c = Math.ceil(Math.max(radius, bezel)) + 2;
  if (width * height <= SLICE_AREA || width < 2 * c + 4 || height < 2 * c + 4) return null;
  const across = width - 2 * c + 2;
  const along = height - 2 * c + 2;
  return {
    side: 2 * c + 1,
    pieces: [
      [c, c, 1, 1, c - 1, c - 1, across, along],
      [c, 0, 1, c + 1, c - 1, 0, across, c + 1],
      [c, c, 1, c + 1, c - 1, height - c - 1, across, c + 1],
      [0, c, c + 1, 1, 0, c - 1, c + 1, along],
      [c, c, c + 1, 1, width - c - 1, c - 1, c + 1, along],
      [0, 0, c + 1, c + 1, 0, 0, c + 1, c + 1],
      [c, 0, c + 1, c + 1, width - c - 1, 0, c + 1, c + 1],
      [0, c, c + 1, c + 1, 0, height - c - 1, c + 1, c + 1],
      [c, c, c + 1, c + 1, width - c - 1, height - c - 1, c + 1, c + 1],
    ],
  };
}

/** The filter's images for the map, its pieces merged into `result` (one piece: the image itself). */
function imagesOf(tiles: readonly LenziGlassTile[], result: string): string {
  const image = (tile: LenziGlassTile, name: string) =>
    `<feImage href="${tile.href}" x="${tile.x}" y="${tile.y}" width="${tile.width}" height="${tile.height}" preserveAspectRatio="none" result="${name}"/>`;
  if (tiles.length === 1) return image(tiles[0]!, result);
  const images = tiles.map((tile, k) => image(tile, `${result}-${k}`)).join('\n  ');
  return `${images}\n  <feMerge result="${result}">${tiles.map((_, k) => `<feMergeNode in="${result}-${k}"/>`).join('')}</feMerge>`;
}

/**
 * The most a glass of this size may bend, px: a point of its bezel takes what is inside it, never past its middle, or
 * what lies beyond the middle comes back upside down (lenzi, 2026-11-26, a segmented control's capsule over its words:
 * "cosí é buggato", the word mirrored above and below it). Half its smaller side less half its bezel.
 */
export function bendLimit(width: number, height: number, bezel: number): number {
  return Math.max(1, Math.min(width, height) / 2 - bezel / 2);
}

/**
 * Where a glass draws its bending. On a layer behind what it holds (its `::before`, the class `lenzi-liquid-layered`;
 * lenzi, 2026-11-26: "il liquidglass non funziona bene, non funziona con altri layer di liquidglass ... funziona solo con
 * quello che gli sta sotto direttamente ma non con gli altri livelli"): an element with a backdrop-filter is the root of
 * the backdrop of every glass inside it (Chromium, the spec's Backdrop Root), so a glass in a glass saw only what the
 * outer one holds, never the outer glass itself nor what is under it; on a layer, the outer glass is no root and the
 * inner one bends every level under it. On the glass itself (`self`) where a layer cannot be: a glass that scrolls (its
 * layer would scroll away with what it holds), a glass that is a root anyway (a mask, a clip-path, a filter, a blend: the
 * cat's shape), a thumb (it holds no glass, and its own fill lies over its glass). The layer covers the border when the
 * border is clear and nothing is cut at it (a kit surface whose border shows keeps it over the glass: the layer lies
 * inside it); its map is the layer's size, its corners the layer's.
 */
export interface LenziGlassPlace {
  layer: boolean;
  /** How far the layer reaches past the padding box, px (the border it covers). */
  edge: number;
  width: number;
  height: number;
  corner: LenziGlassCorner;
}

/**
 * Where the glass's bending goes (above), from its computed style and its size and corners with its border. A layer
 * inside the border has its corners concentric with the glass's (`concentric`, each axis its own border).
 */
export function glassPlace(style: CSSStyleDeclaration | undefined, width: number, height: number, corner: LenziGlassCorner, layered: boolean): LenziGlassPlace {
  const self = { layer: false, edge: 0, width, height, corner };
  if (!layered || !style) return self;
  const overflow = `${style.overflowX} ${style.overflowY}`;
  if (/auto|scroll/.test(overflow)) return self;
  const mask = style.getPropertyValue('mask-image') || style.getPropertyValue('-webkit-mask-image');
  const blend = style.mixBlendMode || 'normal';
  if ((mask && mask !== 'none') || (style.clipPath && style.clipPath !== 'none') || (style.filter && style.filter !== 'none') || blend !== 'normal') return self;
  const top = parseFloat(style.borderTopWidth) || 0;
  const right = parseFloat(style.borderRightWidth) || 0;
  const bottom = parseFloat(style.borderBottomWidth) || 0;
  const left = parseFloat(style.borderLeftWidth) || 0;
  // its border, when clear and not cut away (it cuts nothing, or cuts at the border's outer edge: overflow-clip-margin)
  const cutAtBorder = /^(visible|clip) (visible|clip)$/.test(overflow) && (/^visible visible$/.test(overflow) || /border-box/.test(style.getPropertyValue('overflow-clip-margin')));
  const covers = cutAtBorder && clearColour(style.borderTopColor);
  if (covers || !(top || right || bottom || left)) return { layer: true, edge: top, width, height, corner };
  const k = concentric(corner.shape);
  return {
    layer: true,
    edge: 0,
    width: Math.max(2, width - left - right),
    height: Math.max(2, height - top - bottom),
    corner: { shape: corner.shape, rx: Math.max(0, corner.rx - k * left), ry: Math.max(0, corner.ry - k * top) },
  };
}

function placeKey(place: LenziGlassPlace): string {
  return place.layer ? `layer ${place.edge} ${place.width}x${place.height} ${cornerKey(place.corner)}` : 'self';
}

/** Whether a computed colour is see-through (no border to keep). */
function clearColour(colour: string): boolean {
  if (!colour || colour === 'transparent') return true;
  const parts = colour.match(/rgba?\(([^)]*)\)/)?.[1]?.split(/[\s,/]+/).filter(Boolean);
  return parts?.length === 4 && parseFloat(parts[3]!) === 0;
}

/** The screen's density (device px a CSS px), 1 at least. */
export function screenDensity(document: Document): number {
  return Math.max(1, document.defaultView?.devicePixelRatio || 1);
}

/** A computed CSS colour (`rgb(…)`/`rgba(…)`) as sRGB 0 to 1; null for anything else. */
export function rgbOf(css: string): [number, number, number] | null {
  const match = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(css.trim());
  return match ? [+match[1]! / 255, +match[2]! / 255, +match[3]! / 255] : null;
}

/**
 * A colour matrix that shows each pixel in `colour` (sRGB 0 to 1) at the pixel's own lightness (Rec. 709 luma): the
 * colour where a pixel is as light as it, lighter or darker with it (clamped at white).
 */
export function inColourMatrix(colour: readonly [number, number, number]): string {
  const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const own = Math.max(0.05, luma(...colour));
  const row = (c: number) => [0.2126, 0.7152, 0.0722].map((w) => +((c / own) * w).toFixed(4)).join(' ') + ' 0 0';
  return `${row(colour[0])} ${row(colour[1])} ${row(colour[2])} 0 0 0 1 0`;
}

/** Whether this browser draws an SVG filter as a backdrop-filter (only Chromium does). */
export function refracts(view: Window | null): boolean {
  const brands = (view?.navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } } | undefined)?.userAgentData?.brands;
  return !!brands?.some((brand) => /Chromium/i.test(brand.brand));
}

/**
 * The light under the glass (lenzi, 2026-11-26: "i bordi ancora non sono dinamici alle luci, sono tutti scattanti e la
 * direzione della luce deve cambiare rispetto a quello che sta sotto, no il mouse o roba che ti inventi"): what is behind,
 * gathered round each point (`lightReach`), is as much light as it is bright past LIGHT_FLOOR (the page's dark colour),
 * whole a little past half; over the page's dark colour only LIGHT_BASE, so the glass's shape still reads where nothing
 * is under it (a card over a dark phone's page vanished, 2026-11-26). Its colour is what is behind, paler. The filter
 * lights the edge with it at every frame the page draws: a bright thing under the glass lights the edge on its side, and
 * the light follows it smoothly.
 */
export const LIGHT_FLOOR = 0.12;
export const LIGHT_GAIN = 2.4;
export const LIGHT_BASE = 0;

/**
 * How the edge's light rises and dies along it: smoothly at both ends (a smoothstep), so a highlight ends soft, almost
 * faded (lenzi, 2026-11-26: "voglio che vengano disegnati che terminano così ... che terminano bene soffici quasi
 * sfumati, ma come venivano calcolate le posizioni degli highlight andava bene").
 */
/**
 * How saturated what a glass shows on its rim is (`reflection`): a little, so the rim keeps the colour of what it bends
 * (lenzi, 2026-12-01, "ma sto viola di contorno?": kube.io's 6 to 9 keep a green or a blue green and blue, and turned the
 * kit's lilac magenta).
 */
export const REFLECTION_SATURATION = 1.5;

export const LIGHT_EASE = '0 0.028 0.104 0.216 0.352 0.5 0.648 0.784 0.896 0.972 1';

/**
 * How the line narrows with its light (lenzi, 2026-11-26: "è possibile al termine del nostro highlight diminuire
 * gradualmente la larghezza dell'highlight"): the line's profile across the edge (the map's blue, 1 at its middle, 1 px
 * in, fading over about 1.4 px each side) is kept where it is above 1 − the light, × TAPER: a full light shows all of it,
 * a fading one only its middle, thinner and thinner to a hair where the highlight ends.
 */
export const TAPER = 1.6;

/**
 * The line on a glass's edge, as the kit's variables say it (tokens.json, "Highlights"; lenzi, 2026-12-01: "vorrei che
 * questi nel mezzo fossero più fini, così sono troppo spessi, ma ci siamo quasi, fammi una pagina che facciamo il fine
 * tuning di questi highlight"): read from the glass's own style, so a page that changes them (the catalog's Highlights
 * page) sees every glass follow, and a glass may have its own.
 */
export interface LenziGlassLine {
  /** Its width where its light is whole, on a screen of density 2 or more, px of the page (1: kube.io's line). */
  width: number;
  /**
   * The same on a screen of density 1 (lenzi, 2026-11-27: "sti cazzo di bordi non sono come ti ho chiesto ieri": kube.io's
   * line was two px alike there, with no px to fade over nor to narrow by, a hard border); in between, from one to the other.
   */
  widthLow: number;
  /** How much of it is whole where the light under it is (TAPER): 1, only its very middle; more, a solid band. */
  core: number;
  /** How its sides fade, the power of its profile: 1 evenly; more, the middle bright and the sides falling away sooner. */
  softness: number;
  /** How bright the light over it is, times the glass's own (`specularOpacity`). */
  strength: number;
  /** How quickly the light under the edge lights it whole (LIGHT_GAIN). */
  gain: number;
}

/** The kit's line, where no variable says otherwise: the one of 2026-11-27 (LINE_DENSITY 1.6, TAPER, a square, LIGHT_GAIN). */
export const GLASS_LINE: Readonly<LenziGlassLine> = { width: 1, widthLow: 1.6, core: TAPER, softness: 2, strength: 1, gain: LIGHT_GAIN };

/** The variable of each part of the line (tokens.json, "Highlights"). */
export const GLASS_LINE_VARIABLES: Readonly<Record<keyof LenziGlassLine, string>> = {
  width: '--lenzi-liquid-line',
  widthLow: '--lenzi-liquid-line-low',
  core: '--lenzi-liquid-line-core',
  softness: '--lenzi-liquid-line-softness',
  strength: '--lenzi-liquid-line-strength',
  gain: '--lenzi-liquid-light-gain',
};

/** The thinnest a line may be, px of the page (thinner, nothing of it would show). */
const THINNEST = 0.25;

/** The line a style says (its variables: `1px`, `1.6`, `100%`); a variable it does not have, the kit's own value. */
export function lineOf(style: Pick<CSSStyleDeclaration, 'getPropertyValue'> | null | undefined): LenziGlassLine {
  const line = { ...GLASS_LINE };
  for (const key of Object.keys(GLASS_LINE_VARIABLES) as (keyof LenziGlassLine)[]) {
    const written = style?.getPropertyValue(GLASS_LINE_VARIABLES[key]).trim() ?? '';
    const value = parseFloat(written);
    if (Number.isFinite(value) && value >= 0) line[key] = written.endsWith('%') ? value / 100 : value;
  }
  return line;
}

/** How wide the line is on a screen of this density, px of the page: `widthLow` at 1, `width` from 2, between them in between. */
export function lineWidth(line: LenziGlassLine, density: number): number {
  const share = Math.min(1, Math.max(0, density - 1));
  return Math.max(THINNEST, line.widthLow + (line.width - line.widthLow) * share);
}

/** A line as a key: the filter is drawn again when it changes. */
export function lineKey(line: LenziGlassLine): string {
  return `${line.width}|${line.widthLow}|${line.core}|${line.softness}|${line.strength}|${line.gain}`;
}

/**
 * A dome's bending, each pixel taken at a few points round it (`taps`, in px of a screen of this density: DOME_TAPS, or
 * FINE_TAPS while it is seen whole), all of them averaged: into `bent`. A tap is the map moved by its share of a px at
 * this bending (`tapMatrix`; `bending` keeps it as the bending changes). As many taps as a power of two: averaged two by
 * two, each the same share.
 */
export function domeBend(bending: string, density: number, taps: readonly (readonly [number, number])[] = DOME_TAPS): string {
  const bends = taps.map(([x, y], k) => {
    const dx = x / density;
    const dy = y / density;
    return `<feColorMatrix class="lenzi-liquid-glass-tap" data-x="${dx}" data-y="${dy}" in="map" type="matrix" values="${tapMatrix(dx, dy, Number(bending))}" result="map-${k}"/>
  <feDisplacementMap class="lenzi-liquid-glass-bend" in="soft" in2="map-${k}" scale="${bending}" xChannelSelector="R" yChannelSelector="G" result="${taps.length === 1 ? 'bent' : `bent-${k}`}"/>`;
  });
  return [...bends, ...meanOf(taps.map((_, k) => `bent-${k}`), 'bent', 'mean')].join('\n  ');
}

/** Results averaged two by two into `result` (as many as a power of two: each the same share), each step `prefix`-level-i. */
function meanOf(names: readonly string[], result: string, prefix: string): string[] {
  let level = [...names];
  const means: string[] = [];
  for (let depth = 0; level.length > 1; depth++) {
    const next: string[] = [];
    for (let i = 0; i + 1 < level.length; i += 2) {
      const into = level.length === 2 ? result : `${prefix}-${depth}-${i / 2}`;
      means.push(`<feComposite in="${level[i]}" in2="${level[i + 1]}" operator="arithmetic" k2="0.5" k3="0.5" result="${into}"/>`);
      next.push(into);
    }
    level = next;
  }
  return means;
}

/**
 * The glass's Abbe number at `chromaticAberration` 1: 10, about rutile's, the most dispersive clear crystal (optical
 * glass is 20 to 65: 0.5 is 20, a dense flint's). Its colours' refractive indices lie (index − 1) / Abbe number apart,
 * blue's the higher.
 */
export const ABBE_AT_FULL = 10;

/**
 * Each colour's bending as a share of the glass's own, the green's, where it disperses (`chromaticAberration`, 0 to 1);
 * null where it does not. Red's refractive index lower by half the spread, blue's higher: by Snell's law blue bends
 * more, red less (in 1.5 glass of Abbe number 20, about 1.5% each). The share of its largest shift, the same all across
 * the bezel (computed 2026-12-01, the side bar's glass, from one point to the next: within 0.08 px of each colour's own
 * map, whose 8-bit steps are 0.5 px there): so a colour is the one map at its own scale, rounded as the green is.
 */
export function colourShares(optics: Pick<LenziLiquidGlassShape, 'bezel' | 'thickness' | 'ior' | 'surface'>, aberration: number): { red: number; blue: number } | null {
  const spread = (Math.min(1, Math.max(0, aberration)) * Math.max(0, optics.ior - 1)) / ABBE_AT_FULL;
  const green = largestShift(optics);
  if (!(spread > 0) || !(green > 0)) return null;
  return {
    red: largestShift({ ...optics, ior: optics.ior - spread / 2 }) / green,
    blue: largestShift({ ...optics, ior: optics.ior + spread / 2 }) / green,
  };
}

/**
 * A colour's bending where the glass disperses: `share` of the bending (`colourShares`), at the glass's own taps
 * (`domeBend`'s), each the map moved by its tap at this colour's bending, so it takes from the same px past the point as
 * the green (the map moved for the green's bending, at another, takes from another: red a row up), averaged as the
 * glass's own: into `bent-<colour>`. Its taps and bendings keep their share (data-k), so a thumb's bending moves them too.
 */
export function colourBend(bending: string, density: number, taps: readonly (readonly [number, number])[], colour: string, share: number): string {
  const scale = Number(bending) * share;
  const names = taps.map((_, k) => (taps.length === 1 ? `bent-${colour}` : `bent-${colour}-${k}`));
  const bends = taps.map(([x, y], k) => {
    const dx = x / density;
    const dy = y / density;
    return `<feColorMatrix class="lenzi-liquid-glass-tap" data-x="${dx}" data-y="${dy}" data-k="${share.toFixed(5)}" in="map" type="matrix" values="${tapMatrix(dx, dy, scale)}" result="map-${colour}-${k}"/>
  <feDisplacementMap class="lenzi-liquid-glass-bend" data-k="${share.toFixed(5)}" in="soft" in2="map-${colour}-${k}" scale="${scale.toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="${names[k]}"/>`;
  });
  return [...bends, ...meanOf(names, `bent-${colour}`, `mean-${colour}`)].join('\n  ');
}

/**
 * The map moved so its bending takes from `x`, `y` px farther (feDisplacementMap: a pixel moves `scale` × (its red or
 * green − ½)): a share of a px is that much of the red and green over the bending.
 */
export function tapMatrix(x: number, y: number, scale: number): string {
  const share = (px: number) => (scale > 0 ? +(px / scale).toFixed(5) : 0);
  return `1 0 0 0 ${share(x)} 0 1 0 0 ${share(y)} 0 0 1 0 0 0 0 0 1 0`;
}

/**
 * The light under the edge, `light`: what is behind gathered round each point (`near`), its colour halfway to white, its
 * alpha how bright it is past the page's dark colour (× `gain`); or, gathered over `around` px too, how much brighter it is
 * than that (`lightAround`: a control on a light surface is not lit by the surface).
 */
export function lightOf(near: string, around: number, base: number, gain = LIGHT_GAIN): string {
  if (around <= 0) return `<feColorMatrix in="${near}" type="matrix" values="${lightMatrix(LIGHT_FLOOR, gain, base)}" result="light"/>`;
  const g = (n: number) => +(n * gain).toFixed(4);
  const brightness = `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${g(0.2126)} ${g(0.7152)} ${g(0.0722)} 0 0`;
  return `<feGaussianBlur in="SourceGraphic" stdDeviation="${around}" result="far"/>
  <feColorMatrix in="${near}" type="matrix" values="0.5 0 0 0 0.5 0 0.5 0 0 0.5 0 0 0.5 0 0.5 0 0 0 0 1" result="light-colour"/>
  <feColorMatrix in="${near}" type="matrix" values="${brightness}" result="near-light"/>
  <feColorMatrix in="far" type="matrix" values="${brightness}" result="far-light"/>
  <feComposite in="near-light" in2="far-light" operator="arithmetic" k2="1" k3="-1" k4="${base}" result="brighter"/>
  <feComposite in="light-colour" in2="brighter" operator="in" result="light"/>`;
}

/** The light's colour matrix: its colour what is behind halfway to white, its alpha how bright that is (luminance). */
export function lightMatrix(floor = LIGHT_FLOOR, gain = LIGHT_GAIN, base = LIGHT_BASE): string {
  const g = (n: number) => +(n * gain).toFixed(4);
  return `0.5 0 0 0 0.5 0 0.5 0 0 0.5 0 0 0.5 0 0.5 ${g(0.2126)} ${g(0.7152)} ${g(0.0722)} 0 ${+(base - floor * gain).toFixed(4)}`;
}

/**
 * One element's Liquid Glass. `build()` draws its filter for its size now (nothing when nothing it is made of
 * changed); `check()`, called at every frame, looks at its corners now and then; `destroy()` takes it away. It never
 * runs a frame or watches a size by itself: who made it does. Its edge needs nothing from script to live: the filter
 * lights it with what is under it, at every frame.
 */
export class LenziLiquidSurface {
  private readonly id = `lenzi-liquid-glass-${++made}`;
  private svg: SVGSVGElement | null = null;
  private size = '';
  /** The share of its bending it shows (`bending()`), and the whole of it, px. */
  private bend = 1;
  private fullBend = 0;
  /** The most it may bend, px (`bendLimit`): never past its middle. */
  private limit = Infinity;
  /** The corners the filter was drawn for (`cornerKey`); and the frames since they were last looked at. */
  private corners = '';
  /** The tint (`--lenzi-liquid-fill`) the filter was drawn with. */
  private fill = '';
  private framesSinceRadius = 0;
  /** The filter draws the glass's tint, its CSS fill is hidden by an inline transparent one. */
  private tinted = false;
  /** Where its bending is drawn (`glassPlace`), as the filter was drawn for it. */
  private place = '';
  /** The filters asked for: only the last one asked is written (its pictures decoded). */
  private writes = 0;
  /** The screen's density the filter was drawn for (its line's width and a dome's taps follow it). */
  private density = 1;
  /** The line on its edge the filter was drawn with (`lineKey`): its variables changed, it is drawn again. */
  private line = '';
  /** A dome's: its filter has a fine twin (FINE_TAPS), shown while `fine` says it is seen whole. */
  private hasFine = false;
  private isFine = false;
  /** Where it was pointed at its filter last (`point`): again when it turns fine or back. */
  private pointed: LenziGlassPlace | null = null;

  /**
   * `layered`: the glass may hold others, so its bending goes on a layer behind what it holds (`glassPlace`); a thumb
   * says no (it holds none, and its fill lies over its glass).
   */
  constructor(
    readonly element: HTMLElement,
    private readonly document: Document,
    private readonly settings: () => LenziLiquidGlassSettings,
    private readonly layered = true,
  ) {}

  /** The filter for the glass's size now: its maps drawn, its SVG in the page, then the glass pointed at it. */
  build(): void {
    const s = this.settings();
    // its own size, not its box on the screen: a glass that is scaled by an animation keeps the maps of its size
    const box = this.element.getBoundingClientRect();
    const outerWidth = Math.round(this.element.offsetWidth || box.width);
    const outerHeight = Math.round(this.element.offsetHeight || box.height);
    if (outerWidth < 2 || outerHeight < 2) return;
    const computed = this.document.defaultView?.getComputedStyle(this.element);
    const outer = cornerOf(computed, outerWidth, outerHeight);
    this.corners = cornerKey(outer);
    // on a layer behind what it holds, or on itself (glassPlace): the maps are the size of what bends, its corners
    const place = glassPlace(computed, outerWidth, outerHeight, outer, this.layered);
    const { width, height, corner } = place;
    this.place = placeKey(place);
    const path = s.glassPath;
    // A glass of the app's (`--lenzi-liquid-fill`, the kit's styles give it) has its tint drawn by the filter, under its
    // edge, so the edge's light is never behind the tint (the CSS fill would lie over the filter's output): the fill is
    // read from the variable (a fill read while it moves, in a transition, would stay) and hidden by an inline
    // transparent one. The body is clear (lenzi, 2026-11-26: "i pannelli di vetro devono tutti essere convertiti in
    // liquid glass, adesso sono solo glass blurrati"), lightly frosted since 2026-12-03 (LiquidFrosted): `--lenzi-liquid-frost`
    // (px), the kit's base frost or more over the page's words.
    const style = this.document.defaultView?.getComputedStyle(this.element);
    const frost = Math.max(0, parseFloat(style?.getPropertyValue('--lenzi-liquid-frost') ?? '') || 0);
    if (this.tinted) this.element.style.removeProperty('background-color');
    const fill = style?.getPropertyValue('--lenzi-liquid-fill').trim() ?? '';
    this.fill = fill;
    const tint = fill || (frost && style ? style.backgroundColor : '');
    this.tinted = !!tint;
    if (this.tinted) this.element.style.setProperty('background-color', 'transparent');
    const reach = Math.max(0, s.lightReach);
    // the screen's density: the line's width on it (`lineWidth`), a dome's two taps in px of the screen (DOME_TAPS)
    const density = screenDensity(this.document);
    this.density = density;
    // the line on its edge, as the kit's variables say it here (tokens.json, "Highlights")
    const line = lineOf(style);
    this.line = lineKey(line);
    // what it shows in its own colour (`inColour`): the colour as sRGB, with its lightness
    const own = s.inColour ? rgbOf(style?.color ?? '') : null;
    const key = `${own?.join(',') ?? ''}|${density}|${this.place}|${width}x${height}|${cornerKey(corner)}|${s.bezel}|${s.thickness}|${s.ior}|${s.surface}|${s.refraction}|${s.blur}|${s.saturation}|${s.specularOpacity}|${s.specularSaturation}|${reach}|${s.lightBase}|${s.lightAround ?? 0}|${s.chromaticAberration}|${s.brightness}|${s.distortion}|${s.dome}|${s.fine ?? false}|${s.reflection ?? 0}|${s.reachMiddle ?? false}|${s.glassViewBox}|${path ?? ''}|${frost}|${tint}|${this.line}|${s.highlights ?? glassHighlights}`;
    if (key === this.size) return;
    this.size = key;
    // A bezel wider than half the glass would bend the whole of it: never more than a third of its smaller side.
    // (a dome: curved to its middle, all of it bending)
    const bezel = s.dome ? Math.max(4, Math.min(width, height) / 2) : Math.min(s.bezel, Math.max(4, Math.min(width, height) / 3));
    // a dome is a circle's profile (a pill's), not the squircle's flat top: it bends evenly to its middle
    const optics = { bezel, thickness: s.thickness, ior: s.ior, surface: s.dome ? ('circle' as const) : s.surface, line: lineWidth(line, density) };
    const inside = path && !OUTLINES.has(`${width}x${height}|${optics.bezel}|${optics.thickness}|${optics.ior}|${optics.surface}|${optics.line}|${s.glassViewBox}|${path}`) ? this.outline(path, width, height) : null;
    const outlineKey = path ? `${width}x${height}|${optics.bezel}|${optics.thickness}|${optics.ior}|${optics.surface}|${optics.line}|${s.glassViewBox}|${path}` : '';
    const known = path ? OUTLINES.get(outlineKey) : undefined;
    const tiles = known
      ? known
      : inside
      ? (() => {
          const made = wholeTiles(liquidGlassOutlineMaps({ width, height, inside, ...optics }), this.document);
          if (OUTLINES.size >= MOST_PIECES) OUTLINES.delete(OUTLINES.keys().next().value!);
          OUTLINES.set(outlineKey, made);
          return made;
        })()
      : slicedTiles(width, height, corner, optics, this.document) ?? sharedWholeTiles(width, height, corner, optics, this.document);
    // how much more blue bends than the glass's own, and red less, where it disperses (`colourShares`)
    const shares = colourShares(optics, s.chromaticAberration);
    const svg = this.svg ?? (this.document.createElementNS(SVG, 'svg') as SVGSVGElement);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('color-interpolation-filters', 'sRGB');
    svg.style.position = 'absolute';
    svg.style.pointerEvents = 'none';
    const scale = (tiles.scale * Math.max(0, s.refraction)).toFixed(2);
    this.fullBend = Number(scale);
    // feDisplacementMap moves a pixel half its scale at most: the limit, a distance, is twice that as a scale. Only for a
    // glass that asks (a slider's knob: its rim must reach the rail under its middle, as kube.io's: lenzi, 2026-12-01,
    // "come mai il nostro non ha questa specie di riflesso?"); every other keeps the half it was tuned with.
    this.limit = bendLimit(width, height, bezel) * (s.reachMiddle ? 2 : 1);
    const saturation = Math.max(0, s.saturation);
    const bending = this.shownBend();
    const shine = Math.max(0, s.specularOpacity);
    // The body: what is behind bent (frosted: from a blurred copy), and the tint over it.
    const frosted = frost
      ? `<feGaussianBlur in="SourceGraphic" stdDeviation="${frost}" result="frosted"/>
  <feDisplacementMap class="lenzi-liquid-glass-bend" in="frosted" in2="map-0" scale="${bending}" xChannelSelector="R" yChannelSelector="G" result="bent-frosted"/>`
      : '';
    const body = `${frosted}
  <feColorMatrix in="${frost ? 'bent-frosted' : 'bent'}" type="saturate" values="${saturation}" result="${tint ? 'clear' : 'refracted'}"/>${
    tint
      ? `
  <feFlood style="flood-color: ${tint}" result="tint"/>
  <feBlend in="tint" in2="clear" mode="normal" result="refracted"/>`
      : ''
  }`;
    // Rough glass (ybouane's distortion): what is behind shifted a little by a fine noise, before it bends.
    const distortion = Math.max(0, s.distortion);
    const rough = distortion
      ? `<feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="1" seed="3" result="noise"/>
  <feDisplacementMap in="soft" in2="noise" scale="${(distortion * 8).toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="soft"/>`
      : '';
    // Chromatic aberration as glass disperses light (lenzi, 2026-12-01, of colour fringes made of one bending red took
    // 1.5 times and blue half: "mi sa che ti fumi qualcosa, perchè l'aberrazione non funziona così. è da rifare
    // l'aberrazione"): blue bent a little more than the glass's own, red a little less, each by its refractive index
    // (`colourShares`), at the same points as the green (`colourBend`); then put back together, red, green and blue. A
    // fringe a px or two wide where the light under its edge ends, never a copy of the light beside it.
    const channel = (r: number, g: number, b: number) => `${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0`;
    const fringesOf = (taps: readonly (readonly [number, number])[]) =>
      shares
        ? `${colourBend(bending, density, taps, 'red', shares.red)}
  ${colourBend(bending, density, taps, 'blue', shares.blue)}
  <feColorMatrix in="bent-red" type="matrix" values="${channel(1, 0, 0)}" result="red"/>
  <feColorMatrix in="bent" type="matrix" values="${channel(0, 1, 0)}" result="green"/>
  <feColorMatrix in="bent-blue" type="matrix" values="${channel(0, 0, 1)}" result="blue"/>
  <feComposite in="red" in2="green" operator="arithmetic" k2="1" k3="1" result="red-green"/>
  <feComposite in="red-green" in2="blue" operator="arithmetic" k2="1" k3="1" result="bent"/>`
        : '';
    // Brighter or darker (ybouane's brightness): the body, before its edge's light.
    const brightness = Math.min(0.5, Math.max(-0.5, s.brightness));
    const slope = (1 + brightness).toFixed(3);
    const bright = brightness
      ? `<feComponentTransfer in="refracted" result="refracted"><feFuncR type="linear" slope="${slope}"/><feFuncG type="linear" slope="${slope}"/><feFuncB type="linear" slope="${slope}"/></feComponentTransfer>`
      : '';
    // the light, gathered round each point: from the frosted copy when it is frosted as far (one blur less)
    const fromFrost = frost > 0 && frost >= reach;
    // kube.io's chain (lenzi, 2026-11-25: "guarda come i bordi prendono il colore di quello che sta sotto"): what is behind,
    // softened and bent; on the edge a much more saturated copy of it, so the edge takes the colour of what is under it.
    // And only where there is light under it (lenzi, 2026-11-26: "i bordi ancora non sono dinamici alle luci ... la
    // direzione della luce deve cambiare rispetto a quello che sta sotto", LIGHT_FLOOR): the edge's line is as strong as
    // what is under each point of it is bright, dark over the dark page, and over it a highlight in the light's own
    // colour. No side of its own, nothing from script: at every frame the page draws, the edge lights where the light
    // under it is. The line is the map's blue (its colour the glint, its alpha the glint squared: kube.io's). Frosted
    // glass gathers its light from its frosted copy, as far as it is frosted (one blur less for the GPU).
    // A dome has two filters alike but for its taps: two (DOME_TAPS) at rest, sixteen (FINE_TAPS) while it is seen whole
    // (`fine`: a thumb held). Both are there from the start, so the glass turns from one to the other at once. A glass
    // that says `fine` has sixteen always.
    this.hasFine = s.fine === 'held';
    // kube.io's specular layer (lenzi, 2026-12-01: "come mai il nostro non ha questa specie di riflesso?"): what the glass
    // shows, saturated, on its line, over its body; then, as every glass, the light under it on that line. Only where
    // what it shows there is brighter than what lies under it there (lenzi, 2026-12-01, a thumb over the violet light of
    // a blob: "ma sto viola di contorno?": all of what it showed, saturated, was a violet line all round it, a border):
    // a bright rail its rim bends in from its middle colours its rim, a surface the same all round never.
    const reflection = Math.min(1, Math.max(0, s.reflection ?? 0));
    const around = Math.max(0, s.lightAround ?? 0);
    const g = (n: number) => +(n * line.gain).toFixed(4);
    const lit = (floor: number) => `0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${g(0.2126)} ${g(0.7152)} ${g(0.0722)} 0 ${+(-floor * line.gain).toFixed(4)}`;
    const reflect = reflection
      ? `<feColorMatrix in="bent" type="matrix" values="${lit(around > 0 ? 0 : LIGHT_FLOOR)}" result="shown-light"/>${
          around > 0
            ? `
  <feComposite in="shown-light" in2="near-light" operator="arithmetic" k2="1" k3="-1" result="shown-light"/>`
            : ''
        }
  <feColorMatrix in="bent" type="saturate" values="${REFLECTION_SATURATION}" result="reflected"/>
  <feComposite in="reflected" in2="glint" operator="in" result="reflection"/>
  <feComposite in="reflection" in2="shown-light" operator="in" result="reflection"/>${
    reflection < 1
      ? `
  <feComponentTransfer in="reflection" result="reflection"><feFuncA type="linear" slope="${reflection.toFixed(3)}"/></feComponentTransfer>`
      : ''
  }
  <feBlend in="reflection" in2="refracted" mode="normal" result="refracted"/>`
      : '';
    // The light on its edge, its colour and its reflection: only with the dynamic highlights (lenziGlassHighlights; off in the
    // kit by default, lenzi, 2026-12-04: "togli anche highlight dinamici"). Without them the filter ends at the body.
    const highlights = s.highlights ?? glassHighlights;
    const lightChain = `
  ${fromFrost ? '' : `<feGaussianBlur in="SourceGraphic" stdDeviation="${reach}" result="around"/>`}
  ${lightOf(fromFrost ? 'frosted' : 'around', around, Math.max(0, s.lightBase), line.gain)}
  ${reflect}
  <feComponentTransfer in="light" result="light"><feFuncA type="table" tableValues="${LIGHT_EASE}"/></feComponentTransfer>
  <feComposite in="glint" in2="light" operator="arithmetic" k2="${line.core}" k3="${line.core}" k4="${-line.core}" result="taper"/>
  <feComponentTransfer in="taper" result="taper"><feFuncA type="gamma" exponent="${line.softness}"/></feComponentTransfer>
  <feComposite in="light" in2="taper" operator="in" result="lit-line"/>
  <feColorMatrix in="${fromFrost ? 'frosted' : 'around'}" type="saturate" values="${Math.max(0, s.specularSaturation)}" result="vivid"/>
  <feComposite in="vivid" in2="lit-line" operator="in" result="edge"/>
  <feBlend in="edge" in2="refracted" mode="normal" result="coloured"/>
  <feComponentTransfer in="lit-line" result="highlight"><feFuncA type="linear" slope="${(shine * 2 * line.strength).toFixed(3)}"/></feComponentTransfer>
  <feBlend in="highlight" in2="coloured" mode="screen"/>`;
    const filterOf = (id: string, taps: readonly (readonly [number, number])[]) => `<filter id="${id}" x="0" y="0" width="${width}" height="${height}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse">
  <feGaussianBlur in="SourceGraphic" stdDeviation="${Math.max(0, s.blur)}" result="soft"/>
  ${imagesOf(tiles.map, 'map')}
  ${highlights ? '<feColorMatrix in="map" type="matrix" values="0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0" result="glint"/>' : ''}
  ${rough}
  ${domeBend(bending, density, taps)}
  ${fringesOf(taps)}
  ${body}
  ${bright}${own ? `<feColorMatrix in="refracted" type="matrix" values="${inColourMatrix(own)}" result="refracted"/>` : ''}${highlights ? lightChain : ''}
</filter>`;
    // at rest one point a pixel, half a px past where it bends to (FLAT_TAPS: the pixel nearest it), a dome two; fine,
    // sixteen: always, or while it is seen whole (its twin, `fine()`)
    const rest = s.dome ? DOME_TAPS : FLAT_TAPS;
    const fine = FINE_TAPS;
    const markup =
      s.fine === true
        ? filterOf(this.id, fine)
        : s.fine === 'held'
          ? `${filterOf(this.id, rest)}\n${filterOf(`${this.id}-fine`, fine)}`
          : filterOf(this.id, rest);
    // Its pictures decoded first, then the filter, then the glass pointed at it (pointed at first, Chromium shows nothing):
    // until then the glass keeps the filter it had, never a frame bent by a picture not drawn yet.
    const write = ++this.writes;
    whenDecoded(this.document, tiles.map.map((tile) => tile.href), () => {
      if (write !== this.writes) return;
      svg.innerHTML = markup;
      if (!this.svg) {
        this.document.body.append(svg);
        this.svg = svg;
      }
      this.point(place);
    });
  }

  /**
   * Seen whole or not (a thumb held, then let go and hidden again; lenzi, 2026-12-01: "Prediligi solo la qualità
   * adesso"): a dome takes each pixel at sixteen points (FINE_TAPS) while it is, at two (DOME_TAPS) when it is not. The
   * same maps: only the filter it points at changes. Nothing for glass that is not a dome.
   */
  fine(on: boolean): void {
    if (this.isFine === on) return;
    this.isFine = on;
    if (this.svg && this.pointed) this.point(this.pointed);
  }

  /** The glass pointed at its filter: its layer (the kit's styles draw it from these variables), or itself. */
  private point(place: LenziGlassPlace): void {
    this.pointed = place;
    const style = this.element.style;
    const filter = `url(#${this.hasFine && this.isFine ? `${this.id}-fine` : this.id})`;
    if (place.layer) {
      style.removeProperty('backdrop-filter');
      style.setProperty('--lenzi-liquid-filter', filter);
      style.setProperty('--lenzi-liquid-inset', `${-place.edge}px`);
      style.setProperty('--lenzi-liquid-radius', `${place.corner.rx}px / ${place.corner.ry}px`);
      this.element.classList.add('lenzi-liquid-layered');
    } else {
      this.unlayer();
      style.setProperty('backdrop-filter', filter);
    }
  }

  private unlayer(): void {
    this.element.classList.remove('lenzi-liquid-layered');
    for (const name of ['--lenzi-liquid-filter', '--lenzi-liquid-inset', '--lenzi-liquid-radius']) this.element.style.removeProperty(name);
  }

  /**
   * How much of its bending the glass shows now, 0 to 1 (kube.io's switch: 0.4 at rest, 0.9 while held): changes the
   * filter's scale only, the maps stay.
   */
  bending(share: number): void {
    this.bend = Math.max(0, share);
    const shown = Number(this.shownBend());
    this.svg
      ?.querySelectorAll('.lenzi-liquid-glass-bend')
      .forEach((bend) => bend.setAttribute('scale', (shown * Number(bend.getAttribute('data-k') ?? 1)).toFixed(2)));
    // the taps, the same px round each point however far it bends (a colour's at its own share of the bending)
    this.svg
      ?.querySelectorAll('.lenzi-liquid-glass-tap')
      .forEach((tap) =>
        tap.setAttribute('values', tapMatrix(Number(tap.getAttribute('data-x')), Number(tap.getAttribute('data-y')), shown * Number(tap.getAttribute('data-k') ?? 1))),
      );
  }

  /** The filter's scale now: its share of the whole bending, never past `limit`. */
  private shownBend(): string {
    return Math.min(this.fullBend * this.bend, this.limit).toFixed(2);
  }

  /** Draws the filter again at the next build, even for the same size (a setting changed). */
  invalidate(): void {
    this.size = '';
  }

  /**
   * Called at every frame: about twice a second it looks at its corners, changed by the app's CSS (a class, a variable;
   * lenzi, 2026-11-21: "tanti input non si aggiornano automaticamente"). Says whether they changed (the filter must be
   * drawn again for them).
   */
  check(): boolean {
    if (!this.svg || ++this.framesSinceRadius < RADIUS_FRAMES) return false;
    this.framesSinceRadius = 0;
    return this.look();
  }

  /**
   * Looks at its corners now (a timer calls it, about twice a second: `LENZI_GLASS_LOOK_EVERY`; lenzi, 2026-12-19,
   * "lagga tutto": a frame asked for at every frame only to count to thirty). Says whether they changed.
   */
  look(): boolean {
    if (!this.svg) return false;
    // the window went to a screen of another density, or the page was zoomed
    if (screenDensity(this.document) !== this.density) return true;
    // its corners, or its tint (a variable the app changed: the filter draws it), or the line on its edge (the kit's
    // variables, "Highlights": a page that tunes them), or where it may lie (it began to scroll, its border shows now)
    const style = this.document.defaultView?.getComputedStyle(this.element);
    const width = Math.round(this.element.offsetWidth);
    const height = Math.round(this.element.offsetHeight);
    if (width < 2 || height < 2) return false;
    const corner = cornerOf(style, width, height);
    if (cornerKey(corner) !== this.corners || (style?.getPropertyValue('--lenzi-liquid-fill').trim() ?? '') !== this.fill) return true;
    if (lineKey(lineOf(style)) !== this.line) return true;
    return placeKey(glassPlace(style, width, height, corner, this.layered)) !== this.place;
  }

  destroy(): void {
    // a filter still waiting for its pictures is never written
    this.writes++;
    this.svg?.remove();
    this.svg = null;
    this.unlayer();
    this.element.style.removeProperty('backdrop-filter');
    if (this.tinted) this.element.style.removeProperty('background-color');
    this.tinted = false;
  }

  /** What the path covers at this size, one alpha a pixel (0 out, 255 in); null when it cannot be drawn. */
  private outline(path: string, width: number, height: number): Uint8ClampedArray | null {
    const [minX = 0, minY = 0, boxWidth = 100, boxHeight = 100] = this.settings().glassViewBox.trim().split(/[\s,]+/).map(Number);
    const context = Object.assign(this.document.createElement('canvas'), { width, height }).getContext('2d');
    if (!context || typeof Path2D !== 'function' || !(boxWidth > 0) || !(boxHeight > 0)) return null;
    const sx = width / boxWidth;
    const sy = height / boxHeight;
    context.setTransform(sx, 0, 0, sy, -minX * sx, -minY * sy);
    context.fill(new Path2D(path), 'evenodd');
    const pixels = context.getImageData(0, 0, width, height).data;
    const inside = new Uint8ClampedArray(width * height);
    for (let i = 0; i < inside.length; i++) inside[i] = pixels[i * 4 + 3]!;
    return inside;
  }
}
