import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute } from '@angular/router';

import { LenziBento, LenziBentoTile, LenziFigure, LenziFigureGrid, lenziPhone } from '@lenzi/ui-kit';
import { LenziGlassOption, LenziGlassSegmented, LenziGrainyBackground, LenziGrainyBlend, LenziSceneBackground } from '@lenzi/ui-kit/backgrounds';

import { CATEGORIES, DOCS } from '../../registry';
import { OVERVIEW_HERO_PHONE_SCENE, OVERVIEW_HERO_SCENE } from '../../scenes';

/** One way of bringing the grainy gradients into the home. */
export interface HomeGrainyProposal {
  id: 'violet' | 'aurora' | 'teal' | 'tile';
  label: string;
  /** What it is, in a sentence or two, under the screen. */
  words: string;
  /** The grainy gradients behind the page (none: the hero keeps its blobs, the grain is a tile of its own). */
  grainy: {
    base: string;
    colors: readonly string[];
    at: readonly (readonly [number, number])[];
    radius: number;
    /** Full up to this share of the reach, then falling along `full` (low: a soft light, never a disc). */
    inner: number;
    full: number;
    blend: LenziGrainyBlend;
    blendOpacity: number;
    grain: number;
    travel: number;
  } | null;
}

/**
 * The proposals (lenzi, 2026-12-07: "Fammi un mockup per introdurre dei grainy gradients nella home"). On the kit's
 * dark page the dots are screened in (multiply, the kit's default for white, darkens them away) and the grain is lighter
 * than on white; the colours are the theme's where it has them, the small blob's violet the hero scene's own.
 */
export const HOME_GRAINY_PROPOSALS: readonly HomeGrainyProposal[] = [
  {
    id: 'violet',
    label: 'Violet',
    words:
      "The hero's blobs become grainy gradients: the kit's deep violet where the large blob is, a duskier violet above " +
      'it; the right, with the words, stays dark. The grain and the dots stay still, the colours drift.',
    grainy: {
      base: '--mat-sys-surface',
      colors: ['--mat-sys-primary-container', '#4a2a9e'],
      at: [
        [0.18, 0.62],
        [0.44, 0.24],
      ],
      radius: 0.62,
      inner: 0.04,
      full: 1.3,
      blend: 'screen',
      blendOpacity: 0.4,
      grain: 0.45,
      travel: 0.6,
    },
  },
  {
    id: 'aurora',
    label: 'Aurora',
    words:
      "Deep violet low on the left, the tertiary's dark cyan high on the right, an indigo between them: a wider, quieter " +
      'light across the whole page, the words on the dark between them.',
    grainy: {
      base: '--mat-sys-surface-container-lowest',
      colors: ['--mat-sys-primary-container', '--mat-sys-tertiary-container', '#2a1f6e'],
      at: [
        [0.06, 0.96],
        [0.96, 0.04],
        [0.55, 0.5],
      ],
      radius: 0.7,
      inner: 0.04,
      full: 1.2,
      blend: 'screen',
      blendOpacity: 0.45,
      grain: 0.4,
      travel: 0.8,
    },
  },
  {
    id: 'teal',
    label: 'Teal',
    words:
      "The grainy page's dark teal (its demo's palette): two teals on near black, low on the left and high on the " +
      'right, the quietest of the four; the violet stays in the words and the buttons.',
    grainy: {
      base: '#08090a',
      colors: ['#074b57', '#074b57'],
      at: [
        [0.16, 0.78],
        [0.86, 0.2],
      ],
      radius: 0.62,
      inner: 0.04,
      full: 1.2,
      blend: 'screen',
      blendOpacity: 0.55,
      grain: 0.5,
      travel: 0.6,
    },
  },
  {
    id: 'tile',
    label: 'Tile',
    words:
      "The hero keeps its blobs; the grainy gradients come in as a tile of their own beside Scenes, alive, the kit's " +
      'newest background, opening its page.',
    grainy: null,
  },
];

