import { Component, ElementRef, afterNextRender, afterRenderEffect, computed, effect, inject, input, output, signal, untracked, viewChild, viewChildren } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IsActiveMatchOptions, NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped, Router, RouterLink, RouterLinkActive } from '@angular/router';

import { LenziAppShell, LenziNavEntry } from '@lenzi/ui-kit';

import { LIQUID_EVERYWHERE_SETTINGS } from '../../liquid-glass/liquid-everywhere';
import { LenziLiquidGlassSettings } from '../../liquid-glass/liquid-surface';
import { LenziLandingMaterial, LenziLandingTone, resolveLanding } from '../landing';
import { LENS_BENDING, TAB_LENS_GROW, TAB_LENS_SETTINGS, glassLens } from '../lens';

/** A box in the bar, px. */
interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const EXACT: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };
const SUBTREE: IsActiveMatchOptions = { paths: 'subset', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };

/**
 * The bar's own glass (lenzi, 2026-11-25: "la barra di lato ... non è liquidglass, solo di nome"): Liquid Glass of its
 * own, whatever the app: the kit's glass (a squircle bezel, its edge lit by what is under it), as the App Store's tab bar
 * (lenzi, 2026-12-01, a video of Instagram's bar and the App Store's: "come quella dell'app store non instagram"): clear,
 * thick at its edges, so what is under them bends a long way in. No colour fringes (lenzi, 2026-12-01: "no zero proprio
 * aberrazione"): the App Store's orange and blue are the light's own.
 */
export const BAR_GLASS: LenziLiquidGlassSettings = { ...LIQUID_EVERYWHERE_SETTINGS, thickness: 72, refraction: 1.5 };

/** How long the capsule stays glass on its way to the next page, ms. */
const SETTLE = 420;
/** How much longer than its tab the lens is along the bar (a pill over a round tab; the Tab lens page's). */
export const TAB_LENS_LENGTH = 1.2;
/** How far a press moves before it drags the lens, px. */
const DRAG_START = 6;
/** How far past the first tab or the last a dragged lens goes at most, a share of its size (the slider's). */
export const LENS_OVERSHOOT = 0.4;

/**
 * A place between `low` and `high` as it is, past them a rubber band: it follows less and less, never more than `most`
 * past (the kit's thumbs: RULES.md, "Every thumb is a spring").
 */
export function rubberBand(at: number, low: number, high: number, most: number): number {
  const past = at < low ? at - low : at > high ? at - high : 0;
  const base = Math.min(high, Math.max(low, at));
  return base + Math.sign(past) * most * (1 - Math.exp(-Math.abs(past) / most));
}

/**
 * The navigation as a bar instead of a drawer (lenzi, 2026-11-25: "un nuovo tipo di barra laterale/degli strumenti che
 * deve fare la stessa cosa di questa ... una barra orizzontale (magari da usare su mobile invece che su web, ma in realtà
 * anche su web deve funzionare e può essere un'alternativa) ... una cosa come questa o come il selettore che abbiamo
 * creato prima"): Apple's tab bar (HIG, Tab bars: "A tab bar floats above content at the bottom of the screen. Its items
 * rest on a Liquid Glass background"). One capsule with a tab per page, its icon and its name (one word, Apple: "Use
 * single words whenever possible"); the current page on a capsule that is glass under a solid fill and, when the page
 * changes, slides there as glass (the segmented control's way); the rest (Admin, Sign out) in a capsule of its own at the
 * end, as Apple keeps search apart. The same entries as `LenziNavList`; in a `LenziAppShell` it goes in
 * `lenziShellTabs` and the shell floats it at the bottom.
 */
