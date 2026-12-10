import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { NgTemplateOutlet } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute } from '@angular/router';

import { LenziBento, LenziBentoTile, LenziFigure, LenziFigureGrid, lenziPhone } from '@lenzi/ui-kit';
import { LenziGlassOption, LenziGlassSegmented, LenziGrainyBackground, LenziGrainyBlend, LenziSceneBackground, liquidLookOf } from '@lenzi/ui-kit/backgrounds';

import { CATEGORIES, DOCS } from '../../registry';
import { FluidSource, FluidSpeckle } from '../../shared/fluid-speckle/fluid-speckle';
import { LiquidSpeckle } from '../../shared/liquid-speckle/liquid-speckle';
import { LowkName } from '../../shared/lowk-name/lowk-name';
import { OVERVIEW_HERO_PHONE_SCENE, OVERVIEW_HERO_SCENE } from '../../scenes';

/** The grainy gradients of a proposal: LenziGrainyBackground's inputs. */
export interface HomeGrain {
  base: string;
  colors: readonly string[];
  at: readonly (readonly [number, number])[];
  /** Where the colours are on a phone, if not where they are on a computer (the hero's blobs move there). */
  phoneAt?: readonly (readonly [number, number])[];
  radius: number;
  /** Full up to this share of the reach, then falling along `full` (low: a soft light, never a disc). */
  inner: number;
  full: number;
  blend: LenziGrainyBlend;
  blendOpacity: number;
  grain: number;
  grainContrast?: number;
  lumpy?: number;
  travel: number;
}

/**
 * How the grain and the hero's blobs make one picture (lenzi, 2026-12-07: "Qualcosa con ANCHE i blob ecc non togliere
 * lavoro già fatto"). Both draw an opaque picture, so one lies over the other through a CSS blend:
 * - `over`: the grain over the blobs, blended (`blend`);
 * - `under`: the blobs over the grain, blended;
 * - `below`: the blobs behind the page as now, the grain in a band behind the tiles, fading in under the hero;
 * - `tile`: the blobs as now, the grain in a tile of its own.
 */
export interface HomeBlobsWithGrain {
  arrange: 'over' | 'under' | 'below' | 'tile';
  blend: 'normal' | 'screen' | 'overlay' | 'soft-light';
}

/**
 * The blobs themselves made grainy (lenzi, 2026-12-07, of the proposals with a grain beside the blobs: "Non mi piacciono":
 * the colours and their places, and the two not mixing): no colour of the grain's own, the blobs' light turned to grain
 * where it is, following them, by a filter over the scene's picture.
 * The light is measured above the page's colour (the scene's base), so the page stays clean and the deep violet counts as
 * light.
 * - `dither`: where the light falls off it turns to dots, more and more sparse (the grainy gradients' way): a noise added
 *   to the light's brightness, then a sharp threshold. `spread` is how wide the band of light that turns to dots,
 *   `threshold` where it lies, `gain` how sharp the dots, `keep` how much of the smooth light stays under them, `blur`
 *   how soft the dots (the kit's grainBlur);
 * - `sparkle`: the light as it is, and where the noise passes the threshold a dot of it `boost` times brighter;
 * - `texture`: a grain over the light only, its brightness changed by `amount` of the noise.
 */
export interface HomeGrainFilter {
  kind: 'dither' | 'sparkle' | 'texture';
  /** feTurbulence's baseFrequency (smaller: larger dots) and octaves. */
  frequency: number;
  octaves: number;
  spread?: number;
  threshold?: number;
  gain?: number;
  keep?: number;
  blur?: number;
  boost?: number;
  amount?: number;
}

/** The page's colour under the blobs (--mat-sys-surface, #1f1f22), as the filter takes it: the light is what is above it. */
const SCENE_BASE = 0.13;

/**
 * Liquid speckle (lenzi, 2026-12-07, a poster of blue ink in speckles on white: "Roba simile a questa come sfondo"): the
 * LiquidSpeckle mockup's inputs. On the kit's dark page the ink is a colour on the dark, never dark on white.
 */
