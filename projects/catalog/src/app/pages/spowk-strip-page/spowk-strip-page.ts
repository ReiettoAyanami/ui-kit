import { Component, afterNextRender, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LenziCardEdge, LenziCardFade, LenziCardLow, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { PROPOSALS as EDGES } from '../spowk-home-full-page/spowk-home-full-page';
import { LOWS } from '../spowk-low-page/spowk-low-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicLayout, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface StripProposal {
  key: 'peek' | 'fit';
  name: string;
  note: string;
  layout: SpowkMosaicLayout;
}

export const STRIPS: readonly StripProposal[] = [
  {
    key: 'peek',
    name: 'Now · As you chose it',
    note: 'Mosaic A as it is: pages of 790 px, so in the home’s narrow column the rest of a page is cut at the strip’s edge and comes in by scrolling (“continua per un po’”).',
    layout: 'strip',
  },
  {
    key: 'fit',
    name: 'T · A, as wide as the column',
    note: 'The same mosaic A, the same pattern (the big one, the tall one, the wide ones), its page made as wide as the strip: no card cut at the edge, the arrows move a page. Its columns narrower in a narrow column.',
    layout: 'strip',
  },
];

/**
 * Spowk's strip edge (lenzi, 2026-12-15): the strip of Playlists and albums, mosaic A as chosen, its pages as they are
 * or as wide as the strip. Shown narrow, as beside Recently played. The cards' edge, low, fade are the ones chosen.
 */
@Component({
  selector: 'app-spowk-strip-page',
  imports: [ChooseButton, LenziPlayerBar, MatButtonModule, MockupComment, RouterLink, RouterLinkActive, SpowkMosaic],
  templateUrl: './spowk-strip-page.html',
  styleUrl: './spowk-strip-page.css',
  providers: [SpowkPlayback],
})
export class SpowkStripPage {
  protected readonly pageKey = 'spowk-strip';
  protected readonly proposals = STRIPS;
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
