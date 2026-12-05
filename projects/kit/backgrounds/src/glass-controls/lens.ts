// The glass a control's thumb is (lenzi, 2026-11-25: Apple's switch, "quando clicchi va alla prossima opzione diventando
// vetro"; kube.io's switch, read from its code: one thumb, always glass under a white fill; held, the fill goes to 10%,
// the thumb grows and bends more, 0.4 to 0.9 of its bending). One Liquid Glass for the thumb, drawn for its own size
// (a scale animation keeps it). A plain module (no schematic makes one).
import { DOCUMENT, DestroyRef, afterNextRender, inject } from '@angular/core';

import { LenziLiquidEverywhere } from '../liquid-glass/liquid-everywhere';
import { LIQUID_GLASS_SETTINGS, LenziLiquidGlassSettings, LenziLiquidSurface, refracts } from '../liquid-glass/liquid-surface';

/**
 * The thumb's optics: kube.io's switch (a lip bezel, blur 0.2, specular 0.5 and 6), thicker and bending more, so the
 * glass shows on something as small as a thumb (lenzi, 2026-11-26: "configura gli elementi più piccoli per fare in modo che l'effetto liquidglass si veda meglio, come lo slider, toggle ecc."): thickness 36 (kube.io's 22), refraction 1.5.
 */
export const LENS_SETTINGS: LenziLiquidGlassSettings = {
  ...LIQUID_GLASS_SETTINGS,
  // convex, not kube.io's lip: bending this much, a lip's concave middle took pixels from past the thumb's edge, where
  // nothing is, and drew a box inside it (lenzi, 2026-11-26: "ci sono dei problemi con questi selettori ... hanno un
  // quadratino sopra"); a convex bezel takes from inside
  surface: 'squircle',
  bezel: 12,
  thickness: 36,
  refraction: 1.5,
  blur: 0.2,
  specularOpacity: 0.5,
  specularSaturation: 6,
  // highlights only, no line all round (lenzi, 2026-11-26, his general rule: "si possono scegliere o gli highlight o un
  // bordo su un elemento"; 2026-11-27, of a slider's lens: "sti cazzo di bordi non sono come ti ho chiesto ieri"): its
  // edge lights where what is under it is bright, as every glass's (it was 0.45, a line all round, from 2026-11-26: "si
  // vede poco")
  lightBase: 0,
  // lit by what under it is brighter than round it (lenzi, 2026-11-27: a capsule on its light track lit all round, a ring
  // again): the light gathered close round each point (what lights a thumb is thin, a slider's wave under its edge), the
  // surroundings over 12 px (`lightAround`)
  lightReach: 3,
  lightAround: 12,
  // a real pill: curved to its middle (lenzi, 2026-11-26: "più rotonde sopra come una pillola vera, senza che si tagli a
  // metà")
  dome: true,
  // seen whole (held), each pixel of what it bends from sixteen points (lenzi, 2026-12-01: "Prediligi solo la qualità
  // adesso"); and kube.io's specular layer: its rim shows what it bends there, saturated (lenzi, 2026-12-01, kube.io's
  // slider: "come mai il nostro non ha questa specie di riflesso?")
  fine: 'held',
  reflection: 1,
};

/**
 * The glass of a capsule that slides over words (a segmented control's, the tab bar's): a flat middle, not a dome (lenzi,
 * 2026-11-26, a segmented control's capsule and a thumb over a label: "non so cosa succede con il testo": a dome
 * magnifies what is under all of it, and words under it came out large and doubled). Its middle shows the words as they
 * are, its bezel bends them at its edge.
 */
export const CAPSULE_SETTINGS: LenziLiquidGlassSettings = { ...LENS_SETTINGS, dome: false, reflection: 0 };

/**
 * The glass of the tab bar's lens, the App Store's (lenzi, 2026-12-05, two videos of it held and dragged: "Look at it
 * better please, make a mockup in a dedicated page", then of the mockup: "replace it with the one we use now"): a
 * capsule, its middle flat, showing the tabs as they are; a rim 12 px wide, thick glass bending hard, that takes the tabs
 * from farther in and curves them round its edge; thin colour fringes on it; and all it shows in the accent
 * (`inColour`). Tried on the catalog's Tab lens page. Before, from the same day, a dome ("deve diventare sferica e
 * voglio un po' di aberration": the videos showed it is not one). Its rim shows no reflection (no line all round).
 */
