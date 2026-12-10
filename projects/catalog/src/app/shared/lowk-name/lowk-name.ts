import { Component, booleanAttribute, input } from '@angular/core';

/** The face of the catchphrase under the name. */
export interface LowkFont {
  family: string;
  weight?: number;
  style?: 'normal' | 'italic';
  /** Its size next to the others' (1): a face that looks small at the same size a little larger. */
  size?: number;
  /** Its letters spaced out a little (em): a mono or a grotesque at this size. */
  tracking?: number;
}

/** The catchphrase's face: the kit's tagline font, Syne (lenzi, 2026-12-10, from /lowk-fonts: "11 ok"). */
export const LOWK_FONT: LowkFont = { family: 'var(--lenzi-font-tagline)', weight: 600 };

/**
 * The catalog's name, Lowk, in the display font, and its catchphrase under it, Lenzi's Own WebKit: one line, centred
 * under the name, close under it, a tenth of its size (lenzi, 2026-12-10, after trying each word under its letter: "la
 * scritta sotto mettila al centro e togli lo spacing strano"). Its size is its host's font size (the name's).
 */
@Component({
  selector: 'app-lowk-name',
  templateUrl: './lowk-name.html',
  styleUrl: './lowk-name.css',
})
export class LowkName {
  /** The page's heading (an h1), or a picture of it (a p). */
  readonly heading = input(false, { transform: booleanAttribute });
  readonly font = input<LowkFont>(LOWK_FONT);

  protected readonly catchphrase = "lenzi's own webkit";
}
