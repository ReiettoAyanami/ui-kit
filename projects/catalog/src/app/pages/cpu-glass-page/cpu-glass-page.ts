import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';

import {
  LENS_BENDING,
  LENS_SETTINGS,
  LIGHT_EASE,
  LIGHT_FLOOR,
  LIQUID_EVERYWHERE_SETTINGS,
  LenziLiquidGlassSettings,
  LenziScene,
  LenziSceneBackground,
  REFLECTION_SATURATION,
  bendLimit,
  lineOf,
  lineWidth,
  liquidGlassMaps,
} from '@lenzi/ui-kit/backgrounds';

import { OVERVIEW_SCENE } from '../../scenes';
import { photograph } from './cpu-glass-photo';
import type { CpuGlassMessage, CpuGlassParams, CpuGlassReply } from './cpu-glass.worker';

/** One glass of the mockup: its element, its optics, its worker, and what it last cost. */
interface CpuGlass {
  name: string;
  element: HTMLElement;
  canvas: HTMLCanvasElement;
  settings: LenziLiquidGlassSettings;
  /** Its frost and tint, the kit's variables they come from. */
  frost: string;
  tint: string | null;
  worker: Worker;
  busy: boolean;
  size: string;
  scale: number;
  bend: () => number;
  times: { gather: number; filter: number; draw: number; frames: number };
}

/** What a glass cost, averaged since the last look. */
interface GlassCost {
  name: string;
  px: string;
  fps: number;
  gather: number;
  filter: number;
  draw: number;
}

/**
 * MOCKUP (branch cpu-glass-mockup, throwaway; lenzi, 2026-12-03: "Fammi un mockup solo cpu su un ramo throwaway"):
 * Liquid Glass drawn only by the processor. No SVG filter, no backdrop-filter: each glass is a canvas a worker draws
 * into, with the kit's own maps (`liquidGlassMaps`), optics and variables, over what is behind it: the scene's pixels
 * (its WebGL canvas, cropped at every frame) and a photo of the page's HTML (taken again only when the page changes;
 * scrolling moves it).
 */
@Component({
  selector: 'app-cpu-glass-page',
  imports: [LenziSceneBackground],
  templateUrl: './cpu-glass-page.html',
  styleUrl: './cpu-glass-page.css',
})
export class CpuGlassPage {
  private readonly document = inject(DOCUMENT);
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly window = viewChild.required<ElementRef<HTMLElement>>('window');
  private readonly lens = viewChild.required<ElementRef<HTMLElement>>('lens');

  protected readonly scene: LenziScene = OVERVIEW_SCENE;
  protected readonly sections = SECTIONS;
  protected readonly costs = signal<GlassCost[]>([]);
  protected readonly photo = signal('…');
  protected readonly main = signal('…');
  protected readonly fps = signal(0);
  protected readonly density = signal(1);
  protected readonly failure = signal<string | null>(null);
  protected readonly edits = signal(0);

