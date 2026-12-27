import { Component, afterNextRender, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { LenziFrostLook, LenziFrostLookKey } from '@lenzi/ui-kit/backgrounds';
import { LenziCardEdge, LenziCardFade, LenziMediaCard, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { SPOWK_BEST_FADE, SPOWK_CHOSEN } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

export interface FrostCostProposal {
  key: string;
  name: string;
  note: string;
  /** How many blurs its cards' frost has (the kit card's `frostLayers`), and while a card does not play (`restLayers`). */
  layers: number;
  rest: number | null;
  /** B's lighter looks, with no double picture (the kit's `lenziFrostLook`), set round its strip and its edges. */
  look?: LenziFrostLookKey;
}

/**
 * The numbers in the notes: Chrome on this PC (RTX 5060 Ti), a production build of the catalog, the page with that
 * proposal alone (`?only=`), its strip three times, one card playing, the page scrolled down 2200 px and back, the strip
 * 900 px and back; the CPU slowed 4 times, as a phone, at 1280 and 390 px. fps, frames dropped and how busy the GPU
 * was, median of three (worker-1, 2026-12-19).
 */
export const FROST_COSTS: readonly FrostCostProposal[] = [
  {
    key: 'now',
    name: 'Now · Six blurs',
    note: 'As it was until B was chosen, to compare: six blurs, each twice the last, each on its own share of the way in, so the blur grows with no line. Each blur is a layer the GPU draws again on every frame of a scroll. Page scroll at 1280 px: 48 fps, 42 % of frames dropped, GPU 53 %; the strip 30 fps, GPU 54 %. At 390 px: 37 fps, 31 % dropped, GPU 67 %; the strip 39 fps, GPU 50 %.',
    layers: 6,
    rest: null,
  },
  {
    key: 'three',
    name: 'A · Three blurs',
    note: 'The same curve, the same lightest and whole blur, in three steps instead of six (each about six times the last). Close up (the edge beside), half way in a little more of the cover’s fine lines shows; at a card’s size it reads the same (3 % of the edge’s pixels differ from now). Half the layers. Page scroll at 1280 px: 61 fps, 24 % of frames dropped, GPU 55 %; the strip 48 fps, GPU 47 %. At 390 px: 39 fps, 14 % dropped, GPU 66 %; the strip 42 fps, GPU 48 %.',
    layers: 3,
    rest: null,
  },
  {
    key: 'one',
    name: 'B · One blur on its whole mask',
    note: 'One blur, the whole one, fading in on the same curve as the six: instead of a blur that grows, the whole blur fainter, so the cover’s fine lines stay visible further down, as through misted glass (the edge beside; 18 % of its pixels differ from now); tint, grain, words as now. The cheapest. Page scroll at 1280 px: 67 fps, 20 % of frames dropped, GPU 49 %; the strip 58 fps, GPU 37 %. At 390 px: 42 fps, 5 % dropped, GPU 61 %; the strip 56 fps, GPU 38 %.',
    layers: 1,
    rest: null,
  },
  {
    key: 'playing',
    name: 'C · Six only on the one that plays',
    note: 'The card that plays has the six blurs as now; the others B’s one blur (the edge beside is a card not playing). Press Play on a card: its frost turns as now as its colours come in. Page scroll at 1280 px: 68 fps, 19 % of frames dropped, GPU 50 %; the strip 52 fps, GPU 48 %. At 390 px: 47 fps, 8 % dropped, GPU 67 %; the strip 53 fps, GPU 42 %.',
    layers: 6,
    rest: 1,
  },
  {
    key: 'one-soft',
    name: 'B1 · One soft blur',
    note: 'One lighter blur, 16 px instead of 38, whole where the title starts; blur, tint and grain on one curve from the frost’s top edge, the same start, the same softness, the same end; the tint a hair darker (4 points). A light blur laid half over the sharp cover shows no second picture: behind the title nothing is sharp, the cover’s colours and shapes still seen (the edges beside: Discover Weekly’s ropes, Blue Hours’ plate, Liked Songs’ glasses, all sharp in B). As cheap as B, one layer. Measured beside B and Now on this page (2026-12-20, worker-2), the PC busy with other work: the GPU per frame and the compositor held steady, the fps varied a lot (here the best of three). GPU per frame scrolling at 1280 px 4.5 ms (B 4.8, Now 6.2), compositor 24 % (B 24, Now 35). Page scroll at 1280 px: 71 fps; the strip 24 fps. At 390 px: 32 fps; the strip 50 fps.',
    layers: 1,
    rest: null,
    look: 'soft',
  },
  {
    key: 'one-early',
    name: 'B2 · One blur, whole before the title',
    note: 'The whole 38 px blur alone, as B, but whole 8 px before the title starts instead of two thirds of the way down; blur, tint and grain on one curve, ending together; the tint a hair darker (4 points), and a little more under the title (10 %), coming in only where the blur is already whole. Behind the title a soft blur of the cover’s colours, nothing sharp; its edge the shortest of the three (it comes in over the 32 px above the title). As cheap as B, one layer and one tint more. Measured beside B and Now on this page (2026-12-20, worker-2), the PC busy with other work: the GPU per frame and the compositor held steady, the fps varied a lot (here the best of three). GPU per frame scrolling at 1280 px 5.0 ms (B 4.8, Now 6.2), compositor 24 %. Page scroll at 1280 px: 53 fps; the strip 30 fps. At 390 px: 32 fps; the strip 43 fps.',
    layers: 1,
    rest: null,
    look: 'early',
  },
  {
    key: 'two',
    name: 'B3 · Two blurs',
    note: 'Two blurs, 6 and 24 px, the second taking over where the first is whole, as the six do; whole 8 px into the title; blur, tint and grain on one curve, ending together; the tint a hair darker (4 points). The closest to Now close up, the blur growing, nothing sharp behind the title; one layer more than B. Measured beside B and Now on this page (2026-12-20, worker-2), the PC busy with other work: the GPU per frame and the compositor held steady, the fps varied a lot (here the best of three). GPU per frame scrolling at 1280 px 5.1 ms (B 4.8, Now 6.2), the strip 6.0 ms (B 4.9, Now 8.1); compositor 27 %. Page scroll at 1280 px: 54 fps; the strip 15 fps. At 390 px: 28 fps; the strip 45 fps.',
    layers: 2,
    rest: null,
    look: 'two',
  },
];

/** B, one blur: lenzi, 2026-12-20, "get the least costing one" (its GPU the lowest of the four in every measure). */
export const CHOSEN_FROST = 'one';

/**
 * Spowk's frost, lighter to draw (lenzi, 2026-12-19: "lagga tutto"; worker-1's measures: each card's frost is six blurs,
 * six layers the GPU draws again at every frame of a scroll): Playlists and albums, as chosen, once as now and once per
 * lighter frost (the kit card's `frostLayers`, `restLayers`), each with its edge close up three times; "Choose this" and
 * notes with the numbers. B chosen (lenzi, 2026-12-20: "get the least costing one"): `SPOWK_FROST_LAYERS`, the default
 * of every Spowk page; the others stay to compare. `?only=<key>` shows one proposal alone, its strip three times:
 * the page its numbers were measured on.
 */
@Component({
  selector: 'app-spowk-frost-cost-page',
  imports: [ChooseButton, LenziFrostLook, LenziMediaCard, LenziPlayerBar, MatButtonModule, MockupComment, RouterLink, RouterLinkActive, SpowkMosaic],
  templateUrl: './spowk-frost-cost-page.html',
  styleUrl: './spowk-frost-cost-page.css',
  providers: [SpowkPlayback],
})
export class SpowkFrostCostPage {
  protected readonly pageKey = 'spowk-frost-cost';
  /** lenzi's choice (2026-12-20), marked even before the choices' server reads it. */
  protected readonly chosenKey = CHOSEN_FROST;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;
  protected readonly chosen = SPOWK_CHOSEN;

  private readonly only = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('only'))), { initialValue: null });
  protected readonly proposals = computed(() => FROST_COSTS.filter((proposal) => !this.only() || proposal.key === this.only()));

  private readonly section: SpowkMosaicSection = { title: 'Playlists and albums', cards: [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)] };
  /** The strip, three times when one proposal is shown alone (a page tall enough to scroll, as the home). */
  protected readonly strip = computed<readonly SpowkMosaicSection[]>(() =>
    this.only() ? [1, 2, 3].map((n) => ({ ...this.section, title: n === 1 ? this.section.title : `${this.section.title} ${n}` })) : [this.section],
  );
  /**
   * The cards its edge is shown close up on: the three where B's double showed most (lenzi's app, 2026-12-20): Discover
   * Weekly's ropes, Blue Hours' number plate, Liked Songs' desk, each a cover with fine lines where the frost comes in.
   */
  protected readonly lenses = [
    { title: 'Discover Weekly', by: 'Playlist', id: 'pl-weekly', cover: 'demo/covers/p50.jpg' },
    { title: 'Blue Hours', by: 'Album', id: 'al-blue-hours', cover: 'demo/covers/p45.jpg' },
    { title: 'Liked Songs', by: 'Playlist', id: 'pl-liked', cover: 'demo/covers/p60.jpg' },
  ] as const;

  private readonly choices = inject(MockupChoices);
  protected readonly edge = computed(() => (this.choices.pages()['spowk-home']?.option as LenziCardEdge | undefined) || SPOWK_CHOSEN.edge);
  protected readonly fade = computed(() => (this.choices.pages()['spowk-fade']?.option as LenziCardFade | undefined) || SPOWK_BEST_FADE);

  constructor() {
    this.playback.queue.set(this.section.cards);
    afterNextRender(() => this.playback.prepare());
  }
}
