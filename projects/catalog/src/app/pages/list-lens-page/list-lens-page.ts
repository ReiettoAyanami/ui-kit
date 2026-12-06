import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild, viewChildren } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import {
  LENS_BENDING,
  LENS_OVERSHOOT,
  LenziGlassSlider,
  LenziGlassSwitch,
  LenziLiquidGlassSettings,
  TAB_LENS_SETTINGS,
  glassLens,
  rubberBand,
} from '@lenzi/ui-kit/backgrounds';

import { USAGE_EXAMPLES, UsageExampleView } from '../../shared/usage-example/usage-example';

/** The lens's measures this page tunes, and where they start. */
export interface ListLensTuning {
  /** How much larger than its entry it is while held, along the list (up and down), a share. */
  growAlong: number;
  /** The same, across (left and right): less, an entry is wide. */
  growAcross: number;
  /** Its violet, 0 to 1 (lenzi, 2026-12-06: "dai una tinta viola al vetro"). */
  tint: number;
  /** Its colour fringes, 0 to 1. */
  aberration: number;
  /** How hard its rim bends: the glass's thickness (the bar's 44 doubled a line of words at its edge). */
  thickness: number;
  /** A capsule (round ends), as the tab bar's; else the list's rounded corners. */
  capsule: boolean;
  /** What is under it in the accent. */
  inColour: boolean;
}

/** Where the tuning starts: the tab bar's lens, its growth along a list rather than a bar, a violet tint. */
export const LIST_LENS_TUNING: ListLensTuning = {
  growAlong: 1.2,
  growAcross: 1.05,
  tint: 0.22,
  aberration: TAB_LENS_SETTINGS.chromaticAberration,
  thickness: 20,
  capsule: false,
  inColour: true,
};

/**
 * The glass: the tab bar's (a flat middle, its rim bending), gentler: its rim wider and softer, as tuned (at the bar's,
 * the line of words over its edge showed twice: "l'effetto vetro é un po' strano").
 */
export function listLensGlass(tuning: ListLensTuning): LenziLiquidGlassSettings {
  return {
    ...TAB_LENS_SETTINGS,
    bezel: 16,
    thickness: tuning.thickness,
    refraction: 1.3,
    chromaticAberration: tuning.aberration,
    inColour: tuning.inColour,
  };
}

/** How far a press moves before it drags the lens, px (the bar's). */
const DRAG_START = 6;
/** How long the lens is glass on its way to the next entry, ms. */
const SETTLE = 480;
/** How long a slide stays, ms (the showcase's). */
const INTERVAL = 7000;

/**
 * A mockup of the showcase's list with the tab bar's lens (lenzi, 2026-12-06, the components page's list: "Rifacciamo
 * questa. Voglio che sia piú come la barra che abbiamo fatto ieri ... Fammi un mockup in una pagina separata", then
 * "l'effetto vetro é un po' strano, e ti prego dai una tinta viola al vetro"). The list as LenziGlassList, its lens as
 * LenziGlassTabBar's: pressed, glass at once, larger, over the words and under the finger; dragged, it follows it up and
 * down, stretched by its speed, past the ends a rubber band; let go, it lands on the nearest entry as a spring, whose
 * slide shows. The real slides beside it. Not in the kit: tried here first.
 */
@Component({
  selector: 'app-list-lens-page',
  imports: [LenziGlassSlider, LenziGlassSwitch, MatButtonModule, MatIconModule, UsageExampleView],
  templateUrl: './list-lens-page.html',
  styleUrl: './list-lens-page.css',
  host: { '[style.--list-lens-interval]': 'interval + "ms"' },
})
export class ListLensPage {
  protected readonly examples = USAGE_EXAMPLES;
  protected readonly interval = INTERVAL;

