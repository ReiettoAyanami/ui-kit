import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import {
  BLOB_SHAPE_NAMES,
  LENS_BENDING,
  LENS_OVERSHOOT,
  LenziLiquidGlassSettings,
  TAB_LENS_SETTINGS,
  glassLens,
  rubberBand,
  shapeOutline,
} from '@lenzi/ui-kit/backgrounds';

/** Each list's own ids for its dots' clips. */
let lists = 0;

/** One entry of the list. */
export interface LensListItem {
  name: string;
  caption: string;
  /** Its icon (a Material icon's name), for a look that shows one. */
  icon?: string;
  /** A word over its name, for the overline look. */
  overline?: string;
}

/**
 * What an entry is made of, inside (lenzi, 2026-12-06, of Material's two lines: "fammi anche altre proposte ma per
 * l'impaginazione del li"): its words alone, the clock a line under them; an icon before them; a word over them; the
 * clock filling the entry itself; the clock a ring at its end; a small picture before them; the clock a bar at its edge;
 * the clock out of the entries, a row of dots under the list, the current one long and filling (lenzi, 2026-12-06:
 * "magari la barra fai che metterla in fondo tipo lista di puntini, quello attuale ha lo scorrimento"); each entry a
 * box, its name a legend on its top edge, its caption in it, and the chosen one's outline the clock, drawn round it from
 * its name back to it (lenzi, 2026-12-06: "Fai che incorporare il titolo come legend e fai che l'outline della legend é il
 * timer ... Cosí si compatta meglio, tienilo sempre un po squadrato no pillola", then "nelle li, il titolo Tipo \"Glass
 * slider\" sta come legend e attorno l'outline che usa la legend funge da barra per il timer").
 */
export type LensListLook = 'plain' | 'icon' | 'overline' | 'fill' | 'ring' | 'thumb' | 'edge' | 'dots' | 'legend';

/**
 * How an entry is laid out (lenzi, 2026-12-06: "fammi una pagina con diverse impaginazioni e spaziatura delle singole
 * li"): its name over its caption; both on one line; the caption only under the chosen one; a number before them; one
 * under the other with a line between.
 */
export type LensListLayout = 'stacked' | 'inline' | 'reveal' | 'numbered' | 'divided';

/**
 * The room in, round and between entries, px, as the guidelines measure it (lenzi, 2026-12-06: "lo spacing é strano in
 * tutte, la barra é troppo vicina all'angolo ... cerca degli esempi online segui quelli"): an entry's height (its words
 * in its middle), the room left and right of its words, between two entries, and between the panel's edge and them
 * (Material 3's navigation drawer: 12; Apple's sidebar: about 10).
 */
export interface LensListSpacing {
  /** An entry's height: Material 3's list, 56 one line, 72 two; Apple's sidebar, 24 to 32. */
  height: number;
  /** Left and right of its words: Material 3's 16. */
  x: number;
  /** Between two entries: none in both. */
  gap: number;
  /** Between the panel's edge and the entries: Material 3's drawer 12. */
  inset: number;
}

/** The lens's measures, and the panel's round the list. */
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
  /** How frosted the lens is, px of blur (lenzi, 2026-12-06: "leggero frosting ... giusto vedo non vedo"). */
  frost: number;
  /** A capsule (round ends), as the tab bar's; else rounded corners. */
  capsule: boolean;
  /** What is under it in the accent. */
  inColour: boolean;
  /** The panel round the list: its violet, 0 to 1 (lenzi, 2026-12-06: "dovrebbe avere la tinta viola anche quello"). */
  panelTint: number;
  /** How frosted the panel is, px of blur: what is behind it seen, barely. */
  panelFrost: number;
}

/** Where the tuning starts: the tab bar's lens, its growth along a list, violet, lightly frosted; the panel the same. */
export const LIST_LENS_TUNING: ListLensTuning = {
  growAlong: 1.2,
  growAcross: 1.05,
  tint: 0.22,
  aberration: TAB_LENS_SETTINGS.chromaticAberration,
  thickness: 20,
  frost: 0.5,
  capsule: false,
  inColour: true,
  panelTint: 0.14,
  panelFrost: 16,
};

