import { NgTemplateOutlet } from '@angular/common';
import { Component, DOCUMENT, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LenziMarquee, identityColor } from '@lenzi/ui-kit';
import { LenziCardFade, LenziMediaCard, lenziCoverColor } from '@lenzi/ui-kit/media';

import { DEMO_TRACK, DemoAudio } from '../../demos/demo-audio';
import { demoCover } from '../../demos/media-covers';
import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { SpowkOpen } from '../../shared/spowk-open/spowk-open';
import { PublicPages } from '../../shared/public-pages';
import { MY_PLAYLISTS } from '../spowk-home-full-page/spowk-gateway-data';
import { SPOWK_BEST_FADE, SPOWK_CHOSEN } from '../spowk-home-full-page/spowk-home-full-page';
import { SPOWK_FROST_LAYERS } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

/** What a card of the home opens. */
export type TileKind = 'playlist' | 'album' | 'artist' | 'mix';

/** A song, as a list shows it. */
export interface Song {
  title: string;
  artist: string;
  length: string;
}

/** Something played lately (a playlist, an album, a mix), with what the section shows of it. */
export interface Played {
  title: string;
  kind: Exclude<TileKind, 'artist'>;
  /** Who made it: its owner, or its artist for an album. */
  by: string;
  songs: number;
  length: string;
  /** How many times it was played this week. */
  plays: number;
  /** When it was played last, in words. */
  last: string;
  /** Its cover; null: Spotify gives none (a new playlist). */
  cover: string | null;
  /** Its first songs. */
  first: Song[];
  /** Where it was left: the song, how far into the list (0..1), what is left of the song. */
  resume: { at: number; song: string; progress: number; left: string };
  /** It is playing now. */
  playing?: boolean;
}

/** An artist played lately. */
export interface PlayedArtist {
  name: string;
  plays: number;
  genre: string;
  picture: string | null;
}

/** A card of the home, for the covers' and the cards' proposals. */
export interface Tile {
  title: string;
  line: string;
  kind: TileKind;
  cover: string | null;
  /** A playlist's first songs' covers, for a cover made of them. */
  tracks: string[];
}

/** A part of the home this page tries: its sections one by one, the missing covers, the cards. */
export type HomePart = 'recent' | 'covers' | 'cards';

interface Proposal {
  key: string;
  name: string;
  note: string;
}

const SONGS = ['Neon Rivers', 'Glass Harbour', 'Slow Orbit', 'Paper Lungs', 'Midnight Ferry', 'Static Bloom', 'Low Tide', 'Soft Machines', 'Violet Hours', 'Afterglow', 'Night Fleet', 'Halogen'];
const ARTISTS = ['Lowk', 'Nadia Vela', 'The Blobs', 'Mira Sol', 'Squircle', 'Grain'];

/** A number of its own for a name (the same name, the same number). */
export function seedOf(text: string): number {
  let seed = 0;
  for (const char of text) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  return seed;
}

/** Its first songs, made up but always the same for the same name. */
function firstSongs(title: string, by: string, album: boolean): Song[] {
  const seed = seedOf(title);
  return [0, 1, 2, 3].map((i) => ({
    title: SONGS[(seed + i * 5) % SONGS.length]!,
    artist: album ? by : ARTISTS[(seed + i * 3) % ARTISTS.length]!,
    length: `${2 + ((seed >> i) % 3)}:${String((seed >> (i + 2)) % 60).padStart(2, '0')}`,
  }));
}

const played = (
  title: string,
  kind: Played['kind'],
  by: string,
  songs: number,
  length: string,
  plays: number,
  last: string,
  missing = false,
  playing = false,
): Played => {
  const first = firstSongs(title, by, kind === 'album');
  const seed = seedOf(title);
  const at = 1 + (seed % Math.min(songs, 12));
  return {
    title,
    kind,
    by,
    songs,
    length,
    plays,
    last,
    cover: missing ? null : demoCover(title),
    first,
    resume: { at, song: SONGS[(seed + at) % SONGS.length]!, progress: at / songs, left: `${1 + (seed % 3)}:${String(seed % 60).padStart(2, '0')}` },
    playing,
  };
};

