import { NgTemplateOutlet } from '@angular/common';
import { ApplicationRef, Component, DOCUMENT, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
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
  LenziCardTitleMotion,
  LenziCoverArt,
  LenziCoverFit,
  LenziMediaCard,
  LenziPalette,
  LenziPlayerBar,
  LenziPoint,
  LenziTrackList,
  lenziCoverColor,
  lenziPaletteStyle,
  lenziPaletteTone,
  lenziRevealFrom,
} from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { Card, FOLLOWED_ARTISTS, MY_PLAYLISTS, RECENTLY_PLAYED, byLine, mostPlayed, playedArtists, recentCards } from './spowk-gateway-data';
import { SpowkPlayback } from './spowk-playback';
import { SPOWK_CYAN_PHONE_SCENE, SPOWK_CYAN_SCENE } from './spowk-scene';
import { LenziMarquee } from '@lenzi/ui-kit';
import { PROPOSALS as TITLE_MOTIONS } from '../marquee-page/marquee-page';
import { CROPS } from '../spowk-crop-page/spowk-crop-page';
import { FADES } from '../spowk-fade-page/spowk-fade-page';
import { FONTS } from '../spowk-fonts-page/spowk-fonts-page';
import { LOWS } from '../spowk-low-page/spowk-low-page';
import { MOSAICS } from '../spowk-mosaic-page/spowk-mosaic-page';
import { SpowkMosaic, SpowkMosaicLayout, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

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
    note: 'As A, and the window takes the album’s tint, very low, and the scene behind turns to its hue: the frost of every card shows it. Everything coloured from the Play.',
  },
];

