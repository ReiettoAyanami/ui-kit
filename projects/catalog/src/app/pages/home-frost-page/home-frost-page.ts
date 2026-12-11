import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { LenziBento, LenziBentoTile, LenziFigure, LenziFigureGrid } from '@lenzi/ui-kit';
import { GRAINY, GrainyRenderer, LenziAmbientLight, LenziGlassOption, LenziGlassSegmented, LenziGrainyLook, LenziLightPicture, LenziSceneBackground } from '@lenzi/ui-kit/backgrounds';

import { CATEGORIES, DOCS } from '../../registry';
import { LowkName } from '../../shared/lowk-name/lowk-name';
import { OVERVIEW_HERO_PHONE_SCENE, OVERVIEW_HERO_SCENE } from '../../scenes';

/**
 * The grainy gradient the frost is masked by (lenzi, 2026-12-11: "Fammi mockup sia per grainy normale, grainy nostro
 * 'dinamico', grainy nostro statico"):
 * - `css`: the common grainy gradient, CSS's way: a gradient with an SVG feTurbulence noise over it, its contrast raised;
 * - `dynamic`: the kit's grainy gradients, following what is behind (lenzi, 2026-12-11: "non come ti ho detto di renderla
 *   dinamica (in base agli oggetti dietro e al contrasto ecc)", "Ti ho detto di non muovere la maschera a caso"): never
 *   moved by a clock; where what is behind the band stands out from the page (a blob's contrast against it), the frost
 *   comes in higher there, and it goes with the blob;
 * - `static`: the kit's grainy gradients, still.
 */
export type FrostGradient = 'css' | 'dynamic' | 'static';

/** What the screen shows: the frost, or the mask it is cut by (white: frosted, black: clear). */
export type FrostView = 'frost' | 'mask';

/** How frosted where it is full: the blur's radius, px on the screen. */
export type FrostBlur = 'light' | 'medium' | 'strong';
export const FROST_BLURS: Readonly<Record<FrostBlur, number>> = { light: 10, medium: 20, strong: 36 };

/** The home is laid out as on a window this wide, then shrunk to the screen (as on the Home grainy page). */
const DESIGN_WIDTH = 1440;

/**
 * The band the frost comes in over, px of the home's layout: under it the frost is whole. Shorter, so a little sharper
 * (lenzi, 2026-12-11: "rendi la sfocatura meno lunga, leggermente più netta"; it was 560).
 */
export const FROST_BAND = 380;

/** How far above the hero's foot the frost starts, px of the home's layout (lenzi, 2026-12-11: "Fallo partire da leggermente più in alto"). */
export const FROST_RAISE = 56;

/** At most this many pictures a second for the dynamic mask (each one drawn, then made a picture for CSS's mask). */
const MASK_FPS = 15;

/** Frames a new mask waits on the frost not shown before that frost is shown. */
const SWAP_FRAMES = 3;

/** How softly the dynamic mask follows what is behind, seconds (most of the way in about three times this). */
const FROST_EASE = 0.35;

/** Where the mask's three spots rest: under the band's foot, reaching up to a little below its top. */
export const FROST_SPOTS: readonly (readonly [number, number])[] = [
  [0.17, 1.35],
  [0.5, 1.35],
  [0.83, 1.35],
];

/** How far a spot rises, in bands, over what stands out from the page most: the frost then whole up to the band's top. */
export const FROST_RISE = 0.6;

/**
 * The kit's grainy gradients as a mask over the band: black (clear) at the top, white (frosted) at the foot, three
 * white colours at `spots` (x across the band, y down it, in bands), reaching up from under the band's foot; their
 * dots and their grain make the edge a frost of grain, never a line (lenzi: "deve entrare come un gradient (No hard
 * edges)").
 */
