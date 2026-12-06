import { Component } from '@angular/core';

import { LensList, LensListLayout, LensListSpacing } from '../../shared/lens-list/lens-list';
import { USAGE_EXAMPLES } from '../../shared/usage-example/usage-example';

/** A way to lay out and space the list's entries. */
export interface ListLayoutProposal {
  letter: string;
  name: string;
  /** What it is, in a line. */
  note: string;
  layout: LensListLayout;
  spacing: LensListSpacing;
}

/**
 * The entries laid out and spaced in several ways, each tighter than the showcase's now (lenzi, 2026-12-06: "fammi una
 * pagina con diverse impaginazioni e spaziatura delle singole li, rifacendo il li perché ora é spaziato troppo").
 */
export const LIST_LAYOUTS: readonly ListLayoutProposal[] = [
  { letter: 'A', name: 'Compact', note: 'Name over caption, little room, no gap.', layout: 'stacked', spacing: { y: 6, x: 12, gap: 0 } },
  { letter: 'B', name: 'Tight', note: 'Name over caption, a little more room.', layout: 'stacked', spacing: { y: 8, x: 14, gap: 2 } },
  { letter: 'C', name: 'One line', note: 'Name and caption on one line, cut where it ends.', layout: 'inline', spacing: { y: 9, x: 14, gap: 0 } },
  { letter: 'D', name: 'Caption on the chosen', note: 'Names only; the chosen one opens on its caption.', layout: 'reveal', spacing: { y: 8, x: 14, gap: 0 } },
  { letter: 'E', name: 'Numbered', note: 'A number before each, the chosen one’s violet.', layout: 'numbered', spacing: { y: 7, x: 12, gap: 0 } },
  { letter: 'F', name: 'Lines between', note: 'No gap, a thin line between entries.', layout: 'divided', spacing: { y: 9, x: 14, gap: 0 } },
];

/**
 * The showcase's list in each layout, each in its panel (violet, frosted) over a busy backdrop, so its frost shows:
 * what is behind seen, barely ("giusto vedo non vedo"). Each is live: press, drag, let go.
 */
@Component({
  selector: 'app-list-layouts-page',
  imports: [LensList],
  templateUrl: './list-layouts-page.html',
  styleUrl: './list-layouts-page.css',
})
export class ListLayoutsPage {
  protected readonly layouts = LIST_LAYOUTS;
  protected readonly items = USAGE_EXAMPLES.map((example) => ({ name: example.name, caption: example.caption }));
}
