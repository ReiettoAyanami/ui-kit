import { DOCUMENT, Injectable, effect, inject, signal, untracked } from '@angular/core';

import {
  LIGHT_EASE,
  LIGHT_FLOOR,
  LenziCpuGlass,
  LenziCpuGlassRenderer,
  LenziLiquidSurface,
  REFLECTION_SATURATION,
  lenziCpuGlassRenderer,
  lineOf,
} from '@lenzi/ui-kit/backgrounds';

import { CPU_POWERS, CpuPower, CpuPowerProfile, REFERENCE_CALIBRATION_MS, REFERENCE_CPU } from './cpu-power';
import type { GlassLayer, GlassSetup, GlassWorkerMessage, GlassWorkerReply } from './cpu-glass.worker';
import type { CpuGlassParams } from './glass-filter';
import { PagePhotos, PhotoHost, photographPage } from './page-photo';

// MOCKUP (branch cpu-glass-mockup, throwaway; lenzi, 2026-12-03: "Riesci a farmi un toggle sulla pagina originale cosí
// posso vedere: 1 se cambia 2 cosa e vorrei anche un toggle per varie potenze simulate low, high e phisical").
//
// The backgrounds' WebGL keeps its picture after each frame, so the glass can read it whenever it runs (a read after the
// frame was shown would be black). Here by wrapping getContext before any background makes its context, in GPU mode too
// (the comparison is then fair); a real one would be the background's own option.
if (typeof HTMLCanvasElement !== 'undefined') {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: Record<string, unknown>) {
    const keep = kind === 'webgl2' || kind === 'webgl' ? { ...options, preserveDrawingBuffer: true } : options;
    return original.call(this, kind, keep);
  } as typeof original;
}

export type GlassMode = 'gpu' | 'cpu';

/** What the debug view shows (F3), once a second. */
export interface CpuGlassStats {
  /** The engine's frames a second, and its ms of the page's thread each (the simulated wait included). */
  fps: number;
  main: number;
  /** How much slower than this computer the simulated processor is, and this computer's score (measured). */
  factor: number;
  score: number | null;
  calibration: number | null;
  /** Each worker's share of the second it worked, 0 to 1. */
  workers: number[];
  glasses: GlassStat[];
  photo: { copy: number; draw: number; kB: number; elements: number; layers: number; age: number; taken: number } | null;
}

export interface GlassStat {
  name: string;
  level: number;
  floating: boolean;
  px: string;
  layers: number;
  fps: number;
  gather: number;
  filter: number;
  draw: number;
  wait: number;
}

interface Lane {
  worker: Worker;
  busy: number;
}

interface Glass {
  id: number;
  surface: LenziLiquidSurface;
  spec: LenziCpuGlass;
  canvas: HTMLCanvasElement;
  lane: Lane;
  setup: GlassSetup | null;
  key: string;
  ready: boolean;
  busy: boolean;
  share: number;
  /** Glasses round it, its outer ones (outermost first); it, or what holds it, is fixed or sticky. */
  level: number;
  chain: Glass[];
  floating: boolean;
  layers: number;
  times: { frames: number; gather: number; filter: number; draw: number; wait: number };
}

const STORE = 'lenzi-catalog-cpu-glass';
/**
 * At most one photo of the page every this many ms (it costs the page's thread tens of ms), and never more than a fifth
 * of the page's thread (a slow processor takes them more seldom).
 */
const PHOTO_EVERY = 600;
const PHOTO_SHARE = 0.2;

/**
 * MOCKUP: the catalog's Liquid Glass drawn by the processor, every glass of every page at once (the kit's renderer,
 * `lenziCpuGlassRenderer`), or by the GPU as always; and the processor it runs on, simulated (CPU_POWERS). Each glass is
 * a canvas behind what it holds, drawn by a worker with the kit's maps and variables, over what is behind it: the
 * backgrounds' canvases, read at every frame, the photos of the page's HTML (`page-photo.ts`) and the glasses it is in.
 */
