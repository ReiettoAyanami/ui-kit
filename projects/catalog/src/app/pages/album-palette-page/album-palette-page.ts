import { Component, computed, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziAlbumPalette, LenziCoverArt, LenziPalette, lenziPaletteTimings } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';

export interface DemoAlbum {
  id: string;
  name: string;
  by: string;
  cover: string;
}

/** Spowk's albums' covers (the catalog's demo covers), and one that does not load: the theme's cyan. */
export const ALBUMS: readonly DemoAlbum[] = [
  { id: 'al-violet', name: 'Violet', by: 'Lowk', cover: 'demo/covers/p40.jpg' },
  { id: 'al-lens', name: 'Under the Lens', by: 'The Blobs', cover: 'demo/covers/p41.jpg' },
  { id: 'al-saudade', name: 'Saudade', by: 'Nadia Vela', cover: 'demo/covers/p42.jpg' },
  { id: 'al-grain', name: 'Film Grain', by: 'Grain', cover: 'demo/covers/p43.jpg' },
  { id: 'al-tide', name: 'Low Tide', by: 'Mira Sol', cover: 'demo/covers/p45.jpg' },
  { id: 'al-halogen', name: 'Halogen', by: 'Lowk', cover: 'demo/covers/p46.jpg' },
  { id: 'al-fleet', name: 'Night Fleet', by: 'Squircle', cover: 'demo/covers/p57.jpg' },
  { id: 'pl-coding', name: 'Coding at night', by: 'lenzi', cover: 'demo/covers/p48.jpg' },
  { id: 'al-bezel', name: 'Bezel', by: 'Mira Sol', cover: 'demo/covers/missing.jpg' },
];

interface Proposal {
  key: 'filled' | 'ring' | 'tinted';
  name: string;
  note: string;
}

export const PROPOSALS: readonly Proposal[] = [
  {
    key: 'filled',
    name: 'A · Filled Play',
    note: 'Only the two Plays take the album: filled in its colour, the icon dark on it (4.5:1 or more). Everything else as today. The cheapest: one line on the card, one on the bar.',
  },
  {
    key: 'ring',
    name: 'B · Ringed Play',
    note: 'The Play stays dark glass, a ring and the icon in the album’s colour: quieter over a busy cover, the colour only as a line.',
  },
  {
    key: 'tinted',
    name: 'C · The whole bar',
    note: 'The Play filled, and the bar too: its surface tinted with the album, its progress in the album’s colour. What colouring the whole interface would look like, on the bar only.',
  },
];

/** The roles shown as swatches, their variable and their name. */
const ROLES: readonly { key: keyof LenziPalette; variable: string; name: string }[] = [
  { key: 'source', variable: '', name: 'Source' },
  { key: 'primary', variable: '--lenzi-album-primary', name: 'Primary' },
  { key: 'onPrimary', variable: '--lenzi-album-on-primary', name: 'On primary' },
  { key: 'container', variable: '--lenzi-album-container', name: 'Container' },
  { key: 'tint', variable: '--lenzi-album-tint', name: 'Tint' },
];

/**
 * The Play in the album's colour (lenzi, 2026-12-15, Spowk: "fai adattare il pulsante play ecc all'album. Hai presente
 * la cosa del pixel di generare delle palette automaticamente con l'immagine dello sfondo?"): each of Spowk's covers
 * with its palette (`LenziAlbumPalette`), measured; then three ways to use it on a card's Play and the bar's, each with
 * its "Choose this" and its notes. A tap on a card's Play puts it on the bar.
 */
@Component({
  selector: 'app-album-palette-page',
  imports: [ChooseButton, LenziAlbumPalette, LenziCoverArt, MatIconModule, MockupComment],
  templateUrl: './album-palette-page.html',
  styleUrl: './album-palette-page.css',
})
export class AlbumPalettePage {
  protected readonly pageKey = 'album-palette';
  protected readonly albums = ALBUMS;
  protected readonly proposals = PROPOSALS;
  protected readonly roles = ROLES;

  /** What plays on each proposal's bar, and whether it plays. */
  protected readonly current = signal<DemoAlbum>(ALBUMS[0]!);
  protected readonly playing = signal(false);

  protected readonly playIcon = computed(() => (this.playing() ? 'pause' : 'play_arrow'));

  protected play(album: DemoAlbum): void {
    if (this.current() === album) this.playing.update((on) => !on);
    else {
      this.current.set(album);
      this.playing.set(true);
    }
  }

  protected toggle(): void {
    this.playing.update((on) => !on);
  }

  /** How long the cover took to read, in ms, once it was read. */
  protected readOf(album: DemoAlbum, palette: LenziPalette | null): string {
    const ms = lenziPaletteTimings.get(album.cover);
    return ms === undefined ? (palette ? '…' : 'not read') : `${ms.toFixed(1)} ms`;
  }

  protected valueOf(palette: LenziPalette | null, key: keyof LenziPalette): string {
    const value = palette?.[key];
    return typeof value === 'string' ? value : 'theme';
  }

  protected correctedOf(palette: LenziPalette | null): string {
    if (!palette) return 'theme cyan';
    const words = palette.corrected.map((c) => (c === 'dark' ? 'lifted' : 'more colour'));
    return words.length ? words.join(', ') : 'none';
  }
}
