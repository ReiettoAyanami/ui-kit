import { Component, input } from '@angular/core';

/**
 * The top of a page of one thing that has a cover (lenzi, 2026-12-10, Spowk: a playlist, an album, an artist): the
 * cover large, and beside it what kind of thing it is, its name in the display font (the one name the page shows
 * large), its facts one a line, and its actions (`[lenziCoverActions]`: play, shuffle, save). An artist's picture is
 * round. On a phone the cover over the words, in the middle.
 */
@Component({
  selector: 'lenzi-cover-header',
  templateUrl: './cover-header.html',
  styleUrl: './cover-header.css',
  host: { '[class.round]': "shape() === 'round'" },
})
export class LenziCoverHeader {
  readonly title = input.required<string>();
  /** What kind of thing it is ("Playlist", "Album", "Artist"). */
  readonly kind = input<string | null>(null);
  /** Its facts, one a line (never two joined by "·"). */
  readonly lines = input<readonly string[]>([]);
  readonly cover = input<string | null>(null);
  /** The cover's shape: square (a playlist, an album), round (a person). */
  readonly shape = input<'square' | 'round'>('square');
}