@Injectable({
  providedIn: 'root',
})
export class CpuGlassEngine implements LenziCpuGlassRenderer {
  private readonly document = inject(DOCUMENT);
  private readonly view = this.document.defaultView;

  readonly mode = signal<GlassMode>(this.stored('mode') === 'cpu' ? 'cpu' : 'gpu');
  readonly power = signal<CpuPower>((['low', 'high', 'physical'] as const).find((p) => p === this.stored('power')) ?? 'physical');
  readonly stats = signal<CpuGlassStats | null>(null);
  readonly failure = signal<string | null>(null);

  private readonly glasses = new Map<LenziLiquidSurface, Glass>();
  private lanes: Lane[] = [];
  /** The processor the workers simulate now. */
  private lanesPower: CpuPower | null = null;
  private next = 0;
  private made = 0;
  private factor = 1;
  private score: number | null = null;
  private calibration: number | null = null;
  private frameId = 0;
  private photos: PagePhotos | null = null;
  private photoTaken = 0;
  private photoAt = 0;
  private photoBusy = false;
  private dirty = true;
  private backgrounds: HTMLCanvasElement[] = [];
  private backgroundsAge = 0;
  private observer: MutationObserver | null = null;
  private colours = new Map<string, [number, number, number, number]>();
  private second = { since: 0, frames: 0, main: 0 };

  constructor() {
    // each on its own signal only (starting reads the power: it must not start again when the power changes)
    effect(() => {
      const mode = this.mode();
      untracked(() => {
        this.store('mode', mode);
        if (mode === 'cpu') this.start();
        else this.stop();
      });
    });
    effect(() => {
      const power = this.power();
      untracked(() => {
        this.store('power', power);
        if (this.mode() === 'cpu' && this.lanes.length && power !== this.lanesPower) this.restart();
      });
    });
  }

  /** The processor simulated now. */
  profile(): CpuPowerProfile {
    return CPU_POWERS[this.power()];
  }

  // --- the kit's renderer ---------------------------------------------------------------------------------------------

  show(surface: LenziLiquidSurface, spec: LenziCpuGlass): void {
    const view = this.view;
    if (!view) return;
    let glass = this.glasses.get(surface);
    if (!glass || !glass.canvas.isConnected || glass.canvas.parentElement !== spec.element) {
      if (glass) this.hide(surface);
      const canvas = this.document.createElement('canvas');
      canvas.className = 'lenzi-cpu-glass-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      spec.element.classList.add('lenzi-cpu-glass-host');
      spec.element.append(canvas);
      const lane = this.lane();
      glass = {
        id: ++this.made,
        surface,
        spec,
        canvas,
        lane,
        setup: null,
        key: '',
        ready: false,
        busy: false,
        share: spec.share,
        level: 0,
        chain: [],
        floating: false,
        layers: 0,
        times: { frames: 0, gather: 0, filter: 0, draw: 0, wait: 0 },
      };
      const offscreen = canvas.transferControlToOffscreen();
      lane.worker.postMessage({ type: 'add', id: glass.id, canvas: offscreen } satisfies GlassWorkerMessage, [offscreen]);
      this.glasses.set(surface, glass);
      this.dirty = true;
    }
    glass.spec = spec;
    glass.share = spec.share;
    this.place(glass);
    const setup = this.setupOf(glass);
    const key = JSON.stringify(setup);
    if (key !== glass.key) {
      glass.key = key;
      glass.setup = setup;
      glass.ready = false;
      glass.lane.worker.postMessage({ type: 'setup', id: glass.id, setup } satisfies GlassWorkerMessage);
    }
  }

  bend(surface: LenziLiquidSurface, share: number): void {
    const glass = this.glasses.get(surface);
    if (glass) glass.share = share;
  }

  hide(surface: LenziLiquidSurface): void {
    const glass = this.glasses.get(surface);
    if (!glass) return;
    this.glasses.delete(surface);
    glass.canvas.remove();
    if (![...this.glasses.values()].some((other) => other.spec.element === glass.spec.element)) glass.spec.element.classList.remove('lenzi-cpu-glass-host');
    glass.lane.worker.postMessage({ type: 'remove', id: glass.id } satisfies GlassWorkerMessage);
    this.dirty = true;
  }