  // the tuning, on the sliders and switches
  protected readonly growAlong = signal(LIST_LENS_TUNING.growAlong * 100);
  protected readonly growAcross = signal(LIST_LENS_TUNING.growAcross * 100);
  protected readonly tint = signal(LIST_LENS_TUNING.tint * 100);
  protected readonly aberration = signal(LIST_LENS_TUNING.aberration * 100);
  protected readonly thickness = signal(LIST_LENS_TUNING.thickness);
  protected readonly capsule = signal(LIST_LENS_TUNING.capsule);
  protected readonly inColour = signal(LIST_LENS_TUNING.inColour);
  protected readonly tuning = computed<ListLensTuning>(() => ({
    growAlong: this.growAlong() / 100,
    growAcross: this.growAcross() / 100,
    tint: this.tint() / 100,
    aberration: this.aberration() / 100,
    thickness: this.thickness(),
    capsule: this.capsule(),
    inColour: this.inColour(),
  }));

  /** The slide on show. */
  protected readonly current = signal(0);
  protected readonly paused = signal(false);
  /** Held by a finger. */
  protected readonly pressing = signal(false);
  /** Following the finger: its place at once. */
  protected readonly dragging = signal(false);
  /** On its way to another entry (a tap, the clock): glass. */
  protected readonly moving = signal(false);
  /** Where its middle is, px down the list; null: on the current entry. */
  private readonly at = signal<number | null>(null);
  protected readonly stretch = signal(0);

  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly lens = viewChild.required<ElementRef<HTMLElement>>('lens');
  private readonly entries = viewChildren<ElementRef<HTMLElement>>('entry');
  /** The entries' middles down the list, and the lens's size and left: the entries', measured. */
  private readonly boxes = signal<{ middles: number[]; heights: number[]; width: number; left: number }>({ middles: [], heights: [], width: 0, left: 0 });

  protected readonly place = computed(() => {
    const boxes = this.boxes();
    const index = this.current();
    const y = this.at() ?? boxes.middles[index] ?? 0;
    const height = boxes.heights[index] ?? 0;
    const held = this.pressing() || this.moving();
    const tuning = this.tuning();
    const pull = this.dragging() ? this.stretch() : 0;
    const across = held ? tuning.growAcross * (1 - pull * 0.3) : 1;
    const along = held ? tuning.growAlong * (1 + pull) : 1;
    return {
      width: boxes.width,
      height,
      translate: `${boxes.left + boxes.width / 2}px ${y}px`,
      scale: `${across.toFixed(3)} ${along.toFixed(3)}`,
    };
  });

  /** Its tint as a colour: the accent, as much of it as tuned (held, a little less: it is clear glass then). */
  protected readonly tintColour = computed(() => {
    const share = Math.round(this.tuning().tint * 100);
    return `color-mix(in srgb, var(--mat-sys-primary) ${share}%, transparent)`;
  });

  private held: { id: number; y: number; drag: boolean; time: number } | null = null;
  private settle: ReturnType<typeof setTimeout> | null = null;
  private easing = 0;

