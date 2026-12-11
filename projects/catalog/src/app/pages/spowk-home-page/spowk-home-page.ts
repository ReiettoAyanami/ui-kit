import { Component, DOCUMENT, computed, effect, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { identityColor } from '@lenzi/ui-kit';
import { lenziCoverColor } from '@lenzi/ui-kit/media';

import { demoCover } from '../../demos/media-covers';
import { ChooseButton } from '../../shared/choose-button/choose-button';

/** What a home's card opens. */
export type TileKind = 'playlist' | 'album' | 'artist' | 'mix';

/** A card of Spowk's home, as the mockups show it. */
export interface Tile {
  title: string;
  /** Its facts, one line ("Playlist · lenzi", "Album · Lowk"). */
  line: string;
  kind: TileKind;
  /** The row of Spotify's home it comes from. */
  section: string;
  /** Its cover; null: Spotify gives none (a new playlist, an artist with no picture). */
  cover: string | null;
  /** A playlist's first tracks' covers, for a cover made of them. */
  tracks: string[];
  /** How much it matters in a mosaic, 1 to 3 (what was played last the most). */
  weight: 1 | 2 | 3;
}

/** A part of the home this page tries: the mosaic, the missing covers, the cards. */
export type HomePart = 'mosaic' | 'covers' | 'cards';

/** One proposal, its key (what the choice keeps), its name and what it tries. */
interface Proposal {
  key: string;
  name: string;
  note: string;
}

const tile = (title: string, line: string, kind: TileKind, section: string, weight: Tile['weight'], missing = false): Tile => ({
  title,
  line,
  kind,
  section,
  cover: missing ? null : demoCover(title),
  tracks: [`${title} a`, `${title} b`, `${title} c`, `${title} d`],
  weight,
});

/** Spowk's home as Spotify gives it, made up: its rows in its order, some of them without a cover. */
export const HOME: readonly Tile[] = [
  tile('Coding at night', 'Playlist · lenzi', 'playlist', 'Recently played', 3),
  tile('Violet', 'Album · Lowk', 'album', 'Recently played', 2),
  tile('Daily Mix 1', 'Lowk, The Blobs, Squircle', 'mix', 'Made for you', 3),
  tile('Nadia Vela', 'Artist', 'artist', 'Recently played', 1, true),
  tile('Under the Lens', 'Album · The Blobs', 'album', 'Jump back in', 2),
  tile('Treno', 'Playlist · lenzi', 'playlist', 'Your playlists', 1, true),
  tile('Discover Weekly', 'Your weekly mixtape', 'mix', 'Made for you', 2),
  tile('Mira Sol', 'Artist', 'artist', 'Artists you follow', 2),
  tile('Film Grain', 'Album · Grain', 'album', 'Jump back in', 1),
  tile('Release Radar', 'The latest from who you follow', 'mix', 'Made for you', 1),
  tile('Saudade', 'Album · Nadia Vela', 'album', 'Jump back in', 3),
  tile('Songs for the rain that never stops', 'Playlist · lenzi', 'playlist', 'Your playlists', 2, true),
  tile('Squircle', 'Artist', 'artist', 'Artists you follow', 1),
  tile('Daily Mix 2', 'Nadia Vela, Mira Sol, Violet Hours', 'mix', 'Made for you', 2),
  tile('Late Arrivals', 'Album · Lowk', 'album', 'Recently played', 1),
  tile('Gym', 'Playlist · lenzi', 'playlist', 'Your playlists', 1, true),
];

/** The rows, in the order Spotify's home has them. */
export const SECTIONS = ['Recently played', 'Made for you', 'Jump back in', 'Your playlists', 'Artists you follow'];

/** The cards whose cover is missing, to try what goes in its place. */
export const MISSING: readonly Tile[] = [
  tile('Treno', 'Playlist · lenzi', 'playlist', 'Your playlists', 2, true),
  tile('Nadia Vela', 'Artist', 'artist', 'Artists you follow', 2, true),
  tile('Songs for the rain that never stops', 'Playlist · lenzi', 'playlist', 'Your playlists', 3, true),
  tile('Gym', 'Playlist · lenzi', 'playlist', 'Your playlists', 1, true),
  tile('Bezel', 'Single · Glass Harbour', 'album', 'Jump back in', 2, true),
  tile('Daily Mix 4', 'Grain, Bezel, Night Fleet', 'mix', 'Made for you', 1, true),
];

const PROPOSALS: Record<HomePart, Proposal[]> = {
  mosaic: [
    { key: 'wall', name: 'A · One wall', note: 'Every card of the home in one mosaic, the rows mixed; what was played most is larger. The row it comes from, small, over its name.' },
    { key: 'ribbons', name: 'B · Ribbons', note: 'The rows kept, each a ribbon of cards of uneven widths, staggered up and down; it scrolls sideways within itself.' },
    { key: 'spotlight', name: 'C · Spotlight', note: 'What you played last, large, in its cover’s colour, with Play; your quick ones staggered beside it; the rest a mosaic under.' },
  ],
  covers: [
    { key: 'monogram', name: 'A · Monogram', note: 'Its initials, large, on two colours of its own (the same name, the same colours, always).' },
    { key: 'four', name: 'B · Four of its own', note: 'A playlist: its first four tracks’ covers, as Spotify does; an artist or an album: its kind’s sign on a colour of its own.' },
    { key: 'type', name: 'C · Type cover', note: 'A grainy gradient of its own with its name set on it, as Spotify’s mixes.' },
  ],
  cards: [
    { key: 'caption', name: 'A · Caption', note: 'The cover, its name and its facts under it; the pointer lifts it and Play comes up in the cover’s corner.' },
    { key: 'tinted', name: 'B · Tinted', note: 'The card in its cover’s colour (read from the cover), the cover inset, the words white on it.' },
    { key: 'frosted', name: 'C · Frosted', note: 'The cover all over the card, its name on a strip of frosted glass at its foot, its kind in a corner.' },
  ],
};

const PAGE_KEYS: Record<HomePart, string> = { mosaic: 'spowk-home', covers: 'spowk-covers', cards: 'spowk-cards' };

/** A number of its own for a name (the same name, the same number). */
export function seedOf(text: string): number {
  let seed = 0;
  for (const char of text) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  return seed;
}

/** Its initials: the first letters of its first two words ("Songs for the rain" → "SF"). */
export function initialsOf(title: string): string {
  const words = title.split(/\s+/).filter((word) => /\w/.test(word));
  return words.slice(0, 2).map((word) => word.match(/\w/)![0]!.toUpperCase()).join('');
}

/**
 * Where a card stands in a staggered mosaic (lenzi, 2026-12-05: "mosaico non in griglia un po sfalsato sempre"; never
 * all as wide): its width from its weight and a little of its own, and how far down it starts, so no two line up.
 */
export function mosaicPlace(item: Tile, index: number): { width: number; drop: number } {
  const seed = seedOf(item.title);
  const base = { 1: 152, 2: 200, 3: 264 }[item.weight];
  const width = base + (seed % 5) * 8;
  const drop = [0, 28, 10, 40, 18, 4, 34][(index + seed) % 7]!;
  return { width, drop };
}

/**
 * Spowk's home, mockups (lenzi, 2026-12-11: "I want a mosaic like thing ... we gotta do something to replace not
 * existing images and rework the individual tabs a bit"): one page in three parts, each with its own choice (its own
 * page key): the mosaic of the home, what stands for a missing cover, the card.
 */
@Component({
  selector: 'app-spowk-home-page',
  imports: [ChooseButton, MatButtonModule, MatIconModule, NgTemplateOutlet, RouterLink, RouterLinkActive],
  templateUrl: './spowk-home-page.html',
  styleUrl: './spowk-home-page.css',
})
export class SpowkHomePage {
  /** Which part: from the route's data. */
  readonly part = input<HomePart>('mosaic');
  protected readonly pageKey = computed(() => PAGE_KEYS[this.part()]);
  protected readonly proposals = computed(() => PROPOSALS[this.part()]);

  protected readonly home = HOME;
  protected readonly missing = MISSING;
  protected readonly sections = SECTIONS.map((title) => ({ title, tiles: HOME.filter((item) => item.section === title) }));
  /** The spotlight's: the first played; its quick ones, the next six; the rest under. */
  protected readonly spotlight = HOME[0]!;
  protected readonly quick = HOME.slice(1, 7);
  protected readonly rest = HOME.slice(7);
  /** Every card with a cover, for the cards' proposals. */
  protected readonly cardTiles = HOME.filter((item) => item.cover).slice(0, 7);

  /** The covers' colours, read from them (lenziCoverColor), by title. */
  protected readonly colours = signal<Record<string, string>>({});

  protected readonly place = mosaicPlace;
  protected readonly initials = initialsOf;
  protected readonly cover = demoCover;

  constructor() {
    const document = inject(DOCUMENT);
    effect(() => {
      for (const item of HOME) {
        if (!item.cover) continue;
        void lenziCoverColor(item.cover, document).then((colour) => {
          if (colour) this.colours.update((all) => ({ ...all, [item.title]: colour }));
        });
      }
    });
  }

  /** Two colours of its own, deep, for a cover that is missing. */
  protected tones(item: Tile): { a: string; b: string } {
    const seed = seedOf(item.title);
    return { a: identityColor(seed % 997), b: identityColor((seed >> 7) % 991) };
  }

  /** Its cover's colour, or one of its own while it is read. */
  protected tint(item: Tile): string {
    return this.colours()[item.title] ?? `color-mix(in srgb, ${this.tones(item).a} 45%, black)`;
  }

  protected icon(kind: TileKind): string {
    return { playlist: 'queue_music', album: 'album', artist: 'person', mix: 'graphic_eq' }[kind];
  }
}
