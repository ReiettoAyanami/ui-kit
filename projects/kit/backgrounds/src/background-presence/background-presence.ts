import { Injectable, Signal, computed, inject, signal } from '@angular/core';

/**
 * How much of a background is drawn: `whole`; `half` its px each way, everything in it; `least`: half its px, without what
 * a blur over the whole window almost hides (its clear glass blobs).
 */
export type LenziBackgroundDetail = 'whole' | 'half' | 'least';

/**
 * What covers the whole window over the page's background, blurring it (`LenziPageFrost`): the background gives it each
 * of its pictures, and is drawn with less detail, as often, from when the cover says that the change is not seen.
 */
export interface LenziPageCover {
  /** How much of the background it needs now. */
  readonly detail: Signal<LenziBackgroundDetail>;
  /**
   * A picture of the background just drawn, in this `detail`, over `width` by `height` CSS px (readable only during the
   * call).
   */
  paint(picture: HTMLCanvasElement, width: number, height: number, detail: LenziBackgroundDetail): void;
  /** The background is as it was again, its whole picture drawn: called in the same step. */
  clear(): void;
}

/**
 * Whether the page has a background behind it (lenzi, 2026-11-19: the kit knows it by itself, the app wires nothing).
 * The kit's backgrounds behind the whole page say so themselves while they are there: the glowing ones (blobs, a
 * flock, a scene) and a plain one with a picture (a photo, a gradient); one behind a box does not count. The page's
 * glass pane (`lenziGlassPage`) and its lit surfaces (`lenziOverBackground()`) read it. An app never calls `add`.
 */
@Injectable({
  providedIn: 'root',
})
export class LenziBackgroundPresence {
  private readonly count = signal(0);

  /** Some background is behind the whole page. */
  readonly present = computed(() => this.count() > 0);

  /** What covers the whole window over the background, while it does (`LenziPageFrost` says it); null: nothing. */
  readonly cover = signal<LenziPageCover | null>(null);

  /** A background behind the whole page is there: gives back how to say it is gone (once). */
  add(): () => void {
    this.count.update((count) => count + 1);
    let gone = false;
    return () => {
      if (gone) return;
      gone = true;
      this.count.update((count) => count - 1);
    };
  }
}

/**
 * Whether the page is over a background, for its surfaces (an injection context): lit over one, solid without
 * (RULES.md, "Over a background, every card and element of the page is lit"), `[lenziLit]="lit()"`.
 */
export function lenziOverBackground(): Signal<boolean> {
  return inject(LenziBackgroundPresence).present;
}
