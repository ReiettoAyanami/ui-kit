import { Component, afterNextRender, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicLayout, SpowkMosaicSection } from './spowk-mosaic/spowk-mosaic';

interface Proposal {
  key: SpowkMosaicLayout;
  name: string;
  note: string;
}

export const MOSAICS: readonly Proposal[] = [
  {
    key: 'bento',
    name: 'A · An editorial pattern',
    note: 'A fixed rhythm like a magazine page: one big square, tall and wide cards around it, a long strip at the foot. The same pattern for every section, so it is bold and still easy to read.',
  },
  {
    key: 'playing',
    name: 'B · The big one is what plays',
    note: 'The layout follows what you play: press Play on a card and it grows into the big one of its section, the others make room (animated). Until you play, the first is big.',
  },
  {
    key: 'collage',
    name: 'C · Covers thrown on the table',
    note: 'A collage: cards of a few sizes, each a little tilted (always the same tilt for the same item), overlapping slightly, like records spread on a table. Pointing at one straightens it and brings it forward.',
  },
];

/**
 * Spowk's home as a mosaic (lenzi, 2026-12-15: "Home a mosaico, 'un po' de fuori' ... card di misure diverse, ma ancora
 * leggibile", and "La parte bassa della Home un po' più interessante"): its lower part, Jump back in and Your
 * playlists, three ways. The kit's media card (`fill`, its cell's size; the title in the kit's title font), the real
 * test track (Play plays it, the wave moves), the Gateway's shapes; one player bar H, at the page's foot. Each mosaic is
 * `app-spowk-mosaic`, the same the whole home shows.
 */
@Component({
  selector: 'app-spowk-mosaic-page',
  imports: [ChooseButton, LenziPlayerBar, MatButtonModule, MockupComment, RouterLink, RouterLinkActive, SpowkMosaic],
  templateUrl: './spowk-mosaic-page.html',
  styleUrl: './spowk-mosaic-page.css',
  providers: [SpowkPlayback],
})
export class SpowkMosaicPage {
  protected readonly pageKey = 'spowk-mosaic';
  protected readonly mosaics = MOSAICS;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;

  protected readonly sections: readonly SpowkMosaicSection[] = [
    { title: 'Jump back in', cards: recentCards(RECENTLY_PLAYED).slice(0, 8) },
    { title: 'Your playlists', cards: MY_PLAYLISTS.slice(0, 8) },
  ];

  constructor() {
    this.playback.queue.set(this.sections.flatMap((section) => section.cards));
    afterNextRender(() => this.playback.prepare());
  }
}