  // --- start, stop ----------------------------------------------------------------------------------------------------

  private start(): void {
    const view = this.view;
    if (!view || this.lanes.length) return;
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) {
      this.failure.set('This browser has no workers or OffscreenCanvas: the glass stays on the GPU.');
      return;
    }
    this.styles();
    this.observer ??= new MutationObserver((records) => {
      if (records.some((record) => this.counts(record))) this.dirty = true;
    });
    this.observer.observe(this.document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    view.addEventListener('resize', this.resized);
    // this computer measured first, alone (once a visit), then the glass
    this.calibrate(() => {
      if (this.mode() !== 'cpu' || this.lanes.length) return;
      this.lanes = this.makeLanes();
      this.slow();
      lenziCpuGlassRenderer(this);
      this.second = { since: view.performance.now(), frames: 0, main: 0 };
      this.frameId = view.requestAnimationFrame(this.tick);
    });
  }

  private stop(): void {
    const view = this.view;
    lenziCpuGlassRenderer(null);
    if (view) {
      view.cancelAnimationFrame(this.frameId);
      view.removeEventListener('resize', this.resized);
    }
    this.observer?.disconnect();
    for (const glass of [...this.glasses.keys()]) this.hide(glass);
    for (const lane of this.lanes) lane.worker.terminate();
    this.lanes = [];
    this.lanesPower = null;
    this.dropPhotos();
    this.stats.set(null);
  }

  /** Another processor: its workers anew, every glass given to them (its canvas cannot leave the worker it went to). */
  private restart(): void {
    lenziCpuGlassRenderer(null);
    for (const lane of this.lanes) lane.worker.terminate();
    this.lanes = this.makeLanes();
    this.slow();
    lenziCpuGlassRenderer(this);
  }

  private makeLanes(): Lane[] {
    const profile = this.profile();
    const threads = this.view?.navigator.hardwareConcurrency || 4;
    // the page keeps a thread of its own (two, on this computer)
    const count = profile.workers ?? Math.max(1, threads - 2);
    this.next = 0;
    this.lanesPower = this.power();
    return Array.from({ length: count }, () => {
      const worker = new Worker(new URL('./cpu-glass.worker', import.meta.url), { type: 'module' });
      const lane: Lane = { worker, busy: 0 };
      worker.addEventListener('message', ({ data }: MessageEvent<GlassWorkerReply>) => this.reply(lane, data));
      return lane;
    });
  }

  private lane(): Lane {
    const lane = this.lanes[this.next % this.lanes.length]!;
    this.next++;
    return lane;
  }

  /**
   * How fast this computer is (the same glass on the same picture as the reference computer, in a worker of its own,
   * before the glasses start), so the simulated processor is as slow on any computer; then `done`. Once a visit.
   */
  private calibrate(done: () => void): void {
    if (this.calibration !== null) {
      done();
      return;
    }
    const probe = new Worker(new URL('./cpu-glass.worker', import.meta.url), { type: 'module' });
    let finished = false;
    const finish = (ms: number | null) => {
      if (finished) return;
      finished = true;
      probe.terminate();
      if (ms !== null) {
        this.calibration = ms;
        this.score = (REFERENCE_CPU.singleThread * REFERENCE_CALIBRATION_MS) / Math.max(0.01, ms);
      }
      done();
    };
    probe.addEventListener('message', ({ data }: MessageEvent<GlassWorkerReply>) => {
      if (data.type === 'calibrated') finish(data.ms);
    });
    probe.addEventListener('error', () => finish(null));
    this.view?.setTimeout(() => finish(null), 3000);
    probe.postMessage({ type: 'calibrate' } satisfies GlassWorkerMessage);
  }

  /** The simulated processor's slowness against this one (their single thread scores), told to every worker. */
  private slow(): void {
    const profile = this.profile();
    const score = this.score ?? REFERENCE_CPU.singleThread;
    this.factor = profile.singleThread ? Math.max(1, score / profile.singleThread) : 1;
    for (const lane of this.lanes) lane.worker.postMessage({ type: 'slow', factor: this.factor } satisfies GlassWorkerMessage);
  }

