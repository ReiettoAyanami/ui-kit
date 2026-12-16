import { Component, afterNextRender, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LenziCardEdge, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { PROPOSALS as EDGES } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface FontProposal {
  key: string;
  name: string;
  note: string;
  /** The face for the kit's title token (`--lenzi-font-title`), as the kit would set it. */
  face: string;
  /** The face of the cards' titles on edge E (the kit's display token, `--lenzi-font-display`); none: as now. */
  tall?: string;
}

export const FONTS: readonly FontProposal[] = [
  {
    key: 'syne',
    name: 'Now · Syne',
    note: 'The title fonts as they are today, to compare: Syne (wide and quirky, 800) for the sections and the cards; on edge E the cards’ titles in Bricolage Grotesque, taller.',
    face: "'Syne', 'Bricolage Grotesque', system-ui, sans-serif",
  },
  {
    key: 'fraunces',
    name: 'G · Fraunces, a warm serif',
    note: 'A soft, slightly wonky serif, 800: a magazine’s cover lines, warm against the cold glass and the cyan. The strip reads like an editorial page.',
    face: "'Fraunces', Georgia, serif",
    tall: "'Fraunces', Georgia, serif",
  },
  {
    key: 'space-grotesk',
    name: 'H · Space Grotesk, technical',
    note: 'A geometric grotesk with a few odd letters, 700: narrower than Syne, so long titles fit the small cells; close to a player’s numbers and the dots.',
    face: "'Space Grotesk', system-ui, sans-serif",
    tall: "'Space Grotesk', system-ui, sans-serif",
  },
  {
    key: 'inter',
    name: 'I · Inter, heavy and plain',
    note: 'A plain neo-grotesk at 800, tight: no character of its own, the covers do the talking. The narrowest of the four, the most that fits.',
    face: "'Inter', system-ui, sans-serif",
    tall: "'Inter', system-ui, sans-serif",
  },
];

/**
 * Spowk's cards' title font (lenzi, 2026-12-15: "use another font (make proposals) Keep the as a basline for the
 * modifications of the page", with a picture of the strip of Playlists and albums): that strip, mosaic A going on
 * sideways with no panel behind it, once per face; each face set on the kit's title token (and on its display token, the
 * cards' titles' on edge E), as the kit would. The cards' edge is the one chosen on the whole home (its first proposal
 * until then).
 */
@Component({
  selector: 'app-spowk-fonts-page',
  imports: [ChooseButton, LenziPlayerBar, MatButtonModule, MockupComment, RouterLink, RouterLinkActive, SpowkMosaic],
  templateUrl: './spowk-fonts-page.html',
  styleUrl: './spowk-fonts-page.css',
  providers: [SpowkPlayback],
})
export class SpowkFontsPage {
  protected readonly pageKey = 'spowk-fonts';
  protected readonly fonts = FONTS;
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
