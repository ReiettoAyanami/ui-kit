import { Component } from '@angular/core';

import { LensList, LensListLayout, LensListSpacing } from '../../shared/lens-list/lens-list';
import { USAGE_EXAMPLES } from '../../shared/usage-example/usage-example';

/** A way to lay out and space the list's entries, after a guideline. */
export interface ListLayoutProposal {
  letter: string;
  name: string;
  /** What it is, in a line. */
  note: string;
  /** Where its measures come from. */
  source: string;
  layout: LensListLayout;
  spacing: LensListSpacing;
  /** A capsule (Material 3's drawer) or corners concentric with the panel's. */
  capsule: boolean;
}

/**
 * The entries laid out and spaced after the guidelines (lenzi, 2026-12-06: "lo spacing é strano in tutte, la barra é
 * troppo vicina all'angolo per esempio, cerca degli esempi online segui quelli"): Material 3's navigation drawer (its
 * items 56 tall in a 12 px inset, a stadium), Material 3's list (16 px either side; 56 one line, 72 two), Apple's sidebar
 * (rows 24 to 32 tall, none between, about 10 px in from its edge). Every one's corners concentric with its panel's, or
 * a capsule.
 */
export const LIST_LAYOUTS: readonly ListLayoutProposal[] = [
  {
    letter: 'A',
    name: 'Material drawer',
    note: 'One line, the caption after the name; a capsule.',
    source: 'Material 3 navigation drawer: items 56 tall, 12 in, 16 to the words',
    layout: 'inline',
    spacing: { height: 56, x: 16, gap: 0, inset: 12 },
    capsule: true,
  },
  {
    letter: 'B',
    name: 'Material two lines',
    note: 'Name over caption; corners following the panel’s.',
    source: 'Material 3 list: two lines 72 tall, 16 either side; the drawer’s 12 in',
    layout: 'stacked',
    spacing: { height: 72, x: 16, gap: 0, inset: 12 },
    capsule: false,
  },
  {
    letter: 'C',
    name: 'Material drawer, caption on the chosen',
    note: 'Names in a capsule 56 tall; the chosen one 72, with its caption.',
    source: 'Material 3 drawer and list: 56 one line, 72 two, 12 in, 16 to the words',
    layout: 'reveal',
    spacing: { height: 56, x: 16, gap: 0, inset: 12 },
    capsule: true,
  },
  {
    letter: 'D',
    name: 'Apple sidebar',
    note: 'One line, small and close; corners following the panel’s.',
    source: 'Apple sidebar, large rows: 32 tall, none between, about 10 in',
    layout: 'inline',
    spacing: { height: 36, x: 12, gap: 0, inset: 10 },
    capsule: false,
  },
  {
    letter: 'E',
    name: 'Apple sidebar, two lines',
    note: 'Name over caption, close; corners following the panel’s.',
    source: 'Apple sidebar’s room (10 in, none between), two lines 52 tall',
    layout: 'stacked',
    spacing: { height: 52, x: 12, gap: 0, inset: 10 },
    capsule: false,
  },
  {
    letter: 'F',
    name: 'Material two lines, numbered',
    note: 'A number before the words, the chosen one’s violet.',
    source: 'Material 3 list: two lines 72 tall, 16 either side, 12 in',
    layout: 'numbered',
    spacing: { height: 72, x: 16, gap: 0, inset: 12 },
    capsule: false,
  },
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