  private reply(lane: Lane, data: GlassWorkerReply): void {
    if (data.type === 'calibrated') return;
    const glass = [...this.glasses.values()].find((each) => each.id === data.id);
    if (data.type === 'ready') {
      if (glass) glass.ready = true;
      return;
    }
    lane.busy += data.gather + data.filter + data.draw + data.wait;
    if (!glass) return;
    glass.busy = false;
    const t = glass.times;
    t.frames++;
    t.gather += data.gather;
    t.filter += data.filter;
    t.draw += data.draw;
    t.wait += data.wait;
  }

  // --- each frame -----------------------------------------------------------------------------------------------------

  private readonly tick = (now: number): void => {
    const view = this.view!;
    const started = view.performance.now();
    this.frameId = view.requestAnimationFrame(this.tick);
    try {
      this.frame();
    } catch (error) {
      this.failure.set(error instanceof Error ? error.message : String(error));
    }
    let spent = view.performance.now() - started;
    // a slower processor: the page's thread busy longer too, as that one would be
    if (this.factor > 1) {
      const until = view.performance.now() + spent * (this.factor - 1);
      while (view.performance.now() < until) {
        /* busy, as a slower core */
      }
      spent = view.performance.now() - started;
    }
    this.second.frames++;
    this.second.main += spent;
    if (now - this.second.since >= 1000) this.report(now);
  };

  private frame(): void {
    const view = this.view!;
    if (!this.glasses.size) return;
    if (++this.backgroundsAge > 30 || !this.backgrounds.length) this.findBackgrounds();
    this.levels();
    // the page's photo, again when it changed (at most every PHOTO_EVERY ms) or scrolled out of its band
    const every = Math.max(PHOTO_EVERY, ((this.photos?.copy ?? 0) * this.factor) / PHOTO_SHARE);
    const scrolled = this.photos && (view.scrollY < this.photos.top || view.scrollY + view.innerHeight > this.photos.bottom);
    if ((this.dirty || scrolled || !this.photos) && !this.photoBusy && view.performance.now() - this.photoAt > every) void this.takePhotos();

    const density = Math.max(1, view.devicePixelRatio || 1);
    const base = this.base();
    for (const glass of this.glasses.values()) {
      if (glass.busy || !glass.ready || !glass.setup) continue;
      const box = glass.canvas.getBoundingClientRect();
      if (box.width < 1 || box.height < 1 || box.right < 0 || box.bottom < 0 || box.left > view.innerWidth || box.top > view.innerHeight) continue;
      // its size moved (the kit builds it again at its next look): not drawn at the wrong size meanwhile
      if (Math.abs(box.width * density - glass.setup.width) > glass.setup.width * 0.5 + 2) continue;
      const { width, height } = glass.setup;
      const pieces: Promise<GlassLayer | null>[] = [];
      for (const canvas of this.backgrounds) pieces.push(crop(canvas, canvas.width, canvas.height, canvas.getBoundingClientRect(), box, width, height));
      // layer 0, then each glass it is in and what that glass holds
      pieces.push(this.photoPiece(0, false, box, width, height));
      for (const outer of glass.chain) {
        pieces.push(crop(outer.canvas, outer.setup?.width ?? 0, outer.setup?.height ?? 0, outer.canvas.getBoundingClientRect(), box, width, height));
        pieces.push(this.photoPiece(outer.level + 1, outer.floating, box, width, height));
      }
      glass.busy = true;
      const over = glass.spec.fillOver ? this.colour(view.getComputedStyle(glass.spec.element).backgroundColor) : null;
      const share = glass.share;
      void Promise.all(pieces).then((found) => {
        const layers = found.filter((piece): piece is GlassLayer => !!piece);
        glass.layers = layers.length;
        if (!this.glasses.has(glass.surface)) {
          for (const layer of layers) layer.bitmap.close();
          return;
        }
        glass.lane.worker.postMessage(
          { type: 'frame', id: glass.id, layers, base, share, over } satisfies GlassWorkerMessage,
          layers.map((layer) => layer.bitmap),
        );
      });
    }
  }