export interface HomeSpeckle {
  base: string;
  ink: string;
  ink2?: string;
  band: readonly [number, number, number];
  scale: number;
  cut: readonly [number, number];
  grain: number;
  edge: number;
  warp: number;
}

/**
 * Grainy smoke to play with (lenzi, 2026-12-07: "sarebbe carino averlo interagibile ... sempre grainy", then "più per
 * far sembrare che sia tipo fumo ... meno e meno popolato ... dal basso verso l'alto"): the FluidSpeckle mockup's
 * inputs. The smoke's colour at the foot (`ink`) and at the top (`ink2`).
 */
export interface HomeFluid {
  sources: readonly FluidSource[];
  base: string;
  ink: string;
  ink2: string;
  rise: number;
  fade: number;
  curl: number;
  cut: readonly [number, number];
  /** Held in the glass blob, as a ball of smoke (the motion finer there: \`cells\`). */
  inside?: boolean;
  cells?: number;
  /** Held in the glass: how hard it is stirred, thrown against the glass's sides and back. */
  stir?: number;
  /** Held in the glass: how fast it comes back to a band across the glass's middle (a share a second); none, no band. */
  band?: number;
  /** How opaque the smoke is at its thickest, 0 to 1; none, wholly. */
  opacity?: number;
  /** Held in the glass: how hard it holds together, as a liquid (px a second); none, it spreads as smoke. */
  cohesion?: number;
  /** How much of it is a soft haze round it (0 to 1); none, half. */
  haze?: number;
  /** Its tint turning slowly through a thin film's hues. */
  iridescent?: boolean;
  /** Held in the glass: thin filaments from its middle out to the glass, as in a plasma ball (how many). */
  filaments?: number;
}

/** Orb's smoke: held in the glass blob, a band across its middle, branching a little. */
const ORB_SMOKE: HomeFluid = {
  sources: [{ x: 0.5, width: 0.3, amount: 0.32 }],
  base: '--mat-sys-surface',
  ink: '#d9c8ff',
  ink2: '#9fe3ff',
  rise: 3,
  fade: 0,
  curl: 30,
  // a liquid's clear edge: thin is nothing, a little more is whole; no haze round it
  cut: [0.3, 0.8],
  haze: 0,
  inside: true,
  cells: 160,
  stir: 45,
  band: 1.6,
  // a little see-through (lenzi, 2026-12-10: "leggermente trasparente")
  opacity: 0.72,
  cohesion: 60,
  iridescent: true,
  // lenzi, 2026-12-10: "tipo quello che fa la tesla tower, si deve tipo attaccare ai bordi"
  filaments: 7,
};

/** Teal's smoke: much of it, in the theme's cyan; Soft's too, blurred. */
const TEAL_SMOKE: HomeFluid = {
  sources: [
    { x: 0.28, width: 0.08, amount: 1.3 },
    // at the right edge: the hero's words, between the two, stay readable
    { x: 0.93, width: 0.07, amount: 1.1 },
  ],
  base: '--mat-sys-surface',
  ink: '#00b8bc',
  ink2: '#6fd8e4',
  rise: 40,
  fade: 0.12,
  curl: 24,
  cut: [0.05, 1.6],
};

