import { Component, afterNextRender, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LenziCardEdge, LenziCardFade, LenziCardLow, LenziCoverFit, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { PROPOSALS as EDGES } from '../spowk-home-full-page/spowk-home-full-page';
import { LOWS } from '../spowk-low-page/spowk-low-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicLayout, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface CropProposal {
  key: LenziCoverFit;
  name: string;
  note: string;
  layout: SpowkMosaicLayout;
}

export const CROPS: readonly CropProposal[] = [
  {
    key: 'center',
    name: 'Now · Round the middle',
    note: 'As it is, to compare: a square cover in a cell twice as wide is cut round its middle, under half of it seen; a subject off the middle (Sunday coffee’s flower, City walks’ lighthouse) is cut.',
    layout: 'strip',
  },
  {
    key: 'focus',
    name: 'R · Round its detail',
    note: 'The same cut, moved to where the picture is busiest (read from the picture once it loads, as a crop tool does): the subject stays in. Spotify gives no focal point, so it is guessed; a picture from a place that may not be read keeps its middle.',
    layout: 'strip',
  },
  {
    key: 'whole',
    name: 'S · Whole, over a blur of itself',
    note: 'Nothing cut: the whole square cover in the cell’s middle, a blurred, larger copy of itself filling the rest, as Spotify does with a square video in a wide frame. The cover smaller in the wide cells.',
    layout: 'strip',
  },
];

/**
 * Spowk's covers in cells (lenzi, 2026-12-15: "le foto si tagliano male"): the strip of Playlists and albums (the
 * baseline), once per way for a cover to fill a cell not square (the kit card's `coverFit`). The cards' edge, low and
 * fade are the ones chosen.
 */
@Component({
  selector: 'app-spowk-crop-page',
  imports: [ChooseButton, LenziPlayerBar, MatButtonModule, MockupComment, RouterLink, RouterLinkActive, SpowkMosaic],
  templateUrl: './spowk-crop-page.html',
  styleUrl: './spowk-crop-page.css',
  providers: [SpowkPlayback],
})
export class SpowkCropPage {
  protected readonly pageKey = 'spowk-crop';
  protected readonly proposals = CROPS;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;

  protected readonly strip: readonly SpowkMosaicSection[] = [
    { title: 'Playlists and albums', cards: [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)] },
  ];

  private readonly choices = inject(MockupChoices);
  protected readonly low = computed<LenziCardLow>(() => LOWS.find((low) => low.key === this.choices.pages()['spowk-low']?.option)?.low ?? 'frost');
  protected readonly fade = computed<LenziCardFade>(() => (this.choices.pages()['spowk-fade']?.option as LenziCardFade | undefined) || 'short');
  protected readonly edge = computed(() => (this.choices.pages()['spowk-home']?.option as LenziCardEdge | undefined) || EDGES[0]!.key);

  constructor() {
    this.playback.queue.set(this.strip[0]!.cards);
    afterNextRender(() => this.playback.prepare());
  }
}
