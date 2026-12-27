import { NgTemplateOutlet } from '@angular/common';
import { ApplicationRef, Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChildren } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';
import {
  LENZI_MEDIA_STRIP_GRID_FROM,
  LENZI_PALETTE_READER,
  LenziAlbumPalette,
  LenziCoverArt,
  LenziMediaCard,
  LenziMediaStrip,
  LenziMediaStripItem,
  LenziPalette,
  LenziRevealShape,
  LenziTrackList,
  lenziCoverFailed,
  lenziPaletteStyle,
  lenziRevealFrom,
} from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { Card, FOLLOWED_ARTISTS, MY_PLAYLISTS, RECENTLY_PLAYED, byLine, mostPlayed, playedArtists, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { SPOWK_CHOSEN, typePaletteOf } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SPOWK_BEST_REVEAL } from '../spowk-reveal-page/spowk-reveals';
import { DESKTOPS, SpowkDesktopKey } from './spowk-desktops';

/** Mosaic A's cells, 8 a block (their places in the CSS). */
const AREAS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
/** C: a card's least width and the gap, px (the CSS's): how many fit in a row. */
const ROW_CARD = 200;
const GAP = 12;

/** What a proposal's stage shows: the palette on it, and whose. */
interface StageColour {
  id: string | null;
  palette: LenziPalette | null;
}

/**
 * Spowk's "Playlists and albums" on a computer (lenzi, 2026-12-19: "non é che se l'interfaccia deve girare anche su
 * mobile poi su web dev'essere una striscia orizzontale"): a stage for each proposal, Recently played as on the whole
 * home (the hero, the artists) and the section with the home's cards. Below 1024 px of window every one is the strip;
 * from it, the kit's strip becomes a grid (`gridFrom`) and the proposal lays its cards. Play colours the stage from that
 * Play, in the oil stain chosen (or the best one until then).
 */
@Component({
  selector: 'app-spowk-desktop-page',
  imports: [
    ChooseButton,
    LenziAlbumPalette,
    LenziCoverArt,
    LenziMediaCard,
    LenziMediaStrip,
    LenziMediaStripItem,
    LenziTrackList,
    MatButtonModule,
    MatIconModule,
    MockupComment,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
  ],
  templateUrl: './spowk-desktop-page.html',
  styleUrl: './spowk-desktop-page.css',
  providers: [SpowkPlayback],
})
export class SpowkDesktopPage {
  protected readonly pageKey = 'spowk-desktop';
  protected readonly proposals = DESKTOPS;
  protected readonly gridFrom = LENZI_MEDIA_STRIP_GRID_FROM;
  protected readonly areas = AREAS;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;
  protected readonly byLine = byLine;
  protected readonly edge = SPOWK_CHOSEN.edge;
  protected readonly crop = SPOWK_CHOSEN.crop;

  protected readonly most = mostPlayed(RECENTLY_PLAYED)!;
  protected readonly recentCount = RECENTLY_PLAYED.length;
  protected readonly artists = playedArtists(RECENTLY_PLAYED, FOLLOWED_ARTISTS).slice(0, 5);
  /** The section's cards, as on the whole home: the playlists, then the albums. */
  protected readonly cards: readonly Card[] = [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)];

  /** How many each grid shows: A blocks of 8, B cards (rows of 3), C rows. */
  protected readonly shown = signal<Record<'down' | 'beside' | 'row', number>>({ down: 1, beside: 6, row: 2 });
  /** C: cards in a row now, from its width. */
  protected readonly rowColumns = signal(5);

  protected readonly colours = signal<Readonly<Record<string, StageColour>>>({});
  private readonly choices = inject(MockupChoices);
  private readonly reader = inject(LENZI_PALETTE_READER);
  private readonly appRef = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT);
  private readonly strips = viewChildren('strip', { read: ElementRef });
  private pressed: { button: Element; at: number } | null = null;

  constructor() {
    this.playback.queue.set(this.cards);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.playback.prepare();
      const row = this.strips()
        .map((strip) => strip.nativeElement as HTMLElement)
        .find((strip) => strip.closest('[data-desktop]')?.getAttribute('data-desktop') === 'row');
      const view = this.document.defaultView;
      if (!row || !view?.ResizeObserver) return;
      const observer = new view.ResizeObserver(() => this.rowColumns.set(Math.max(1, Math.floor((row.clientWidth + GAP) / (ROW_CARD + GAP)))));
      observer.observe(row);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** The strip on a phone: mosaic A small, 8 a page. */
  protected pages(): readonly (readonly Card[])[] {
    return this.blocks(this.cards.length);
  }

  /** A: the blocks shown, 8 cards each. */
  protected blocks(count: number): readonly (readonly Card[])[] {
    const pages: Card[][] = [];
    this.cards.slice(0, count).forEach((card, i) => (pages[Math.floor(i / 8)] ??= []).push(card));
    return pages;
  }

  /** The cards a grid shows now. */
  protected visible(key: SpowkDesktopKey): number {
    const shown = this.shown();
    if (key === 'down') return Math.min(this.cards.length, shown.down * 8);
    if (key === 'beside') return Math.min(this.cards.length, shown.beside);
    if (key === 'row') return Math.min(this.cards.length, shown.row * this.rowColumns());
    return this.cards.length;
  }

  protected more(key: SpowkDesktopKey): void {
    if (key === 'strip') return;
    const step = { down: 1, beside: 3, row: 2 }[key];
    this.shown.update((shown) => ({ ...shown, [key]: shown[key] + step }));
  }

  /** The stain the page has: lenzi's choice on /spowk-reveal, the best one until then. */
  protected shape(): LenziRevealShape {
    return (this.choices.pages()['spowk-reveal']?.option as LenziRevealShape | undefined) || SPOWK_BEST_REVEAL;
  }

  /** The stage's style: the playing album's accent and its tint on the background, as the whole home. */
  protected styleOf(key: SpowkDesktopKey): Record<string, string> {
    const palette = this.colours()[key]?.palette;
    if (!palette) return {};
    return {
      ...lenziPaletteStyle(palette),
      '--mat-sys-primary': palette.primary,
      '--mat-sys-on-primary': palette.onPrimary,
      'background-color': `color-mix(in srgb, ${palette.tint} 55%, var(--mat-sys-surface-container-lowest))`,
    };
  }

  protected pressAt(event: PointerEvent): void {
    const button = (event.target as Element | null)?.closest?.('button');
    if (button) this.pressed = { button, at: event.timeStamp };
  }

  /** Play on a card (or the hero): it plays, and a new album colours the stage from that Play. */
  protected async play(key: SpowkDesktopKey, card: Card, stage: HTMLElement): Promise<void> {
    this.playback.play(card);
    if (this.colours()[key]?.id === card.id) return;
    const from = this.origin(stage);
    const read = await (card.cover ? this.reader(card.cover, this.document) : Promise.resolve(typePaletteOf(card.id)));
    const palette = read ?? (card.cover && lenziCoverFailed(card.cover) ? typePaletteOf(card.id) : null);
    await lenziRevealFrom(
      stage,
      from,
      () => {
        this.colours.update((all) => ({ ...all, [key]: { id: card.id, palette } }));
        this.appRef.tick();
      },
      this.document,
      { shape: this.shape() },
    );
  }

  private origin(stage: HTMLElement): Element | null {
    const now = this.document.defaultView?.performance.now() ?? 0;
    if (this.pressed && stage.contains(this.pressed.button) && now - this.pressed.at < 2000) return this.pressed.button;
    const focused = this.document.activeElement;
    return focused && stage.contains(focused) ? focused : null;
  }
}