  constructor() {
    const glass = glassLens(() => this.lens().nativeElement, () => listLensGlass(this.tuning()));
    effect(() => {
      this.tuning();
      glass.refresh();
    });
    effect(() => glass.bending(this.pressing() || this.moving() ? LENS_BENDING.held : LENS_BENDING.rest));
    glass.fine(true);
    effect(() => {
      void [this.entries(), this.current(), this.capsule()];
      untracked(() => queueMicrotask(() => this.measure()));
    });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      this.measure();
      if (typeof ResizeObserver !== 'function') return;
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(this.list().nativeElement);
      destroy.onDestroy(() => observer.disconnect());
    });
    destroy.onDestroy(() => {
      if (this.settle) clearTimeout(this.settle);
      cancelAnimationFrame(this.easing);
    });
  }

  /** The clock filled: the next slide, the lens going there as on a tap. */
  protected next(): void {
    this.choose((this.current() + 1) % this.examples.length);
  }

  protected toggle(): void {
    this.paused.update((paused) => !paused);
  }

  protected reset(): void {
    this.growAlong.set(LIST_LENS_TUNING.growAlong * 100);
    this.growAcross.set(LIST_LENS_TUNING.growAcross * 100);
    this.tint.set(LIST_LENS_TUNING.tint * 100);
    this.aberration.set(LIST_LENS_TUNING.aberration * 100);
    this.thickness.set(LIST_LENS_TUNING.thickness);
    this.capsule.set(LIST_LENS_TUNING.capsule);
    this.inColour.set(LIST_LENS_TUNING.inColour);
  }

  /** Another entry chosen (the clock, the keyboard): the lens slides there, glass on its way. */
  protected choose(index: number): void {
    if (index === this.current()) return;
    if (this.settle) clearTimeout(this.settle);
    this.moving.set(true);
    this.current.set(index);
    this.settle = setTimeout(() => this.moving.set(false), SETTLE);
  }

  /** The keyboard only: a pointer's press is the list's (down, up). */
  protected click(event: MouseEvent, index: number): void {
    if (event.detail === 0) this.choose(index);
  }

  protected key(event: KeyboardEvent, index: number): void {
    const count = this.examples.length;
    const to = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: count - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    this.choose((to + count) % count);
    this.entries()[this.current()]?.nativeElement.focus();
  }

  /** Pressed: glass at once, larger, over the words, at the middle of the entry pressed (a tap starts no second spring). */
  protected down(event: PointerEvent): void {
    if (event.button !== 0) return;
    const y = this.yOf(event);
    this.held = { id: event.pointerId, y, drag: false, time: event.timeStamp };
    try {
      this.list().nativeElement.setPointerCapture(event.pointerId);
    } catch {
      // a pointer the browser does not know (a test's)
    }
    if (this.settle) clearTimeout(this.settle);
    this.moving.set(false);
    this.pressing.set(true);
    const nearest = this.nearest(y);
    this.at.set(this.boxes().middles[nearest] ?? null);
  }

  /** Moved: it follows the finger at once, pulled out the way it goes as fast as it goes. */
  protected drag(event: PointerEvent): void {
    const press = this.held;
    if (!press || press.id !== event.pointerId) return;
    const y = this.yOf(event);
    if (!press.drag && Math.abs(y - press.y) < DRAG_START) return;
    const speed = Math.abs(y - press.y) / Math.max(1, event.timeStamp - press.time);
    press.drag = true;
    press.y = y;
    press.time = event.timeStamp;
    this.dragging.set(true);
    const middles = this.boxes().middles;
    const height = this.boxes().heights[0] ?? 40;
    this.at.set(middles.length ? rubberBand(y, middles[0]!, middles[middles.length - 1]!, height * LENS_OVERSHOOT) : y);
    this.pull(Math.min(0.35, speed * 0.12));
  }

  /** Let go: it lands on the nearest entry as a spring, and that entry's slide shows. */
  protected up(event: PointerEvent): void {
    const press = this.held;
    if (!press || press.id !== event.pointerId) return;
    this.held = null;
    const index = this.nearest(this.at() ?? 0);
    this.pressing.set(false);
    this.dragging.set(false);
    this.pull(0);
    this.at.set(null);
    if (event.type !== 'pointercancel') this.current.set(index);
  }

  private nearest(y: number): number {
    const middles = this.boxes().middles;
    let best = 0;
    middles.forEach((middle, i) => {
      if (Math.abs(middle - y) < Math.abs(middles[best]! - y)) best = i;
    });
    return best;
  }

  private pull(target: number): void {
    this.stretch.set(Math.max(target, this.stretch() * 0.7));
    cancelAnimationFrame(this.easing);
    if (typeof requestAnimationFrame !== 'function') return;
    const ease = () => {
      const next = this.stretch() * 0.85;
      this.stretch.set(next < 0.005 ? 0 : next);
      if (next >= 0.005) this.easing = requestAnimationFrame(ease);
    };
    this.easing = requestAnimationFrame(ease);
  }

  private yOf(event: PointerEvent): number {
    return event.clientY - this.list().nativeElement.getBoundingClientRect().top;
  }

  private measure(): void {
    const entries = this.entries().map((entry) => entry.nativeElement);
    if (!entries.length) return;
    this.boxes.set({
      middles: entries.map((entry) => entry.offsetTop + entry.offsetHeight / 2),
      heights: entries.map((entry) => entry.offsetHeight),
      width: entries[0]!.offsetWidth,
      left: entries[0]!.offsetLeft,
    });
  }
}