/** Where the grain lies: behind the whole page, or behind the hero only, fading into the page under it. */
export type HomeGrainyPlace = 'page' | 'hero';

/** The home is laid out as on a window this wide, then shrunk to the screen (on a phone, at the phone's own width). */
const DESIGN_WIDTH = 1440;

/**
 * A mockup of the home with grainy gradients (lenzi, 2026-12-07: "Fammi un mockup per introdurre dei grainy gradients
 * nella home"): the overview's hero and its tiles on a screen, laid out at a window's width and shrunk to it, the
 * kit's LenziGrainyBackground behind them at the screen's own pixels (the grain and the dots at their real size). Four
 * proposals, the grain behind the whole page or the hero only, and the screen at the whole window. Not the home yet:
 * tried here first.
 */
@Component({
  selector: 'app-home-grainy-page',
  imports: [
    LenziBento,
    LenziBentoTile,
    LenziFigure,
    LenziFigureGrid,
    LenziGlassSegmented,
    LenziGrainyBackground,
    LenziSceneBackground,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './home-grainy-page.html',
  styleUrl: './home-grainy-page.css',
  host: { '(document:keydown.escape)': 'full.set(false)' },
})
export class HomeGrainyPage {
  private readonly phone = lenziPhone();

  protected readonly proposals: readonly LenziGlassOption<HomeGrainyProposal['id']>[] = HOME_GRAINY_PROPOSALS.map((p) => ({
    value: p.id,
    label: p.label,
  }));
  /** The address may choose them (`?proposal=aurora&where=hero`), so a proposal can be sent as a link. */
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly proposalId = signal<HomeGrainyProposal['id'] | null>(
    HOME_GRAINY_PROPOSALS.find((p) => p.id === this.query.get('proposal'))?.id ?? 'violet',
  );
  protected readonly proposal = computed(() => HOME_GRAINY_PROPOSALS.find((p) => p.id === this.proposalId()) ?? HOME_GRAINY_PROPOSALS[0]!);

  protected readonly places: readonly LenziGlassOption<HomeGrainyPlace>[] = [
    { value: 'page', label: 'Whole page' },
    { value: 'hero', label: 'Hero only' },
  ];
  protected readonly place = signal<HomeGrainyPlace | null>(this.query.get('where') === 'hero' ? 'hero' : 'page');

  /** The screen at the whole window (Escape, or Close, brings it back). */
  protected readonly full = signal(false);

  // the hero's numbers, as the overview counts them (every page: the mockup is not hidden from anyone)
  protected readonly components = DOCS.length;
  protected readonly categories = CATEGORIES.filter((category) => DOCS.some((doc) => doc.category === category)).length;

  protected readonly heroScene = OVERVIEW_HERO_SCENE;
  protected readonly heroPhoneScene = OVERVIEW_HERO_PHONE_SCENE;

  /** The screen's size, px, and the stage's: laid out at DESIGN_WIDTH (a phone: its own width) and shrunk to fit. */
  private readonly screenSize = signal({ width: DESIGN_WIDTH, height: 900 });
  protected readonly stage = computed(() => {
    const { width, height } = this.screenSize();
    const design = this.phone() ? width : Math.max(width, DESIGN_WIDTH);
    const scale = width / design;
    return { scale, height: height / scale };
  });
  /** The hero's height on the stage, as the home's: the window's less the top bar. */
  protected readonly heroHeight = computed(() => Math.max(420, this.stage().height - 112));
  /** The grain behind the hero only: its height on the screen, past the hero by the fade. */
  protected readonly heroGrainHeight = computed(() => (this.heroHeight() + 160) * this.stage().scale);

  private readonly screen = viewChild.required('screen', { read: ElementRef });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const element = this.screen().nativeElement as HTMLElement;
      if (typeof ResizeObserver !== 'function') return;
      const measure = () => this.screenSize.set({ width: element.clientWidth, height: element.clientHeight });
      measure();
      const watch = new ResizeObserver(measure);
      watch.observe(element);
      destroyRef.onDestroy(() => watch.disconnect());
    });
  }
}