/** A scene in a palette's hue: its lamps the hue's (the large deep, the small light); null palette, the scene as it is. */
export function sceneIn(scene: LenziScene, palette: LenziPalette | null): LenziScene {
  if (!palette) return scene;
  const tone = (size: number) => (size >= 0.15 ? lenziPaletteTone(palette.hue, 0.64, 0.12) : lenziPaletteTone(palette.hue, 0.86, 0.09));
  return {
    ...scene,
    name: `${scene.name}, ${palette.primary}`,
    blobs: scene.blobs.map((blob) => {
      const size = (blob as { size?: number }).size ?? 0.2;
      const recoloured: Record<string, unknown> = { ...blob };
      if ('colour' in blob) recoloured['colour'] = tone(size);
      if ('colours' in blob) recoloured['colours'] = (blob.colours as string[]).map((_, i) => (i === 0 ? tone(size) : lenziPaletteTone(palette.hue, 0.58, 0.13)));
      return recoloured as unknown as (typeof scene.blobs)[number];
    }),
  };
}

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
  imports: [ChooseButton, LenziAlbumPalette, LenziCoverArt, LenziGlassSegmented, LenziLiquidGlass, LenziMarquee, LenziMediaCard, LenziPlayerBar, LenziSceneBackground, LenziTrackList, MatButtonModule, MatIconModule, MockupComment, NgTemplateOutlet, RouterLink, RouterLinkActive, SpowkMosaic],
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
    'Edge E (the dots at the foot), the strip of Playlists and albums with no panel and its arrows, mosaic B under it, the hero on liquid glass with the album’s tint very low. Still open, picked here: the title font, the low cards, the fade (Now, P progressive blur, Q softer mask), the covers in cells (Now, R round their detail, S whole) (each is chosen on its own page).';
  protected readonly proposals = PROPOSALS;
  protected readonly byLine = byLine;

  /** Recently played, A: the album played most among the last tracks, the artists played, the playlists and albums. */
  protected readonly most = mostPlayed(RECENTLY_PLAYED)!;
  protected readonly recentCount = RECENTLY_PLAYED.length;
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
  protected readonly fade = computed<LenziCardFade>(() => this.pickedFade() ?? ((this.choices.pages()['spowk-fade']?.option as LenziCardFade | undefined) || 'short'));

  protected readonly crops: LenziGlassOption<LenziCoverFit>[] = CROPS.map((crop) => ({ value: crop.key, label: crop.name.split(' ')[0]! }));
  protected readonly pickedCrop = signal<LenziCoverFit | null>(null);
  protected readonly coverFit = computed<LenziCoverFit>(() => this.pickedCrop() ?? ((this.choices.pages()['spowk-crop']?.option as LenziCoverFit | undefined) || SPOWK_CHOSEN.crop));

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
  /** The hero's track that plays: its first, while the hero's album is the one loaded. */
  protected readonly heroTrack = computed(() => (this.current() === this.most.card.id ? this.most.tracks[0]!.id : null));
  /** The hero's frost in its cover's colour, read from the picture. */
  protected readonly heroTint = signal<string | null>(null);

  /**
   * The album's colours on the whole home (lenzi, 2026-12-15: "una volta che usiamo il play tutto si colora da li
   * partendo dal play. (MANTENENDO I COLORI SINGOLI DEL PLAY PER LE CARD)"): the palette of the album started last, on
   * the window, grown as a circle from the Play pressed; paused, it stays; another album, the next. The cards keep their
   * own (their palette is on each card, nearer than the window's).
   */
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
  /** The hero or the artist pointed at (their titles slide then, on `hover`). */
  protected readonly pointedTitle = signal<string | null>(null);

  /** Whether a title off the cards (the hero's, an artist's) slides now. */
  protected titleRuns(card: Card): boolean {
    const motion = this.titleMotion();
    if (motion === 'hover') return this.pointedTitle() === card.id;
    if (motion === 'playing') return this.isPlaying(card);
    return true;
  }

  protected readonly colourKey = 'spowk-colour';
  protected readonly colourings = COLOURINGS;
  protected readonly colourOptions: LenziGlassOption<SpowkColouring>[] = COLOURINGS.map((c) => ({ value: c.key, label: c.name.slice(0, 1) }));
  protected readonly pickedColouring = signal<SpowkColouring | null>(null);
  protected readonly colouring = computed<SpowkColouring>(
    () => this.pickedColouring() ?? ((this.choices.pages()[this.colourKey]?.option as SpowkColouring | undefined) || SPOWK_CHOSEN.colouring),
  );
  /** The palette on the window: null until a Play starts (the theme's cyan). */
  readonly pagePalette = signal<LenziPalette | null>(null);
  /** The cover whose palette is on the window (or on its way), so the same album never changes it again. */
  private readonly paletteCover = signal<string | null | undefined>(undefined);
  protected readonly windowStyle = computed<Record<string, string>>(() => {
    const palette = this.pagePalette();
    if (!palette) return {};
    const style: Record<string, string> = {
      ...lenziPaletteStyle(palette),
      '--mat-sys-primary': palette.primary,
      '--mat-sys-on-primary': palette.onPrimary,
      '--mat-sys-primary-container': palette.container,
      '--mat-sys-on-primary-container': palette.onContainer,
    };
    if (this.colouring() === 'background') style['background-color'] = `color-mix(in srgb, ${palette.tint} 55%, var(--mat-sys-surface-container-lowest))`;
    return style;
  });
  private readonly backgroundPalette = computed(() => (this.colouring() === 'background' ? this.pagePalette() : null));
  protected readonly scene = computed(() => sceneIn(SPOWK_CYAN_SCENE, this.backgroundPalette()));
  protected readonly phoneScene = computed(() => sceneIn(SPOWK_CYAN_PHONE_SCENE, this.backgroundPalette()));

  private readonly window = viewChild<ElementRef<HTMLElement>>('window');
  private readonly reader = inject(LENZI_PALETTE_READER);
  private readonly appRef = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT);
  /** Where the last press on the window was, and when: the circle's middle. */
  private pressed: (LenziPoint & { at: number }) | null = null;

  constructor() {
    this.playback.queue.set([...this.recent, ...this.playlists]);
    const document = inject(DOCUMENT);
    afterNextRender(() => {
      this.playback.prepare();
      if (this.most.card.cover) void lenziCoverColor(this.most.card.cover, document).then((colour) => this.heroTint.set(colour));
    });
  }

  protected isPlaying(card: Card): boolean {
    return this.playback.isPlaying(card);
  }

  protected progress(card: Card | null): number {
    return this.playback.progress(card);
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
    this.pressed = { x: event.clientX, y: event.clientY, at: event.timeStamp };
  }

  /** Every card of the page by its id (the strip's and the mosaics' too): what plays, whichever card started it. */
  private readonly cardsById = computed(
    () => new Map([...this.recent, ...this.playlists, ...this.strip.flatMap((s) => s.cards), ...this.mosaicSections.flatMap((s) => s.cards), this.most.card].map((card) => [card.id, card])),
  );

  /** The album loaded takes the window, unless its colours are there already (a pause, a resume): whatever started it. */
  private readonly colourFromPlaying = effect(() => {
    const card = this.cardsById().get(this.current() ?? '');
    if (!card) return;
    untracked(() => {
      if (card.cover !== this.paletteCover()) void this.colourWith(card.cover);
    });
  });

  private async colourWith(cover: string): Promise<void> {
    this.paletteCover.set(cover);
    const palette = cover ? await this.reader(cover, this.document) : null;
    if (this.paletteCover() !== cover) return; // another album started meanwhile
    const window = this.window()?.nativeElement;
    const apply = () => {
      this.pagePalette.set(palette);
      this.appRef.tick();
    };
    if (!window) return apply();
    await lenziRevealFrom(window, this.origin(window), apply, this.document);
  }

  /** The circle's middle: the press just made, else the button that has the focus (a key pressed), else none. */
  private origin(window: HTMLElement): LenziPoint | null {
    const pressed = this.pressed;
    if (pressed && this.document.defaultView && this.document.defaultView.performance.now() - pressed.at < 2000) return pressed;
    const focused = this.document.activeElement;
    if (focused instanceof HTMLElement && window.contains(focused)) {
      const box = focused.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }
    return null;
  }
}
