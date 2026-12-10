import { Component, booleanAttribute, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { LenziTrack, lenziPlayTime } from '../media';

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
}