export const TAB_LENS_SETTINGS: LenziLiquidGlassSettings = {
  ...LENS_SETTINGS,
  dome: false,
  surface: 'squircle',
  bezel: 12,
  thickness: 44,
  refraction: 1.6,
  chromaticAberration: 0.6,
  inColour: true,
  reflection: 0,
};

/** How much larger than its tab the tab bar's lens is while it moves or is held (the App Store's: out of the bar). */
export const TAB_LENS_GROW = 1.3;

/**
 * How much of its bending a thumb shows at rest and while held (kube.io's: 0.4 and 0.9; 2026-11-26: 0.8 and 1.2, the
 * glass seen at rest too, a thumb's fill there only milky: `--lenzi-glass-rest`).
 */
export const LENS_BENDING = { rest: 0.8, held: 1.2 } as const;

/** A thumb's glass, once it is in the page. */
export interface LenziGlassLens {
  /** How much of its bending it shows, 0 to 1. */
  bending(share: number): void;
  /**
   * Seen whole (held, its fill gone): a dome takes each pixel at sixteen points (FINE_TAPS); false, back to two once it
   * is hidden again (FINE_LINGER after: the fill coming back, the glass fading).
   */
  fine(on: boolean): void;
  /** Its filter again, for settings that changed (a knob's shape, frozen when it is held). */
  refresh(): void;
}

/** How long a thumb's glass stays fine after it is let go, ms: its fill comes back, its glass fades (≤ 420 + 180). */
export const FINE_LINGER = 640;

/**
 * Makes `element()` a Liquid Glass thumb once it is in the page (Chromium bends; elsewhere the control's CSS blurs).
 * Call it where `inject()` works (a field, a constructor). Redraws when its own size changes. `always`: glass seen all the
 * time, not only while it is used (the search field, the bar's capsules): inside a glass surface it is none, its own fill
 * only (`lenzi-glass-always`; never glass on glass: lenzi, 2026-12-01, "Solo mai vetro su vetro"). A thumb's glass, seen
 * while it is used, stays glass there (Apple's controls in the content layer).
 *
 * Glass seen all the time is Liquid Glass only in an app made of it (`provideLenziLiquidGlass()`); elsewhere it is the
 * kit's frosted glass (`lenzi-glass-frosted`; lenzi, 2026-12-03: "per ora possiamo tenere il glass solo come gimmick,
 * lasciando il lavoro alla GPU", "preferendo una sfumatura classica, ma mantenendo il funzionamento degli attuali
 * componenti che usano il glass in questa maniera"): only what moves bends.
 */
export function glassLens(
  element: () => HTMLElement | undefined,
  settings: LenziLiquidGlassSettings | (() => LenziLiquidGlassSettings) = LENS_SETTINGS,
  rest: number = LENS_BENDING.rest,
  always = false,
): LenziGlassLens {
  const read = typeof settings === 'function' ? settings : () => settings;
  const document = inject(DOCUMENT);
  const destroyRef = inject(DestroyRef);
  const everywhere = inject(LenziLiquidEverywhere);
  let surface: LenziLiquidSurface | null = null;
  let resize: ResizeObserver | null = null;
  let share = rest;
  let fine = false;
  let lingering: ReturnType<typeof setTimeout> | null = null;
  afterNextRender(() => {
    const target = element();
    if (target && always) target.classList.add('lenzi-glass-always');
    if (target && always && !everywhere.on()) {
      target.classList.add('lenzi-glass-frosted');
      return;
    }
    if (!target || !refracts(document.defaultView)) return;
    // on itself, not on a layer: a thumb holds no glass, and its fill lies over its glass (glassPlace)
    surface = new LenziLiquidSurface(target, document, read, false);
    surface.bending(share);
    surface.fine(fine);
    surface.build();
    if (typeof ResizeObserver === 'function') {
      resize = new ResizeObserver(() => surface?.build());
      resize.observe(target);
    }
  });
  destroyRef.onDestroy(() => {
    if (lingering) clearTimeout(lingering);
    resize?.disconnect();
    surface?.destroy();
  });
  return {
    bending(value: number): void {
      share = value;
      surface?.bending(value);
    },
    fine(on: boolean): void {
      if (lingering) clearTimeout(lingering);
      lingering = null;
      if (on) {
        fine = true;
        surface?.fine(true);
        return;
      }
      if (!fine) return;
      lingering = setTimeout(() => {
        lingering = null;
        fine = false;
        surface?.fine(false);
      }, FINE_LINGER);
    },
    refresh(): void {
      surface?.build();
    },
  };
}