/**
 * The glass: the tab bar's (a flat middle, its rim bending), gentler: its rim wider and softer, as tuned (at the bar's,
 * the line of words over its edge showed twice: "l'effetto vetro é un po' strano"), lightly frosted.
 */
export function listLensGlass(tuning: ListLensTuning): LenziLiquidGlassSettings {
  return {
    ...TAB_LENS_SETTINGS,
    bezel: 16,
    thickness: tuning.thickness,
    refraction: 1.3,
    blur: tuning.frost,
    chromaticAberration: tuning.aberration,
    inColour: tuning.inColour,
  };
}

/** The legend look's corners, px: a little square, never a pill (lenzi, 2026-12-06: "tienilo sempre un po squadrato"). */
export const LEGEND_CORNER = 8;

/**
 * An entry's outline, open where its name sits on its top edge: from just after the name, round the box clockwise, back
 * to just before it (so its clock is drawn from the name round to it). Px in the entry; the line on its edge.
 */
export function outlinePath(width: number, height: number, corner: number, from: number, to: number): string {
  const r = Math.max(0, Math.min(corner, width / 2, height / 2));
  const e = 0.75;
  const w = width - e;
  const h = height - e;
  return [
    `M ${to} ${e}`,
    `H ${w - r}`,
    `A ${r} ${r} 0 0 1 ${w} ${e + r}`,
    `V ${h - r}`,
    `A ${r} ${r} 0 0 1 ${w - r} ${h}`,
    `H ${e + r}`,
    `A ${r} ${r} 0 0 1 ${e} ${h - r}`,
    `V ${e + r}`,
    `A ${r} ${r} 0 0 1 ${e + r} ${e}`,
    `H ${from}`,
  ].join(' ');
}

/**
 * How long the lens takes to go, ms, by how many entries it goes: a little longer when it goes only a little (lenzi,
 * 2026-12-06: "animazioni leggermentissimamente piú lente quando sono corte per la lente"): 480 from three entries
 * on, 25 more an entry less (a hop to the next one 530, a press on its own entry 555).
 */
export function lensTravel(entries: number): number {
  return Math.round(480 + Math.max(0, 3 - Math.abs(entries)) * 25);
}

/** The same for the press that takes it under the finger: 300 from three entries on, 15 more an entry less. */
export function lensPress(entries: number): number {
  return Math.round(300 + Math.max(0, 3 - Math.abs(entries)) * 15);
}

/**
 * The outline of a thin bar with round ends, in the same box as the kit's shapes (they reach 1 from the middle) and as
 * many points, each where the ray at its angle meets the bar: so a shape's outline goes into it point by point (lenzi,
 * 2026-12-06: "forma che transiziona a bar", then "the bar thinner"). `length`: from its middle to an end; `thick`:
 * from its middle to a side.
 */
export function barOutline(points = 48, length = 3, thick = 0.55): string {
  const flat = length - thick;
  const corners: string[] = [];
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    let t = Math.abs(s) > 1e-6 ? thick / Math.abs(s) : Infinity;
    if (Math.abs(c * t) > flat) t = flat * Math.abs(c) + Math.sqrt(Math.max(0, thick * thick - flat * flat * s * s));
    corners.push(`${(c * t).toFixed(3)} ${(s * t).toFixed(3)}`);
  }
  return `M${corners.join('L')}Z`;
}

/**
 * The dots' current one: its shape too, filling from the bottom; a bar at once, filling left to right; or its shape
 * going into the bar (lenzi, 2026-12-06: "tenendo forma + bar e forma che transiziona a bar").
 */
export type LensListDotStyle = 'shape' | 'bar' | 'morph';

/** How far a press moves before it drags the lens, px (the bar's). */
const DRAG_START = 6;
/** How long the lens is glass on its way to the next entry, ms. */
const SETTLE = 480;

/**
 * The showcase's list with the tab bar's lens, a mockup of the catalog's (lenzi, 2026-12-06: "Voglio che sia piú come la
 * barra che abbiamo fatto ieri"): pressed, glass at once, larger, over the words, at the middle of the entry pressed;
 * dragged, it follows the finger up and down, stretched by its speed, past the ends a rubber band; let go, it lands on the
 * nearest entry as a spring. The chosen entry's clock fills; full, the next. In a panel of its own (`panel`): a little
 * room round it, violet, frosted. Its entries laid out and spaced as given.
 */