/** One way of bringing the grainy gradients into the home. */
export interface HomeGrainyProposal {
  id: 'fluid-plume' | 'fluid-haze' | 'fluid-threads' | 'fluid-teal' | 'fluid-soft' | 'fluid-orb' | 'ink-violet' | 'ink-smoke' | 'ink-duo' | 'ink-melt' | 'dust' | 'sparkle' | 'veil' | 'texture' | 'violet' | 'aurora' | 'teal' | 'glow' | 'halo' | 'film' | 'below' | 'tile';
  /** The blobs made grainy; the grain with the blobs; the grain alone, in their place. */
  set: HomeGrainySet;
  label: string;
  /** What it is, in a sentence or two, under the screen. */
  words: string;
  grainy: HomeGrain | null;
  /** With the blobs: how the two lie together. */
  blobs?: HomeBlobsWithGrain;
  /** The blobs made grainy: the filter over their picture. */
  filter?: HomeGrainFilter;
  /** Liquid speckle: flowing ink in its place. */
  speckle?: HomeSpeckle;
  /** A grainy liquid the pointer moves. */
  fluid?: HomeFluid;
  /** The smoke blurred (and the blobs too, if chosen). */
  soft?: boolean;
  /** Liquid speckle made of the hero's blobs: bent by a slow noise, blurred, speckled. */
  melt?: boolean;
}

/** The liquid with the hero's blobs in it, or alone. */
export type HomeFluidWith = 'blobs' | 'alone';

/** Fluid: the grain on the smoke only, or on the blobs too. */
export type HomeGrainOn = 'smoke' | 'both';

/** Soft: the smoke blurred, or the smoke and the blobs. */
export type HomeBlur = 'smoke' | 'both';

/** Fluid: the frame made of dots, or left smooth (lenzi, 2026-12-10: "Non granare la simulazione", then "fammi un toggle"). */
export type HomeTexture = 'grain' | 'smooth';

export type HomeGrainySet = 'fluid' | 'ink' | 'grainy' | 'blobs' | 'grain';

/** The grain of the Tile proposal, in its tile. */
export const HOME_GRAINY_TILE: HomeGrain = {
  base: '--mat-sys-surface-container-lowest',
  colors: ['--mat-sys-primary-container', '#4a2a9e', '--mat-sys-tertiary-container'],
  at: [
    [0.12, 0.9],
    [0.55, 0.2],
    [0.98, 0.85],
  ],
  radius: 1.1,
  inner: 0.04,
  full: 1.2,
  blend: 'screen',
  blendOpacity: 0.5,
  grain: 0.45,
  travel: 1,
};

/**
 * The proposals (lenzi, 2026-12-07: "Fammi un mockup per introdurre dei grainy gradients nella home", then "Qualcosa con
 * ANCHE i blob ecc non togliere lavoro già fatto, come al solito diverse proposte tutte diverse"). On the kit's dark page
 * the dots are screened in (multiply, the kit's default for white, darkens them away) and the grain is lighter than on
 * white; the colours are the theme's where it has them, the blobs' own where they are the hero scene's.
 */
