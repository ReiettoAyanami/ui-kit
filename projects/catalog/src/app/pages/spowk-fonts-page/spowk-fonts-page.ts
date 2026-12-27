import { Component, afterNextRender, computed, inject } from '@angular/core';
import { LenziCardEdge, LenziCardFade, LenziCoverFit, LenziMediaCard, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { SpowkOpen } from '../../shared/spowk-open/spowk-open';
import { MY_PLAYLISTS, RECENTLY_PLAYED, byLine, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { PROPOSALS as EDGES, SPOWK_BEST_FADE, SPOWK_CHOSEN } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SPOWK_FROST_LAYERS, SpowkMosaic, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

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
    note: 'The title fonts as they are today, to compare: Syne (wide and quirky, 800) for the sections and the cards; on edge E the cards’ titles in Bricolage Grotesque, taller. (G Fraunces, H Space Grotesk and I Inter, seen on 2026-12-15, are off this page.)',
    face: "'Syne', 'Bricolage Grotesque', system-ui, sans-serif",
  },
  // a new proposal (lenzi, 2026-12-19: "fatemi una proposta nuova per i font"): four faces not seen yet, each its own idea
  {
    key: 'big-shoulders',
    name: 'J · Big Shoulders Display, tall and narrow',
    note: 'A condensed poster face, 800, cut for big signs (Chicago’s): tall and narrow, so long titles (Under the Lens, Coding at night) fit on their one line in the small cells and slide less. Loud without being wide.',
    face: "'Big Shoulders Display', 'Bricolage Grotesque', system-ui, sans-serif",
    tall: "'Big Shoulders Display', 'Bricolage Grotesque', system-ui, sans-serif",
  },
  {
    key: 'unbounded',
    name: 'K · Unbounded, wide and round',
    note: 'A wide geometric face, 800, its curves round and soft, much used on music posters and festival lineups: the opposite of J, a few words take the whole card. Long titles slide more.',
    face: "'Unbounded', 'Syne', system-ui, sans-serif",
    tall: "'Unbounded', 'Syne', system-ui, sans-serif",
  },
  {
    key: 'figtree',
    name: 'L · Figtree, a streaming app’s',
    note: 'A clean geometric sans, 800, friendly and quiet, close to what music apps set their titles in: next to the covers it says nothing of its own, and it reads at every size, the small squares too.',
    face: "'Figtree', system-ui, sans-serif",
    tall: "'Figtree', system-ui, sans-serif",
  },
  {
    key: 'bodoni-moda',
    name: 'M · Bodoni Moda, a record sleeve',
    note: 'A didone, 800: thick and hairline strokes, as on a fashion magazine’s cover or a jazz record’s sleeve. Elegant and sharp where G (Fraunces) was soft and warm; its hairlines want the frost under them.',
    face: "'Bodoni Moda', Georgia, serif",
    tall: "'Bodoni Moda', Georgia, serif",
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
  imports: [ChooseButton, LenziMediaCard, LenziPlayerBar, MockupComment, SpowkMosaic, SpowkOpen],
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

  /** The row of all the faces: a long title and a short one. */
  protected readonly samples = ['al-lens', 'pl-gym'].map((id) => this.strip[0]!.cards.find((card) => card.id === id)!);
  protected readonly byLine = byLine;

  private readonly choices = inject(MockupChoices);
  /** As on the whole home: lenzi's choices, the home's own when they cannot be read. */
  protected readonly low = SPOWK_CHOSEN.low;
  protected readonly frostLayers = SPOWK_FROST_LAYERS;
  protected readonly fade = computed(() => (this.choices.pages()['spowk-fade']?.option as LenziCardFade | undefined) || SPOWK_BEST_FADE);
  protected readonly coverFit = computed(() => (this.choices.pages()['spowk-crop']?.option as LenziCoverFit | undefined) || SPOWK_CHOSEN.crop);
  protected readonly edge = computed(() => (this.choices.pages()['spowk-home']?.option as LenziCardEdge | undefined) || EDGES[0]!.key);

  constructor() {
    this.playback.queue.set(this.strip[0]!.cards);
    afterNextRender(() => this.playback.prepare());
  }
}
