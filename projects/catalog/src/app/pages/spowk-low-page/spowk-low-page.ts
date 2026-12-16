import { Component, afterNextRender, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LenziCardEdge, LenziCardLow, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { PROPOSALS as EDGES } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicLayout, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface LowProposal {
  key: string;
  name: string;
  note: string;
  layout: SpowkMosaicLayout;
  low: LenziCardLow;
}

export const LOWS: readonly LowProposal[] = [
  {
    key: 'now',
    name: 'Now · The frost as on a tall card',
    note: 'As it is: on a low card the frost, the title, the dots and Play take most of it (your picture of City walks).',
    layout: 'strip',
    low: 'frost',
  },
  {
    key: 'side',
    name: 'J · The words beside the cover',
    note: 'A low card turns its foot into a column: the frost on its left, a little more than half, coming in from its right as the home’s does from its top; the title, the line, the dots and Play in it; the cover sharp beside, whole in height.',
    layout: 'strip',
    low: 'side',
  },
  {
    key: 'float',
    name: 'K · The words over the cover',
    note: 'A low card has no frost: the title and the line lie over the sharp cover with a soft shade under them, the dots and Play at the foot. All the cover shows, only darkened at the bottom.',
    layout: 'strip',
    low: 'float',
  },
  {
    key: 'slim',
    name: 'L · One line',
    note: 'A low card keeps the frost but on one line: the title beside Play, the dots on the frost’s edge above it (as F), no "Playlist, lenzi". The frost about half as tall.',
    layout: 'strip',
    low: 'slim',
  },
  {
    key: 'no-low',
    name: 'M · No low cells',
    note: 'The cards stay as they are; the strip changes: 7 a page, a big square and six cells taller than wide, so no card is ever low. The strip is a little taller and goes on a little longer.',
    layout: 'strip-tall',
    low: 'frost',
  },
];

/**
 * Spowk's low cards (lenzi, 2026-12-15, a picture of City walks in the strip: "questi mostrano troppo poco l'immagine,
 * cambiali, fammi dei mockup per una soluzione"): the strip of Playlists and albums (the baseline of the page's
 * changes), once as it is and once per proposal: three ways for a low card to show its cover (the kit card's `low`), and
 * a strip with no low cell. The cards' edge is the one chosen on the whole home.
 */
@Component({
  selector: 'app-spowk-low-page',
  imports: [ChooseButton, LenziPlayerBar, MatButtonModule, MockupComment, RouterLink, RouterLinkActive, SpowkMosaic],
  templateUrl: './spowk-low-page.html',
  styleUrl: './spowk-low-page.css',
  providers: [SpowkPlayback],
})
export class SpowkLowPage {
  protected readonly pageKey = 'spowk-low';
  protected readonly proposals = LOWS;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;

  protected readonly strip: readonly SpowkMosaicSection[] = [
    { title: 'Playlists and albums', cards: [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)] },
  ];

  private readonly choices = inject(MockupChoices);
  protected readonly edge = computed(() => (this.choices.pages()['spowk-home']?.option as LenziCardEdge | undefined) || EDGES[0]!.key);

  constructor() {
    this.playback.queue.set(this.strip[0]!.cards);
    afterNextRender(() => this.playback.prepare());
  }
}