  private glasses: CpuGlass[] = [];
  private held = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    // The scene's WebGL canvas keeps its picture after the frame is shown, so the glass reads it whenever it runs (the
    // kit's backgrounds clear it: a read after the frame was shown is black). Here, for the mockup, by wrapping
    // getContext before the scene makes its context; a real one would be the background's own option.
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: Record<string, unknown>) {
      const keep = kind === 'webgl2' || kind === 'webgl' ? { ...options, preserveDrawingBuffer: true } : options;
      return original.call(this, kind, keep);
    } as typeof original;
    destroyRef.onDestroy(() => (HTMLCanvasElement.prototype.getContext = original));
    afterNextRender(() => {
      const view = this.document.defaultView;
      if (!view || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
        this.failure.set('This browser has no workers or OffscreenCanvas.');
        return;
      }
      const density = Math.min(2, view.devicePixelRatio || 1);
      this.density.set(density);
      this.glasses = [
        this.glass('Bar', this.bar().nativeElement, LIQUID_EVERYWHERE_SETTINGS, '--lenzi-liquid-frost-base', '--lenzi-liquid-tint', () => 1),
        this.glass('Window', this.window().nativeElement, LIQUID_EVERYWHERE_SETTINGS, '--lenzi-liquid-frost-over', '--lenzi-liquid-tint-over', () => 1),
        this.glass('Lens', this.lens().nativeElement, LENS_SETTINGS, '', null, () => (this.held ? LENS_BENDING.held : LENS_BENDING.rest)),
      ];
      this.drag(this.window().nativeElement, false);
      this.drag(this.lens().nativeElement, true);

      // the page's photo: again when it changes (its words, its size), never while it only scrolls
      let photoAgain = 0;
      const takePhoto = () => {
        view.clearTimeout(photoAgain);
        photoAgain = view.setTimeout(() => void this.takePhoto(density), 60);
      };
      const mutations = new MutationObserver(takePhoto);
      mutations.observe(this.content().nativeElement, { subtree: true, childList: true, characterData: true, attributes: true });
      const sizes = new ResizeObserver(takePhoto);
      sizes.observe(this.content().nativeElement);
      void this.document.fonts.ready.then(takePhoto);

      // after the scene's own frame loop has started, so at every frame the scene draws first and the glass reads it
      let frameId = 0;
      let frames = 0;
      let mainTime = 0;
      let since = view.performance.now();
      const tick = (now: number) => {
        const started = view.performance.now();
        this.frame(density);
        mainTime += view.performance.now() - started;
        frames++;
        if (now - since > 1000) {
          this.report(frames, now - since, mainTime);
          frames = 0;
          mainTime = 0;
          since = now;
        }
        frameId = view.requestAnimationFrame(tick);
      };
      const start = view.setTimeout(() => (frameId = view.requestAnimationFrame(tick)), 400);
      destroyRef.onDestroy(() => {
        view.clearTimeout(start);
        view.clearTimeout(photoAgain);
        view.cancelAnimationFrame(frameId);
        mutations.disconnect();
        sizes.disconnect();
        for (const glass of this.glasses) glass.worker.terminate();
      });
    });
  }

  /** The page changes: a new photo is taken (and its cost shown). */
  protected edit(): void {
    this.edits.update((n) => n + 1);
  }

  private glass(
    name: string,
    element: HTMLElement,
    settings: LenziLiquidGlassSettings,
    frost: string,
    tint: string | null,
    bend: () => number,
  ): CpuGlass {
    const canvas = element.querySelector('canvas')!;
    const worker = new Worker(new URL('./cpu-glass.worker', import.meta.url), { type: 'module' });
    const glass: CpuGlass = { name, element, canvas, settings, frost, tint, worker, busy: false, size: '', scale: 0, bend, times: { gather: 0, filter: 0, draw: 0, frames: 0 } };
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ type: 'setup', canvas: offscreen, width: 1, height: 1, map: new Uint8ClampedArray(4), params: this.params(glass, 1) } satisfies CpuGlassMessage, [offscreen]);
    worker.addEventListener('message', ({ data }: MessageEvent<CpuGlassReply>) => {
      glass.busy = false;
      glass.times.gather += data.gather;
      glass.times.filter += data.filter;
      glass.times.draw += data.draw;
      glass.times.frames++;
    });
    return glass;
  }

  /** The glass's optics in px of the screen, its variables read from where it is. */
  private params(glass: CpuGlass, density: number): CpuGlassParams {
    const view = this.document.defaultView!;
    const style = view.getComputedStyle(glass.element);
    const line = lineOf(style);
    const s = glass.settings;
    const frost = glass.frost ? parseFloat(style.getPropertyValue(glass.frost)) || 0 : 0;
    return {
      blur: Math.max(0, s.blur) * density,
      frost: frost * density,
      saturation: Math.max(0, s.saturation),
      tint: glass.tint ? this.colour(`color-mix(in srgb, var(--mat-sys-surface) var(${glass.tint}), transparent)`) : null,
      lightReach: Math.max(0, s.lightReach) * density,
      lightAround: Math.max(0, s.lightAround ?? 0) * density,
      lightBase: Math.max(0, s.lightBase),
      lightFloor: LIGHT_FLOOR,
      gain: line.gain,
      core: line.core,
      softness: line.softness,
      strength: line.strength,
      specularOpacity: Math.max(0, s.specularOpacity),
      specularSaturation: Math.max(0, s.specularSaturation),
      reflection: Math.min(1, Math.max(0, s.reflection ?? 0)),
      reflectionSaturation: REFLECTION_SATURATION,
      ease: LIGHT_EASE.split(' ').map(Number),
    };
  }

  /** A CSS colour as unpremultiplied RGBA, 0 to 1 (drawn into one pixel and read back). */
  private colour(css: string): [number, number, number, number] {
    const probe = this.document.createElement('span');
    probe.style.color = css;
    this.document.body.appendChild(probe);
    const computed = this.document.defaultView!.getComputedStyle(probe).color;
    probe.remove();
    const canvas = this.document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.fillStyle = computed;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255, a / 255];
  }

  /** Its maps for its size now (the kit's, in px of the screen), sent to its worker with its optics. */
  private setup(glass: CpuGlass, width: number, height: number, radius: number, density: number): void {
    const s = glass.settings;
    const line = lineOf(this.document.defaultView!.getComputedStyle(glass.element));
    const bezel = s.dome ? Math.max(4, Math.min(width, height) / 2) : Math.min(s.bezel, Math.max(4, Math.min(width, height) / 3));
    const maps = liquidGlassMaps({
      width: Math.round(width * density),
      height: Math.round(height * density),
      radius: radius * density,
      bezel: bezel * density,
      thickness: s.thickness * density,
      ior: s.ior,
      surface: s.dome ? 'circle' : s.surface,
      line: lineWidth(line, density) * density,
    });
    glass.scale = Math.min(maps.scale * Math.max(0, s.refraction), bendLimit(width, height, bezel) * density);
    const message: CpuGlassMessage = { type: 'setup', width: maps.width, height: maps.height, map: maps.displacement, params: this.params(glass, density) };
    glass.worker.postMessage(message, [maps.displacement.buffer]);
  }

  /** One frame: each glass that is free gets the scene under it, cropped now, and where the photo lies under it. */
  private frame(density: number): void {
    const scene = this.document.querySelector<HTMLCanvasElement>('lenzi-scene canvas');
    const sceneBox = scene?.getBoundingClientRect();
    const contentBox = this.content().nativeElement.getBoundingClientRect();
    for (const glass of this.glasses) {
      if (glass.busy) continue;
      const box = glass.element.getBoundingClientRect();
      const width = glass.element.offsetWidth;
      const height = glass.element.offsetHeight;
      if (width === 0 || height === 0) continue;
      const radius = parseFloat(this.document.defaultView!.getComputedStyle(glass.element).borderTopLeftRadius) || 0;
      const size = `${width}x${height}|${radius}|${density}`;
      if (size !== glass.size) {
        glass.size = size;
        this.setup(glass, width, height, radius, density);
      }
      const w = Math.round(width * density);
      const h = Math.round(height * density);
      let crop: Promise<ImageBitmap | null> = Promise.resolve(null);
      if (scene && sceneBox && sceneBox.width > 0 && scene.width > 0) {
        const k = scene.width / sceneBox.width;
        // the snapshot is taken now, while the scene's frame is drawn
        crop = createImageBitmap(scene, (box.left - sceneBox.left) * k, (box.top - sceneBox.top) * k, width * k, height * k, {
          resizeWidth: w,
          resizeHeight: h,
          resizeQuality: 'medium',
        }).catch(() => null);
      }
      glass.busy = true;
      const photoX = (box.left - contentBox.left) * density;
      const photoY = (box.top - contentBox.top) * density;
      const scale = glass.scale * glass.bend();
      void crop.then((bitmap) => {
        const message: CpuGlassMessage = { type: 'frame', scene: bitmap, photoX, photoY, scale };
        glass.worker.postMessage(message, bitmap ? [bitmap] : []);
      });
    }
  }

  private async takePhoto(density: number): Promise<void> {
    try {
      const taken = await photograph(this.content().nativeElement, density);
      this.photo.set(`${taken.copy.toFixed(0)} ms copy + ${taken.draw.toFixed(0)} ms draw, ${(taken.bytes / 1024).toFixed(0)} kB`);
      for (const glass of this.glasses) {
        const own = await createImageBitmap(taken.bitmap);
        glass.worker.postMessage({ type: 'photo', photo: own } satisfies CpuGlassMessage, [own]);
      }
      taken.bitmap.close();
    } catch (error) {
      this.photo.set(`failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private report(frames: number, elapsed: number, mainTime: number): void {
    this.fps.set(Math.round((frames * 1000) / elapsed));
    this.main.set(`${(mainTime / frames).toFixed(1)} ms`);
    this.costs.set(
      this.glasses.map((glass) => {
        const t = glass.times;
        const n = Math.max(1, t.frames);
        const cost: GlassCost = {
          name: glass.name,
          px: glass.size.split('|')[0] ?? '',
          fps: Math.round((t.frames * 1000) / elapsed),
          gather: t.gather / n,
          filter: t.filter / n,
          draw: t.draw / n,
        };
        glass.times = { gather: 0, filter: 0, draw: 0, frames: 0 };
        return cost;
      }),
    );
  }

  /** A glass that moves by its `translate` only (RULES.md, Controls of glass). */
  private drag(element: HTMLElement, lens: boolean): void {
    let x = 0;
    let y = 0;
    let from: { x: number; y: number } | null = null;
    element.addEventListener('pointerdown', (event) => {
      from = { x: event.clientX - x, y: event.clientY - y };
      element.setPointerCapture(event.pointerId);
      if (lens) this.held = true;
    });
    element.addEventListener('pointermove', (event) => {
      if (!from) return;
      x = event.clientX - from.x;
      y = event.clientY - from.y;
      element.style.translate = `${x}px ${y}px`;
    });
    const end = () => {
      from = null;
      if (lens) this.held = false;
    };
    element.addEventListener('pointerup', end);
    element.addEventListener('pointercancel', end);
  }
}

/** Words and colours to scroll under the glass. */
const SECTIONS = [
  {
    title: 'Glass drawn by the processor',
    text: 'Nothing on this page is bent by the GPU. Each glass is a canvas: a worker takes what is behind it, the scene and a photo of these words, and runs the kit’s filter on it, pixel by pixel, with the kit’s own maps.',
  },
  {
    title: 'What it sees',
    text: 'The scene is read from its canvas at every frame. These words are not pixels a script may read: the page is copied into a picture, drawn by the browser, and taken again only when it changes. While it scrolls, the picture moves.',
  },
  {
    title: 'The lens',
    text: 'Drag the lens over these lines: it is a dome, as the kit’s thumbs, and bends the words under it the way the filter does. Held, it bends more, as a thumb that is used.',
  },
  {
    title: 'The window',
    text: 'The window floats over the page’s words, so it is frosted more and darker, as the kit’s windows. Its edge bends what is under it and lights where a light is under it.',
  },
  {
    title: 'What it costs',
    text: 'The bar shows, for each glass, how long the worker takes to gather what is behind it, to run the filter and to draw; and how long the photo of the page takes. Press the button to change the page and take it again.',
  },
];
