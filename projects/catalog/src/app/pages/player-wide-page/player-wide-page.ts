import { Component, afterNextRender, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { LenziPlayerBar, LenziPlayerWide } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { MY_PLAYLISTS } from '../spowk-home-full-page/spowk-gateway-data';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';

export interface PlayerWideProposal {
  key: LenziPlayerWide;
  name: string;
  note: string;
}

export const PLAYER_WIDES: readonly PlayerWideProposal[] = [
  {
    key: 'grow',
    name: 'A · The wave grows',
    note: 'H as chosen, only as wide as the page’s content: the title at the start, the controls in the middle, the end’s buttons at the end, the wave and its times as long as the whole bar. The simplest; the default until one is chosen.',
  },
  {
    key: 'gathered',
    name: 'B · The wave under the controls',
    note: 'The title and the end’s buttons out at the sides as in A, but the wave, 960 px at most, under the controls only: where the song is stays where the eye already is, play and its wave one block in the middle. Beside it, space under the title and the buttons.',
  },
  {
    key: 'held',
    name: 'C · Held in the middle',
    note: 'The glass as wide as the page’s content, what it holds as the bar of 1280 px in the middle of it: the title, the controls, the buttons and the wave as close together as on a laptop, the glass on either side empty. Below 1300 px of bar the same as A.',
  },
];

/**
 * The player bar on a wide screen (lenzi, 2026-12-20: "la prima pagina é ancora tutta impiccata nel centro"): the bar is
 * now as wide as the page's content, no more 880 px in the middle; what it does with the room on 1920 to 2560 px, H's
 * two lines kept, its Play in the collection's colours: the kit bar's `wide`, once per proposal, each with its "Choose
 * this" and notes. A until lenzi chooses. The page as wide as the home's content (its side clamp(24px, 3vw, 48px)).
 */
@Component({
  selector: 'app-player-wide-page',
  imports: [ChooseButton, LenziPlayerBar, MatButtonModule, MockupComment, RouterLink],
  templateUrl: './player-wide-page.html',
  styleUrl: './player-wide-page.css',
  providers: [SpowkPlayback],
})
export class PlayerWidePage {
  protected readonly pageKey = 'player-wide';
  protected readonly proposals = PLAYER_WIDES;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;

  constructor() {
    this.playback.queue.set(MY_PLAYLISTS);
    // a song loaded, so each bar shows its title, its cover and its colours
    this.playback.current.set(MY_PLAYLISTS[0]!.id);
    afterNextRender(() => this.playback.prepare());
  }
}
