import { Component, computed, input } from '@angular/core';
import { LenziAlbumPalette, LenziCoverArt, LenziMediaStrip, LenziMediaStripItem, LenziStripArrows } from '@lenzi/ui-kit/media';

import { Values } from '../../registry';

/** Twelve covers of the catalog's demo, a page of a media home's strip. */
const COVERS = Array.from({ length: 12 }, (_, i) => ({ id: `strip-${i}`, name: `Album ${i + 1}`, cover: `demo/covers/p${40 + i}.jpg` }));

/**
 * A strip of covers as wide as the demo: its arrows in the theme's cyan, or in the colours of an album that plays (its
 * palette on what holds the strip, as a media home's window); a tile's width from the parameters.
 */
@Component({
  selector: 'app-media-strip-demo',
  imports: [LenziAlbumPalette, LenziCoverArt, LenziMediaStrip, LenziMediaStripItem],
  templateUrl: './media-strip-demo.html',
  styleUrl: './media-strip-demo.css',
})
export class MediaStripDemo {
  readonly values = input<Values>({});
  protected readonly covers = COVERS;
  protected readonly tile = computed(() => Number(this.values()['tile'] ?? 180));
  protected readonly arrows = computed(() => (this.values()['arrows'] as LenziStripArrows | undefined) ?? 'over');
  /** The album whose colours the page has: none (the theme's cyan), or the first cover's. */
  protected readonly playing = computed(() => (this.values()['colours'] === 'album' ? COVERS[2]!.cover : null));
}