@Component({
  selector: 'lenzi-glass-tab-bar',
  imports: [MatIconModule, MatTooltipModule, RouterLink, RouterLinkActive],
  host: { '[class.upright]': 'upright()', '[attr.data-landing]': 'landed().material', '[attr.data-tone]': 'landed().tone' },
  templateUrl: './glass-tab-bar.html',
  styleUrl: './glass-tab-bar.css',
})
export class LenziGlassTabBar {
  /** The pages: a tab each. */
  readonly pages = input.required<readonly LenziNavEntry[]>();
  /** Apart from the pages, at the end: Settings, Admin, Sign out. */
  readonly bottom = input<readonly LenziNavEntry[]>([]);
  /** The navigation's accessible name. */
  readonly label = input('Pages');
  /**
   * Lying at the bottom or upright on the left: 'auto' (the default) follows the shell (upright on a computer with
   * navigation 'bar'), lying elsewhere.
   */
  readonly orientation = input<'auto' | 'horizontal' | 'vertical'>('auto');
  /** What its lens becomes where it lands (the app's, `provideLenziGlassLanding`, by default): a lens, milky, solid. */
  readonly landing = input<LenziLandingMaterial | null>(null);
  /** A solid landing's colour. */
  readonly landingTone = input<LenziLandingTone | null>(null);
  protected readonly landed = resolveLanding(this.landing, this.landingTone);

  /** A link was tapped. */
  readonly navigated = output<LenziNavEntry>();
  /** A button entry (no link) was tapped: its id. */
  readonly pressed = output<string>();

  /** The current page's tab, -1 when the current page is none of them. */
  protected readonly active = signal(-1);
  /** Where the current page's lens is in the bar, px: its middle (it is drawn round it) and its size. */
  protected readonly pill = signal<Box | null>(null);
  /** Where the capsules' glass is in the bar, px. */
  protected readonly glasses = signal<{ pages: Box | null; rest: Box | null }>({ pages: null, rest: null });
  /**
   * The lens changing size on its way (a tab of another width): it takes its new size at once (one filter) and is drawn
   * as large as it was, then grows or shrinks to it by its scale (FLIP; RULES.md: a glass that moves never changes size).
   */
  protected readonly flip = signal('none');
  protected readonly flipping = signal(false);
  /** The capsule has been drawn where it is once: from then on it slides (the first time it is just there). */
  protected readonly placed = signal(false);
  /** On its way to another tab: the capsule is glass. */
  protected readonly moving = signal(false);
  /**
   * Held and dragged along the bar (lenzi, 2026-12-05, the App Store's: "replace it with the one we use now"): where the
   * lens's middle is, px in the bar; null when it is not dragged. Let go, it goes to the nearest page's tab.
   */
  protected readonly dragged = signal<{ x: number; y: number } | null>(null);
  /** Where the lens's middle is drawn: where it is dragged, or the current tab's middle. */
  protected readonly lensAt = computed(() => {
    const dragged = this.dragged();
    if (dragged) return `${dragged.x}px ${dragged.y}px`;
    const pill = this.pill();
    return `${(pill?.left ?? 0) + (pill?.width ?? 0) / 2}px ${(pill?.top ?? 0) + (pill?.height ?? 0) / 2}px`;
  });
  /** A press on the bar, until it is let go: where it began, and whether it became a drag. */
  private held: { id: number; x: number; y: number; drag: boolean; time: number } | null = null;
  /** Held by a finger: glass, larger, under it. */
  protected readonly pressing = signal(false);
  /** Following the finger: its place at once, no easing. */
  protected readonly following = signal(false);
  /** How far it is pulled out the way it goes, from how fast it moves (0 still). */
  protected readonly stretch = signal(0);
  /** Its scale while it follows the finger: larger (TAB_LENS_GROW), pulled out along the bar. */
  protected readonly lensScale = computed(() => {
    if (!this.following()) return null;
    const pull = this.stretch();
    const along = (TAB_LENS_GROW * (1 + pull)).toFixed(3);
    const across = (TAB_LENS_GROW * (1 - pull * 0.45)).toFixed(3);
    return this.upright() ? `${across} ${along}` : `${along} ${across}`;
  });
  private easing = 0;
  /** The click the bar itself sends to the tab the lens landed on. */
  private passing = false;
  /** The click that ends a drag is the drag's, not a tab's. */
  private swallow = false;

