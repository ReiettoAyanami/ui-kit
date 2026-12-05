import { Component, signal } from '@angular/core';

/** A display font tried for the overview's title. */
export interface DisplayFont {
  name: string;
  /** Its CSS family. */
  family: string;
  /** The weight it is shown in. */
  weight: number;
  /** What it is like, in a few words. */
  note: string;
}

/**
 * The square display fonts proposed for the overview's "Lowk" (lenzi, 2026-12-06: "change font in another one, more
 * square one", then "Fammi una pagina dove li posso vedere tutti"), each bundled here from Fontsource (the catalog
 * only, until one is chosen and goes into the kit as `--lenzi-font-display`).
 */
export const DISPLAY_FONTS: readonly DisplayFont[] = [
  { name: 'Orbitron', family: 'Orbitron', weight: 900, note: 'Very wide, very square, technical. The kit’s now.' },
  { name: 'Michroma', family: 'Michroma', weight: 400, note: 'Wide, thin and elegant; one weight.' },
  { name: 'Oxanium', family: 'Oxanium', weight: 800, note: 'Square and compact, its corners softened.' },
  { name: 'Chakra Petch', family: 'Chakra Petch', weight: 700, note: 'Corners cut at 45°, the easiest to read.' },
  { name: 'Russo One', family: 'Russo One', weight: 400, note: 'Square and full, very solid; one weight.' },
  { name: 'Audiowide', family: 'Audiowide', weight: 400, note: 'Square with curves, a little "racing"; one weight.' },
  { name: 'Tomorrow', family: 'Tomorrow', weight: 800, note: 'The heaviest, its corners cut.' },
  { name: 'Unbounded', family: 'Unbounded', weight: 800, note: 'Wide and full, square but soft, very current.' },
  { name: 'Syncopate', family: 'Syncopate', weight: 700, note: 'Capitals only, very wide, minimal.' },
];

/**
 * Every display font proposed for the overview's title, each as the hero shows it: "Lowk" large, the catchphrase
 * under it in the accent (lenzi, 2026-12-06: "come catchfrase metti \"lenzi's own webkit\""), over the page.
 */
@Component({
  selector: 'app-fonts-page',
  imports: [],
  templateUrl: './fonts-page.html',
  styleUrl: './fonts-page.css',
})
export class FontsPage {
  protected readonly fonts = DISPLAY_FONTS;
  /** The word shown in each: the kit's name, or what the visitor types. */
  protected readonly word = signal('Lowk');

  protected type(event: Event): void {
    this.word.set((event.target as HTMLInputElement).value || 'Lowk');
  }
}
