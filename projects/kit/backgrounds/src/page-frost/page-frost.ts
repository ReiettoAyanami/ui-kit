import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, numberAttribute, output, signal, untracked, viewChild } from '@angular/core';

import { LenziBackgroundDetail, LenziBackgroundPresence, LenziPageCover } from '../background-presence/background-presence';
import { FROST_BRIGHTNESS, FROST_SATURATE, FROST_TINT_CSS, HOME_FROST, LenziMirrorBlur, STATIC_GRAIN_OPACITY, STATIC_GRAIN_TILE, lenziCanvasBlurs, staticGrainImage } from '../frost/frost';

/** How far past the window's top the frost must be whole before the scene behind it rests, px: a scroll back finds it live. */
export const LENZI_PAGE_FROST_REST = 64;

/** How long the resting scene's picture takes to come over the live frost, and to leave it, ms. */
export const LENZI_PAGE_FROST_FADE = 240;

/**
 * How dark the frost is, a share of black over it (lenzi, 2026-12-22, Spowk's home: "tinta scura leggermente"): smoked
 * glass, the colours behind it still seen.
 */
export const LENZI_PAGE_FROST_SHADE = 0.16;

/**
 * The home's frost over a whole page (lenzi, 2026-12-11, the catalog's home: "tieni queste impostazioni e aggiungile alla
 * home", "blur strong"; 2026-12-21, Spowk's home: "sotto la sezione recently played ... fino in fondo alla pagina intera a
 * livello di z (tra le card e i blob) possiamo introdurre una blur, come la home"): between the scene and the page's
 * content, from a place of the page down to its foot and out to the window's edges, one blur, the static grain.
 *
 * It says when it covers the whole window (`covered`), and then the scene behind the page rests by itself: drawn with less
 * detail, as often as before, blurred once for each of its pictures instead of at every frame of the page ("Il blur ci
 * permette inoltre di ottimizzare e ridurre i dettagli del blob quando copre lo schermo interamente").
 */
@Component({
  selector: 'lenzi-page-frost',
  templateUrl: './page-frost.html',
  styleUrl: './page-frost.css',
  host: {
    'aria-hidden': 'true',
    '[style.top.px]': 'start()',
    '[style.left.px]': '-reach().left',
    '[style.right.px]': '-reach().right',
    '[style.bottom.px]': '-reach().bottom',
    '[style.--lenzi-page-frost-start.px]': 'start()',
    '[style.--lenzi-page-frost-band.px]': 'band()',
    '[style.--lenzi-page-frost-blur.px]': 'blur()',
    '[style.--lenzi-page-frost-shade]': 'shadeCss()',
    '[style.--lenzi-page-frost-saturate]': 'look.saturate',
    '[style.--lenzi-page-frost-brightness]': 'look.brightness',
    '[style.--lenzi-page-frost-tint]': 'look.tint',
    '[style.--lenzi-page-frost-grain]': 'look.grain',
    '[style.--lenzi-page-frost-grain-tile.px]': 'look.tile',
    '[style.--lenzi-page-frost-grain-opacity]': 'look.opacity',
  },
})
export class LenziPageFrost {
  /** What it starts under: `raise` px above this element's foot. Followed when it changes size. */
  readonly under = input<HTMLElement | ElementRef<HTMLElement> | null>(null);
  /** Where it starts without `under`, px from the page's top (the box it is in). */
  readonly top = input(0, { transform: numberAttribute });
  /** How far above the foot of `under` it starts, px; the home's when not said. */
  readonly raise = input(HOME_FROST.raise, { transform: numberAttribute });
  /** Over how many px it comes in, clear to whole; the home's when not said. */
  readonly band = input(HOME_FROST.band, { transform: numberAttribute });
  /** How much what is behind is blurred, px; the home's Strong when not said. */
  readonly blur = input(HOME_FROST.blur, { transform: numberAttribute });
  /** How dark it is over its blur, 0 (the overview's: none) to 1 (black). */
  readonly shade = input(LENZI_PAGE_FROST_SHADE, { transform: numberAttribute });
  /** It covers the whole window (its band is above the window's top), or no longer. */
  readonly covered = output<boolean>();

  private readonly covers = signal(false);
  /** The same as `covered`, to be read (`#frost`, `frost.covering()`). */
  readonly covering = this.covers.asReadonly();

