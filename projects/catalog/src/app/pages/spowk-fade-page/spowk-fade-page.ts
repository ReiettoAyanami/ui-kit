import { Component, afterNextRender, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LenziCardEdge, LenziCardFade, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { PROPOSALS as EDGES } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicLayout, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface FadeProposal {
  key: LenziCardFade;
  name: string;
  note: string;
  layout: SpowkMosaicLayout;
}

export const FADES: readonly FadeProposal[] = [
  {
    key: 'short',
    name: 'Now · The home’s mask',
    note: 'As it is, to compare: clear, then whole from the band’s last third; the blur comes in all at once, so you see a line. (P, progressive, and Q, softer mask, are off this page: still a wall over 40 px; they stay in the kit.)',
    layout: 'strip',
  },
  {
    key: 'half',
    name: 'R · Half the way',
    note: 'As high as now, the words where they are. The blur grows from nothing at the frost’s top and is whole at half its height, six blurs each twice the last, overlapping, on an S curve; the tint and the grain on the same curve. Blur about a third less than now (38 px instead of 56), tint and grain a quarter lighter, so the cover shows through; the words on a soft shadow. The small squares the same round Play.',
    layout: 'strip',
  },
  {
    key: 'two-thirds',
    name: 'S · Two thirds, medium',
    note: 'As R, but the blur reaches whole only at two thirds of the frost’s height: a longer, gentler way in, the cover clearer above the title. Medium: 38 px, tint and grain a quarter lighter.',
    layout: 'strip',
  },
  {
    key: 'two-thirds-light',
    name: 'S· · Two thirds, light',
    note: 'S a little lighter, to compare with the medium beside it: 32 px, tint and grain a third lighter. The cover’s shapes show a little more; the words on the same soft shadow.',
    layout: 'strip',
  },
  {
    key: 'late-tint',
    name: 'T · Tint later',
    note: 'S’s blur (two thirds, medium), but the tint and the grain start only a quarter of the way down and are whole near the foot: the top of the frost only blurred, the darkening under the words alone.',
    layout: 'strip',
  },
]

/**
 * Spowk's card fade (lenzi, 2026-12-15: "per quelli grandi tieni dal basso ma aumenta la sfumatura un pochino. é troppo
 * netta così", and the small squares "un radiale dal che parte dal play"; then "il blur deve sì arrivare alla stessa
 * altezza, ma il blur deve essere meno netto": as high, softer; then "i blur sono ancora dei muri" and "abbassa i blur
 * per permetter che si veda l'immagine", "non esagerato troppo": a much longer way in, a lighter blur): the strip of Playlists and albums (the
 * baseline), as it is and once per softer fade (the kit card's `fade`); its small squares round from Play in all. The
 * cards' edge and low are the ones chosen.
 */
@Component({
  selector: 'app-spowk-fade-page',
  imports: [ChooseButton, LenziPlayerBar, MatButtonModule, MockupComment, RouterLink, RouterLinkActive, SpowkMosaic],
  templateUrl: './spowk-fade-page.html',
  styleUrl: './spowk-fade-page.css',
  providers: [SpowkPlayback],
})
export class SpowkFadePage {
  protected readonly pageKey = 'spowk-fade';
  protected readonly proposals = FADES;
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
