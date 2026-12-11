import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { LenziBento, LenziBentoTile, LenziFigure, LenziFigureGrid } from '@lenzi/ui-kit';
import { GRAINY, GrainyRenderer, LenziGlassOption, LenziGlassSegmented, LenziGrainyLook, LenziSceneBackground } from '@lenzi/ui-kit/backgrounds';

import { CATEGORIES, DOCS } from '../../registry';
import { LowkName } from '../../shared/lowk-name/lowk-name';
import { OVERVIEW_HERO_PHONE_SCENE, OVERVIEW_HERO_SCENE } from '../../scenes';
import { FROST_BRIGHTNESS, FROST_SATURATE, FROST_TINT, FROST_TINT_ALPHA, FrostGrain, FrostGrainLook, STATIC_GRAIN_OPACITY } from './frost-grain';

/**
 * The grainy gradient the frost is masked by (lenzi, 2026-12-11: "Fammi mockup sia per grainy normale, grainy nostro
 * 'dinamico', grainy nostro statico"):
 * - `css`: the common grainy gradient, CSS's way: a gradient with an SVG feTurbulence noise over it, its contrast raised;
 * - `dynamic`: the grain made from the frame behind, at every frame, as Home grainy's smoke (lenzi, 2026-12-07: "dovremmo
 *   implementare un modo per generare il grain dalla mappa di contrasto generata dal frame"; 2026-12-11: "in base agli
 *   oggetti dietro e al contrasto", "non muovere la maschera a caso"): the scene's picture behind the band, its light
 *   and contrast map, its error diffused into dots (`frost-grain.ts`); nothing moves it but the frame;
 * - `static`: the kit's grainy gradients, still;
 * - `plain`: no grain, the blur coming in along a plain gradient (lenzi, 2026-12-11: "Fammi un opzione con blur normale").
 */
export type FrostGradient = 'css' | 'dynamic' | 'static' | 'plain';

/** The grain on the frost: ours (`frost-grain.ts`), or the common static one. */
export type FrostGrainChoice = FrostGrainLook | 'static';

/** The plain blur's mask over the band: clear at its top, whole at its foot, no grain. */
export const PLAIN_BAND = 'linear-gradient(#000, #fff)';

/** What the screen shows: the frost, or the mask it is cut by (white: frosted, black: clear). */
export type FrostView = 'frost' | 'mask';

/** How frosted where it is full: the blur's radius, px on the screen (lenzi, 2026-12-11: "più forte"; it was 10, 20, 36). */
export type FrostBlur = 'light' | 'medium' | 'strong';
export const FROST_BLURS: Readonly<Record<FrostBlur, number>> = { light: 16, medium: 32, strong: 56 };

/** The home is laid out as on a window this wide, then shrunk to the screen (as on the Home grainy page). */
const DESIGN_WIDTH = 1440;

/**
 * The band the frost comes in over, px of the home's layout: under it the frost is whole. Shorter, so a little sharper
 * (lenzi, 2026-12-11: "rendi la sfocatura meno lunga, leggermente più netta", then "La linea tra non blur e blur ci
 * mette ancora troppo", then "molto più netto"; it was 560, then 380, then 220).
 */
export const FROST_BAND = 100;

/** How far above the hero's foot the frost starts, px of the home's layout (lenzi, 2026-12-11: "Fallo partire da leggermente più in alto"). */
export const FROST_RAISE = 56;

/** Frames a new mask waits on the frost not shown before that frost is shown. */
const SWAP_FRAMES = 3;

/**
 * Under the dynamic band, px of the home's layout over which the band's frost (drawn on its canvas) gives way to the CSS
 * frost under it: the same picture, so never a seam.
 */
export const FROST_FADE = 48;


/** Where the mask's three spots rest: under the band's foot, reaching up to a little below its top. */
export const FROST_SPOTS: readonly (readonly [number, number])[] = [
  [0.17, 1.35],
  [0.5, 1.35],
  [0.83, 1.35],
];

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