  private readonly tabs = viewChildren<ElementRef<HTMLElement>>('tab');
  /** The tabs whose page the router says is the current one (the capsule may have set off before it says so). */
  private readonly routed = new Set<number>();
  private readonly router = inject(Router);
  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly capsule = viewChild.required<ElementRef<HTMLElement>>('capsule');
  private readonly rest = viewChild<ElementRef<HTMLElement>>('rest');
  private readonly pagesGlass = viewChild.required<ElementRef<HTMLElement>>('pagesGlass');
  private readonly restGlass = viewChild<ElementRef<HTMLElement>>('restGlass');
  private readonly lens = viewChild.required<ElementRef<HTMLElement>>('lens');
  private readonly resized = signal(0);
  private settle: ReturnType<typeof setTimeout> | null = null;
  /** The last tab that was the current one. */
  private last = -1;
  private readonly shell = inject(LenziAppShell, { optional: true });
  /** Upright: a column of tabs on the left, the capsule sliding up and down. */
  protected readonly upright = computed(() => this.orientation() === 'vertical' || (this.orientation() === 'auto' && !!this.shell?.tabsUpright()));

  constructor() {
    // the click a drag ends with goes to nothing: the drag says where the lens goes
    afterNextRender(() =>
      this.bar().nativeElement.addEventListener(
        'click',
        (event) => {
          if (!this.swallow || this.passing) return;
          this.swallow = false;
          event.preventDefault();
          event.stopPropagation();
        },
        true,
      ),
    );
    // the capsules' glass, Liquid Glass bending all of its bending, behind them; the current page's lens over it, its own
    // (seen all the time: inside a glass panel, as a demo's, none: never glass on glass)
    glassLens(() => this.pagesGlass().nativeElement, BAR_GLASS, 1, true);
    glassLens(() => this.restGlass()?.nativeElement, BAR_GLASS, 1, true);
    // a sphere with a little aberration, so it reads as a lens (lenzi, 2026-12-05): over the icons and names on its way
    // it magnifies them
    const glass = glassLens(() => this.lens().nativeElement, TAB_LENS_SETTINGS);
    effect(() => glass.bending(this.moving() || this.pressing() ? LENS_BENDING.held : LENS_BENDING.rest));
    // on its way it bends the tabs: each pixel from sixteen points, their icons and names bent smooth, not in steps
    // (lenzi, 2026-12-02: "quando diventa da solido a lente adesso la lente interagisce anche con il testo")
    effect(() => glass.fine(this.moving() || this.pressing()));
    // the lens under the current tab and the glass under each capsule, measured after the tabs are drawn (their widths
    // are their words')
    afterRenderEffect(() => {
      this.resized();
      this.upright();
      this.active();
      this.tabs();
      untracked(() => this.measure());
    });
    afterRenderEffect(() => {
      if (typeof ResizeObserver !== 'function') return;
      const observer = new ResizeObserver(() => this.resized.update((n) => n + 1));
      observer.observe(this.bar().nativeElement);
      observer.observe(this.capsule().nativeElement);
      const rest = this.rest()?.nativeElement;
      if (rest) observer.observe(rest);
      return () => observer.disconnect();
    });
  }

