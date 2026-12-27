import { NgTemplateOutlet } from '@angular/common';
import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import {
  LenziCardEdge,
  LenziCardFade,
  LenziCardLow,
  LenziCardSmall,
  LenziCardTitleMotion,
  LenziCoverFit,
  LenziMediaCard,
  LenziMediaStrip,
  LenziMediaStripItem,
  LenziStripArrows,
  lenziSeedOf,
} from '@lenzi/ui-kit/media';

import { Card, byLine } from '../../spowk-home-full-page/spowk-gateway-data';
import { SpowkPlayback } from '../../spowk-home-full-page/spowk-playback';

/**
 * The three mosaics of Spowk's home: A an editorial pattern, B the big one is what plays, C covers on the table; and A
 * small, going on sideways (`strip`: lenzi, 2026-12-15, "come sezione più piccola che ti scrollando di lato continua per
 * un po'"), its pattern again every 8 cards; and that strip with no low cell (`strip-tall`, 7 cards a page, every cell
 * taller than wide: lenzi, 2026-12-15, the low cards "mostrano troppo poco l'immagine").
 */
/**
 * How many blurs Spowk's cards' frost has: one, B on /spowk-frost-cost (lenzi, 2026-12-20: "get the least costing one",
 * its GPU the lowest of the four at 1280 and 390 px); the kit card's `frostLayers`, none apart while a card does not play.
 */
export const SPOWK_FROST_LAYERS = 1;

export type SpowkMosaicLayout = 'bento' | 'playing' | 'collage' | 'strip' | 'strip-tall';

export interface SpowkMosaicSection {
  title: string;
  cards: readonly Card[];
}

/**
 * B's cells keep the size they have on a laptop at every width (lenzi, 2026-12-20: "Troppo grandi le schede"): about
 * 262 px wide (the gap 12), 200 tall; a wider mosaic has more columns, never larger cards. 4 columns at the least (a
 * laptop, 768 px, a phone's 2 are its CSS's).
 */
export const SPOWK_CELL_WIDTH = 262;
export const SPOWK_CELL_GAP = 12;
export const SPOWK_MIN_COLUMNS = 4;
/** Its rows: 3 (4 or 5 columns), 2 from 6 columns on, so a section is never taller than on a laptop. */
export function spowkPlayingRows(columns: number): number {
  return columns >= 6 ? 2 : 3;
}
/** The cards made wide when a section has too few to fill its rows otherwise: after the one of before (6th), spread. */
const WIDE_ORDER = [5, 2, 7, 3, 6, 4, 1, 8, 9, 10, 11];

export interface SpowkPlayingCell<T> {
  card: T;
  big: boolean;
  wide: boolean;
}

/**
 * Whether cells placed as the browser places them (`grid-auto-flow: dense`: each, in order, in the first place from the
 * top left where it fits) fill that many columns and rows exactly: no hole, no row more.
 */
function fills(cells: readonly SpowkPlayingCell<unknown>[], columns: number, rows: number): boolean {
  const taken = Array.from({ length: rows }, () => new Array<boolean>(columns).fill(false));
  for (const cell of cells) {
    const [w, h] = cell.big ? [2, 2] : cell.wide ? [2, 1] : [1, 1];
    let placed = false;
    for (let r = 0; r + h <= rows && !placed; r++) {
      for (let c = 0; c + w <= columns && !placed; c++) {
        let free = true;
        for (let y = r; y < r + h && free; y++) for (let x = c; x < c + w && free; x++) free = !taken[y]![x];
        if (!free) continue;
        for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) taken[y]![x] = true;
        placed = true;
      }
    }
    if (!placed) return false;
  }
  return taken.every((row) => row.every(Boolean));
}

/**
 * B's cells for a section on that many columns: the big one (2 by 2) first, one wide (2 by 1, the 6th), the rest small,
 * as many cards as fill its rows exactly (columns × rows − 4); a section with fewer (the catalog's 8) fills them with
 * more wide ones instead. Null when its cards cannot fill them with no hole.
 */
export function spowkPlayingCells<T>(cards: readonly T[], columns: number): SpowkPlayingCell<T>[] | null {
  const rows = spowkPlayingRows(columns);
  const total = columns * rows;
  const shown = cards.slice(0, total - 4);
  const wides = new Set(WIDE_ORDER.filter((i) => i < shown.length).slice(0, Math.max(1, total - 3 - shown.length)));
  const cells = shown.map((card, i) => ({ card, big: i === 0, wide: wides.has(i) }));
  return fills(cells, columns, rows) ? cells : null;
}

/**
 * How many columns a mosaic B as wide as that has, for sections of so many cards: the nearest to cells of 262 px (4 at
 * the least), else the nearest to it whose cells every section fills with no hole; 4 if none.
 */
export function spowkPlayingColumns(width: number, counts: readonly number[]): number {
  const ideal = Math.max(SPOWK_MIN_COLUMNS, Math.round((width + SPOWK_CELL_GAP) / (SPOWK_CELL_WIDTH + SPOWK_CELL_GAP)));
  const tries = [ideal, ideal - 1, ideal + 1, ideal - 2, ideal + 2].filter((columns) => columns >= SPOWK_MIN_COLUMNS);
  return tries.find((columns) => counts.every((n) => spowkPlayingCells(Array.from({ length: n }, (_, i) => i), columns))) ?? SPOWK_MIN_COLUMNS;
}

/** A's and C's patterns, 8 cards: the cells' names (their places are in the CSS, a computer's and a phone's). */
const BENTO_AREAS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

