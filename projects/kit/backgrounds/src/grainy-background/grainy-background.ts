import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, booleanAttribute, computed, effect, inject, input, numberAttribute, signal } from '@angular/core';

import { LenziBackgroundPresence } from '../background-presence/background-presence';
import {
  GRAINY,
  GRAINY_MAX_COLOURS,
  GrainyRenderer,
  LenziGrainyBlend,
  LenziGrainyLook,
  LenziGrainyMix,
  grainySpots,
} from '../engine/grainy';
import { LenziBackgroundFill } from '../glow-background/glow-background';

type Rgb = readonly [number, number, number];

/** A CSS variable (`--mat-sys-primary`) as its `var()`, any other colour as it is. */
const cssColour = (colour: string) => (colour.trim().startsWith('--') ? `var(${colour.trim()})` : colour);

/**
 * Grainy gradients (lenzi, 2026-12-03: "implementa il grainy-blur nel kit come opzione ... tieni il 9 come
 * implementazione definitiva"): radial gradients of up to three colours on a base, a soft grain over them that never
 * repeats, and dots of the colours on top, gathered in lumps where a colour is full and spread as dust where it ends.
 * The grain stays still while the colours drift. WebGL 1, no library; a still CSS picture where there is no WebGL.
 * A background is decoration: screen readers do not see it, and it never takes a click.
 */
@Component({
  selector: 'lenzi-grainy-background',
  imports: [],
  templateUrl: './grainy-background.html',
  styleUrl: './grainy-background.css',
  host: {
    class: 'lenzi-grainy-background',
    'aria-hidden': 'true',
    '[class.lenzi-background-box]': "fill() === 'box'",
    '[style.background]': 'stillPicture()',
  },
})
export class LenziGrainyBackground {
  /** Behind the whole page (fixed to the window), or behind the box it is in (`.lenzi-backdrop`). */
  readonly fill = input<LenziBackgroundFill>('page');
  /** The colour under the gradients: a CSS variable (`'--mat-sys-surface'`) or any CSS colour. */
  readonly base = input<string>(GRAINY.base);
  /** The gradients' colours, three at most: CSS variables or CSS colours. */
  readonly colors = input<readonly string[]>(GRAINY.colors);
  /** Where each colour is, `[x, y]` from 0 to 1 of the box (one for each colour). */
  readonly at = input<readonly (readonly [number, number])[]>(GRAINY.at);
  /** A colour's reach, a share of the box's shorter side. */
  readonly radius = input(GRAINY.radius, { transform: numberAttribute });
  /** Full up to this share of the reach. */
  readonly inner = input(GRAINY.inner, { transform: numberAttribute });
  /** How long the colour stays full before it falls: 1 straight down from the middle, more fuller. */
  readonly full = input(GRAINY.full, { transform: numberAttribute });
  /** How the colours mix where they meet and fade into the base. */
  readonly mix = input<LenziGrainyMix>(GRAINY.mix);
  /** The side of a dot, CSS px. */
  readonly dot = input(GRAINY.dot, { transform: numberAttribute });
  /** The biggest lumps of dots (where the colour is full) and the smallest (where it ends), CSS px. */
  readonly lumpMax = input(GRAINY.lumpMax, { transform: numberAttribute });
  readonly lumpMin = input(GRAINY.lumpMin, { transform: numberAttribute });
  /** How much of the colour is gathered in lumps, 0..1; the rest is dust. */
  readonly lumpy = input(GRAINY.lumpy, { transform: numberAttribute });
  /** How broken the lumps' edges are, 0 (round) to 1 (frayed). */
  readonly lumpEdge = input(GRAINY.lumpEdge, { transform: numberAttribute });
  /** How the dots lie on the gradient (CSS's mix-blend-mode), and how much of them. */
  readonly blend = input<LenziGrainyBlend>(GRAINY.blend);
  readonly blendOpacity = input(GRAINY.blendOpacity, { transform: numberAttribute });
  /** The grain: how much of it, its contrast, its size (feTurbulence's baseFrequency), its octaves. */
  readonly grain = input(GRAINY.grain, { transform: numberAttribute });
  readonly grainContrast = input(GRAINY.grainContrast, { transform: numberAttribute });
  readonly grainFrequency = input(GRAINY.grainFrequency, { transform: numberAttribute });
  readonly grainOctaves = input(GRAINY.grainOctaves, { transform: numberAttribute });
  /** The grain softened, as a CSS blur() of this radius, CSS px: 0 sharp. */
  readonly grainBlur = input(GRAINY.grainBlur, { transform: numberAttribute });
  /** How far the colours drift (0 still, 1 the kit's), and how fast. */
  readonly travel = input(GRAINY.travel, { transform: numberAttribute });
  readonly speed = input(GRAINY.speed, { transform: numberAttribute });
  /** Another grain and other dots, the same look. */
  readonly seed = input(GRAINY.seed, { transform: numberAttribute });
  /** The colours drift; false, or reduced motion, draws one still picture. */
  readonly animate = input(true, { transform: booleanAttribute });

  /** No WebGL here: a still CSS picture of the gradients instead. */
  protected readonly unavailable = signal(false);

