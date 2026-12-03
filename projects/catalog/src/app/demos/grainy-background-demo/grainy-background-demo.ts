import { Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';

import { GRAINY, GRAINY_BLENDS, GRAINY_MIXES, LENZI_DYNAMIC_LIGHT, LenziGrainyBackground, LenziGrainyBlend, LenziGrainyMix, LenziLit } from '@lenzi/ui-kit/backgrounds';

import { Values } from '../../registry';

/** The demo's palettes: lenzi's (the defaults) and the theme's, on the kit's dark page. */
export const GRAINY_PALETTES: Record<string, { base: string; colors: readonly string[] }> = {
  lenzi: { base: GRAINY.base, colors: GRAINY.colors },
  theme: { base: '--mat-sys-surface', colors: ['--mat-sys-primary', '--mat-sys-tertiary', '--mat-sys-secondary'] },
  teal: { base: '#08090a', colors: ['#074b57', '#074b57'] },
};

/** Where the colours are: the experiment's three, one in the middle, two in the corners. */
export const GRAINY_LAYOUTS: Record<string, readonly (readonly [number, number])[]> = {
  three: GRAINY.at,
  one: [[0.5, 0.5]],
  corners: [
    [1, 0],
    [-0.02, 1.02],
  ],
};

/** Grainy gradients behind this frame, with a lit card over them. */
@Component({
  selector: 'app-grainy-background-demo',
  // the kit's moving light, for this demo (off in the kit: lenzi, 2026-12-04, "togli anche highlight dinamici, e il glow dinamico")
  providers: [{ provide: LENZI_DYNAMIC_LIGHT, useValue: true }],
  imports: [LenziGrainyBackground, LenziLit, MatCardModule],
  templateUrl: './grainy-background-demo.html',
  styleUrl: './grainy-background-demo.css',
})
export class GrainyBackgroundDemo {
  readonly values = input<Values>({});

  protected readonly palette = computed(() => GRAINY_PALETTES[this.text('palette', 'lenzi')] ?? GRAINY_PALETTES['lenzi']);
  protected readonly spots = computed(() => {
    const at = GRAINY_LAYOUTS[this.text('layout', 'three')] ?? GRAINY.at;
    return at.slice(0, this.palette().colors.length);
  });
  protected readonly mix = computed(() => {
    const mix = this.text('mix', GRAINY.mix) as LenziGrainyMix;
    return GRAINY_MIXES.includes(mix) ? mix : GRAINY.mix;
  });
  protected readonly blend = computed(() => {
    const blend = this.text('blend', GRAINY.blend) as LenziGrainyBlend;
    return GRAINY_BLENDS.includes(blend) ? blend : GRAINY.blend;
  });

  protected num(key: string, otherwise: number): number {
    const value = Number(this.values()[key] ?? otherwise);
    return Number.isFinite(value) ? value : otherwise;
  }

  protected text(key: string, otherwise: string): string {
    return String(this.values()[key] ?? otherwise);
  }

  protected flag(key: string, otherwise: boolean): boolean {
    const value = this.values()[key];
    return value === undefined ? otherwise : value === true || value === 'true';
  }
}