/** Recently played, made up as Spotify gives it: the most played first, some without a cover. */
export const RECENT: readonly Played[] = [
  played('Coding at night', 'playlist', 'lenzi', 48, '2 h 51 min', 23, '2 h ago', false, true),
  played('Daily Mix 1', 'mix', 'Spotify', 50, '3 h 5 min', 14, 'yesterday'),
  played('Treno', 'playlist', 'lenzi', 17, '58 min', 11, 'yesterday', true),
  played('Violet', 'album', 'Lowk', 11, '42 min', 9, '2 days ago'),
  played('Discover Weekly', 'mix', 'Spotify', 30, '1 h 52 min', 6, '3 days ago'),
  played('Songs for the rain that never stops', 'playlist', 'lenzi', 64, '4 h 10 min', 5, '4 days ago', true),
  played('Saudade', 'album', 'Nadia Vela', 9, '37 min', 4, 'last week'),
  played('Gym', 'playlist', 'lenzi', 25, '1 h 20 min', 3, 'last week', true),
];

/** Original stills for the library comparison only. The regular missing-cover choice stays in effect elsewhere. */
const RESUME_SCENES: Record<string, string> = {
  Treno: 'demo/resume/train.webp',
  'Songs for the rain that never stops': 'demo/resume/rain.webp',
  Gym: 'demo/resume/track.webp',
};

/** The artists played lately, the most played first; some without a picture. */
export const RECENT_ARTISTS: readonly PlayedArtist[] = [
  { name: 'Nadia Vela', plays: 41, genre: 'Bossa, soul', picture: null },
  { name: 'Lowk', plays: 36, genre: 'Synthwave', picture: demoCover('Lowk artist') },
  { name: 'Mira Sol', plays: 22, genre: 'Dream pop', picture: demoCover('Mira Sol') },
  { name: 'The Blobs', plays: 18, genre: 'Indie', picture: demoCover('The Blobs') },
  { name: 'Squircle', plays: 12, genre: 'Electronic', picture: null },
];

const tile = (title: string, line: string, kind: TileKind, missing = false): Tile => ({
  title,
  line,
  kind,
  cover: missing ? null : demoCover(title),
  tracks: [`${title} a`, `${title} b`, `${title} c`, `${title} d`],
});

/** Cards of the home, for the cards' proposals. */
export const HOME: readonly Tile[] = [
  tile('Coding at night', 'Playlist · lenzi', 'playlist'),
  tile('Violet', 'Album · Lowk', 'album'),
  tile('Daily Mix 1', 'Lowk, The Blobs, Squircle', 'mix'),
  tile('Under the Lens', 'Album · The Blobs', 'album'),
  tile('Discover Weekly', 'Your weekly mixtape', 'mix'),
  tile('Mira Sol', 'Artist', 'artist'),
  tile('Film Grain', 'Album · Grain', 'album'),
  tile('Saudade', 'Album · Nadia Vela', 'album'),
];

/** The cards whose cover is missing, to try what goes in its place. */
export const MISSING: readonly Tile[] = [
  tile('Treno', 'Playlist · lenzi', 'playlist', true),
  tile('Nadia Vela', 'Artist', 'artist', true),
  tile('Songs for the rain that never stops', 'Playlist · lenzi', 'playlist', true),
  tile('Gym', 'Playlist · lenzi', 'playlist', true),
  tile('Bezel', 'Single · Glass Harbour', 'album', true),
  tile('Daily Mix 4', 'Grain, Bezel, Night Fleet', 'mix', true),
];

