import { Component, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziMarquee } from '@lenzi/ui-kit';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';

/** When a title too long slides. */
export type MarqueeWhen = 'always' | 'hover' | 'playing';

interface MarqueeProposal {
  key: MarqueeWhen;
  name: string;
  note: string;
}

export const PROPOSALS: readonly MarqueeProposal[] = [
  {
    key: 'always',
    name: 'A · Always',
    note: 'Every title too long slides all the time, each at its own pace, resting at both ends. The home moves a lot.',
  },
  {
    key: 'hover',
    name: 'B · While pointed at',
    note: 'Still, faded on the right, until its card is pointed at or focused; then it slides, and glides back when you leave. A phone has no pointer: there it would never move.',
  },
  {
    key: 'playing',
    name: 'C · While it plays',
    note: 'Only the card that plays slides its title; the others stay still, faded on the right. Press Play on one.',
  },
];

interface MarqueeCard {
  title: string;
  by: string;
  cover: string;
  /** Its width, px: the same titles in narrow and wide cards. */
  width: number;
}

/** Short and long titles, with tails (g, y, p, j) over their line under. */
export const CARDS: readonly MarqueeCard[] = [
  { title: 'Songs for the long drive home', by: 'Playlist by Spowk', cover: 'demo/covers/p40.jpg', width: 150 },
  { title: 'Discover Weekly', by: 'Made for you', cover: 'demo/covers/p43.jpg', width: 190 },
  { title: 'Gypsy jazz on a rainy morning', by: 'Django Reinhardt and others', cover: 'demo/covers/p47.jpg', width: 240 },
  { title: 'Daily Mix 3', by: 'Happy pop, jangly guitars', cover: 'demo/covers/p52.jpg', width: 300 },
];

/**
 * When a card's title too long slides (lenzi, 2026-12-15, Spowk's cards: "metti testo scorrevole su una sola linea con
 * fade ambo i lati se il titolo é troppo lungo"): the kit's `LenziMarquee` in cards of four widths, short and long
 * titles, once per proposal (always, while pointed at, while it plays); each its "Choose this" and notes. The cards are
 * stand-ins (a cover, a dark foot), not the kit's media card: only the title is tried here.
 */
@Component({
  selector: 'app-marquee-page',
  imports: [ChooseButton, LenziMarquee, MatIconModule, MockupComment],
  templateUrl: './marquee-page.html',
  styleUrl: './marquee-page.css',
})
export class MarqueePage {
  protected readonly pageKey = 'marquee';
  protected readonly proposals = PROPOSALS;
  protected readonly cards = CARDS;

  /** The card pointed at or focused, and the one that plays: "<proposal>/<index>". */
  protected readonly hovered = signal<string | null>(null);
  protected readonly playing = signal<string | null>(null);

  protected running(when: MarqueeWhen, card: string): boolean {
    if (when === 'hover') return this.hovered() === card;
    if (when === 'playing') return this.playing() === card;
    return true;
  }

  protected toggle(card: string): void {
    this.playing.update((now) => (now === card ? null : card));
  }

  protected leave(card: string): void {
    if (this.hovered() === card) this.hovered.set(null);
  }
}