export function frostLook(spots: readonly (readonly [number, number])[] = FROST_SPOTS): LenziGrainyLook {
  return {
    ...GRAINY,
    base: [0, 0, 0],
    colours: [
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
    spots: spots.map(([x, y]) => [x, y] as [number, number]),
    // at rest the band's top past their reach: clear there, never an edge; falling almost straight (full 1.3; the
    // kit's 2.4 holds the colour, then drops it steeply at the reach's end)
    radius: 1.2,
    inner: 0.2,
    full: 1.3,
    blend: 'screen',
    blendOpacity: 1,
    grain: 0.7,
  };
}

/** A colour's relative luminance (WCAG), from 0..255 sRGB. */
function luminanceOf(r: number, g: number, b: number): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** A box on the screen, px from the window's top left. */
export interface FrostBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The spots that follow what is behind: the light behind the page (the background's own picture of it, from the kit's
 * `LenziAmbientLight.watch`) is read over the band and as far again under it, in three columns. In each, how much it
 * stands out from the page (its contrast against `surface`, the page's luminance: nothing under 1.15:1, so that a
 * light barely off the page never stirs it; a whole rise at 2.5:1 and over: the hero's violet blob
 * stands at about 2:1 against the page) lifts the spot by up to FROST_RISE, and the spot goes across to where it stands out most. Nothing behind: the
 * spots rest (FROST_SPOTS).
 */
export function frostSpotsFrom(light: LenziLightPicture, band: FrostBox, surface: number): [number, number][] {
  const { pixels, width, height, area } = light;
  const at = (x: number, y: number): number => {
    // the light's picture at a point of the screen, read between its pixels
    const u = Math.min(width - 1, Math.max(0, ((x - area.left) / area.width) * width - 0.5));
    const v = Math.min(height - 1, Math.max(0, ((y - area.top) / area.height) * height - 0.5));
    const x0 = Math.floor(u);
    const y0 = Math.floor(v);
    const x1 = Math.min(width - 1, x0 + 1);
    const y1 = Math.min(height - 1, y0 + 1);
    const fx = u - x0;
    const fy = v - y0;
    const lum = (px: number, py: number) => {
      const i = (py * width + px) * 4;
      return luminanceOf(pixels[i], pixels[i + 1], pixels[i + 2]);
    };
    return (lum(x0, y0) * (1 - fx) + lum(x1, y0) * fx) * (1 - fy) + (lum(x0, y1) * (1 - fx) + lum(x1, y1) * fx) * fy;
  };
  const COLUMNS = 8;
  const ROWS = 8;
  return FROST_SPOTS.map(([restX, restY], column) => {
    let sum = 0;
    let weighted = 0;
    for (let i = 0; i < COLUMNS; i++) {
      const fx = (column + (i + 0.5) / COLUMNS) / FROST_SPOTS.length;
      for (let j = 0; j < ROWS; j++) {
        const fy = ((j + 0.5) / ROWS) * 2;
        const l = at(band.left + fx * band.width, band.top + fy * band.height);
        const ratio = (Math.max(l, surface) + 0.05) / (Math.min(l, surface) + 0.05);
        const stand = Math.min(1, Math.max(0, (ratio - 1.15) / (2.5 - 1.15)));
        sum += stand;
        weighted += stand * fx;
      }
    }
    const share = sum / (COLUMNS * ROWS);
    const x = sum > 1e-6 ? restX + (weighted / sum - restX) * Math.min(1, share * 2) : restX;
    return [x, restY - FROST_RISE * share];
  });
}

/**
 * The common grainy gradient (CSS-Tricks' "grainy gradients"), as an SVG picture `width` by `height`: a gradient from
 * black to white, a fractal noise laid over it, then its contrast tripled, so the middle of the gradient turns to grain.
 */
export function cssGrainySvg(width: number, height: number): string {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#000"/><stop offset="0.15" stop-color="#000"/><stop offset="0.9" stop-color="#fff"/><stop offset="1" stop-color="#fff"/>` +
    `</linearGradient>` +
    `<filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" result="noise"/>` +
    `<feColorMatrix in="noise" type="saturate" values="0" result="grey"/>` +
    `<feBlend in="SourceGraphic" in2="grey" mode="overlay" result="mixed"/>` +
    `<feComponentTransfer in="mixed">` +
    `<feFuncR type="linear" slope="3" intercept="-1"/><feFuncG type="linear" slope="3" intercept="-1"/><feFuncB type="linear" slope="3" intercept="-1"/>` +
    `</feComponentTransfer>` +
    `</filter></defs>` +
    `<rect width="100%" height="100%" fill="url(#g)" filter="url(#n)"/>` +
    `</svg>`
  );
}