  /** Each glass's outer glasses, and whether it floats (fixed, sticky, or in an overlay: it does not scroll). */
  private levels(): void {
    const view = this.view!;
    const byElement = new Map<Element, Glass>();
    for (const glass of this.glasses.values()) byElement.set(glass.spec.element, glass);
    for (const glass of this.glasses.values()) {
      const chain: Glass[] = [];
      let floating = false;
      for (let element: Element | null = glass.spec.element; element; element = element.parentElement) {
        if (element !== glass.spec.element) {
          const outer = byElement.get(element);
          if (outer) chain.unshift(outer);
        }
        if (!floating) {
          const position = view.getComputedStyle(element).position;
          floating = position === 'fixed' || position === 'sticky';
        }
      }
      glass.chain = chain;
      glass.level = chain.length;
      glass.floating = floating;
    }
  }

  /** The canvases under the glass (the page's backgrounds): every one not in a glass, not the glass's own. */
  private findBackgrounds(): void {
    this.backgroundsAge = 0;
    this.backgrounds = Array.from(this.document.querySelectorAll('canvas')).filter(
      (canvas) => !canvas.classList.contains('lenzi-cpu-glass-canvas') && !canvas.closest('.lenzi-cpu-glass-host, [data-cpu-glass-ignore]') && canvas.width > 0 && canvas.height > 0,
    );
  }

  /** Where a photo of the page lies under the glass, cropped to it; null when there is none yet. */
  private photoPiece(layer: number, floating: boolean, box: DOMRect, width: number, height: number): Promise<GlassLayer | null> {
    const photo = this.photos?.photos.find((each) => each.layer === layer && each.floating === floating);
    if (!photo) return Promise.resolve(null);
    const view = this.view!;
    const left = photo.floating ? photo.x : photo.x - view.scrollX;
    const top = photo.floating ? photo.y : photo.y - view.scrollY;
    return crop(photo.canvas, photo.canvas.width, photo.canvas.height, { left, top, width: photo.width, height: photo.height }, box, width, height);
  }

  // --- the page's photo -----------------------------------------------------------------------------------------------

