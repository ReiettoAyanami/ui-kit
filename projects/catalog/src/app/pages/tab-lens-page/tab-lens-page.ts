import { Component, ElementRef, computed, effect, signal, viewChild, viewChildren } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import {
  LENS_BENDING,
  LENS_OVERSHOOT,
  LenziGlassSlider,
  LenziGlassSwitch,
  LenziLiquidGlassSettings,
  TAB_LENS_GROW,
  TAB_LENS_SETTINGS,
  glassLens,
  rubberBand,
} from '@lenzi/ui-kit/backgrounds';

/** A tab of the mockup's bar: the App Store's five, in the kit's icons. */
interface MockTab {
  icon: string;
  label: string;
}

/** The glass's measures this page tunes, and where they start. */
export interface LensTuning {
  /** How wide its bending rim is, px. */
  bezel: number;
  /** How thick the glass is: the thicker, the farther its rim takes what it shows from. */
  thickness: number;
  refraction: number;
  /** Its colour fringes, 0 to 1. */
  aberration: number;
  /** How much larger than its tab it is while held, a share (1.3: 30% larger). */
  grow: number;
  /** What is under it in the accent. */
  inColour: boolean;
}

/** Where the tuning starts: the tab bar's own lens (TAB_LENS_SETTINGS, since lenzi said "replace it with the one we use now"). */
export const LENS_TUNING: LensTuning = {
  bezel: TAB_LENS_SETTINGS.bezel,
  thickness: TAB_LENS_SETTINGS.thickness,
  refraction: TAB_LENS_SETTINGS.refraction,
  aberration: TAB_LENS_SETTINGS.chromaticAberration,
  grow: TAB_LENS_GROW,
  inColour: TAB_LENS_SETTINGS.inColour ?? true,
};

/** The glass of the lens as the tuning says it: a capsule, its middle flat, its rim bending (the App Store's). */
export function lensSettings(tuning: LensTuning): LenziLiquidGlassSettings {
  return {
    ...TAB_LENS_SETTINGS,
    bezel: tuning.bezel,
    thickness: tuning.thickness,
    refraction: tuning.refraction,
    chromaticAberration: tuning.aberration,
    inColour: tuning.inColour,
    reflection: 0,
  };
}

/** How long the lens takes to land on a tab, ms (the bar's own: SETTLE). */
const LAND = 420;

/**
 * A mockup of the tab bar's lens after the App Store's (lenzi, 2026-12-05, two videos of it, holding the lens and
 * dragging it along the bar: "Look at it better please, make a mockup in a dedicated page"). What the videos show: at
 * rest a capsule behind the current tab; held, a capsule of clear glass larger than its tab and out of the bar above and
 * below, that follows the finger; its middle shows the tabs as they are, its rim takes them from farther in and bends
 * them round its edge; everything in it is in the accent, cut sharp at its edge, with thin colour fringes on the rim;
 * pulled fast it stretches the way it goes; let go, it lands on the nearest tab and shrinks back. The bar's own lens is
 * not changed here: the page tries it, with the glass's measures on sliders, before it goes into LenziGlassTabBar.
 */
@Component({
  selector: 'app-tab-lens-page',
  imports: [LenziGlassSlider, LenziGlassSwitch, MatButtonModule, MatIconModule],
  templateUrl: './tab-lens-page.html',
  styleUrl: './tab-lens-page.css',
})
export class TabLensPage {
  protected readonly tabs: readonly MockTab[] = [
    { icon: 'today', label: 'Today' },
    { icon: 'rocket_launch', label: 'Games' },
    { icon: 'layers', label: 'Apps' },
    { icon: 'sports_esports', label: 'Arcade' },
    { icon: 'search', label: 'Search' },
  ];

  // the glass's measures, on the sliders
  protected readonly bezel = signal(LENS_TUNING.bezel);
  protected readonly thickness = signal(LENS_TUNING.thickness);
  /** Refraction ×10, on its slider (whole steps). */
  protected readonly refraction = signal(LENS_TUNING.refraction * 10);
  /** Aberration in %, on its slider. */
  protected readonly aberration = signal(LENS_TUNING.aberration * 100);
  /** Its size while held in %, on its slider. */
  protected readonly grow = signal(LENS_TUNING.grow * 100);
  protected readonly inColour = signal(LENS_TUNING.inColour);
  /** Held up without a finger, to look at it. */
  protected readonly pinned = signal(false);

  protected readonly tuning = computed<LensTuning>(() => ({
    bezel: this.bezel(),
    thickness: this.thickness(),
    refraction: this.refraction() / 10,
    aberration: this.aberration() / 100,
    grow: this.grow() / 100,
    inColour: this.inColour(),
  }));

  /** The current tab. */
  protected readonly current = signal(0);
  /** Held by a finger (or pinned). */
  protected readonly pressed = signal(false);
  protected readonly held = computed(() => this.pressed() || this.pinned());
  /** Following the finger: no easing on its place. */
  protected readonly dragging = signal(false);
  /** Where its middle is in the bar, px; null: on the current tab. */
  private readonly at = signal<number | null>(null);
  /** How far it is pulled out the way it goes, from how fast it moves (0 still). */
  protected readonly stretch = signal(0);

  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly lens = viewChild.required<ElementRef<HTMLElement>>('lens');
  private readonly tabElements = viewChildren<ElementRef<HTMLElement>>('tab');
  /** The tabs' middles and the lens's size, measured. */
  private readonly boxes = signal<{ middles: number[]; width: number; height: number; top: number }>({ middles: [], width: 0, height: 0, top: 0 });