  protected readonly stillPicture = computed(() => {
    if (!this.unavailable()) return null;
    const colours = this.colors().slice(0, GRAINY_MAX_COLOURS);
    const layers = colours.map((colour, i) => {
      const [x, y] = this.at()[i] ?? [0.5, 0.5];
      return `radial-gradient(circle at ${x * 100}% ${y * 100}%, ${cssColour(colour)}, transparent ${Math.round(this.radius() * 140)}vmin)`;
    });
    return [...layers, cssColour(this.base())].join(', ');
  });

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private renderer: GrainyRenderer | null = null;
  private probe: { element: HTMLElement; context: CanvasRenderingContext2D | null } | null = null;
  private resolved: { key: string; base: Rgb; colours: Rgb[] } | null = null;
  private phase = 0;
  private frame: number | null = null;
  private last: number | null = null;
  private visible = true;
  private reducedMotion = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const presence = inject(LenziBackgroundPresence);
    effect((onCleanup) => {
      if (this.fill() === 'page') onCleanup(presence.add());
    });
    // any input that changes draws again (and starts or stops the drift)
    effect(() => {
      this.look();
      this.animate();
      this.travel();
      this.speed();
      this.loop();
    });
    afterNextRender(() => {
      const view = this.document.defaultView;
      const canvas = this.host.querySelector('canvas');
      if (!view || !canvas) return;
      this.renderer = GrainyRenderer.create(canvas);
      if (!this.renderer) {
        this.unavailable.set(true);
        return;
      }
      const motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
      this.reducedMotion = motion?.matches ?? false;
      const onMotion = (event: MediaQueryListEvent) => {
        this.reducedMotion = event.matches;
        this.loop();
      };
      motion?.addEventListener?.('change', onMotion);
      const resized = new ResizeObserver(() => this.loop(true));
      resized.observe(this.host);
      const seen = new IntersectionObserver((entries) => {
        this.visible = entries.some((entry) => entry.isIntersecting);
        this.loop();
      });
      seen.observe(this.host);
      const onVisibility = () => this.loop();
      this.document.addEventListener('visibilitychange', onVisibility);
      this.loop(true);
      destroyRef.onDestroy(() => {
        if (this.frame !== null) view.cancelAnimationFrame(this.frame);
        motion?.removeEventListener?.('change', onMotion);
        resized.disconnect();
        seen.disconnect();
        this.document.removeEventListener('visibilitychange', onVisibility);
        this.renderer?.dispose();
        this.renderer = null;
      });
    });
  }

  /** Everything of the look but where the colours are now. */
  private readonly look = computed(() => ({
    base: this.base(),
    colors: this.colors().slice(0, GRAINY_MAX_COLOURS),
    at: this.at(),
    radius: this.radius(),
    inner: this.inner(),
    full: this.full(),
    mix: this.mix(),
    dot: this.dot(),
    lumpMax: this.lumpMax(),
    lumpMin: this.lumpMin(),
    lumpy: this.lumpy(),
    lumpEdge: this.lumpEdge(),
    blend: this.blend(),
    blendOpacity: this.blendOpacity(),
    grain: this.grain(),
    grainContrast: this.grainContrast(),
    grainFrequency: this.grainFrequency(),
    grainOctaves: this.grainOctaves(),
    grainBlur: this.grainBlur(),
    seed: this.seed(),
  }));

  /** Drifting while it is seen, its tab shown and motion allowed; otherwise one frame now (`force`: even then). */
  private loop(force = false): void {
    const view = this.document.defaultView;
    if (!view || !this.renderer) return;
    const moving = this.animate() && !this.reducedMotion && this.travel() > 0 && this.speed() > 0;
    const shown = this.visible && this.document.visibilityState !== 'hidden';
    if (moving && shown) {
      if (this.frame === null) this.frame = view.requestAnimationFrame((now) => this.tick(now));
      return;
    }
    if (this.frame !== null) {
      view.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
    this.last = null;
    if (shown || force) this.draw();
  }

  private tick(now: number): void {
    this.frame = null;
    if (this.last !== null) this.phase += (Math.min(100, now - this.last) / 1000) * this.speed();
    this.last = now;
    this.draw();
    this.loop();
  }

  private draw(): void {
    const view = this.document.defaultView;
    const renderer = this.renderer;
    if (!view || !renderer) return;
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) return;
    const look = this.look();
    const moving = this.animate() && !this.reducedMotion;
    // the colours resolved once per look, not at every frame
    const key = [look.base, ...look.colors].join('|');
    if (this.resolved?.key !== key) {
      this.resolved = {
        key,
        base: this.resolve(look.base) ?? [0, 0, 0],
        colours: look.colors.map((colour) => this.resolve(colour) ?? ([0.5, 0.5, 0.5] as const)),
      };
    }
    const { base, colours } = this.resolved;
    const frame: LenziGrainyLook = {
      ...look,
      base,
      colours,
      spots: grainySpots(look.at.slice(0, colours.length), moving ? this.phase : 0, moving ? this.travel() : 0),
    };
    renderer.draw(frame, width, height, view.devicePixelRatio || 1);
  }

  /** A CSS variable or colour as sRGB 0..1, resolved by the browser (variables, oklch); null where it cannot. */
  private resolve(css: string): Rgb | null {
    const view = this.document.defaultView;
    if (!view) return null;
    if (!this.probe) {
      const element = this.document.createElement('span');
      element.style.display = 'none';
      this.host.appendChild(element);
      const canvas = this.document.createElement('canvas');
      canvas.width = canvas.height = 1;
      let context: CanvasRenderingContext2D | null = null;
      try {
        context = canvas.getContext('2d', { willReadFrequently: true });
      } catch {
        context = null;
      }
      this.probe = { element, context };
    }
    const { element, context } = this.probe;
    element.style.color = '';
    element.style.color = cssColour(css);
    const computed = view.getComputedStyle(element).color;
    if (!computed || !context) return null;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = '#000';
    context.fillStyle = computed;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255];
  }
}