  private async takePhotos(): Promise<void> {
    const view = this.view!;
    this.photoBusy = true;
    this.dirty = false;
    const started = view.performance.now();
    const hosts = new Map<Element, PhotoHost>();
    const layers = new Map<string, { layer: number; floating: boolean }>([['0|false', { layer: 0, floating: false }]]);
    for (const glass of this.glasses.values()) {
      hosts.set(glass.spec.element, { level: glass.level, floating: glass.floating });
      for (const outer of glass.chain) layers.set(`${outer.level + 1}|${outer.floating}`, { layer: outer.level + 1, floating: outer.floating });
    }
    // a band of three screens round where it is scrolled
    const top = Math.max(0, view.scrollY - view.innerHeight);
    const bottom = view.scrollY + 2 * view.innerHeight;
    try {
      const taken = await photographPage(this.document, { hosts, layers: [...layers.values()], density: Math.min(2, Math.max(1, view.devicePixelRatio || 1)), top, bottom });
      if (this.mode() !== 'cpu') return;
      this.dropPhotos();
      this.photos = taken;
      this.photoTaken++;
    } catch (error) {
      this.failure.set(`photo: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.photoBusy = false;
      this.photoAt = view.performance.now();
      // a slower processor copies the page slower too
      const copy = this.photos?.copy ?? 0;
      if (this.factor > 1 && view.performance.now() - started < 10_000) {
        const until = view.performance.now() + copy * (this.factor - 1);
        while (view.performance.now() < until) {
          /* busy, as a slower core */
        }
      }
    }
  }

  private dropPhotos(): void {
    this.photos = null;
  }

  /** A change of the page that its photo shows (not the glass's own canvases, not the debug's). */
  private counts(record: MutationRecord): boolean {
    const target = record.target instanceof Element ? record.target : record.target.parentElement;
    if (!target || target.closest('[data-cpu-glass-ignore]')) return false;
    if (record.type === 'childList') {
      const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
      if (nodes.length && nodes.every((node) => node instanceof HTMLCanvasElement && node.classList.contains('lenzi-cpu-glass-canvas'))) return false;
    }
    return true;
  }

  private readonly resized = (): void => {
    this.dirty = true;
  };

  // --- glass ----------------------------------------------------------------------------------------------------------

  /** Its canvas where its glass bends: its layer (past the border it covers) or the whole of it, its corners. */
  private place(glass: Glass): void {
    const { place, element } = glass.spec;
    const style = this.view!.getComputedStyle(element);
    const left = place.layer ? place.edge : parseFloat(style.borderLeftWidth) || 0;
    const top = place.layer ? place.edge : parseFloat(style.borderTopWidth) || 0;
    const { rx, ry, shape } = place.corner;
    Object.assign(glass.canvas.style, {
      left: `${-left}px`,
      top: `${-top}px`,
      width: `${place.width}px`,
      height: `${place.height}px`,
      borderRadius: `${rx}px / ${ry}px`,
    });
    glass.canvas.style.setProperty('corner-shape', shape === 'squircle' ? 'squircle' : 'round');
  }

  /** Its maps' size, corners and optics in px of the screen, and its filter's numbers (the kit's, read where it is). */
  private setupOf(glass: Glass): GlassSetup {
    const view = this.view!;
    const density = Math.max(1, view.devicePixelRatio || 1);
    const { place, optics, settings: s, frost, tint, path, viewBox, limit, element } = glass.spec;
    const line = lineOf(view.getComputedStyle(element));
    const params: CpuGlassParams = {
      blur: Math.max(0, s.blur) * density,
      frost: frost * density,
      saturation: Math.max(0, s.saturation),
      tint: tint ? this.colour(tint) : null,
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
    return {
      width: Math.max(1, Math.round(place.width * density)),
      height: Math.max(1, Math.round(place.height * density)),
      corner: { rx: place.corner.rx * density, ry: place.corner.ry * density, shape: place.corner.shape },
      optics: { bezel: optics.bezel * density, thickness: optics.thickness * density, ior: optics.ior, surface: optics.surface, line: (optics.line ?? 1) * density },
      path,
      viewBox,
      params,
      refraction: Math.max(0, s.refraction),
      limit: limit * density,
    };
  }

  /** A CSS colour as RGBA 0 to 1 (resolved by the page, drawn into one pixel and read back). */
  private colour(css: string): [number, number, number, number] {
    const known = this.colours.get(css);
    if (known) return known;
    const probe = this.document.createElement('span');
    probe.setAttribute('data-cpu-glass-ignore', '');
    probe.style.color = css;
    this.document.body.appendChild(probe);
    const computed = this.view!.getComputedStyle(probe).color;
    probe.remove();
    const canvas = this.document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.fillStyle = computed;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
    const colour: [number, number, number, number] = [r / 255, g / 255, b / 255, a / 255];
    if (this.colours.size > 64) this.colours.clear();
    this.colours.set(css, colour);
    return colour;
  }

  /** The page's own colour, under everything. */
  private base(): string {
    const view = this.view!;
    for (const element of [this.document.body, this.document.documentElement]) {
      const colour = view.getComputedStyle(element).backgroundColor;
      if (colour && colour !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(colour)) return colour;
    }
    return view.getComputedStyle(this.document.documentElement).getPropertyValue('--mat-sys-surface').trim() || '#ffffff';
  }

  /** The canvas behind what the glass holds; its host a stacking context, placed if it was not. */
  private styles(): void {
    if (this.document.getElementById('lenzi-cpu-glass-styles')) return;
    const style = this.document.createElement('style');
    style.id = 'lenzi-cpu-glass-styles';
    style.textContent =
      '.lenzi-cpu-glass-host{isolation:isolate}' +
      ':where(.lenzi-cpu-glass-host){position:relative}' +
      '.lenzi-cpu-glass-canvas{position:absolute;display:block;z-index:-1;pointer-events:none;margin:0;padding:0;border:0}';
    this.document.head.appendChild(style);
  }

  // --- what it cost ---------------------------------------------------------------------------------------------------

  private report(now: number): void {
    const elapsed = now - this.second.since;
    const photos = this.photos;
    this.stats.set({
      fps: Math.round((this.second.frames * 1000) / elapsed),
      main: this.second.main / Math.max(1, this.second.frames),
      factor: this.factor,
      score: this.score,
      calibration: this.calibration,
      workers: this.lanes.map((lane) => Math.min(1, lane.busy / elapsed)),
      glasses: [...this.glasses.values()].map((glass) => {
        const t = glass.times;
        const n = Math.max(1, t.frames);
        const stat: GlassStat = {
          name: nameOf(glass.spec.element),
          level: glass.level,
          floating: glass.floating,
          px: glass.setup ? `${glass.setup.width}×${glass.setup.height}` : '…',
          layers: glass.layers,
          fps: Math.round((t.frames * 1000) / elapsed),
          gather: t.gather / n,
          filter: t.filter / n,
          draw: t.draw / n,
          wait: t.wait / n,
        };
        glass.times = { frames: 0, gather: 0, filter: 0, draw: 0, wait: 0 };
        return stat;
      }),
      photo: photos
        ? {
            copy: photos.copy,
            draw: photos.draw,
            kB: photos.bytes / 1024,
            elements: photos.elements,
            layers: photos.photos.length,
            age: (this.view!.performance.now() - this.photoAt) / 1000,
            taken: this.photoTaken,
          }
        : null,
    });
    for (const lane of this.lanes) lane.busy = 0;
    this.second = { since: now, frames: 0, main: 0 };
  }

  private stored(key: string): string | null {
    try {
      return this.view?.localStorage.getItem(`${STORE}-${key}`) ?? null;
    } catch {
      return null;
    }
  }

  private store(key: string, value: string): void {
    try {
      this.view?.localStorage.setItem(`${STORE}-${key}`, value);
    } catch {
      /* not kept: the next visit starts on the GPU */
    }
  }
}

/** A glass's name in the debug view: its tag, and its first class. */
export function nameOf(element: Element): string {
  const named = Array.from(element.classList).find((name) => !name.startsWith('lenzi-cpu-glass') && !name.startsWith('ng-') && !name.startsWith('lenzi-liquid'));
  return `${element.tagName.toLowerCase()}${named ? `.${named}` : ''}`;
}

/** The piece of a source (a canvas, a photo) under a glass, at its size there; null when none of it is under it. */
function crop(
  source: HTMLCanvasElement | OffscreenCanvas | ImageBitmap,
  sourceWidth: number,
  sourceHeight: number,
  where: { left: number; top: number; width: number; height: number },
  box: DOMRect,
  width: number,
  height: number,
): Promise<GlassLayer | null> {
  if (!(sourceWidth > 0) || !(sourceHeight > 0) || !(where.width > 0) || !(where.height > 0)) return Promise.resolve(null);
  const left = Math.max(where.left, box.left);
  const top = Math.max(where.top, box.top);
  const right = Math.min(where.left + where.width, box.right);
  const bottom = Math.min(where.top + where.height, box.bottom);
  if (right - left < 0.5 || bottom - top < 0.5) return Promise.resolve(null);
  const kx = sourceWidth / where.width;
  const ky = sourceHeight / where.height;
  const gx = width / box.width;
  const gy = height / box.height;
  const x = (left - box.left) * gx;
  const y = (top - box.top) * gy;
  const w = (right - left) * gx;
  const h = (bottom - top) * gy;
  return createImageBitmap(source, (left - where.left) * kx, (top - where.top) * ky, (right - left) * kx, (bottom - top) * ky, {
    resizeWidth: Math.max(1, Math.round(w)),
    resizeHeight: Math.max(1, Math.round(h)),
    resizeQuality: 'low',
  }).then(
    (bitmap) => ({ bitmap, x, y, w, h }),
    () => null,
  );
}
