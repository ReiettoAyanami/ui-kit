import { Component, afterNextRender, computed, inject } from '@angular/core';
import { LenziAlbumPalette, LenziCardEdge, LenziCardFade, LenziCardSmall, LenziCoverFit, LenziPlayerBar, LenziStripArrows } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { SpowkOpen } from '../../shared/spowk-open/spowk-open';
import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { SPOWK_BEST_FADE, SPOWK_CHOSEN } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface ArrowsProposal {
  key: LenziStripArrows;
  name: string;
  note: string;
}

export const ARROWS: readonly ArrowsProposal[] = [
  {
    key: 'over',
    name: 'Now · Over the row',
    note: 'As it is, to compare: a round ">" over the row’s middle, 8 px in from its right edge ("<" at its left once it moved on), 44 px. Sometimes over a cut card, by its Play.',
  },
  {
    key: 'title',
    name: 'A · Beside the section’s title',
    note: 'Both arrows side by side above the row, at the right of "Playlists and albums", 32 px, the one with nothing past it dimmed (as Spotify’s and the App Store’s). Nothing over the cards ever.',
  },
  {
    key: 'edge',
    name: 'B · On the row’s edges',
    note: 'Where they are now, at the row’s middle, but half outside it, on its edge, a little smaller (36 px): over a cut card by 18 px at most, never by its Play.',
  },
  {
    key: 'hover',
    name: 'C · Only when you point at it',
    note: 'Over the row as now, but shown only while the pointer is on the row (or a key moved into it); on a phone none: the thumb scrolls. The cards are free until you go for the arrows.',
  },
];

/**
 * Spowk's strip arrows (2026-12-19: over the row they sometimes covered a cut card by its Play; the layout lenzi chose
 * stays): the strip of Playlists and albums once per place of its arrows (the kit strip's `arrows`), as wide as the
 * home's column beside Recently played. Play a card: the arrows take its colours, as on the home.
 */
@Component({
  selector: 'app-spowk-arrows-page',
  imports: [ChooseButton, LenziAlbumPalette, LenziPlayerBar, MockupComment, SpowkMosaic, SpowkOpen],
  templateUrl: './spowk-arrows-page.html',
  styleUrl: './spowk-arrows-page.css',
  providers: [SpowkPlayback],
})
export class SpowkArrowsPage {
  protected readonly pageKey = 'spowk-arrows';
  protected readonly proposals = ARROWS;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;

  protected readonly strip: readonly SpowkMosaicSection[] = [
    { title: 'Playlists and albums', cards: [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)] },
  ];

  /** As on the whole home: lenzi's choices, the home's own when they cannot be read. */
  private readonly choices = inject(MockupChoices);
  protected readonly edge = computed(() => (this.choices.pages()['spowk-home']?.option as LenziCardEdge | undefined) || SPOWK_CHOSEN.edge);
  protected readonly fade = computed(() => (this.choices.pages()['spowk-fade']?.option as LenziCardFade | undefined) || SPOWK_BEST_FADE);
  protected readonly coverFit = computed(() => (this.choices.pages()['spowk-crop']?.option as LenziCoverFit | undefined) || SPOWK_CHOSEN.crop);
  protected readonly small = computed(() => (this.choices.pages()['spowk-small-title']?.option as LenziCardSmall | undefined) || 'beside');
  protected readonly low = SPOWK_CHOSEN.low;

  constructor() {
    this.playback.queue.set(this.strip[0]!.cards);
    afterNextRender(() => this.playback.prepare());
  }
}