/**
 * The common static grain, not ours (lenzi, 2026-12-11: "Fammi un opzione unica per il grain statico non nostro
 * grain"): a tile of SVG fractal noise, grey, the same wherever it lies; laid over the frost on a layer of its own (`.static-grain`).
 */
export const STATIC_GRAIN_TILE = 200;
export function staticGrainImage(): string {
  const t = STATIC_GRAIN_TILE;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}">` +
    `<filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/>` +
    // grey, and opaque: the noise's own alpha would lay it unevenly (and not as an overlay) over the frost
    `<feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1"/>` +
    `</filter>` +
    `<rect width="100%" height="100%" filter="url(#n)"/>` +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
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
    { value: 'plain', label: 'Plain blur' },
  ];

  /**
   * The grain on the frost, a row of its own (lenzi, 2026-12-11: "Il nostro deve essere un po' granato deve essere più
   * 'frosted' … creale su un'altra riga del selector", "fai tre proposte"): the frame's grain over the blur, alone, or
   * mixed into it (`frost-grain.ts`).
   */
  protected readonly grainLooks: readonly LenziGlassOption<FrostGrainChoice>[] = [
    { value: 'none', label: 'No grain' },
    { value: 'static', label: 'Static grain' },
    { value: 'over', label: 'Grain over the blur' },
    { value: 'alone', label: 'Grain alone' },
    { value: 'mix', label: 'Grain in the blur' },
  ];
  protected readonly grainLook = signal<FrostGrainChoice | null>('none');
  /** One of our grains is chosen: the canvas draws the whole frost. */
  protected readonly grained = computed(() => !['none', 'static'].includes(this.grainLook() ?? 'none'));
  /** The common static grain on the CSS frost. */
  protected readonly noisy = computed(() => this.grainLook() === 'static');
  protected readonly staticGrain = staticGrainImage();
  protected readonly staticGrainTile = STATIC_GRAIN_TILE;
  protected readonly staticGrainOpacity = STATIC_GRAIN_OPACITY;
  protected readonly grainAbout = computed(
    () =>
      ({
        none: '',
        static: 'Static grain: the common one, not ours: a fractal noise laid on the frost, the same wherever it is and never moving.',
        over: 'Grain over the blur: the frame’s own grain (its light and contrast, turned into dots) laid on the frost as specks of light; more of them where something bright is behind.',
        alone: 'Grain alone: no blur; what is behind shows only through the frame’s dots, the page between them, so the grain itself does the frosting.',
        mix: 'Grain in the blur: the blur itself grained, a little lighter on the frame’s dots and darker between them.',
      })[this.grainLook() ?? 'none'],
  );
  protected readonly gradient = signal<FrostGradient | null>('dynamic');

  protected readonly blurs: readonly LenziGlassOption<FrostBlur>[] = [
    { value: 'light', label: 'Light' },
    { value: 'medium', label: 'Medium' },
    { value: 'strong', label: 'Strong' },
  ];
  protected readonly blur = signal<FrostBlur | null>('medium');
  protected readonly blurPx = computed(() => FROST_BLURS[this.blur() ?? 'medium']);
  /** The frost's look for the CSS frost, from the same numbers the band is drawn with. */
  protected readonly frostSaturate = FROST_SATURATE;
  protected readonly frostBrightness = FROST_BRIGHTNESS;
  protected readonly frostTint = `rgb(${FROST_TINT.join(' ')} / ${FROST_TINT_ALPHA})`;

  protected readonly views: readonly LenziGlassOption<FrostView>[] = [
    { value: 'frost', label: 'Frost' },
    { value: 'mask', label: 'The mask' },
  ];
  protected readonly view = signal<FrostView | null>('frost');

  protected readonly about = computed(
    () =>
      ({
        css: 'Grainy (CSS): the common grainy gradient, a gradient with a fractal noise over it and its contrast raised; the noise is the same everywhere, so the edge is a fine even static.',
        dynamic: 'Ours, dynamic: the grain made from the frame behind, at every frame, as Home grainy’s smoke: the light and contrast of what is behind the band, turned into dots; they change only when what is behind does.',
        static: 'Ours, static: the kit’s grainy gradients, still; the same lumps and dust as dynamic, the edge where it is.',
        plain: 'Plain blur: no grain, the blur simply coming in from clear to whole down the band.',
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
  /** Under the dynamic band, the px its frost gives way to the CSS frost over. */
  protected readonly fadeHeight = computed(() => Math.round(FROST_FADE * this.stage().scale));

  /**
   * The dynamic band is drawn on its canvas at every frame, in the frame the scene is drawn in (lenzi, 2026-12-11: "Lagga
   * sto blur, non si aggiorna ad ogni frame": made a picture for CSS's mask, it came in at most 15 times a second, a few
   * frames late); the CSS frost then starts under the band.
   */
  protected readonly live = signal(false);
  /** The canvas's band is cut by the CSS mask (a grain over a mask that is not the dynamic one). */
  protected readonly masked = signal(false);
  /** The frost's height under its top, px on the screen (the canvas covers it all when a grain is chosen). */
  protected readonly frostHeight = signal(0);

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
  private readonly bandCanvas = viewChild.required('band', { read: ElementRef });

  private renderer: GrainyRenderer | null = null;
  private canvas: HTMLCanvasElement | null = null;
  /** The picture each frost has, to let it go when it is replaced. */
  private readonly urls: [string | null, string | null] = [null, null];
  private run = 0;
  /** The dynamic mask's grain, made from the frame behind (null: no WebGL 2). */
  private grain: FrostGrain | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const ready = signal(false);
    afterNextRender(() => {
      const element = this.screen().nativeElement as HTMLElement;
      this.canvas = this.document.createElement('canvas');
      this.renderer = GrainyRenderer.create(this.canvas);
      this.grain = FrostGrain.create(this.bandCanvas().nativeElement as HTMLCanvasElement);
      this.loadNoise();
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
      const grained = this.grained();
      const width = this.stage().width;
      const height = this.bandHeight();
      if (!ready()) return;
      untracked(() => this.start(gradient, grained, width, height));
    });
    destroyRef.onDestroy(() => {
      this.run++;
      this.release();
      this.renderer?.dispose();
      this.renderer = null;
      this.grain?.dispose();
      this.grain = null;
    });
  }

  /** Draws the masks of one choice; an earlier run stops at its next picture. */
  private start(gradient: FrostGradient, grained: boolean, width: number, height: number): void {
    const run = ++this.run;
    this.live.set(false);
    this.masked.set(false);
    // with a grain, the canvas draws the whole frost, its band cut by the CSS mask chosen
    const drawn = () => {
      if (!grained || !this.grain) return;
      this.masked.set(true);
      this.loop(run);
    };
    if (gradient === 'plain') {
      this.release();
      this.active.set(0);
      this.masks.set([PLAIN_BAND, null]);
      drawn();
      return;
    }
    if (gradient === 'css' || !this.renderer) {
      this.release();
      this.active.set(0);
      this.masks.set([gradient === 'css' ? cssGrainyImage(width, height) : 'linear-gradient(#000 15%, #fff 90%)', null]);
      drawn();
      return;
    }
    if (gradient === 'static' || !this.grain) {
      void this.paint(frostLook(), width, height).then((url) => {
        if (url && run === this.run) void this.swap(url, run).then(() => run === this.run && drawn());
        else if (url) URL.revokeObjectURL(url);
      });
      return;
    }
    // dynamic: the band drawn on its canvas at every frame, from the frame behind it; the CSS frost only under it
    this.release();
    this.active.set(0);
    this.masks.set(['linear-gradient(#000, #000)', null]);
    this.loop(run);
  }

  /** The canvas drawn at every frame while `run` holds. */
  private loop(run: number): void {
    const view = this.document.defaultView;
    this.live.set(true);
    if (!view) return;
    let frame = 0;
    const tick = () => {
      if (run !== this.run) return;
      this.drawBand();
      frame = view.requestAnimationFrame(tick);
    };
    frame = view.requestAnimationFrame(tick);
    // drawn after the scene in each frame, so from that frame's picture: frame callbacks run in the order they were
    // asked for, and a scene whose loop stops and starts again (the window left, the page hidden) asks after the band.
    // Once a second the band asks again from outside a frame, after the scene has asked for the next one.
    const reorder = view.setInterval(() => {
      if (run !== this.run) {
        view.clearInterval(reorder);
        return;
      }
      view.cancelAnimationFrame(frame);
      frame = view.requestAnimationFrame(tick);
    }, 1000);
  }

  /** The dynamic band now: the scene's picture behind it made grain and frost (`frost-grain.ts`), on its canvas. */
  private drawBand(): void {
    const grain = this.grain;
    const element = this.screen().nativeElement as HTMLElement;
    const picture = element.querySelector('.layer canvas') as HTMLCanvasElement | null;
    const layer = element.querySelector('.layer');
    if (!grain || !picture || !layer) return;
    // where the band lies over the scene: its canvas, from frostTop down
    const box = grain.canvas.getBoundingClientRect();
    const under = layer.getBoundingClientRect();
    if (box.width < 1 || under.width < 1 || under.height < 1) return;
    const dpr = Math.min(2, this.document.defaultView?.devicePixelRatio || 1);
    const choice = this.grainLook() ?? 'none';
    const grainLook: FrostGrainLook = choice === 'static' ? 'none' : choice;
    // with a grain, all the frost under the band too
    const frost = element.querySelector('.frost') as HTMLElement | null;
    if (grainLook !== 'none' && frost && frost.offsetHeight !== this.frostHeight()) this.frostHeight.set(frost.offsetHeight);
    const rest = grainLook !== 'none' ? Math.max(0, this.frostHeight() - this.bandHeight()) : this.fadeHeight();
    grain.draw(picture, {
      over: {
        left: (box.left - under.left) / under.width,
        right: (box.right - under.left) / under.width,
        top: (box.top - under.top) / under.height,
        bottom: (box.top + this.bandHeight() - under.top) / under.height,
      },
      base: this.base(),
      width: Math.round(box.width * dpr),
      band: Math.round(this.bandHeight() * dpr),
      fade: Math.round(rest * dpr),
      blur: this.blurPx() * dpr,
      view: this.view() ?? 'frost',
      grain: grainLook,
      masked: this.masked(),
      noise: choice === 'static',
    });
  }

  /** The static grain's tile for the drawn band, rasterised at the screen's density as CSS rasterises it. */
  private loadNoise(): void {
    const grain = this.grain;
    if (!grain) return;
    const dpr = Math.min(2, this.document.defaultView?.devicePixelRatio || 1);
    const size = Math.round(STATIC_GRAIN_TILE * dpr);
    const image = new Image();
    image.onload = () => {
      const tile = this.document.createElement('canvas');
      tile.width = size;
      tile.height = size;
      tile.getContext('2d')?.drawImage(image, 0, 0, size, size);
      if (this.grain === grain) grain.setNoise(tile, size);
    };
    image.src = this.staticGrain.slice(5, -2);
  }

  /** The page's colour under the frost (the screen's), 0..1 sRGB. */
  private base(): [number, number, number] {
    const colour = getComputedStyle(this.screen().nativeElement).backgroundColor.match(/[\d.]+/g)?.map(Number);
    if (!colour || colour.length < 3) return [0.11, 0.11, 0.12];
    return [colour[0] / 255, colour[1] / 255, colour[2] / 255];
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
