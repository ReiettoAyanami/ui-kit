import { Component, DOCUMENT, ElementRef, NgZone, booleanAttribute, effect, inject, input, output, viewChild } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { lenziSteps } from '@lenzi/ui-kit';

import { LenziTrack, lenziPlayTime } from '../media';

/** How many times a second the bars of the track that plays move. */
export const LENZI_TRACK_BARS_FPS = 30;
/** How long a bar takes from low to high, ms, in this many places on an ease (as the styles' own animation). */
const BAR_MS = 900;
const BAR_EASE = [
  0.001, 0.006, 0.017, 0.034, 0.056, 0.085, 0.12, 0.16, 0.207, 0.258, 0.314, 0.374, 0.436, 0.5, 0.564, 0.626, 0.686, 0.742, 0.793, 0.84, 0.88, 0.915,
  0.944, 0.966, 0.983, 0.994, 0.999,
];

/** How tall a bar of the moving sign is, 0.3 to 1, `ms` after it began: up and down again, each a third of a rise after the last. */
export function lenziTrackBar(index: number, ms: number): number {
  const at = ((ms + index * 300) / BAR_MS) % 2;
  const along = at > 1 ? 2 - at : at;
  return 0.3 + 0.7 * BAR_EASE[Math.min(BAR_EASE.length - 1, Math.floor(along * BAR_EASE.length + 1e-6))]!;
}

/**
 * The tracks of a playlist, an album, a search (lenzi, 2026-12-10, Spowk): a row each, its number, its title bold and who
 * made it under it, its album, its length at the right. A tap on a row plays it (from there on: the app plays the list
 * it is in); the one that plays is in the accent, a moving sign in place of its number. On a phone no album and no
 * header.
 */
@Component({
  selector: 'lenzi-track-list',
  imports: [MatIconModule],
  templateUrl: './track-list.html',
  styleUrl: './track-list.css',
  host: { '[class.with-album]': 'album()', '[class.with-covers]': 'covers()' },
})
export class LenziTrackList {
  readonly tracks = input.required<readonly LenziTrack[]>();
  /** The id of the track that plays, or is paused on; none: none of them. */
  readonly current = input<string | null>(null);
  readonly playing = input(false, { transform: booleanAttribute });
  /** Its album column (off for an album's own tracks). */
  readonly album = input(true, { transform: booleanAttribute });
  /** Each track's cover before its title (on for a playlist, off for an album). */
  readonly covers = input(false, { transform: booleanAttribute });
  /** Its name for a screen reader: what the tracks are of. */
  readonly label = input('Tracks');

  /** A track chosen: the track and where it is in the list. */
  readonly played = output<{ track: LenziTrack; index: number }>();

  protected readonly time = lenziPlayTime;

  /** The moving sign of the track that plays. */
  private readonly bars = viewChild<ElementRef<HTMLElement>>('bars');

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    const zone = inject(NgZone);
    // its bars move on the kit's clock, and only while they are seen: a style's animation, left to the browser, keeps it
    // working at every frame of the screen (2026-12-22: 200 a second for three bars)
    effect((onCleanup) => {
      const sign = this.bars()?.nativeElement;
      if (!sign || !view?.IntersectionObserver || view.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const bars = [...sign.children] as HTMLElement[];
      for (const bar of bars) bar.style.animation = 'none';
      const draw = (place: number) => bars.forEach((bar, i) => (bar.style.transform = `scaleY(${lenziTrackBar(i, (place * 1000) / LENZI_TRACK_BARS_FPS)})`));
      draw(0);
      let stop: (() => void) | null = null;
      const screen = new view.IntersectionObserver((entries) => {
        stop?.();
        stop = entries.at(-1)?.isIntersecting ? zone.runOutsideAngular(() => lenziSteps(view, Infinity, draw, undefined, LENZI_TRACK_BARS_FPS)) : null;
      });
      screen.observe(sign);
      onCleanup(() => {
        screen.disconnect();
        stop?.();
      });
    });
  }
}
