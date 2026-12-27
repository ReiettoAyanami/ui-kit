import { NgTemplateOutlet } from '@angular/common';
import { ApplicationRef, Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { LenziGlassOption, LenziGlassSegmented, LenziLiquidGlass, LenziScene, LenziSceneBackground } from '@lenzi/ui-kit/backgrounds';
import {
  LENZI_PALETTE_READER,
  LenziAlbumPalette,
  LenziCardEdge,
  LenziCardFade,
  LenziCardLow,
  LenziCardSmall,
  LenziCardTitleMotion,
  LenziCoverArt,
  LenziCoverFit,
  LenziMediaCard,
  LenziPalette,
  LenziPlayerBar,
  LenziPoint,
  LenziRevealOrigin,
  LenziRevealShape,
  LenziStripArrows,
  LenziTrackList,
  lenziCoverFailed,
  lenziPaletteOfColours,
  lenziPaletteStyle,
  lenziPaletteTone,
  lenziRevealFrom,
  lenziTypeTones,
} from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { PickerField } from '../../shared/picker-field/picker-field';
import { PickerGrid } from '../../shared/picker-grid/picker-grid';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { SpowkOpen } from '../../shared/spowk-open/spowk-open';
import { Card, FOLLOWED_ARTISTS, MY_PLAYLISTS, RECENTLY_PLAYED, Track, byLine, playedArtists, recentAlbumCard, recentCards } from './spowk-gateway-data';
import { SpowkPlayback } from './spowk-playback';
import { SPOWK_CYAN_PHONE_SCENE, SPOWK_CYAN_SCENE } from './spowk-scene';
import { LenziMarquee } from '@lenzi/ui-kit';
import { PROPOSALS as TITLE_MOTIONS } from '../marquee-page/marquee-page';
import { CROPS } from '../spowk-crop-page/spowk-crop-page';
import { FADES } from '../spowk-fade-page/spowk-fade-page';
import { FONTS } from '../spowk-fonts-page/spowk-fonts-page';
import { LOWS } from '../spowk-low-page/spowk-low-page';
import { SMALLS } from '../spowk-small-title-page/spowk-small-title-page';
import { REVEALS, SPOWK_BEST_REVEAL } from '../spowk-reveal-page/spowk-reveals';
import { ARROWS } from '../spowk-arrows-page/spowk-arrows-page';
import { MOSAICS } from '../spowk-mosaic-page/spowk-mosaic-page';
import { SPOWK_FROST_LAYERS, SpowkMosaic, SpowkMosaicLayout, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface Proposal {
  key: LenziCardEdge;
  name: string;
  note: string;
}

export const PROPOSALS: readonly Proposal[] = [
  {
    key: 'outline',
    name: 'D · The outline keeps time',
    note: 'No line: the card’s own outline lights up around it, clockwise from the top left, as far as you got. Play a card, pause it, play another: the first keeps its outline where you left it. Nothing else on the frost.',
  },
  {
    key: 'dots',
    name: 'E · The dots at the foot',
    note: 'The dots lie on Play’s row, as tall as Play, and fade out as they reach it, as if they went under it. Stopped they are dots (the played ones lit), playing they grow into bars and move with the sound, then back to dots. The title gets the whole width and three lines, in the kit’s display font (taller and narrower than Syne).',
  },
  {
    key: 'dots-top',
    name: 'F · The dots on top',
    note: 'The dots in place of the line, on the frost’s fade over the title, always: dots stopped (the played ones lit), bars while it plays, dots again when it stops. Fading in and out at their ends; the title and Play as now.',
  },
];

/**
 * lenzi's choices (.kit/choices.json, 2026-12-15), the page's own when they cannot be read (lenzi: "default mosaico B";
 * "senza server la pagina deve somigliare a quella con le scelte, non a Now"): edge E, mosaic B under, low cards L, the
 * covers cropped on their subject, the album's colour on the accents and the background. Recently played A is the page's
 * layout itself. A new choice of lenzi's changes it here too.
 */
export const SPOWK_CHOSEN = {
  edge: 'dots',
  lower: 'playing',
  low: 'slim',
  crop: 'focus',
  colouring: 'background',
} as const satisfies { edge: LenziCardEdge; lower: SpowkMosaicLayout; low: string; crop: LenziCoverFit; colouring: string };

/**
 * The card fade until lenzi chooses one on /spowk-fade (lenzi, 2026-12-15: "i blur sono ancora dei muri", "abbassa i
 * blur per permetter che si veda l'immagine", "non esagerato troppo"): S, the blur whole at two thirds of the frost,
 * medium, not Now's wall.
 */
export const SPOWK_BEST_FADE: LenziCardFade = 'two-thirds';

/** A card without a cover: its Type cover's palette, from the tones `LenziCoverArt` draws it in (its id, as the card's). */
export function typePaletteOf(id: string): LenziPalette | null {
  const { a, b } = lenziTypeTones(id);
  return lenziPaletteOfColours(a, b);
}

/** How far the album's colours go once its Play starts (lenzi, 2026-12-15): proposals of /spowk-app, kept as /spowk-colour's. */
export type SpowkColouring = 'accents' | 'background';
export const COLOURINGS: readonly { key: SpowkColouring; name: string; note: string }[] = [
  {
    key: 'accents',
    name: 'A · The accents',
    note: 'The bar’s Play, its wave and what is on, the accents of the home take the album’s colours. The window stays the kit’s near-black and the scene stays cyan.',
  },
  {
    key: 'background',
    name: 'B · The accents and the background',
    note: 'The last collection put in play colours the player, accents and scene (not a new song in it, nor Previous and Next). Each card keeps its own colours, including grey for black and white artwork.',
  },
];

/** The lamps follow the playing cover, including shades of grey. With no palette the original scene stays cyan. */
export function sceneIn(scene: LenziScene, palette: LenziPalette | null): LenziScene {
  if (!palette) return scene;
  return {
    ...scene,
    name: `${scene.name}, ${palette.primary}`,
    blobs: scene.blobs.map((blob) => {
      if (!blob.colour && !blob.colours) return blob;
      const tone = blob.size >= 0.15 ? lenziPaletteTone(palette, 0.64, 0.12) : lenziPaletteTone(palette, 0.86, 0.09);
      const recoloured = { ...blob };
      if (blob.colour) recoloured.colour = tone;
      if (blob.colours) recoloured.colours = blob.colours.map((_, i) => (i === 0 ? tone : lenziPaletteTone(palette, 0.58, 0.13)));
      return recoloured;
    }),
  };
}

/** Every track of the mockup's data once (each is in recently played), album by album, each album in its order. */
const ALBUM_ORDER = [...new Set(RECENTLY_PLAYED.map((track) => track.albumId))];
const trackNumber = (track: Track) => Number(track.id.slice(track.id.lastIndexOf('-') + 1));
const ALL_TRACKS: readonly Track[] = [...new Map(RECENTLY_PLAYED.map((track) => [track.id, track])).values()].sort(
  (a, b) => ALBUM_ORDER.indexOf(a.albumId) - ALBUM_ORDER.indexOf(b.albumId) || trackNumber(a) - trackNumber(b),
);
/** Spowk shows only the tracks it can play: a local or unavailable one (no length, no name) is left out, never a 0:00 row. */
const playable = (track: Track) => track.duration > 0 && track.title.trim() !== '';

/**
 * A collection's tracks, as Spowk loads them for the hero (all of them): an album's own; a playlist's, which the mockup
 * does not have, every track, starting at another one for each playlist.
 */
export function collectionTracks(card: Card): Track[] {
  if (card.kind === 'album') return ALL_TRACKS.filter((track) => track.albumId === card.id && playable(track));
  const start = (Math.max(0, MY_PLAYLISTS.findIndex((playlist) => playlist.id === card.id)) * 3) % ALL_TRACKS.length;
  return [...ALL_TRACKS.slice(start), ...ALL_TRACKS.slice(0, start)].filter(playable);
}

/** Before any Play, the hero: the album of the last track played (Spotify's recently played with no context). */
export const SPOWK_LAST_ALBUM: Card = recentAlbumCard(RECENTLY_PLAYED[0]!);
/** Below 900 px the hero is alone in its row: its first rows, the list not a scroller (a swipe on it moves the page). */
export const SPOWK_HERO_PHONE_ROWS = 6;

/**
 * Spowk's whole home, from lenzi's choices (2026-12-11/15), on real pieces: the kit's media card (the cover sharp, the
 * home's frost from the title down, its edge the line lenzi drew), cover art (the Type cover where Spotify gives no
 * picture), frost, track list and player bar H; a real test track (DemoAudio: Play plays it, the waves move with its
 * sound, the edge A keeps where each card was left); the data in the shapes of Spowk's Gateway, made into the home as
 * Spowk's Catalog does; Spowk's accent cyan (`.lenzi-accent-cyan`) and a scene of its own that moves, cyan, behind the
 * whole home. The proposals are three ideas of what the frost's edge does.
 */
@Component({
  selector: 'app-spowk-home-full-page',
  imports: [ChooseButton, LenziAlbumPalette, LenziCoverArt, LenziGlassSegmented, LenziLiquidGlass, LenziMarquee, LenziMediaCard, LenziPlayerBar, LenziSceneBackground, LenziTrackList, MatButtonModule, MatIconModule, MockupComment, NgTemplateOutlet, PickerField, PickerGrid, RouterLink, RouterLinkActive, SpowkMosaic, SpowkOpen],
  templateUrl: './spowk-home-full-page.html',
  styleUrl: './spowk-home-full-page.css',
  providers: [SpowkPlayback],
})
export class SpowkHomeFullPage {
  protected readonly pageKey = 'spowk-home';
  /**
   * The home alone (`/spowk-app`, lenzi 2026-12-15: "quando hai finito fai mockup pagina home"): no proposals, every
   * choice made applied (edge, lower part, strip), pickers only for the ones still open (font, low cards, fade), one
   * "Choose this" for the whole home.
   */
  protected readonly only = inject(ActivatedRoute).snapshot.data['only'] === true;
  protected readonly appKey = 'spowk-app';
  protected readonly appName = 'The home, every choice applied';
  protected readonly appNote =
    'Edge E (the dots at the foot), the cards’ frost with one blur (B on Frost cost), the strip of Playlists and albums with no panel and its arrows, mosaic B under it, the hero on liquid glass with the album’s tint very low. Still open, picked here: the title font, the low cards, the fade (Now, R half the way, S two thirds medium or light, T tint later, U one curve, V scattered grain, W the album’s haze; S medium until one is chosen), the covers in cells (Now, R round their detail, S whole), the small titles on a phone (Now, A Play in the corner, B their own line, C only where cramped; Now until one is chosen), the strip’s arrows (Now over the row, A beside the title, B on the row’s edges, C only when pointed at) (each is chosen on its own page).';
  protected readonly proposals = PROPOSALS;
  protected readonly byLine = byLine;

  /**
   * Recently played, A: the hero is the last collection put in play (lenzi, 2026-12-19: "qui last played (collection
   * ecc)"), the same source as the window's colours (`SpowkPlayback.collection`, set only by a Play, never by Previous
   * and Next); before any Play, the album of the last track played. Every track of it there already, scrolling inside
   * the panel, which ends where the mosaic beside it ends ("fai che si allinea alla fine del mosaico e che non si espanda
   * cosí, fai che le canzoni ci sono giá tutte devi solo scorrere"); "Show all" opens its page in Spowk (`link`: the
   * catalog has no collection page, so there it goes nowhere, as the artists).
   */
  protected readonly hero = computed(() => {
    const id = this.playback.collection();
    const picked = id ? this.cardsById().get(id) : undefined;
    const card = picked && picked.kind !== 'artist' ? picked : SPOWK_LAST_ALBUM;
    return { card, tracks: collectionTracks(card), link: `/${card.kind}/${card.id}` };
  });
  /** Whether the hero is alone in its row (below 900 px): then its first rows and "Show all". */
  private readonly narrow = signal(false);
  protected readonly heroTracks = computed(() => {
    const tracks = this.hero().tracks;
    return this.narrow() ? tracks.slice(0, SPOWK_HERO_PHONE_ROWS) : tracks;
  });
  protected readonly artists = playedArtists(RECENTLY_PLAYED, FOLLOWED_ARTISTS).slice(0, 5);
  /**
   * Beside them, mosaic A, small, going on sideways (lenzi, 2026-12-15, on A: "Usalo affiancato alla lista del recently
   * played, come sezione più piccola che ti scrollando di lato continua per un po'"): the playlists, then the albums.
   */
  protected readonly strip: readonly SpowkMosaicSection[] = [
    { title: 'Playlists and albums', cards: [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)] },
  ];
  /** The cards: recently played as Spowk's home makes it, and the user's playlists. */
  protected readonly recent = recentCards(RECENTLY_PLAYED).slice(0, 8);
  protected readonly playlists = MY_PLAYLISTS;
  /** The card shown twice, stopped and playing. */
  protected readonly sample = this.recent.find((card) => card.id === 'al-grain')!;

  /** The whole home's edge: the one picked here, else the one chosen on this page, the first proposal until then. */
  private readonly choices = inject(MockupChoices);
  protected readonly edges: LenziGlassOption<LenziCardEdge>[] = PROPOSALS.map((proposal) => ({ value: proposal.key, label: proposal.name.slice(0, 1) }));
  protected readonly picked = signal<LenziCardEdge | null>(null);
  protected readonly edge = computed(
    () => this.picked() ?? ((this.choices.pages()[this.pageKey]?.option as LenziCardEdge | undefined) || SPOWK_CHOSEN.edge),
  );

  /**
   * The lower part (lenzi, 2026-12-14: "La home sotto un po' più interessante ... e magari la home mosaicala un po' de
   * fuori"): laid out as a table, or as one of the Mosaic page's three; the one picked here, else the one chosen there.
   */
  protected readonly lowers: LenziGlassOption<SpowkMosaicLayout | 'table'>[] = [
    { value: 'table', label: 'Table' },
    ...MOSAICS.map((mosaic) => ({ value: mosaic.key, label: mosaic.name.slice(0, 1) })),
  ];
  protected readonly pickedLower = signal<SpowkMosaicLayout | 'table' | null>(null);
  protected readonly lower = computed(
    () => this.pickedLower() ?? ((this.choices.pages()['spowk-mosaic']?.option as SpowkMosaicLayout | undefined) || SPOWK_CHOSEN.lower),
  );
  /** The ones still open: the one picked here, else the one chosen on its page, else as now. */
  protected readonly fonts: LenziGlassOption<string>[] = FONTS.map((font) => ({ value: font.key, label: font.name.split(' ')[0]! }));
  protected readonly pickedFont = signal<string | null>(null);
  protected readonly font = computed(() => FONTS.find((font) => font.key === (this.pickedFont() ?? this.choices.pages()['spowk-fonts']?.option)) ?? FONTS[0]!);
  protected readonly lows: LenziGlassOption<string>[] = LOWS.map((low) => ({ value: low.key, label: low.name.split(' ')[0]! }));
  protected readonly pickedLow = signal<string | null>(null);
  protected readonly lowChoice = computed(() => LOWS.find((low) => low.key === (this.pickedLow() ?? this.choices.pages()['spowk-low']?.option)) ?? LOWS.find((low) => low.key === SPOWK_CHOSEN.low)!);
  protected readonly low = computed<LenziCardLow>(() => this.lowChoice().low);
  protected readonly stripLayout = computed(() => this.lowChoice().layout);
  protected readonly fades: LenziGlassOption<LenziCardFade>[] = FADES.map((fade) => ({ value: fade.key, label: fade.name.split(' ')[0]! }));
  protected readonly pickedFade = signal<LenziCardFade | null>(null);
  /** The cards' frost with one blur, B on /spowk-frost-cost (lenzi, 2026-12-20: "get the least costing one"). */
  protected readonly frostLayers = SPOWK_FROST_LAYERS;
  protected readonly fade = computed<LenziCardFade>(() => this.pickedFade() ?? ((this.choices.pages()['spowk-fade']?.option as LenziCardFade | undefined) || SPOWK_BEST_FADE));

  protected readonly crops: LenziGlassOption<LenziCoverFit>[] = CROPS.map((crop) => ({ value: crop.key, label: crop.name.split(' ')[0]! }));
  protected readonly pickedCrop = signal<LenziCoverFit | null>(null);
  protected readonly coverFit = computed<LenziCoverFit>(() => this.pickedCrop() ?? ((this.choices.pages()['spowk-crop']?.option as LenziCoverFit | undefined) || SPOWK_CHOSEN.crop));

  /**
   * Where a small low card's title goes (2026-12-17, at 390 px beside Play it had 30 to 90 px): picked here, else
   * /spowk-small-title's choice; Now (beside Play) until lenzi chooses, so the home does not change its layout by itself.
   */
  protected readonly smalls: LenziGlassOption<LenziCardSmall>[] = SMALLS.map((small) => ({ value: small.key, label: small.name.split(' ')[0]! }));
  protected readonly pickedSmall = signal<LenziCardSmall | null>(null);
  protected readonly small = computed<LenziCardSmall>(() => this.pickedSmall() ?? ((this.choices.pages()['spowk-small-title']?.option as LenziCardSmall | undefined) || 'beside'));
  /** Where the strip's arrows are: picked here, else lenzi's choice on /spowk-arrows, over the row (as now) until then. */
  protected readonly arrowOptions: LenziGlassOption<LenziStripArrows>[] = ARROWS.map((arrows) => ({ value: arrows.key, label: arrows.name.split(' ')[0]! }));
  protected readonly pickedArrows = signal<LenziStripArrows | null>(null);
  protected readonly stripArrows = computed<LenziStripArrows>(() => this.pickedArrows() ?? ((this.choices.pages()['spowk-arrows']?.option as LenziStripArrows | undefined) || 'over'));

  protected readonly mosaicSections: readonly SpowkMosaicSection[] = [
    { title: 'Jump back in', cards: this.recent },
    { title: 'Your playlists', cards: MY_PLAYLISTS.slice(0, 8) },
  ];

  /** What plays: the cards, the test track, where each was left (shared with the mosaic page). */
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;
  protected readonly current = this.playback.current;
  protected readonly left = this.playback.left;
  protected readonly currentCard = this.playback.currentCard;
  protected readonly item = this.playback.item;
  /** The hero's track that plays: its first, while the hero's collection is the one loaded. */
  protected readonly heroTrack = computed(() => {
    const hero = this.hero();
    return this.current() === hero.card.id ? (hero.tracks[0]?.id ?? null) : null;
  });

  /**
   * When a title too long for its one line slides (lenzi, 2026-12-15: "metti testo scorrevole su una sola linea con fade
   * ambo i lati se il titolo é troppo lungo"): the one picked here, else the one chosen on /marquee, else always (every
   * title readable, on a phone too, which has no pointer). The cards', the hero's, the artists'.
   */
  protected readonly marqueeKey = 'marquee';
  protected readonly titleMotions: LenziGlassOption<LenziCardTitleMotion>[] = TITLE_MOTIONS.map((motion) => ({
    value: motion.key,
    label: motion.name.slice(0, 1),
  }));
  protected readonly pickedTitleMotion = signal<LenziCardTitleMotion | null>(null);
  protected readonly titleMotion = computed<LenziCardTitleMotion>(
    () => this.pickedTitleMotion() ?? ((this.choices.pages()[this.marqueeKey]?.option as LenziCardTitleMotion | undefined) || 'always'),
  );
  protected readonly titleMotionName = computed(() => TITLE_MOTIONS.find((motion) => motion.key === this.titleMotion())!.name);

  /**
   * How the album's colours spread from the Play (lenzi, 2026-12-19: "fate in modo che l'animazione parta macchia d'olio
   * a partire dal play della card"): the one picked here, else the one chosen on /spowk-reveal, else the oil stain.
   */
  protected readonly revealKey = 'spowk-reveal';
  protected readonly reveals: LenziGlassOption<LenziRevealShape>[] = REVEALS.map((reveal) => ({ value: reveal.key, label: reveal.name.slice(0, reveal.name.indexOf(' ')) }));
  protected readonly pickedReveal = signal<LenziRevealShape | null>(null);
  protected readonly reveal = computed<LenziRevealShape>(
    () => this.pickedReveal() ?? ((this.choices.pages()[this.revealKey]?.option as LenziRevealShape | undefined) || SPOWK_BEST_REVEAL),
  );
  protected readonly revealName = computed(() => REVEALS.find((reveal) => reveal.key === this.reveal())!.name);
  /** The hero or the artist pointed at (their titles slide then, on `hover`). */
  protected readonly pointedTitle = signal<string | null>(null);

  /** Whether a title off the cards (the hero's, an artist's) slides now. */
  protected titleRuns(card: Card): boolean {
    const motion = this.titleMotion();
    if (motion === 'hover') return this.pointedTitle() === card.id;
    if (motion === 'playing') return this.isPlaying(card);
    return true;
  }

  /** The window follows the last Play, even while paused. Every card carries its own palette, including the hero. */
  protected readonly colourKey = 'spowk-colour';
  protected readonly colourings = COLOURINGS;
  protected readonly colourOptions: LenziGlassOption<SpowkColouring>[] = COLOURINGS.map((c) => ({ value: c.key, label: c.name.slice(0, 1) }));
  protected readonly pickedColouring = signal<SpowkColouring | null>(null);
  protected readonly colouring = computed<SpowkColouring>(
    () => this.pickedColouring() ?? ((this.choices.pages()[this.colourKey]?.option as SpowkColouring | undefined) || SPOWK_CHOSEN.colouring),
  );
  /** The theme's cyan until a Play starts, or when the playing cover is missing, transparent or unreadable. */
  readonly pagePalette = signal<LenziPalette | null>(null);
  /** The cover whose palette is on the window (or on its way), so the same album never changes it again. */
  private readonly paletteCover = signal<string | null | undefined>(undefined);
  protected readonly windowStyle = computed<Record<string, string>>(() => {
    const palette = this.pagePalette();
    if (!palette) return this.current() ? lenziPaletteStyle(null) : {};
    return {
      ...lenziPaletteStyle(palette),
      '--mat-sys-primary': palette.primary,
      '--mat-sys-on-primary': palette.onPrimary,
      '--mat-sys-primary-container': palette.container,
      '--mat-sys-on-primary-container': palette.onContainer,
    };
  });
  private readonly backgroundPalette = computed(() => (this.colouring() === 'background' ? this.pagePalette() : null));
  /** The scene draws its own opaque base over the window. Tint both, keeping the cards' surfaces unchanged. */
  protected readonly backgroundTint = computed(() => {
    const palette = this.backgroundPalette();
    return palette ? `color-mix(in srgb, ${palette.tint} 55%, var(--mat-sys-surface-container-lowest))` : null;
  });
  protected readonly scene = computed(() => sceneIn(SPOWK_CYAN_SCENE, this.backgroundPalette()));
  protected readonly phoneScene = computed(() => sceneIn(SPOWK_CYAN_PHONE_SCENE, this.backgroundPalette()));

  private readonly window = viewChild<ElementRef<HTMLElement>>('window');
  private readonly reader = inject(LENZI_PALETTE_READER);
  private readonly appRef = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT);
  /** Where the last press on the window was, on which button (a Play), and when: where the stain starts. */
  private pressed: (LenziPoint & { button: Element | null; at: number }) | null = null;

  constructor() {
    this.playback.queue.set([...this.recent, ...this.playlists]);
    afterNextRender(() => this.playback.prepare());
    const narrow = this.document.defaultView?.matchMedia?.('(max-width: 899px)');
    if (narrow) {
      this.narrow.set(narrow.matches);
      const change = (event: MediaQueryListEvent) => this.narrow.set(event.matches);
      narrow.addEventListener('change', change);
      inject(DestroyRef).onDestroy(() => narrow.removeEventListener('change', change));
    }
  }

  protected isPlaying(card: Card): boolean {
    return this.playback.isPlaying(card);
  }

  protected progress(card: Card | null): number {
    return this.playback.progress(card);
  }

  protected levelOf(card: Card): number {
    return this.playback.levelOf(card);
  }

  protected play(card: Card): void {
    this.playback.play(card);
  }

  protected toggle(): void {
    this.playback.toggle();
  }

  protected move(by: 1 | -1): void {
    this.playback.move(by);
  }

  /** A press on the window, kept for the circle's middle. */
  protected pressAt(event: PointerEvent): void {
    const button = (event.target as Element | null)?.closest?.('button') ?? null;
    this.pressed = { x: event.clientX, y: event.clientY, button, at: event.timeStamp };
  }

  /** Every card of the page by its id (the strip's and the mosaics' too): what plays, whichever card started it. */
  private readonly cardsById = computed(
    () => new Map([...this.recent, ...this.playlists, ...this.strip.flatMap((s) => s.cards), ...this.mosaicSections.flatMap((s) => s.cards), SPOWK_LAST_ALBUM].map((card) => [card.id, card])),
  );

  /**
   * The last collection put in play takes the window (a card's or the hero's Play, a song of the hero's album, the bar's
   * first play), unless its colours are there already (a pause, a resume). Previous and Next of the bar change the song,
   * never the colours (lenzi, 2026-12-19: "il cambio deve avvenire solo per quanto riguarda la playlist attuale").
   */
  private readonly colourFromPlaying = effect(() => {
    const card = this.cardsById().get(this.playback.collection() ?? '');
    if (!card) return;
    untracked(() => {
      // a card without a cover has its Type cover's colours: its own key, so another one changes the window too
      const key = card.cover || `type:${card.id}`;
      if (key !== this.paletteCover()) void this.colourWith(key, card);
    });
  });

  private async colourWith(key: string, card: { id: string; cover?: string | null }): Promise<void> {
    this.paletteCover.set(key);
    // always after this change detection (a Type cover's palette is there at once): the reveal ticks the app itself
    const read = await (card.cover ? this.reader(card.cover, this.document) : Promise.resolve(typePaletteOf(card.id)));
    if (this.paletteCover() !== key) return; // another album started meanwhile
    // a cover that did not load shows its Type cover: the window takes the Type cover's colours, as the card's Play;
    // one that loads but cannot be read (no CORS) or is transparent: the theme's cyan
    const palette = read ?? (card.cover && lenziCoverFailed(card.cover) ? typePaletteOf(card.id) : null);
    const window = this.window()?.nativeElement;
    const apply = () => {
      if (this.paletteCover() !== key) return; // the reveal may have waited for a mosaic transition
      this.pagePalette.set(palette);
      this.appRef.tick();
    };
    if (!window) return apply();
    await lenziRevealFrom(window, this.origin(window), apply, this.document, { shape: this.reveal() });
  }

  /**
   * Where the stain starts: the Play just pressed (the kit measures its middle once the new colours are there, so after
   * mosaic B's card has grown, wherever that Play has gone), else the point pressed, else the button that has the focus
   * (a key pressed, or a cover slow to be read), else none.
   */
  private origin(window: HTMLElement): LenziRevealOrigin {
    const pressed = this.pressed;
    if (pressed && this.document.defaultView && this.document.defaultView.performance.now() - pressed.at < 2000) {
      if (pressed.button && window.contains(pressed.button)) return pressed.button;
      return { x: pressed.x, y: pressed.y };
    }
    const focused = this.document.activeElement;
    return focused instanceof HTMLElement && window.contains(focused) ? focused : null;
  }
}
