import { NgTemplateOutlet } from '@angular/common';
import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, inject, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziCardEdge, LenziCardFade, LenziCardLow, LenziCardTitleMotion, LenziCoverFit, LenziMediaCard, lenziSeedOf } from '@lenzi/ui-kit/media';

import { Card, byLine } from '../../spowk-home-full-page/spowk-gateway-data';
import { SpowkPlayback } from '../../spowk-home-full-page/spowk-playback';

/**
 * The three mosaics of Spowk's home: A an editorial pattern, B the big one is what plays, C covers on the table; and A
 * small, going on sideways (`strip`: lenzi, 2026-12-15, "come sezione più piccola che ti scrollando di lato continua per
 * un po'"), its pattern again every 8 cards; and that strip with no low cell (`strip-tall`, 7 cards a page, every cell
 * taller than wide: lenzi, 2026-12-15, the low cards "mostrano troppo poco l'immagine").
 */
export type SpowkMosaicLayout = 'bento' | 'playing' | 'collage' | 'strip' | 'strip-tall';

export interface SpowkMosaicSection {
  title: string;
  cards: readonly Card[];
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
  imports: [LenziMediaCard, MatIconModule, NgTemplateOutlet],
  templateUrl: './spowk-mosaic.html',
  styleUrl: './spowk-mosaic.css',
  host: { '[attr.data-mosaic]': 'layout()' },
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
  /**
   * The strip's pages: as chosen (`peek`, 790 px, wider than a narrow column: the rest cut at its edge, there by
   * scrolling), or A's same pattern as wide as the strip (`fit`, a proposal on the catalog's Spowk strip edge page).
   */
  readonly stripFit = input<'peek' | 'fit'>('peek');

  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;
  protected readonly byLine = byLine;

  /** B: the big card of each section, by its title: the last one played there. */
  protected readonly big = signal<Record<string, string>>({});
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * The strip: an arrow where there is more of it, instead of its scroll bar (lenzi, 2026-12-15: "metti una > al posto
   * dello scroll se è sotto un certo x"): ">" while it is short of its end, "<" once it has moved on; by section.
   */
  protected readonly ends = signal<Record<string, { before: boolean; after: boolean }>>({});

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const strips = () => Array.from(this.host.querySelectorAll<HTMLElement>('.strip'));
      const all = () => strips().forEach((strip) => this.measure(strip));
      all();
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(all) : null;
      strips().forEach((strip) => observer?.observe(strip));
      destroyRef.onDestroy(() => observer?.disconnect());
    });
  }

  /** Where a strip is: anything before it, anything after it (its section's title on it). */
  protected measure(strip: EventTarget | null): void {
    if (!(strip instanceof HTMLElement)) return;
    const end = strip.scrollWidth - strip.clientWidth;
    const ends = { before: strip.scrollLeft > 1, after: strip.scrollLeft < end - 1 };
    const key = strip.dataset['section'] ?? '';
    const was = this.ends()[key];
    if (was?.before !== ends.before || was?.after !== ends.after) this.ends.update((all) => ({ ...all, [key]: ends }));
  }

  /** On or back along a strip by about a page (most of what shows). */
  protected scroll(button: HTMLElement, direction: -1 | 1): void {
    const strip = button.parentElement?.querySelector<HTMLElement>('.strip');
    if (!strip) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.scrollBy({ left: direction * strip.clientWidth * 0.85, behavior: still ? 'auto' : 'smooth' });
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
    if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(grow);
    else grow();
  }
}