@Component({
  selector: 'app-lens-list',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './lens-list.html',
  styleUrl: './lens-list.css',
  host: {
    '[class.panel]': 'panel()',
    '[style.--lens-list-interval]': 'interval() + "ms"',
    '[style.--lens-list-move]': 'moveMs() + "ms"',
    '[style.--lens-list-press]': 'pressMs() + "ms"',
    '[style.--lens-list-height]': 'spacing().height + "px"',
    '[style.--lens-list-inset]': 'spacing().inset + "px"',
    '[style.--lens-list-x]': 'spacing().x + "px"',
    '[style.--lens-list-gap]': 'spacing().gap + "px"',
    '[style.--lens-list-panel-tint]': 'panelTint()',
    '[style.--lens-list-panel-frost]': 'tuning().panelFrost + "px"',
  },
})
export class LensList {
  readonly items = input.required<readonly LensListItem[]>();
  readonly label = input('Pieces of the kit in use');
  readonly selected = model(0);
  readonly layout = input<LensListLayout>('stacked');
  readonly look = input<LensListLook>('plain');
  /**
   * A row of dots under the list too, a dot an entry, the current one long (lenzi, 2026-12-06, of B8: "maybe also add
   * the dots down too"): the clock where the look has none of its own, else filling with it.
   */
  readonly dots = input(false);
  readonly dotStyle = input<LensListDotStyle>('shape');
  protected readonly bar = barOutline();
  protected readonly showDots = computed(() => this.dots() || this.look() === 'dots');
  /**
   * Each dot a shape of the kit's, drawn at random (lenzi, 2026-12-06: "i puntini falli delle forme random"): an outline
   * in a box from -1 to 1, never a circle (a dot is one already).
   */
  protected readonly dotShapes = computed(() => {
    const names = BLOB_SHAPE_NAMES.filter((name) => name !== 'circle');
    return this.items().map(() => shapeOutline(names[Math.floor(Math.random() * names.length)]!, 48));
  });
  /** This list's id, for its dots' clips. */
  protected readonly uid = `lens-list-${++lists}`;
  readonly spacing = input<LensListSpacing>({ height: 64, x: 16, gap: 0, inset: 12 });
  /** A capsule (Material 3's drawer: a stadium) or not (corners concentric with the panel's); null: as tuned. */
  readonly capsule = input<boolean | null>(null);
  protected readonly round = computed(() => this.capsule() ?? this.tuning().capsule);
  readonly tuning = input<ListLensTuning>(LIST_LENS_TUNING);
  /** In a panel of its own: room round it, violet, frosted. */
  readonly panel = input(true);
  /** How long an entry stays chosen before the next, ms (the showcase's). */
  readonly interval = input(7000);

  /** Paused until Play is pressed (lenzi, 2026-12-06: "pause them by default"). */
  protected readonly paused = signal(true);
  /** How long its next way takes, ms (lensTravel, lensPress). */
  protected readonly moveMs = signal(lensTravel(3));
  protected readonly pressMs = signal(lensPress(3));
  protected readonly pressing = signal(false);
  protected readonly dragging = signal(false);
  protected readonly moving = signal(false);
  private readonly at = signal<number | null>(null);
  private readonly stretch = signal(0);

  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly lens = viewChild.required<ElementRef<HTMLElement>>('lens');
  private readonly entries = viewChildren<ElementRef<HTMLElement>>('entry');
  private readonly boxes = signal<{ middles: number[]; heights: number[]; width: number; left: number }>({ middles: [], heights: [], width: 0, left: 0 });
  /** Each entry's outline in the legend look: round its box, open where its name is (an SVG path, px in the entry). */
  protected readonly outlines = signal<string[]>([]);

  protected readonly current = computed(() => {
    const count = this.items().length;
    return count ? ((Math.round(this.selected()) % count) + count) % count : 0;
  });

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