/** The same as a CSS image. */
export function cssGrainyImage(width: number, height: number): string {
  return `url("data:image/svg+xml,${encodeURIComponent(cssGrainySvg(width, height))}")`;
}

/**
 * Frosted home (lenzi, 2026-12-11: "Nella home mi é appena venuta un idea, fammi dei mockup per uno sfondo-blur che
 * appare come un gradient. Il gradient su cui fare la maschera per l'effetto blur dev'essere uno dei nostri grainy
 * gradients ... deve iniziare da sotto la parte di pagina di explore more e deve entrare come un gradient (No hard
 * edges) ... l'intento é farlo sembrare frosted glass"): the overview's hero and tiles on a screen, the hero's blobs
 * behind; from under "Scroll to explore" down a layer blurs what is behind the page, cut by a grainy gradient, so the
 * frost comes in as grain and is whole further down. Not the home yet: tried here first.
 */
@Component({
  selector: 'app-home-frost-page',
  imports: [LenziBento, LenziBentoTile, LenziFigure, LenziFigureGrid, LenziGlassSegmented, LenziSceneBackground, LowkName, MatButtonModule, MatIconModule],
  templateUrl: './home-frost-page.html',
  styleUrl: './home-frost-page.css',
  host: { '(document:keydown.escape)': 'full.set(false)' },
})
export class HomeFrostPage {
  private readonly document = inject(DOCUMENT);

  protected readonly gradients: readonly LenziGlassOption<FrostGradient>[] = [
    { value: 'css', label: 'Grainy (CSS)' },
    { value: 'dynamic', label: 'Ours, dynamic' },
    { value: 'static', label: 'Ours, static' },
  ];
  protected readonly gradient = signal<FrostGradient | null>('dynamic');

  protected readonly blurs: readonly LenziGlassOption<FrostBlur>[] = [
    { value: 'light', label: 'Light' },
    { value: 'medium', label: 'Medium' },
    { value: 'strong', label: 'Strong' },
  ];
  protected readonly blur = signal<FrostBlur | null>('medium');
  protected readonly blurPx = computed(() => FROST_BLURS[this.blur() ?? 'medium']);

  protected readonly views: readonly LenziGlassOption<FrostView>[] = [
    { value: 'frost', label: 'Frost' },
    { value: 'mask', label: 'The mask' },
  ];
  protected readonly view = signal<FrostView | null>('frost');

  protected readonly about = computed(
    () =>
      ({
        css: 'Grainy (CSS): the common grainy gradient, a gradient with a fractal noise over it and its contrast raised; the noise is the same everywhere, so the edge is a fine even static.',
        dynamic: 'Ours, dynamic: the kit’s grainy gradients following what is behind: where a blob stands out from the page, the frost comes in higher over it and goes with it; nothing moves it otherwise.',
        static: 'Ours, static: the kit’s grainy gradients, still; the same lumps and dust as dynamic, the edge where it is.',
      })[this.gradient() ?? 'dynamic'],
  );

  /** The screen at the whole window (Escape, or Close, brings it back). */
  protected readonly full = signal(false);

  protected readonly components = DOCS.length;
  protected readonly categories = CATEGORIES.filter((category) => DOCS.some((doc) => doc.category === category)).length;
  protected readonly heroScene = OVERVIEW_HERO_SCENE;
  protected readonly heroPhoneScene = OVERVIEW_HERO_PHONE_SCENE;