  protected readonly shadeCss = computed(() => `rgb(0 0 0 / ${Math.min(1, Math.max(0, this.shade() || 0))})`);

  protected readonly look = {
    saturate: `${FROST_SATURATE}`,
    brightness: `${FROST_BRIGHTNESS}`,
    tint: FROST_TINT_CSS,
    grain: staticGrainImage(),
    tile: STATIC_GRAIN_TILE,
    opacity: `${STATIC_GRAIN_OPACITY}`,
  };

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly presence = inject(LenziBackgroundPresence);
  private readonly edge = viewChild.required<ElementRef<HTMLElement>>('edge');
  private readonly rest = viewChild.required<ElementRef<HTMLCanvasElement>>('rest');
  private readonly last = viewChild.required<ElementRef<HTMLCanvasElement>>('last');

  /** The page's foot when it was last placed, px from the document's top. */
  private pageBottom: number | null = null;
  /** Where the foot of `under` is, px from the page's top; null until measured. */
  private readonly foot = signal<number | null>(null);
  protected readonly start = computed(() => {
    if (!this.under()) return this.top();
    const foot = this.foot();
    return foot === null ? null : foot - this.raise();
  });
  /**
   * How far past the page it reaches, px, to the window's edges and the document's foot (lenzi, 2026-12-11: "fixa che il
   * blur non arriva a tutti i bordi della pagina").
   */
  protected readonly reach = signal({ left: 0, right: 0, bottom: 0 }, { equal: (a, b) => a.left === b.left && a.right === b.right && a.bottom === b.bottom });

  constructor() {
    const destroyRef = inject(DestroyRef);
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(() => this.place()) : null;
    destroyRef.onDestroy(() => sizes?.disconnect());
    effect((onCleanup) => {
      const under = elementOf(this.under());
      if (!under) return;
      untracked(() => this.place());
      sizes?.observe(under);
      onCleanup(() => sizes?.unobserve(under));
    });
    afterNextRender(() => {
      this.place();
      const page = this.host.offsetParent;
      if (page) sizes?.observe(page);
      sizes?.observe(this.document.documentElement);
      this.watch(destroyRef);
    });
  }

  /** Where it starts, and how far it reaches. */
  private place(): void {
    const page = this.host.offsetParent as HTMLElement | null;
    const view = this.document.defaultView;
    if (!page || !view) return;
    const box = page.getBoundingClientRect();
    const under = elementOf(this.under());
    if (under) this.foot.set(Math.round((under.getBoundingClientRect().bottom - box.top) * 100) / 100);
    const root = this.document.documentElement;
    const bottom = Math.round(box.bottom + view.scrollY);
    // the document's foot: the frost reaches it, so where the page grew shorter the frost would hold the document as long
    // as it was; it is then measured without it
    const held = this.reach().bottom > 0 && bottom !== this.pageBottom;
    this.pageBottom = bottom;
    if (held) this.host.style.display = 'none';
    const end = Math.max(root.scrollHeight, bottom);
    if (held) this.host.style.removeProperty('display');
    this.reach.set({
      left: Math.max(0, box.left + view.scrollX),
      right: Math.max(0, root.clientWidth - box.right),
      bottom: end - bottom,
    });
  }

  /** Follows its band past the window's top: `covered` there, the scene at rest a little further. */
  private watch(destroyRef: DestroyRef): void {
    const view = this.document.defaultView;
    if (!view || typeof view.IntersectionObserver !== 'function') return;
    const edge = this.edge().nativeElement;
    const past = (margin: number, say: (past: boolean) => void) => {
      const seen = new view.IntersectionObserver(
        (entries) => {
          const last = entries.at(-1)!;
          say(!last.isIntersecting && last.boundingClientRect.width > 0 && last.boundingClientRect.bottom < view.innerHeight / 2);
        },
        { rootMargin: `${margin}px 0px 0px 0px` },
      );
      seen.observe(edge);
      destroyRef.onDestroy(() => seen.disconnect());
    };
    let covering = false;
    past(0, (now) => {
      if (now === covering) return;
      covering = now;
      this.covers.set(now);
      this.covered.emit(now);
    });
    const cover = this.cover();
    past(LENZI_PAGE_FROST_REST, (now) => {
      if (now) this.presence.cover.set(cover);
      else this.uncover(cover);
    });
    destroyRef.onDestroy(() => this.uncover(cover));
  }