  protected readonly tint = computed(() => `color-mix(in srgb, var(--mat-sys-primary) ${Math.round(this.tuning().tint * 100)}%, transparent)`);
  protected readonly panelTint = computed(
    () => `color-mix(in srgb, var(--mat-sys-primary) ${Math.round(this.tuning().panelTint * 100)}%, transparent)`,
  );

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
    // measured again when the entries, the chosen one (a caption shown only under it), their layout or room change
    effect(() => {
      void [this.entries(), this.current(), this.layout(), this.spacing(), this.round()];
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

  /** The clock is in the entries (a line, a fill, a bar), not under the list nor round its title. */
  protected readonly clockInEntry = computed(() => !['dots', 'legend', 'ring'].includes(this.look()));

  /** A dot filled: the next entry, only where the dots are the clock (else the look's own clock says when). */
  protected dotFilled(): void {
    if (this.look() === 'dots') this.next();
  }

  /** A dot's outline as CSS's path(): its shape, or the bar where it is the current one and the dots end in a bar. */
  protected dotPath(index: number): string {
    const bar = this.dotStyle() !== 'shape' && index === this.current();
    return `path('${bar ? this.bar : this.dotShapes()[index]}')`;
  }

  protected number(index: number): string {
    return String(index + 1).padStart(2, '0');
  }

  /** The clock filled: the next entry, the lens going there as on a tap. */
  protected next(): void {
    this.choose(this.current() + 1);
  }

  protected toggle(): void {
    this.paused.update((paused) => !paused);
  }

  /** Another entry chosen (the clock, the keyboard): the lens slides there, glass on its way. */
  protected choose(index: number): void {
    const count = this.items().length;
    const to = ((index % count) + count) % count;
    if (to === this.current()) return;
    if (this.settle) clearTimeout(this.settle);
    this.moveMs.set(lensTravel(to - this.current()));
    this.moving.set(true);
    this.selected.set(to);
    this.settle = setTimeout(() => this.moving.set(false), SETTLE);
  }

  /** The keyboard only: a pointer's press is the list's (down, up). */
  protected click(event: MouseEvent, index: number): void {
    if (event.detail === 0) this.choose(index);
  }

  protected key(event: KeyboardEvent, index: number): void {
    const to = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: this.items().length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    this.choose(to);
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
    const pressed = this.nearest(y);
    this.pressMs.set(lensPress(pressed - this.current()));
    this.pressing.set(true);
    this.at.set(this.boxes().middles[pressed] ?? null);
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
    const { middles, heights } = this.boxes();
    this.at.set(middles.length ? rubberBand(y, middles[0]!, middles[middles.length - 1]!, (heights[0] ?? 40) * LENS_OVERSHOOT) : y);
    this.pull(Math.min(0.35, speed * 0.12));
  }

  /** Let go: it lands on the nearest entry as a spring, which is chosen. */
  protected up(event: PointerEvent): void {
    const press = this.held;
    if (!press || press.id !== event.pointerId) return;
    this.held = null;
    const index = this.nearest(this.at() ?? 0);
    // as far as it still has to go, in entries
    const { middles, heights } = this.boxes();
    this.moveMs.set(lensTravel(((this.at() ?? 0) - (middles[index] ?? 0)) / Math.max(1, heights[index] ?? 48)));
    this.pressing.set(false);
    this.dragging.set(false);
    this.pull(0);
    this.at.set(null);
    if (event.type !== 'pointercancel') this.selected.set(index);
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
    if (this.look() === 'legend') {
      this.outlines.set(
        entries.map((entry) => {
          const name = entry.querySelector<HTMLElement>('.name');
          return outlinePath(entry.offsetWidth, entry.offsetHeight, LEGEND_CORNER, name?.offsetLeft ?? 12, (name?.offsetLeft ?? 12) + (name?.offsetWidth ?? 0));
        }),
      );
    }
    this.boxes.set({
      middles: entries.map((entry) => entry.offsetTop + entry.offsetHeight / 2),
      heights: entries.map((entry) => entry.offsetHeight),
      width: entries[0]!.offsetWidth,
      left: entries[0]!.offsetLeft,
    });
  }
}
