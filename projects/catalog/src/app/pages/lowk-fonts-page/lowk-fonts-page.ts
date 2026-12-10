import { Component } from '@angular/core';

import { LenziBento, LenziBentoTile } from '@lenzi/ui-kit';

import { LOWK_FONT, LowkFont, LowkName } from '../../shared/lowk-name/lowk-name';

/** One proposal: the face, what it is called, and why it might suit. */
interface LowkFontProposal {
  label: string;
  words: string;
  font: LowkFont;
}

/**
 * The catchphrase under the name in other faces, to choose one (lenzi, 2026-12-10: "fammi diversi mockup con diversi
 * font"): the name as on the overview, the catchphrase centred under it, small and close under it. The faces not in
 * the kit's fonts.css are loaded on this page only (@fontsource); the one chosen goes into the kit.
 */
@Component({
  selector: 'app-lowk-fonts-page',
  imports: [LenziBento, LenziBentoTile, LowkName],
  templateUrl: './lowk-fonts-page.html',
  styleUrl: './lowk-fonts-page.css',
})
export class LowkFontsPage {
  protected readonly proposals: readonly LowkFontProposal[] = [
    { label: 'Instrument Serif italic', words: "The kit's accent, as now: a thin, tall italic.", font: LOWK_FONT },
    { label: 'Instrument Serif', words: "The kit's accent, upright.", font: { family: 'var(--lenzi-font-accent)', weight: 400, size: 1.2 } },
    { label: 'Fraunces italic', words: 'A soft, round serif: warmer than the accent.', font: { family: "'Fraunces', serif", weight: 400, style: 'italic', size: 1.05 } },
    { label: 'Playfair Display italic', words: 'High contrast, editorial.', font: { family: "'Playfair Display', serif", weight: 400, style: 'italic', size: 1.05 } },
    { label: 'DM Serif Display italic', words: 'Heavier strokes, keeps up with the bold name.', font: { family: "'DM Serif Display', serif", weight: 400, style: 'italic', size: 1.05 } },
    { label: 'Cormorant Garamond italic', words: 'Classical, light, calligraphic.', font: { family: "'Cormorant Garamond', serif", weight: 500, style: 'italic', size: 1.25 } },
    { label: 'Caveat', words: 'Handwritten: a note under the name.', font: { family: "'Caveat', cursive", weight: 500, size: 1.4 } },
    { label: 'Bricolage Grotesque', words: "The name's own family, lighter: one voice.", font: { family: 'var(--lenzi-font-display)', weight: 700, tracking: 0.02 } },
    { label: 'Space Grotesk', words: 'A geometric grotesque with a technical edge.', font: { family: "'Space Grotesk', sans-serif", weight: 500, tracking: 0.02 } },
    { label: 'Inter', words: 'Neutral, as an interface label.', font: { family: "'Inter', sans-serif", weight: 500, tracking: 0.02 } },
    { label: 'Syne (chosen)', words: "Wide and odd: a design studio look. The kit's tagline font now.", font: LOWK_FONT },
    { label: 'Roboto Mono', words: "The kit's interface font: as code.", font: { family: "'Roboto Mono', monospace", weight: 500 } },
    { label: 'JetBrains Mono', words: 'A mono made for code, taller letters.', font: { family: "'JetBrains Mono', monospace", weight: 400 } },
    { label: 'IBM Plex Mono italic', words: 'A mono with a real italic.', font: { family: "'IBM Plex Mono', monospace", weight: 400, style: 'italic' } },
  ];
}