  private uncover(cover: LenziPageCover): void {
    if (this.presence.cover() === cover) this.presence.cover.set(null);
  }

  /**
   * What the scene behind gives its pictures to while the frost covers the window: blurred here once each, the live blur
   * off. No step is seen (lenzi, 2026-12-22: no jerk at the change): the scene stays whole until its blurred picture is
   * all there; only then it is drawn with less, under its last whole picture, which leaves softly. Without that, its
   * clear glass was gone from the live blur in one frame (up to 30 levels of 255).
   */
  private cover(): LenziPageCover {
    const mirror = new LenziMirrorBlur();
    const rest = this.rest().nativeElement;
    const last = this.last().nativeElement;
    // where a canvas does not blur (Safari) the blur stays live, with nothing to hide a change under: the px alone are less
    const start: LenziBackgroundDetail = lenziCanvasBlurs() ? 'whole' : 'half';
    const detail = signal<LenziBackgroundDetail>(start);
    const fades = new Map<HTMLElement, Animation>();
    /** The scene was asked for less, and has not given such a picture yet. */
    let waiting = false;

    const stop = (canvas: HTMLElement) => {
      const fade = fades.get(canvas);
      fades.delete(canvas);
      fade?.cancel();
    };
    /** How much of a canvas is seen now. */
    const seen = (canvas: HTMLElement) => (fades.has(canvas) ? Number(getComputedStyle(canvas).opacity) : 1);
    const turn = (canvas: HTMLElement, from: number, to: 0 | 1, done: () => void) => {
      stop(canvas);
      if (typeof canvas.animate !== 'function') return done();
      const own = canvas.animate([{ opacity: from }, { opacity: to }], { duration: LENZI_PAGE_FROST_FADE, easing: 'ease-out', fill: 'forwards' });
      fades.set(canvas, own);
      own.onfinish = () => {
        if (fades.get(canvas) !== own) return;
        done();
        // unless what is done began another
        if (fades.get(canvas) === own) stop(canvas);
      };
    };
    const drop = () => {
      last.hidden = true;
      stop(last);
    };
    /** The two pictures as they are seen now, in `rest` alone; gives back how much of it is over the live blur. */
    const settle = (): number => {
      const under = this.host.hasAttribute('data-resting') ? seen(rest) : 0;
      if (last.hidden) return under;
      const over = seen(last);
      const all = over + (1 - over) * under;
      if (all > 0) copy(last, rest, over / all);
      drop();
      return all;
    };
    /** The picture seen now stays, over the ones to come, until it is let go; gives back how much of it is seen. */
    const hold = (): number => {
      const shown = settle();
      last.width = rest.width;
      last.height = rest.height;
      copy(rest, last, 1);
      last.hidden = false;
      return shown;
    };

    return {
      detail: detail.asReadonly(),
      paint: (picture, width, height, drawn) => {
        if (!lenziCanvasBlurs()) return;
        const now = this.host.getAttribute('data-resting');
        // back before its picture had left: that one goes on leaving, over the new ones
        if (now === 'out') turn(last, hold(), 0, drop);
        if (!mirror.draw(rest, picture, width, height, this.blur())) return;
        if (waiting && drawn === 'least') {
          waiting = false;
          turn(last, 1, 0, drop);
        }
        if (now === 'in' || now === 'whole') return;
        this.host.setAttribute('data-resting', 'in');
        turn(rest, 0, 1, () => {
          this.host.setAttribute('data-resting', 'whole');
          hold();
          waiting = true;
          detail.set('least');
        });
      },
      clear: () => {
        waiting = false;
        detail.set(start);
        if (!this.host.hasAttribute('data-resting')) return;
        const shown = settle();
        this.host.setAttribute('data-resting', 'out');
        turn(rest, shown, 0, () => this.host.removeAttribute('data-resting'));
      },
    };
  }
}

/** `from` over `to`, as large as it, this much of it. */
function copy(from: HTMLCanvasElement, to: HTMLCanvasElement, share: number): void {
  const context = to.getContext('2d', { alpha: false });
  if (!context || !from.width || !from.height) return;
  context.save();
  context.filter = 'none';
  context.globalAlpha = share;
  context.drawImage(from, 0, 0, to.width, to.height);
  context.restore();
}

function elementOf(of: HTMLElement | ElementRef<HTMLElement> | null): HTMLElement | null {
  return of instanceof ElementRef ? of.nativeElement : of;
}