/**
 * The lower part of Spowk's home as a mosaic (lenzi, 2026-12-15: "Home a mosaico, 'un po' de fuori' ... card di misure
 * diverse, ma ancora leggibile"; for this home the table rule does not hold), one layout: the sections' titles in the
 * kit's title font and their cards (the kit's media card, `fill`). Used by the Mosaic page (the three side by side)
 * and by the whole home (the one picked). Plays through the page's `SpowkPlayback`.
 */
@Component({
  selector: 'app-spowk-mosaic',
  imports: [LenziMediaCard, LenziMediaStrip, LenziMediaStripItem, NgTemplateOutlet],
  templateUrl: './spowk-mosaic.html',
  styleUrl: './spowk-mosaic.css',
  host: { '[attr.data-mosaic]': 'layout()', '[style.--spowk-playing-columns]': "layout() === 'playing' ? columns() : null" },
})
export class SpowkMosaic {
  readonly layout = input.required<SpowkMosaicLayout>();
  readonly sections = input.required<readonly SpowkMosaicSection[]>();
  /** What the cards' frost edge does (the whole home's choice; the Mosaic page keeps A's line). */
  readonly edge = input<LenziCardEdge>('progress');
  /** What its low cards do (the kit card's `low`). */
  readonly low = input<LenziCardLow>('frost');
  /** How its cards' frost comes in from the bottom (the kit card's `fade`). */
  readonly fade = input<LenziCardFade>('short');
  /** How its cards' covers fill a cell not square (the kit card's `coverFit`). */
  readonly coverFit = input<LenziCoverFit>('center');
  /** When its cards' titles too long slide (the kit card's `titleMotion`; the Title marquee page's choice). */
  readonly titleMotion = input<LenziCardTitleMotion>('always');
  /** Where a small low card's title goes (the kit card's `small`; the Spowk small titles page's proposals). */
  readonly small = input<LenziCardSmall>('beside');
  /** Its cards' frost, how many blurs (the kit card's `frostLayers`, `restLayers`): as chosen, `SPOWK_FROST_LAYERS`, when not said. */
  readonly frostLayers = input(SPOWK_FROST_LAYERS);
  readonly restLayers = input<number | null>(null);
  /**
   * The strip's pages: as chosen (`peek`, 790 px, wider than a narrow column: the rest cut at its edge, there by
   * scrolling), or A's same pattern as wide as the strip (`fit`, a proposal on the catalog's Spowk strip edge page).
   */
  readonly stripFit = input<'peek' | 'fit'>('peek');
  /** Where the strip's arrows are (the kit strip's `arrows`; the Spowk arrows page's proposals, as now until chosen). */
  readonly arrows = input<LenziStripArrows>('over');

  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;
  protected readonly byLine = byLine;

  /** B: the big card of each section, by its title: the last one played there. */
  protected readonly big = signal<Record<string, string>>({});
  private readonly document = inject(DOCUMENT);
  /** B: how wide it is (measured, only for B), its columns from that. */
  private readonly width = signal(0);
  protected readonly columns = computed(() => spowkPlayingColumns(this.width(), this.sections().map((section) => section.cards.length)));

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const Observer = this.document.defaultView?.ResizeObserver;
      if (!Observer) return;
      const seen = new Observer(([entry]) => {
        const width = Math.round(entry!.contentRect.width);
        if (width !== this.width()) this.width.set(width);
      });
      seen.observe(host);
      destroyRef.onDestroy(() => seen.disconnect());
    });
  }

  protected bentoArea(index: number): string {
    return BENTO_AREAS[index] ?? 'auto';
  }

  /** The strip: the section's cards a page at a time (8, or 7 with no low cell), each page one pattern. */
  protected pagesOf(section: SpowkMosaicSection): readonly (readonly Card[])[] {
    const size = this.layout() === 'strip-tall' ? 7 : 8;
    const pages: Card[][] = [];
    section.cards.forEach((card, i) => (pages[Math.floor(i / size)] ??= []).push(card));
    return pages;
  }

  /** B: the section's cells on its columns, the big one first. */
  protected cellsOf(section: SpowkMosaicSection): SpowkPlayingCell<Card>[] {
    const cards = this.bigFirst(section);
    // a section too small for any of them: all its cards, the 6th wide, as before
    return spowkPlayingCells(cards, this.columns()) ?? cards.map((card, i) => ({ card, big: i === 0, wide: i === 5 }));
  }

  /** B: the section's cards, the big one first. */
  protected bigFirst(section: SpowkMosaicSection): readonly Card[] {
    const id = this.big()[section.title] ?? section.cards[0]?.id;
    const big = section.cards.find((card) => card.id === id);
    return big ? [big, ...section.cards.filter((card) => card !== big)] : section.cards;
  }

  /** C: the same small tilt and nudge for the same item, -3 to 3 degrees, -8 to 8 px: never over another's words. */
  protected tilt(card: Card): number {
    return (lenziSeedOf(card.id) % 7) - 3;
  }

  protected nudge(card: Card): number {
    return ((lenziSeedOf(card.id) >> 3) % 5) * 4 - 8;
  }

  /** Play on a card; in B it grows into its section's big one (animated where the browser can). */
  protected play(card: Card, section: SpowkMosaicSection): void {
    this.playback.play(card);
    if (this.layout() !== 'playing' || this.big()[section.title] === card.id) return;
    const grow = () => this.big.update((big) => ({ ...big, [section.title]: card.id }));
    const doc = this.document as Document & { startViewTransition?: (update: () => void) => unknown };
    // the page's own window (none in a server, no matchMedia in a test's jsdom: then it grows at once, no transition)
    const still = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    if (doc.startViewTransition && !still) doc.startViewTransition(grow);
    else grow();
  }
}