  /** The screen's size, px, and the stage's: laid out at DESIGN_WIDTH and shrunk to fit. */
  private readonly screenSize = signal({ width: DESIGN_WIDTH, height: 900 });
  protected readonly stage = computed(() => {
    const { width, height } = this.screenSize();
    const design = width < 600 ? width : Math.max(width, DESIGN_WIDTH);
    const scale = width / design;
    return { scale, height: height / scale, width };
  });
  /** The hero's height on the stage, as the home's: the window's less the top bar. */
  protected readonly heroHeight = computed(() => Math.max(420, this.stage().height - 112));
  /** Where the frost starts on the screen: a little above the hero's foot, by "Scroll to explore". */
  protected readonly frostTop = computed(() => (this.heroHeight() - FROST_RAISE) * this.stage().scale);
  /** The band it comes in over, px on the screen. */
  protected readonly bandHeight = computed(() => Math.round(FROST_BAND * this.stage().scale));

  /**
   * The band's mask as a CSS image, on two frosts taking turns; null until the first is drawn. A new mask goes on the
   * one not shown and it is shown a few frames later, when the browser has the picture: put straight on the frost
   * shown, the frost was gone until the picture came in, nearly always with a new one every 66 ms (lenzi, 2026-12-11:
   * "continua a flashare di nero").
   */
  protected readonly masks = signal<readonly [string | null, string | null]>([null, null]);
  /** Which of the two frosts is shown. */
  protected readonly active = signal(0);
  protected readonly slots = [0, 1] as const;
  /** No WebGL here: the kit's grainy gradients cannot be drawn, so the band is a plain gradient. */
  protected readonly unavailable = signal(false);

  private readonly screen = viewChild.required('screen', { read: ElementRef });

