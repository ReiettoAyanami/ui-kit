import { Component, afterNextRender, computed, inject } from '@angular/core';
import { LenziCardEdge, LenziCardFade, LenziCardSmall, LenziCoverFit, LenziMediaCard, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { SpowkOpen } from '../../shared/spowk-open/spowk-open';
import { Card, MY_PLAYLISTS, RECENTLY_PLAYED, byLine, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { SPOWK_BEST_FADE, SPOWK_CHOSEN } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SPOWK_FROST_LAYERS, SpowkMosaic, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface SmallProposal {
  key: LenziCardSmall;
  name: string;
  note: string;
}

export const SMALLS: readonly SmallProposal[] = [
  {
    key: 'beside',
    name: 'Now · The title beside Play',
    note: 'As it is, to compare: on a phone the strip’s squares are 105 px wide and the title has about 30 px beside Play ("Tre", "Dai"); the mosaic’s 165 px cells give it about 90.',
    // the cells' sizes are measured on /spowk-app at 390 px
  },
  {
    key: 'corner',
    name: 'A · Play in the corner',
    note: 'On a small low card Play gets smaller (28 px) and moves to the top right, over the sharp cover; the title has the whole width of the foot (about 80 px in a 105 px square, 140 in a 165 px cell) and the dots stay on the frost’s edge.',
  },
  {
    key: 'stacked',
    name: 'B · The title on its own line',
    note: 'On a small low card the title takes a line of its own across the card; Play’s row is under it, the dots fading as they go under Play, as at the foot of the big cards (edge E). Play a little smaller (32 px). The frost a little taller.',
  },
  {
    key: 'cramped',
    name: 'C · Its own line only where it is cramped',
    note: 'B only in the strip’s squares (under 120 px wide, where the title had about 30 px); the mosaic’s 165 px cells keep the title beside Play, as now, with its 90 px.',
  },
];

/** The phone's cells at their own sizes (measured on /spowk-app at 390 px), so a computer shows them as a phone does. */
interface PhoneCell {
  width: number;
  height: number;
  title: string;
  where: string;
}

const PHONE_CELLS: readonly PhoneCell[] = [
  { width: 105, height: 112, title: 'Treno', where: 'strip' },
  { width: 105, height: 112, title: 'Songs for the rain that never stops', where: 'strip' },
  { width: 165, height: 150, title: 'Under the Lens', where: 'mosaic B' },
  { width: 220, height: 112, title: 'Sunday coffee', where: 'strip, wide' },
];

/**
 * Spowk's small titles (2026-12-17: at 390 px, in the small squares, the sliding title had 40 to 60 px beside Play and
 * showed a bit of a word at a time; the layout lenzi chose stays): the phone's small cells at their own sizes and the
 * strip of Playlists and albums, once as it is and once per proposal (the kit card's `small`). Everything else as chosen
 * on the whole home: edge E, low cards L, its fade, the covers round their detail.
 */
@Component({
  selector: 'app-spowk-small-title-page',
  imports: [ChooseButton, LenziMediaCard, LenziPlayerBar, MockupComment, SpowkMosaic, SpowkOpen],
  templateUrl: './spowk-small-title-page.html',
  styleUrl: './spowk-small-title-page.css',
  providers: [SpowkPlayback],
})
export class SpowkSmallTitlePage {
  protected readonly pageKey = 'spowk-small-title';
  protected readonly proposals = SMALLS;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;
  protected readonly byLine = byLine;

  protected readonly strip: readonly SpowkMosaicSection[] = [
    { title: 'Playlists and albums', cards: [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)] },
  ];

  /** The phone's cells, each with its card. */
  protected readonly cells: readonly (PhoneCell & { card: Card })[] = PHONE_CELLS.map((cell) => ({
    ...cell,
    card: this.strip[0]!.cards.find((card) => card.title === cell.title)!,
  }));

  /** As on the whole home: lenzi's choices, the home's own when they cannot be read. */
  private readonly choices = inject(MockupChoices);
  protected readonly edge = computed(() => (this.choices.pages()['spowk-home']?.option as LenziCardEdge | undefined) || SPOWK_CHOSEN.edge);
  /** The cards' frost with one blur, B on /spowk-frost-cost (lenzi, 2026-12-20: "get the least costing one"). */
  protected readonly frostLayers = SPOWK_FROST_LAYERS;
  protected readonly fade = computed(() => (this.choices.pages()['spowk-fade']?.option as LenziCardFade | undefined) || SPOWK_BEST_FADE);
  protected readonly coverFit = computed(() => (this.choices.pages()['spowk-crop']?.option as LenziCoverFit | undefined) || SPOWK_CHOSEN.crop);
  protected readonly low = SPOWK_CHOSEN.low;

  constructor() {
    this.playback.queue.set(this.strip[0]!.cards);
    afterNextRender(() => this.playback.prepare());
  }
}