const PROPOSALS: Record<HomePart, Proposal[]> = {
  recent: [
    {
      key: 'featured',
      name: 'A · Most played, two lists beside',
      note: 'Your idea: the most played of the week two rows tall (its cover, who made it, how often you played it, its first songs, Play); beside it, on the first row the artists you played, on the second the playlists and albums.',
    },
    {
      key: 'table',
      name: 'B · Table',
      note: 'A real table, as the library of Spotify’s desktop app: one row each, with its kind, its songs, how often you played it this week (with a bar) and when last. The row playing is marked; the pointer puts Play on its number.',
    },
    {
      key: 'resume',
      name: 'C · Resume cards',
      note: 'Cards of the same size in rows: each says where you left it (the song, how far into the list, what is left), Play picks up from there.',
    },
  ],
  covers: [
    { key: 'monogram', name: 'A · Monogram', note: 'Its initials, large, on two colours of its own (the same name, the same colours, always).' },
    { key: 'four', name: 'B · Four of its own', note: 'A playlist: its first four songs’ covers, as Spotify does; an artist or an album: its kind’s sign on a colour of its own.' },
    { key: 'type', name: 'C · Type cover', note: 'A grainy gradient of its own with its name set on it, as Spotify’s mixes.' },
  ],
  cards: [
    { key: 'caption', name: 'A · Caption', note: 'The cover, its name and its facts under it; the pointer lifts it and Play comes up in the cover’s corner.' },
    { key: 'tinted', name: 'B · Tinted', note: 'The card in its cover’s colour (read from the cover), the cover inset, the words white on it.' },
    { key: 'frosted', name: 'C · Frosted', note: 'The cover all over the card, its name on a strip of frosted glass at its foot, its kind in a corner.' },
  ],
};

const PAGE_KEYS: Record<HomePart, string> = { recent: 'spowk-recent', covers: 'spowk-covers', cards: 'spowk-cards' };

/** Its initials: the first letters of its first two words ("Songs for the rain" → "SF"). */
export function initialsOf(title: string): string {
  const words = title.split(/\s+/).filter((word) => /\w/.test(word));
  return words.slice(0, 2).map((word) => word.match(/\w/)![0]!.toUpperCase()).join('');
}

/**
 * Spowk's home, mockups, a section at a time (lenzi, 2026-12-11: "lo dividerei a sezioni: Una sezione sopra con i
 * Recently played ... con dei componenti un po' piú dettagliati", "non sfalsare ... manteniamo uno schema tipo table"),
 * then what stands for a missing cover, then the card. Each part has its own choice, and each proposal a textbox for
 * lenzi's notes ("prima che scelgo fammi commentare i design con una textbox").
 */
@Component({
  selector: 'app-spowk-home-page',
  imports: [ChooseButton, LenziMarquee, LenziMediaCard, MatButtonModule, MatIconModule, MockupComment, NgTemplateOutlet, RouterLink, RouterLinkActive, SpowkOpen],
  providers: [DemoAudio],
  templateUrl: './spowk-home-page.html',
  styleUrls: ['./spowk-home-page.css', './spowk-home-cards.css', './spowk-resume.css'],
})
export class SpowkHomePage {
  private readonly choices = inject(MockupChoices);
  private readonly pages = inject(PublicPages);

  /** Which part: from the route's data. */
  readonly part = input<HomePart>('recent');
  readonly resumeOnly = input(false);
  protected readonly pageKey = computed(() => PAGE_KEYS[this.part()]);
  protected readonly proposals = computed(() => this.resumeOnly() ? [] : PROPOSALS[this.part()]);