  protected readonly place = computed(() => {
    const boxes = this.boxes();
    const x = this.at() ?? boxes.middles[this.current()] ?? 0;
    const grow = this.held() ? this.tuning().grow : 1;
    const pull = this.stretch();
    return {
      width: boxes.width,
      height: boxes.height,
      translate: `${x - boxes.width / 2}px ${boxes.top}px`,
      scale: `${(grow * (1 + pull)).toFixed(3)} ${(grow * (1 - pull * 0.45)).toFixed(3)}`,
    };
  });

  private lastX = 0;
  private lastTime = 0;
  private landing: ReturnType<typeof setTimeout> | null = null;
  private easing = 0;

  constructor() {
    const glass = glassLens(() => this.lens().nativeElement, () => lensSettings(this.tuning()));
    effect(() => {
      this.tuning();
      glass.refresh();
    });
    effect(() => glass.bending(this.held() ? LENS_BENDING.held : LENS_BENDING.rest));
    effect(() => glass.fine(this.held()));
    effect(() => {
      this.tabElements();
      queueMicrotask(() => this.measure());
    });
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => this.measure());
      effect((onCleanup) => {
        observer.observe(this.bar().nativeElement);
        onCleanup(() => observer.disconnect());
      });
    }
  }

  /** The tabs' middles, and the lens: a little wider than a tab, as tall as the bar inside its rim. */
  protected measure(): void {
    const bar = this.bar().nativeElement;
    const tabs = this.tabElements().map((tab) => tab.nativeElement);
    if (!tabs.length) return;
    const middles = tabs.map((tab) => tab.offsetLeft + tab.offsetWidth / 2);
    const width = Math.round(tabs[0]!.offsetWidth * 1.2);
    const height = bar.clientHeight - 8;
    this.boxes.set({ middles, width, height, top: 4 });
  }

  protected down(event: PointerEvent): void {
    if (this.landing) clearTimeout(this.landing);
    try {
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } catch {
      // a pointer the browser does not know (a test's): it is followed while it stays on the bar
    }
    this.pressed.set(true);
    this.lastX = this.xOf(event);
    this.lastTime = event.timeStamp;
    // to the finger, eased (a tap on another tab: it travels there)
    this.dragging.set(false);
    this.at.set(this.clamp(this.lastX));
  }

  protected move(event: PointerEvent): void {
    if (!this.pressed()) return;
    const x = this.xOf(event);
    const time = Math.max(1, event.timeStamp - this.lastTime);
    const speed = Math.abs(x - this.lastX) / time;
    this.lastX = x;
    this.lastTime = event.timeStamp;
    this.dragging.set(true);
    this.at.set(this.clamp(x));
    this.pull(Math.min(0.35, speed * 0.12));
  }

  protected up(): void {
    if (!this.pressed()) return;
    this.pressed.set(false);
    this.dragging.set(false);
    // lands on the nearest tab
    const middles = this.boxes().middles;
    const x = this.at() ?? middles[this.current()] ?? 0;
    let nearest = 0;
    middles.forEach((middle, i) => {
      if (Math.abs(middle - x) < Math.abs(middles[nearest]! - x)) nearest = i;
    });
    this.current.set(nearest);
    this.at.set(null);
    this.pull(0);
    this.landing = setTimeout(() => (this.landing = null), LAND);
  }

  protected reset(): void {
    this.bezel.set(LENS_TUNING.bezel);
    this.thickness.set(LENS_TUNING.thickness);
    this.refraction.set(LENS_TUNING.refraction * 10);
    this.aberration.set(LENS_TUNING.aberration * 100);
    this.grow.set(LENS_TUNING.grow * 100);
    this.inColour.set(LENS_TUNING.inColour);
  }

  /** The stretch, eased back to none when the finger slows or stops. */
  private pull(target: number): void {
    this.stretch.set(Math.max(target, this.stretch() * 0.7));
    cancelAnimationFrame(this.easing);
    const ease = () => {
      const next = this.stretch() * 0.85;
      this.stretch.set(next < 0.005 ? 0 : next);
      if (next >= 0.005) this.easing = requestAnimationFrame(ease);
    };
    this.easing = requestAnimationFrame(ease);
  }

  private xOf(event: PointerEvent): number {
    return event.clientX - this.bar().nativeElement.getBoundingClientRect().left;
  }

  /** Between the first tab's middle and the last's; past them a rubber band (lenzi, 2026-12-05: "fallo anche springare"). */
  private clamp(x: number): number {
    const middles = this.boxes().middles;
    if (!middles.length) return x;
    return rubberBand(x, middles[0]!, middles[middles.length - 1]!, Math.max(1, this.boxes().width * LENS_OVERSHOOT));
  }
}