  private renderer: GrainyRenderer | null = null;
  private canvas: HTMLCanvasElement | null = null;
  /** The picture each frost has, to let it go when it is replaced. */
  private readonly urls: [string | null, string | null] = [null, null];
  private run = 0;
  /** The last light behind the page, from the scene (LenziAmbientLight.watch). */
  private light: LenziLightPicture | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const ready = signal(false);
    const stopWatching = inject(LenziAmbientLight).watch((light) => (this.light = light));
    destroyRef.onDestroy(stopWatching);
    afterNextRender(() => {
      const element = this.screen().nativeElement as HTMLElement;
      this.canvas = this.document.createElement('canvas');
      this.renderer = GrainyRenderer.create(this.canvas);
      this.unavailable.set(!this.renderer);
      ready.set(true);
      if (typeof ResizeObserver !== 'function') return;
      const measure = () => this.screenSize.set({ width: element.clientWidth, height: element.clientHeight });
      measure();
      const watch = new ResizeObserver(measure);
      watch.observe(element);
      destroyRef.onDestroy(() => watch.disconnect());
    });
    // a new mask for every gradient and size; the dynamic one drawn again and again while it is chosen
    effect(() => {
      const gradient = this.gradient() ?? 'dynamic';
      const width = this.stage().width;
      const height = this.bandHeight();
      if (!ready()) return;
      untracked(() => this.start(gradient, width, height));
    });
    destroyRef.onDestroy(() => {
      this.run++;
      this.release();
      this.renderer?.dispose();
      this.renderer = null;
    });
  }

  /** Draws the masks of one choice; an earlier run stops at its next picture. */
  private start(gradient: FrostGradient, width: number, height: number): void {
    const run = ++this.run;
    if (gradient === 'css' || !this.renderer) {
      this.release();
      this.active.set(0);
      this.masks.set([gradient === 'css' ? cssGrainyImage(width, height) : 'linear-gradient(#000 15%, #fff 90%)', null]);
      return;
    }
    const view = this.document.defaultView;
    if (gradient === 'static') {
      void this.paint(frostLook(), width, height).then((url) => {
        if (url && run === this.run) void this.swap(url, run);
        else if (url) URL.revokeObjectURL(url);
      });
      return;
    }
    // dynamic: the spots go towards where what is behind says, softly; a mask is drawn only when they have moved
    let shown: [number, number][] = FROST_SPOTS.map(([x, y]) => [x, y]);
    let drawn: [number, number][] | null = null;
    let last = view?.performance.now() ?? 0;
    const next = async () => {
      if (run !== this.run) return;
      const at = view?.performance.now() ?? 0;
      const target = this.behind();
      const ease = 1 - Math.exp(-(at - last) / 1000 / FROST_EASE);
      last = at;
      shown = shown.map(([x, y], i) => [x + (target[i][0] - x) * ease, y + (target[i][1] - y) * ease]);
      const moved = !drawn || shown.some(([x, y], i) => Math.abs(x - drawn![i][0]) + Math.abs(y - drawn![i][1]) > 0.002);
      if (moved) {
        const url = await this.paint(frostLook(shown), width, height);
        if (run !== this.run) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (url) {
          drawn = shown;
          await this.swap(url, run);
        }
      }
      const spent = (view?.performance.now() ?? 0) - at;
      setTimeout(next, Math.max(0, 1000 / MASK_FPS - spent));
    };
    void next();
  }

  /** Where the spots should be now, from the last light behind the page and the band's place on the screen. */
  private behind(): [number, number][] {
    const light = this.light;
    const frost = this.screen().nativeElement.querySelector('.frost:not(.waiting)') as HTMLElement | null;
    if (!light || !frost) return FROST_SPOTS.map(([x, y]) => [x, y]);
    const box = frost.getBoundingClientRect();
    return frostSpotsFrom(light, { left: box.left, top: box.top, width: box.width, height: this.bandHeight() }, this.surface());
  }

  /** The page's luminance, under the frost (the screen's colour). */
  private surface(): number {
    const colour = getComputedStyle(this.screen().nativeElement).backgroundColor.match(/[\d.]+/g)?.map(Number);
    if (!colour || colour.length < 3) return 0.015;
    const lin = (v: number) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(colour[0]) + 0.7152 * lin(colour[1]) + 0.0722 * lin(colour[2]);
  }

  /** One mask, drawn by the kit's renderer, as a picture's address, decoded before it is shown (no blink). */
  private async paint(look: LenziGrainyLook, width: number, height: number): Promise<string | null> {
    const renderer = this.renderer;
    const canvas = this.canvas;
    if (!renderer || !canvas || width < 1 || height < 1) return null;
    const dpr = Math.min(2, this.document.defaultView?.devicePixelRatio || 1);
    renderer.draw(look, width, height, dpr);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      /* shown anyway */
    }
    return url;
  }

  /**
   * Puts a mask on the frost not shown, waits until the browser has drawn it there (a few frames: the picture is
   * decoded when it is first drawn), then shows that frost and hides the other, in one change.
   */
  private async swap(url: string, run: number): Promise<void> {
    const next = this.masks()[this.active()] === null ? this.active() : 1 - this.active();
    const before = this.urls[next];
    this.urls[next] = url;
    this.masks.update((masks) => (next === 0 ? [`url("${url}")`, masks[1]] : [masks[0], `url("${url}")`]));
    if (before) URL.revokeObjectURL(before);
    if (next !== this.active()) {
      await this.frames(SWAP_FRAMES);
      if (run !== this.run) return;
      this.active.set(next);
    }
  }

  /** Waits that many frames. */
  private frames(count: number): Promise<void> {
    const view = this.document.defaultView;
    return new Promise((done) => {
      const step = (left: number) => (left <= 0 || !view ? done() : view.requestAnimationFrame(() => step(left - 1)));
      step(count);
    });
  }

  /** Lets both pictures go. */
  private release(): void {
    for (const slot of this.slots) {
      const url = this.urls[slot];
      if (url) setTimeout(() => URL.revokeObjectURL(url), 500);
      this.urls[slot] = null;
    }
  }
}