  protected readonly showResume = computed(() => this.part() === 'recent' && this.pages.shows('spowk-resume'));
  protected readonly resumeOptions = [
    { key: 'letters', name: 'C1 · Letters' },
    { key: 'scenes', name: 'C2 · Scenes' },
  ];
  protected readonly resumeItems = RECENT.filter((item) => !item.cover).map((item) => ({
    ...item, scene: RESUME_SCENES[item.title],
  }));
  /**
   * C3 (2026-12-21): the same playlists on the home's own card, from what lenzi chose after C1 and C2 were thought of:
   * the Type cover, the frost, the dots at the foot, here lit as far as the playlist was left.
   */
  protected readonly homeCard = {
    key: 'home-card',
    name: 'C3 · The home’s card',
    note: 'The card of the rest of the home: its Type cover all over it, the title on the frost, the song you stopped at under it, the dots lit as far as you got in the playlist. No time left written.',
  };
  protected readonly chosen = SPOWK_CHOSEN;
  protected readonly frostLayers = SPOWK_FROST_LAYERS;
  protected readonly fade = computed(() => (this.choices.pages()['spowk-fade']?.option as LenziCardFade | undefined) || SPOWK_BEST_FADE);
  protected readonly audio = inject(DemoAudio);
  private readonly preview = signal<Played | null>(null);
  protected readonly playing = computed(() => this.audio.playing() ? this.preview() : null);

  protected readonly recent = RECENT;
  /** The most played, first. */
  protected readonly featured = [...RECENT].sort((a, b) => b.plays - a.plays)[0]!;
  protected readonly others = RECENT.filter((item) => item !== this.featured).slice(0, 6);
  protected readonly artists = RECENT_ARTISTS;
  protected readonly mostPlays = Math.max(...RECENT.map((item) => item.plays));
  protected readonly home = HOME;
  protected readonly missing = MISSING;

  /** What stands for a missing cover: the one chosen on its page, the monogram until then. */
  protected readonly placeholder = computed(() => this.choices.pages()['spowk-covers']?.option ?? 'monogram');

  /** The covers' colours, read from them, by title. */
  protected readonly colours = signal<Record<string, string>>({});

  protected readonly initials = initialsOf;
  protected readonly cover = demoCover;

  constructor() {
    const document = inject(DOCUMENT);
    for (const item of [...RECENT, ...HOME]) {
      if (!item.cover) continue;
      const title = item.title;
      void lenziCoverColor(item.cover, document).then((colour) => {
        if (colour) this.colours.update((all) => ({ ...all, [title]: colour }));
      });
    }
  }

  /** Two colours of its own, for a cover that is missing. */
  protected tones(title: string): { a: string; b: string } {
    const seed = seedOf(title);
    return { a: identityColor(seed % 997), b: identityColor((seed >> 7) % 991) };
  }

  /** Its cover's colour, or one of its own while it is read (or when it has none). */
  protected tint(title: string): string {
    return this.colours()[title] ?? `color-mix(in srgb, ${this.tones(title).a} 45%, black)`;
  }

  /** What the art template takes: a playlist's songs' covers for "four of its own". */
  protected artOf(title: string, kind: TileKind, cover: string | null, songs: readonly string[] = []) {
    return { title, kind, cover, tracks: songs.length ? songs.map((song) => `${song} ${title}`) : [`${title} a`, `${title} b`, `${title} c`, `${title} d`] };
  }

  /** The playlist's id on the home, so its Type cover has the same colours here and there. */
  protected homeId(title: string): string {
    return MY_PLAYLISTS.find((playlist) => playlist.title === title)?.id ?? title;
  }

  protected songTitles(item: Played): string[] {
    return item.first.map((song) => song.title);
  }

  /** Both covers preview the same playlist. Load the catalog's clip only on the first Play. */
  protected togglePreview(item: Played): void {
    if (this.preview() === item) {
      this.audio.toggle();
    } else {
      this.preview.set(item);
      void this.audio.play(DEMO_TRACK);
    }
  }

  protected icon(kind: TileKind): string {
    return { playlist: 'queue_music', album: 'album', artist: 'person', mix: 'graphic_eq' }[kind];
  }

  protected kindName(kind: TileKind): string {
    return { playlist: 'Playlist', album: 'Album', artist: 'Artist', mix: 'Mix' }[kind];
  }
}
