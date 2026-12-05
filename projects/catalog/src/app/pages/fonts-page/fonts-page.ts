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
  /** Its o: square, or round (lenzi, 2026-12-06: "pullappane altri con la o non quadrata"). */
  o: 'square' | 'round';
}

/**
 * The square display fonts proposed for the overview's "Lowk" (lenzi, 2026-12-06: "change font in another one, more
 * square one", then "Fammi una pagina dove li posso vedere tutti"), each bundled here from Fontsource (the catalog
 * only, until one is chosen and goes into the kit as `--lenzi-font-display`).
 */
export const DISPLAY_FONTS: readonly DisplayFont[] = [
  { name: 'Orbitron', family: 'Orbitron', weight: 900, note: 'Very wide, very square, technical. The kit’s now.', o: 'square' },
  { name: 'Michroma', family: 'Michroma', weight: 400, note: 'Wide, thin and elegant; one weight.', o: 'square' },
  { name: 'Oxanium', family: 'Oxanium', weight: 800, note: 'Square and compact, its corners softened.', o: 'square' },
  { name: 'Chakra Petch', family: 'Chakra Petch', weight: 700, note: 'Corners cut at 45°, the easiest to read.', o: 'square' },
  { name: 'Russo One', family: 'Russo One', weight: 400, note: 'Square and full, very solid; one weight.', o: 'square' },
  { name: 'Audiowide', family: 'Audiowide', weight: 400, note: 'Square with curves, a little "racing"; one weight.', o: 'square' },
  { name: 'Tomorrow', family: 'Tomorrow', weight: 800, note: 'The heaviest, its corners cut.', o: 'square' },
  { name: 'Unbounded', family: 'Unbounded', weight: 800, note: 'Wide and full, square but soft, very current.', o: 'square' },
  { name: 'Syncopate', family: 'Syncopate', weight: 700, note: 'Capitals only, very wide, minimal.', o: 'square' },
  { name: 'Krona One', family: 'Krona One', weight: 400, note: 'Wide and geometric, its o a circle; one weight.', o: 'round' },
  { name: 'Rubik Mono One', family: 'Rubik Mono One', weight: 400, note: 'Capitals only, wide and full, its corners rounded; one weight.', o: 'round' },
  { name: 'Lexend Zetta', family: 'Lexend Zetta', weight: 800, note: 'Very wide and even, calm.', o: 'round' },
  { name: 'Archivo Black', family: 'Archivo Black', weight: 400, note: 'A heavy grotesque, plain and strong; one weight.', o: 'round' },
  { name: 'Syne', family: 'Syne', weight: 800, note: 'Wide and odd, a little artsy.', o: 'round' },
  { name: 'Dela Gothic One', family: 'Dela Gothic One', weight: 400, note: 'Chunky, its counters tiny, a poster’s; one weight.', o: 'round' },
  { name: 'Righteous', family: 'Righteous', weight: 400, note: 'Rounded, its strokes cut, retro; one weight.', o: 'round' },
  { name: 'Sora', family: 'Sora', weight: 800, note: 'Geometric and clean, a tech brand’s.', o: 'round' },
  { name: 'Outfit', family: 'Outfit', weight: 900, note: 'Geometric and round, friendly.', o: 'round' },
  { name: 'Bricolage Grotesque', family: 'Bricolage Grotesque', weight: 800, note: 'A grotesque with character, its joins ink-trapped.', o: 'round' },
];

/** The fonts in groups, by their o. */
export const FONT_GROUPS = [
  { o: 'square', title: 'Square o', fonts: DISPLAY_FONTS.filter((font) => font.o === 'square') },
  { o: 'round', title: 'Round o', fonts: DISPLAY_FONTS.filter((font) => font.o === 'round') },
] as const;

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
  protected readonly groups = FONT_GROUPS;
  /** The word shown in each: the kit's name, or what the visitor types. */
  protected readonly word = signal('Lowk');

  protected type(event: Event): void {
    this.word.set((event.target as HTMLInputElement).value || 'Lowk');
  }
}
