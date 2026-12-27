import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, contentChildren, effect, inject, input, numberAttribute, signal, viewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { LenziMediaStripItem } from './media-strip-item';

/**
 * Where its arrows are (proposals on the catalog's Spowk arrows page, until lenzi chooses; 2026-12-19: over the row
 * they sometimes covered a cut card by its Play): `over`, over the row's middle, 8 px in from its edges, as before;
 * `title`, both side by side above the row, at the right of the section's title; `edge`, on the row's edges, half
 * outside it; `hover`, over the row as before, only while it is pointed at or has the focus (never on a touch screen,
 * where the thumb scrolls).
 */
export type LenziStripArrows = 'over' | 'title' | 'edge' | 'hover';

/**
 * From what width of the window a strip may become a grid (`gridFrom`), px (lenzi, 2026-12-19: "non é che se
 * l'interfaccia deve girare anche su mobile poi su web dev'essere una striscia orizzontale"): below it phones and
 * tablets held upright, where a thumb scrolls sideways; from it a computer's window, or a tablet held sideways.
 */
export const LENZI_MEDIA_STRIP_GRID_FROM = 1024;

/**
 * The room a strip keeps round what it holds, px: a card lifted while pointed at (3 px), its shadow (`LenziMediaCard`,
 * 8 px at most) and its focus ring are never cut by the strip (lenzi, 2026-12-22). Less than the gap between cards (10
 * px at least), so no sliver of the one before shows at a stop.
 */
export const LENZI_MEDIA_STRIP_ROOM = 8;

/** A thing of the strip, from the strip's own start (px). */
interface Span {
  start: number;
  end: number;
}

/**
 * Where an arrow takes a strip (pure, so it is tested without a browser): on, the first thing cut at the right edge to
 * the left edge; back, the nearest thing cut or hidden at the left edge whole again, at a thing's start. Never past
 * the strip's ends.
 */
export function lenziStripStep(spans: readonly Span[], left: number, width: number, max: number, direction: -1 | 1): number {
  const starts = spans.map((span) => span.start).sort((a, b) => a - b);
  if (direction > 0) {
    const cut = spans.filter((span) => span.end > left + width + 1 && span.start > left + 1);
    const target = cut.length ? Math.min(...cut.map((span) => span.start)) : max;
    return Math.min(max, target);
  }
  const hidden = spans.filter((span) => span.start < left - 1);
  if (!hidden.length) return 0;
  const nearest = Math.max(...hidden.map((span) => span.end));
  const target = starts.find((start) => start >= nearest - width - 1) ?? 0;
  return Math.max(0, Math.min(target, left));
}

/**
 * A media home's row that goes on sideways (lenzi, 2026-12-15, Spowk: "come sezione più piccola che ti scrollando di
 * lato continua per un po'", "metti una > al posto dello scroll"): what it holds in one row that scrolls, no scroll
 * bar, a round ">" while there is more after and "<" once it moved on, in the colours of the interface (lenzi,
 * 2026-12-19: "anche le > devono cambiare colore con ui": the playing album's palette, the theme's cyan without one).
 * It stops at the start of each `lenziMediaStripItem`, and its arrows step to the first one cut at an edge: every one
 * can be seen whole. Its last child can always come to its start (no sliver of the one before at its end).
 */
@Component({
  selector: 'lenzi-media-strip',
  imports: [MatIconModule],
  templateUrl: './media-strip.html',
  styleUrl: './media-strip.css',
  host: { '[attr.data-arrows]': 'arrows()', '[attr.data-grid]': "gridded() ? '' : null" },
})
export class LenziMediaStrip {
  /** What it is, for a screen reader ("Playlists and albums"). */
  readonly label = input.required<string>();
  /** Space after its last child, px, at least (more where the last child is narrower than the strip). */
  readonly end = input(16, { transform: numberAttribute });
  /** Where its arrows are; `over` until lenzi chooses. */
  readonly arrows = input<LenziStripArrows>('over');
  /**
   * From what width of the window (px) it is no strip but a grid that goes down: its children in rows, no scroll, no
   * arrows (`LENZI_MEDIA_STRIP_GRID_FROM` for a media home; proposals on the catalog's Spowk desktop page). 0: always a
   * strip.
   */
  readonly gridFrom = input(0, { transform: numberAttribute });
  /** A grid now (the window as wide as `gridFrom` or wider): what holds it may give it other children then. */
  readonly gridded = signal(false);

  private readonly items = contentChildren(LenziMediaStripItem, { descendants: true });
  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');

  /** Anything before what shows, anything after it. */
  protected readonly before = signal(false);
  protected readonly after = signal(false);
  protected readonly room = LENZI_MEDIA_STRIP_ROOM;
  /** The space after its last child, px (its room apart). */
  protected readonly padding = signal(16);
  /** Its view is there to be measured. */
  private ready = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const view = inject(DOCUMENT).defaultView;
    effect((onCleanup) => {
      const from = this.gridFrom();
      const query = from > 0 ? view?.matchMedia?.(`(min-width: ${from}px)`) : undefined;
      const set = () => {
        this.gridded.set(!!query?.matches);
        if (this.ready) this.measure();
      };
      set();
      query?.addEventListener?.('change', set);
      onCleanup(() => query?.removeEventListener?.('change', set));
    });
    afterNextRender(() => {
      this.ready = true;
      const strip = this.strip().nativeElement;
      this.measure();
      // Where it is, from a passive listener outside the template: a template's (scroll) ran the whole app's change
      // detection at every scroll event (lag, lenzi 2026-12-19: "lagga tutto"; with the CPU slowed four times, 72 ms of
      // scroll handlers in 3 s of scrolling the strip); here only a signal that changes (an arrow shown or hidden) does.
      const onScroll = () => this.measure();
      strip.addEventListener('scroll', onScroll, { passive: true });
      destroyRef.onDestroy(() => strip.removeEventListener('scroll', onScroll));
      if (typeof ResizeObserver !== 'function') return;
      const observer = new ResizeObserver(() => this.measure());
      observer.observe(strip);
      if (strip.lastElementChild) observer.observe(strip.lastElementChild);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** Where it is: anything before, anything after; the space its last child needs to come to its start. */
  protected measure(): void {
    if (this.gridded()) {
      this.before.set(false);
      this.after.set(false);
      return;
    }
    const strip = this.strip().nativeElement;
    const last = strip.lastElementChild as HTMLElement | null;
    const width = strip.clientWidth - 2 * this.room;
    const padding = Math.max(this.end(), Math.ceil(width - (last?.offsetWidth || width)));
    // the end as it will be with the new space after the last child (scrollWidth still has the old one)
    const max = strip.scrollWidth - this.padding() + padding - strip.clientWidth;
    this.padding.set(padding);
    this.before.set(strip.scrollLeft > 1);
    this.after.set(strip.scrollLeft < max - 1);
  }

  /** On or back to the next thing cut at an edge. */
  step(direction: -1 | 1): void {
    const strip = this.strip().nativeElement;
    // from the strip's own edge, inside its room
    const origin = strip.getBoundingClientRect().left + this.room - strip.scrollLeft;
    const spans = this.items().map(({ element }) => {
      const box = element.getBoundingClientRect();
      return { start: box.left - origin, end: box.right - origin };
    });
    const left = lenziStripStep(spans, strip.scrollLeft, strip.clientWidth - 2 * this.room, strip.scrollWidth - strip.clientWidth, direction);
    const still = strip.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    strip.scrollTo({ left, behavior: still ? 'auto' : 'smooth' });
  }
}