export const HOME_GRAINY_PROPOSALS: readonly HomeGrainyProposal[] = [
  // grainy smoke rising from the foot, round the blobs: move the pointer over the screen to blow it
  {
    id: 'fluid-plume',
    set: 'fluid',
    label: 'Plume',
    words:
      'One plume of violet smoke rising from under the name: it meets the large blob, parts round it and curls on up, ' +
      'thinning into fewer and fewer speckles until it leaves at the top. The pointer blows it.',
    grainy: null,
    fluid: {
      sources: [{ x: 0.3, width: 0.045, amount: 1 }],
      base: '--mat-sys-surface',
      ink: '#7b3cf2',
      ink2: '#b89cf0',
      rise: 45,
      fade: 0.3,
      curl: 22,
      cut: [0.05, 1.1],
    },
  },
  {
    id: 'fluid-haze',
    set: 'fluid',
    label: 'Haze',
    words:
      'A haze breathed in along the whole foot of the screen, unevenly, rising slowly between the blobs: dense ' +
      'speckles low down, only a few high up.',
    grainy: null,
    fluid: {
      sources: [
        { x: 0.06, width: 0.05, amount: 0.6 },
        { x: 0.22, width: 0.05, amount: 0.8 },
        { x: 0.4, width: 0.05, amount: 0.5 },
        { x: 0.58, width: 0.05, amount: 0.7 },
        { x: 0.76, width: 0.05, amount: 0.5 },
        { x: 0.94, width: 0.05, amount: 0.6 },
      ],
      base: '--mat-sys-surface-container-lowest',
      ink: '#6a3ad0',
      ink2: '#8f7cc0',
      rise: 30,
      fade: 0.45,
      curl: 16,
      cut: [0.05, 1.3],
    },
  },
  {
    id: 'fluid-threads',
    set: 'fluid',
    // one short word: five proposals fit a phone's row only so
    label: 'Wisps',
    words:
      'Three thin threads, as of incense, rising straight, then wavering and breaking into curls of lilac speckles ' +
      'as they go up and round the blobs.',
    grainy: null,
    fluid: {
      sources: [
        { x: 0.12, width: 0.012, amount: 1 },
        { x: 0.47, width: 0.012, amount: 0.9 },
        { x: 0.82, width: 0.012, amount: 1 },
      ],
      base: '--mat-sys-surface',
      ink: '#c4a8ff',
      ink2: '#8a6ad8',
      rise: 60,
      fade: 0.25,
      curl: 40,
      cut: [0.04, 0.9],
    },
  },
  {
    id: 'fluid-teal',
    set: 'fluid',
    label: 'Teal',
    words:
      'Much more smoke, in the theme\'s cyan (its third colour) so it stands apart from the violet blobs: two broad ' +
      'plumes, under the name and at the right edge, slow to thin, filling the space round the blobs and lingering ' +
      'higher up before they leave.',
    grainy: null,
    fluid: TEAL_SMOKE,
  },
  {
    id: 'fluid-soft',
    set: 'fluid',
    label: 'Soft',
    words:
      "Teal's smoke blurred, its speckles melted into a soft haze; with Blur, the blobs blurred too, or kept sharp, " +
      'to see which to keep.',
    grainy: null,
    fluid: TEAL_SMOKE,
    soft: true,
  },
  {
    id: 'fluid-orb',
    set: 'fluid',
    label: 'Orb',
    words:
      'The smoke held in the glass blob, a ball with smoke inside: it rises from its foot to a band across the middle ' +
      "and lies there, swirling; push it and it bounces off the glass, then comes back to the band. The ball's edge " +
      'bends it, and it moves and turns with the ball.',
    grainy: null,
    fluid: ORB_SMOKE,
  },
  // liquid speckle, after lenzi's poster: ink that flows, dissolving into speckles, a still speckle over everything
  {
    id: 'ink-violet',
    set: 'ink',
    label: 'Violet',
    words:
      "The poster's ink in the kit's violet on the dark page: it flows slowly in a column under the name, soft, its " +
      'edges dissolving into speckles; a still speckle over the whole page. The words on the right stay on the dark.',
    grainy: null,
    speckle: {
      base: '--mat-sys-surface',
      ink: '#6a1fd6',
      band: [0.26, 0.17, 0.2],
      scale: 1.2,
      cut: [0.45, 0.9],
      grain: 0.035,
      edge: 0.75,
      warp: 2.6,
    },
  },
  {
    id: 'ink-smoke',
    set: 'ink',
    label: 'Smoke',
    words:
      'A pale lilac on near black, thinner and more bent, like smoke: less of it, nearly all speckles, whole only ' +
      'where it is thickest.',
    grainy: null,
    speckle: {
      base: '--mat-sys-surface-container-lowest',
      ink: '#a98be0',
      band: [0.2, 0.12, 0.2],
      scale: 1.5,
      cut: [0.75, 1.15],
      grain: 0.03,
      edge: 0.95,
      warp: 3.6,
    },
  },
  {
    id: 'ink-duo',
    set: 'ink',
    label: 'Duo',
    words:
      'Two inks in one flow: the violet, and a dark cyan where the flow turns the other way; wider, across the middle, ' +
      'the two meeting in speckles.',
    grainy: null,
    speckle: {
      base: '--mat-sys-surface',
      ink: '#6a1fd6',
      ink2: '#0b8a8a',
      band: [0.4, 0.3, 0.22],
      scale: 1.3,
      cut: [0.45, 0.9],
      grain: 0.035,
      edge: 0.75,
      warp: 2.2,
    },
  },
  {
    id: 'ink-melt',
    set: 'ink',
    label: 'Melt',
    words:
      "The hero's own blobs, melted into the poster's ink: bent into strokes by a slow noise, their edges dissolving " +
      'into speckles; they move as the blobs do.',
    grainy: null,
    melt: true,
  },
  // the blobs made grainy: their own colours, where they are
  {
    id: 'dust',
    set: 'grainy',
    label: 'Dust',
    words:
      "Each blob's glow turns to dust as it falls off: dense near the blob, sparser and sparser into the dark; the " +
      "blobs' middles stay whole. Their own colours, where they are, moving with them.",
    grainy: null,
    filter: { kind: 'dither', frequency: 0.75, octaves: 2, spread: 0.4, threshold: 0.18, gain: 14, keep: 0, blur: 0.35 },
  },
  {
    id: 'sparkle',
    set: 'grainy',
    label: 'Sparkle',
    words:
      'The blobs smooth as they are, and in their light a dust of brighter dots of their own colour, thicker where the ' +
      'light is: it glitters as they move.',
    grainy: null,
    filter: { kind: 'sparkle', frequency: 0.9, octaves: 2, spread: 0.6, threshold: 0.62, gain: 20, blur: 0.3, boost: 0.7 },
  },
  {
    id: 'veil',
    set: 'grainy',
    label: 'Veil',
    words:
      'Half of the light as it is, half of it dust: the blobs keep their soft glow, a fine grain lies along it and ' +
      'spills a little past it.',
    grainy: null,
    filter: { kind: 'dither', frequency: 0.75, octaves: 2, spread: 0.9, threshold: 0.32, gain: 14, keep: 0.35, blur: 0.4 },
  },
  {
    id: 'texture',
    set: 'grainy',
    label: 'Texture',
    words:
      'No dots: the light of the blobs takes a grain, as a photograph on film, stronger where they are brighter; the dark ' +
      'page round them stays clean.',
    grainy: null,
    filter: { kind: 'texture', frequency: 0.85, octaves: 3, amount: 0.9 },
  },
  // with the blobs: the hero's scene as it is, and the grain with it
  {
    id: 'glow',
    set: 'blobs',
    label: 'Glow',
    words:
      'The blobs shed grainy light: round each one a dim glow of its violet, its dots spilling out as dust, screened ' +
      'over the scene, so the blobs stay as they are and the dark round them takes a grain of their light.',
    grainy: {
      base: '#000000',
      colors: ['#3a0a7a', '#3d2a80'],
      at: [
        [0.19, 0.46],
        [0.42, 0.26],
      ],
      phoneAt: [
        [0.45, 0.26],
        [0.8, 0.38],
      ],
      radius: 0.5,
      inner: 0.04,
      full: 1.2,
      blend: 'screen',
      blendOpacity: 0.5,
      grain: 0.5,
      lumpy: 0.9,
      travel: 0.3,
    },
    blobs: { arrange: 'over', blend: 'screen' },
  },
  {
    id: 'halo',
    set: 'blobs',
    label: 'Halo',
    words:
      'The blobs on the left as they are; on the right, behind the words, a grainy dusk of the dark cyan and the deep ' +
      'violet. The blobs are screened over it, so where they meet it the two lights add up.',
    grainy: {
      base: '#000000',
      colors: ['--mat-sys-tertiary-container', '--mat-sys-primary-container'],
      at: [
        [0.92, 0.1],
        [0.78, 0.92],
      ],
      phoneAt: [
        [0.1, 0.7],
        [0.9, 0.95],
      ],
      radius: 0.62,
      inner: 0.04,
      full: 1.2,
      blend: 'screen',
      blendOpacity: 0.5,
      grain: 0.45,
      travel: 0.8,
    },
    blobs: { arrange: 'under', blend: 'screen' },
  },
  {
    id: 'film',
    set: 'blobs',
    label: 'Film',
    words:
      'Nothing moves differently: a film of grain over the whole page, blended as overlay on a neutral grey, so the ' +
      "blobs' light takes its texture and the dark stays dark. The quietest way to have both.",
    grainy: {
      base: '#808080',
      colors: ['#808080'],
      at: [[0.5, 0.5]],
      radius: 1,
      inner: 0.5,
      full: 1,
      blend: 'normal',
      blendOpacity: 0.25,
      grain: 0.9,
      grainContrast: 3,
      travel: 0,
    },
    blobs: { arrange: 'over', blend: 'overlay' },
  },
  {
    id: 'below',
    set: 'blobs',
    label: 'Below',
    words:
      "The hero is the blobs' as now; scrolling down, the tiles come in over a grainy dusk of violet and cyan that fades " +
      'in under the hero: the blobs for the welcome, the grain for the rest of the page.',
    grainy: {
      base: '--mat-sys-surface',
      colors: ['--mat-sys-primary-container', '--mat-sys-tertiary-container', '#2a1f6e'],
      at: [
        [0.08, 0.7],
        [0.95, 0.3],
        [0.5, 0.95],
      ],
      radius: 0.7,
      inner: 0.04,
      full: 1.2,
      blend: 'screen',
      blendOpacity: 0.45,
      grain: 0.4,
      travel: 0.8,
    },
    blobs: { arrange: 'below', blend: 'normal' },
  },
  {
    id: 'tile',
    set: 'blobs',
    label: 'Tile',
    words:
      "The hero keeps its blobs; the grainy gradients come in as a tile of their own beside Scenes, alive, the kit's " +
      'newest background, opening its page.',
    grainy: HOME_GRAINY_TILE,
    blobs: { arrange: 'tile', blend: 'normal' },
  },
  // the grain alone, in place of the blobs (the first mockup)
  {
    id: 'violet',
    set: 'grain',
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
    set: 'grain',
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
    set: 'grain',
    label: 'Teal',
    words:
      "The grainy page's dark teal (its demo's palette): two teals on near black, low on the left and high on the " +
      'right, the quietest of the three; the violet stays in the words and the buttons.',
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
];

/** Where the grain lies: behind the whole page, or behind the hero only, fading into the page under it. */
export type HomeGrainyPlace = 'page' | 'hero';

/** The home is laid out as on a window this wide, then shrunk to the screen (on a phone, at the phone's own width). */
const DESIGN_WIDTH = 1440;

/**
 * A mockup of the home with grainy gradients (lenzi, 2026-12-07: "Fammi un mockup per introdurre dei grainy gradients
 * nella home"): the overview's hero and its tiles on a screen, laid out at a window's width and shrunk to it, the
 * kit's LenziGrainyBackground behind them at the screen's own pixels (the grain and the dots at their real size). Two
 * sets of proposals: with the hero's blobs (the grain over them, under them, below the hero, in a tile), and the grain
 * alone in their place (behind the whole page or the hero only). The screen at the whole window too. Not the home yet:
 * tried here first.
 */
@Component({
  selector: 'app-home-grainy-page',
  imports: [
    LenziBento,
    LenziBentoTile,
    LenziFigure,
    LenziFigureGrid,
    LowkName,
    LenziGlassSegmented,
    LenziGrainyBackground,
    LenziSceneBackground,
    FluidSpeckle,
    LiquidSpeckle,
    MatButtonModule,
    MatIconModule,
    NgTemplateOutlet,
  ],
  templateUrl: './home-grainy-page.html',
  styleUrl: './home-grainy-page.css',
  host: { '(document:keydown.escape)': 'full.set(false)' },
})
export class HomeGrainyPage {
  private readonly phone = lenziPhone();

  protected readonly sets: readonly LenziGlassOption<HomeGrainySet>[] = [
    // one short word each: five fit a phone's row only so (the control's room for its capsule reaches 16 px past it,
    // and a row as wide as the phone's scrolls the page sideways)
    { value: 'fluid', label: 'Fluid' },
    { value: 'ink', label: 'Ink' },
    { value: 'grainy', label: 'Blobs' },
    { value: 'blobs', label: 'Both' },
    { value: 'grain', label: 'Alone' },
  ];

  /** The address may choose them (`?proposal=aurora&where=hero`), so a proposal can be sent as a link. */
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  private readonly asked = HOME_GRAINY_PROPOSALS.find((p) => p.id === this.query.get('proposal'));

  protected readonly set = signal<HomeGrainySet | null>(this.asked?.set ?? 'fluid');
  /** The chosen proposal of each set: going to another set and back finds it again. */
  private readonly chosen = signal<Record<HomeGrainySet, HomeGrainyProposal['id']>>({
    fluid: this.asked?.set === 'fluid' ? this.asked.id : 'fluid-plume',
    ink: this.asked?.set === 'ink' ? this.asked.id : 'ink-violet',
    grainy: this.asked?.set === 'grainy' ? this.asked.id : 'dust',
    blobs: this.asked?.set === 'blobs' ? this.asked.id : 'glow',
    grain: this.asked?.set === 'grain' ? this.asked.id : 'violet',
  });
  protected readonly proposals = computed<readonly LenziGlassOption<HomeGrainyProposal['id']>[]>(() =>
    HOME_GRAINY_PROPOSALS.filter((p) => p.set === (this.set() ?? 'fluid')).map((p) => ({ value: p.id, label: p.label })),
  );
  protected readonly proposalId = computed(() => this.chosen()[this.set() ?? 'fluid']);
  protected choose(id: HomeGrainyProposal['id'] | null): void {
    if (id) this.chosen.update((chosen) => ({ ...chosen, [this.set() ?? 'fluid']: id }));
  }
  protected readonly proposal = computed(() => HOME_GRAINY_PROPOSALS.find((p) => p.id === this.proposalId()) ?? HOME_GRAINY_PROPOSALS[0]!);
  /** How the grain lies with the blobs (null: the grain alone, or the blobs made grainy). */
  protected readonly arrange = computed(() => this.proposal().blobs?.arrange ?? null);
  /** The filter that makes the blobs grainy, with every number it needs (null: another set). */
  protected readonly filter = computed(() => {
    const f = this.proposal().filter;
    if (!f) return null;
    const spread = f.spread ?? 0.5;
    const gain = f.gain ?? 12;
    const amount = f.amount ?? 0.8;
    const keep = f.keep ?? 0;
    return {
      ...f,
      // the light above the page's colour, 0..1, and back
      above: { slope: 1 / (1 - SCENE_BASE), intercept: -SCENE_BASE / (1 - SCENE_BASE) },
      back: { slope: 1 - SCENE_BASE, intercept: SCENE_BASE },
      spread,
      // the noise centred on the light: sum = light + spread × (noise − ½)
      offset: -spread / 2,
      gain,
      // the threshold: mask = gain × (sum − threshold)
      intercept: -gain * (f.threshold ?? 0.2),
      blur: f.blur ?? 0,
      dots: 1 - keep,
      keep,
      boost: f.boost ?? 1,
      // texture: light × (amount × noise + 1 − amount ⁄ 2), the same light on average
      amount,
      rest: 1 - amount / 2,
    };
  });
  /** Where the chosen grain's colours are: on a phone where the blobs are there. */
  protected readonly grainAt = computed(() => {
    const grain = this.proposal().grainy;
    return grain ? (this.phone() && grain.phoneAt ? grain.phoneAt : grain.at) : [];
  });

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

  /** The liquid with the hero's blobs in it (lenzi, 2026-12-07: "Falla interagire con i blob"), or alone. */
  protected readonly fluidWiths: readonly LenziGlassOption<HomeFluidWith>[] = [
    { value: 'blobs', label: 'Blobs' },
    { value: 'alone', label: 'Liquid only' },
  ];
  protected readonly fluidWith = signal<HomeFluidWith | null>(this.query.get('with') === 'alone' ? 'alone' : 'blobs');

  /**
   * Fluid: the grain on the smoke only, or on the blobs too (lenzi, 2026-12-07: "farmi una versione se mettere il grain
   * anche su i blob o solo su questo").
   */
  protected readonly grainOns: readonly LenziGlassOption<HomeGrainOn>[] = [
    { value: 'smoke', label: 'Smoke only' },
    { value: 'both', label: 'Smoke and blobs' },
  ];
  protected readonly grainOn = signal<HomeGrainOn | null>(this.query.get('grain') === 'both' ? 'both' : 'smoke');

  /** Fluid: grainy or smooth. */
  protected readonly textures: readonly LenziGlassOption<HomeTexture>[] = [
    { value: 'grain', label: 'Grain' },
    { value: 'smooth', label: 'Smooth' },
  ];
  protected readonly texture = signal<HomeTexture | null>(this.query.get('texture') === 'smooth' ? 'smooth' : 'grain');

  /** Soft: what is blurred (lenzi, 2026-12-07: "vedo se tenere solo il fumo è sfocato o anche i blob"). */
  protected readonly blurs: readonly LenziGlassOption<HomeBlur>[] = [
    { value: 'smoke', label: 'Smoke' },
    { value: 'both', label: 'Smoke and blobs' },
  ];
  protected readonly blur = signal<HomeBlur | null>(this.query.get('blur') === 'both' ? 'both' : 'smoke');
  /** The scene under the liquid, whose blobs it flows round (none: the liquid alone). */
  protected readonly fluidScene = viewChild<LenziSceneBackground>('fluidScene');
  /** Grain "Smoke and blobs": the scene's layer, whose picture the smoke makes grainy with its own (made from the frame). */
  private readonly fluidSceneLayer = viewChild<ElementRef<HTMLElement>>('fluidSceneLayer');
  /** The scene drawn by the smoke's canvas (its own layer unseen): its grain from the whole frame, or the smoke held in its glass. */
  protected readonly sceneInSmoke = computed(() => this.grainOn() === 'both' || this.proposal().fluid?.inside === true);
  protected readonly fluidFrame = computed(() => (this.sceneInSmoke() ? (this.fluidSceneLayer()?.nativeElement ?? null) : null));
  /** Orb: the glass blob's index in the scene, which holds the smoke; -1 none. */
  protected readonly fluidInside = computed(() =>
    this.proposal().fluid?.inside ? (this.phone() ? this.heroPhoneScene : this.heroScene).blobs.findIndex((blob) => blob.material === 'glass') : -1,
  );
  /** The blobs the smoke passes under, in the scene's order: the glass (lenzi, 2026-12-07: "Fai che passi sotto il
   *  blob di vetro"). */
  protected readonly fluidUnder = computed(() =>
    (this.phone() ? this.heroPhoneScene : this.heroScene).blobs.map((blob) => blob.material === 'glass'),
  );
  /** The scene's liquid glass, whose bending the smoke under it shows (lenzi, 2026-12-07: "Il vetro ignora il fumo"). */
  protected readonly fluidGlass = computed(() => {
    const scene = this.phone() ? this.heroPhoneScene : this.heroScene;
    return liquidLookOf(scene.glass, scene.liquid);
  });
  /** Each blob's light, in the scene's order: a lamp's colour lights the ink near it; the glass lights nothing. */
  protected readonly fluidLights = computed(() =>
    (this.phone() ? this.heroPhoneScene : this.heroScene).blobs.map((blob) => (blob.material === 'lamp' ? (blob.colour ?? null) : null)),
  );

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
  /** The grain below the hero (Below): where it starts on the screen, a little before the hero's foot, to fade in. */
  protected readonly belowTop = computed(() => (this.heroHeight() - 200) * this.stage().scale);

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