  /** Where the capsules' glass and the current tab's lens are in the bar now (again when the pages scroll). */
  protected measure(): void {
    const bar = this.bar().nativeElement;
    const boxOf = (element: HTMLElement | undefined): Box | null =>
      element ? { left: element.offsetLeft, top: element.offsetTop, width: element.offsetWidth, height: element.offsetHeight } : null;
    const glasses = { pages: boxOf(this.capsule().nativeElement), rest: boxOf(this.rest()?.nativeElement) };
    const was = this.glasses();
    if (JSON.stringify(glasses) !== JSON.stringify(was)) this.glasses.set(glasses);
    const tab = this.tabs()[this.active()]?.nativeElement;
    let box: Box | null = null;
    if (tab) {
      const outer = bar.getBoundingClientRect();
      const inner = tab.getBoundingClientRect();
      // a little longer than its tab along the bar, as the App Store's (and the Tab lens page's: TAB_LENS_LENGTH)
      const width = this.upright() ? tab.offsetWidth : Math.round(tab.offsetWidth * TAB_LENS_LENGTH);
      const height = this.upright() ? Math.round(tab.offsetHeight * TAB_LENS_LENGTH) : tab.offsetHeight;
      box = {
        left: inner.left - outer.left - (width - tab.offsetWidth) / 2,
        top: inner.top - outer.top - (height - tab.offsetHeight) / 2,
        width,
        height,
      };
    }
    // the lens let go lands on a tab's middle (up): now that tab's own place says it
    if (!this.held && !this.passing) this.dragged.set(null);
    const now = this.pill();
    if (box?.left === now?.left && box?.top === now?.top && box?.width === now?.width && box?.height === now?.height) return;
    // another size on its way: drawn as large as it was, then to its own (FLIP), its filter made once
    if (box && now && this.placed() && (box.width !== now.width || box.height !== now.height)) {
      this.flipping.set(true);
      this.flip.set(`scale(${(now.width / box.width).toFixed(4)}, ${(now.height / box.height).toFixed(4)})`);
      this.pill.set(box);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          this.flipping.set(false);
          this.flip.set('none');
        }),
      );
    } else {
      this.pill.set(box);
    }
    if (box && !this.placed()) setTimeout(() => this.placed.set(true), 50);
  }

  protected match(entry: LenziNavEntry): IsActiveMatchOptions {
    const exact = entry.exact ?? (entry.link === '' || entry.link === '/');
    return exact ? EXACT : SUBTREE;
  }

  protected key(entry: LenziNavEntry): string {
    return entry.id ?? JSON.stringify(entry.link ?? entry.label);
  }

  /** The router says a tab's page became the current one (or stopped being it). */
  protected routeActive(index: number, active: boolean): void {
    if (active) this.routed.add(index);
    else this.routed.delete(index);
    this.activated(index, active);
  }

  /** A tab's page became the current one (or stopped being it). */
  protected activated(index: number, active: boolean): void {
    if (!active) {
      if (this.active() === index) this.active.set(-1);
      return;
    }
    // the first page shown: the capsule is there; another one after: it goes there as glass (the page left says so
    // before the new one does, so the last tab shown is kept)
    if (this.last >= 0 && this.last !== index && !this.passing) {
      if (this.settle) clearTimeout(this.settle);
      this.moving.set(true);
      this.settle = setTimeout(() => this.moving.set(false), SETTLE);
    }
    this.active.set(index);
    this.last = index;
  }

  /**
   * A link was tapped. A page's tab: the capsule sets off now, not when the page is there (lenzi, 2026-11-25: "L'animazione
   * del menu lagga"; a page that takes long to build kept it still); if the page never comes (a guard said no), it goes
   * back to the page that is still the current one.
   */
  protected follow(entry: LenziNavEntry, index?: number): void {
    if (index !== undefined && this.active() !== index) {
      this.activated(index, true);
      const off = this.router.events.subscribe((event) => {
        if (event instanceof NavigationEnd) off.unsubscribe();
        else if (event instanceof NavigationCancel || event instanceof NavigationError || event instanceof NavigationSkipped) {
          off.unsubscribe();
          const [current = -1] = this.routed;
          if (current === this.active()) return;
          if (current >= 0) this.activated(current, true);
          else this.active.set(-1);
        }
      });
    }
    this.shell?.closeNav();
    this.navigated.emit(entry);
  }

  /**
   * A press on the bar, as on the catalog's Tab lens page (lenzi, 2026-12-05: "usa la stessa che usi in tab lens anche
   * nell app"): the lens grows into glass at once and goes under the finger; moved, it follows it, pulled out the way it
   * goes as fast as it goes. A button entry (Sign out) is pressed as a button.
   */
  protected down(event: PointerEvent): void {
    if (event.button !== 0 || this.active() < 0) return;
    if ((event.target as Element | null)?.closest?.('button')) return;
    const { x, y } = this.pointIn(event);
    this.held = { id: event.pointerId, x, y, drag: false, time: event.timeStamp };
    try {
      this.bar().nativeElement.setPointerCapture(event.pointerId);
    } catch {
      // a pointer the browser does not know: followed while it stays on the bar
    }
    if (this.settle) clearTimeout(this.settle);
    this.moving.set(false);
    this.pressing.set(true);
    // to the middle of the tab pressed, not to the finger: a tap ends where it set off to, so letting go starts no
    // second spring (lenzi, 2026-12-05, a recording: the lens went past its tab and came back twice, "La cosa continua
    // a succedere"); a drag follows the finger itself
    const nearest = this.nearest(this.upright() ? y : x);
    if (nearest) this.toFinger(this.upright() ? x : nearest.along, this.upright() ? nearest.along : y);
  }

  /** Moved: the lens follows the finger at once, stretched by its speed. */
  protected drag(event: PointerEvent): void {
    const press = this.held;
    if (!press || press.id !== event.pointerId) return;
    const { x, y } = this.pointIn(event);
    if (!press.drag && Math.hypot(x - press.x, y - press.y) < DRAG_START) return;
    const along = this.upright() ? y - press.y : x - press.x;
    const speed = Math.abs(along) / Math.max(1, event.timeStamp - press.time);
    press.drag = true;
    press.x = x;
    press.y = y;
    press.time = event.timeStamp;
    this.following.set(true);
    this.toFinger(x, y);
    this.pull(Math.min(0.35, speed * 0.12));
  }

  /** Let go: the lens lands on the nearest page's tab, which opens (a tap: the tab tapped). */
  protected up(event: PointerEvent): void {
    const press = this.held;
    if (!press || press.id !== event.pointerId) return;
    this.held = null;
    // the click the press ends with goes to nothing: where the lens lands says which page opens
    this.swallow = true;
    setTimeout(() => (this.swallow = false));
    const dragged = this.dragged();
    this.following.set(false);
    this.pressing.set(false);
    this.pull(0);
    const nearest = this.nearest(dragged ? (this.upright() ? dragged.y : dragged.x) : 0);
    if (!dragged || !nearest || event.type === 'pointercancel' || nearest.index === this.active()) {
      this.dragged.set(null);
      return;
    }
    // straight to the middle of the tab it lands on, at once: its own place is measured only after the page changes,
    // and in between it set off back to the tab it left, then again (lenzi, 2026-12-05: "sometimes the animation replays
    // at the reaching of the end"); measured, it is the same place, so nothing moves again
    this.dragged.set(this.upright() ? { x: dragged.x, y: nearest.along } : { x: nearest.along, y: dragged.y });
    this.passing = true;
    this.tabs()[nearest.index]?.nativeElement.click();
    this.passing = false;
  }

  /** The page's tab whose middle is nearest this place along the bar. */
  private nearest(along: number): { index: number; along: number } | null {
    return this.middles().reduce<{ index: number; along: number } | null>(
      (best, middle) => (!best || Math.abs(middle.along - along) < Math.abs(best.along - along) ? middle : best),
      null,
    );
  }

  /** The lens's middle at the finger: along the bar between its first tab and its last, past them a rubber band. */
  private toFinger(x: number, y: number): void {
    const middles = this.middles();
    const pill = this.pill();
    if (!middles.length || !pill) return;
    // every thumb is a spring (lenzi, 2026-12-05: "fallo anche springare"); across, where the tabs are
    const along = this.upright() ? y : x;
    const first = middles[0]!.along;
    const last = middles[middles.length - 1]!.along;
    const most = Math.max(1, (this.upright() ? pill.height : pill.width) * LENS_OVERSHOOT);
    const at = rubberBand(along, Math.min(first, last), Math.max(first, last), most);
    this.dragged.set(this.upright() ? { x: pill.left + pill.width / 2, y: at } : { x: at, y: pill.top + pill.height / 2 });
  }

  /** How far it is pulled out the way it goes, eased back to none as the finger slows. */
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

  /** The middles of the pages' tabs (links only: a drag never presses Sign out), along the bar, px. */
  private middles(): { index: number; along: number }[] {
    const outer = this.bar().nativeElement.getBoundingClientRect();
    return this.tabs()
      .map((tab, index) => ({ index, element: tab.nativeElement }))
      .filter(({ element }) => element.tagName === 'A')
      .map(({ index, element }) => {
        const box = element.getBoundingClientRect();
        return { index, along: this.upright() ? box.top - outer.top + box.height / 2 : box.left - outer.left + box.width / 2 };
      });
  }

  private pointIn(event: PointerEvent): { x: number; y: number } {
    const outer = this.bar().nativeElement.getBoundingClientRect();
    return { x: event.clientX - outer.left, y: event.clientY - outer.top };
  }

  protected press(entry: LenziNavEntry): void {
    this.pressed.emit(entry.id ?? entry.label);
  }
}
