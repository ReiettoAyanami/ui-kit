import { Directive, ElementRef, inject } from '@angular/core';

/**
 * One thing a `LenziMediaStrip` can stop at (a cell, a card): its start is a snap point, and the strip's arrows step to
 * the first one cut at an edge, so every one of them can be seen whole (lenzi, 2026-12-19, Spowk: "ancora bug sulle
 * foto", the cards at a strip's edge never shown whole).
 */
@Directive({
  selector: '[lenziMediaStripItem]',
  host: { '[style.scroll-snap-align]': '"start"' },
})
export class LenziMediaStripItem {
  /** Its element, measured by the strip. */
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}
