import { Component } from '@angular/core';

import { LenziLensList, LenziLensListDotStyle, LenziLensListItem, LenziLensListLayout, LenziLensListLook, LenziLensListSpacing } from '@lenzi/ui-kit/backgrounds';
import { USAGE_EXAMPLES } from '../../shared/usage-example/usage-example';

/** A way to lay out and space the list's entries, after a guideline. */
export interface ListLayoutProposal {
  letter: string;
  name: string;
  /** What it is, in a line. */
  note: string;
  /** Where its measures come from. */
  source: string;
  layout: LenziLensListLayout;
  spacing: LenziLensListSpacing;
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

/** What an entry is made of, inside one of Material's two lines (B). */
export interface ListLookProposal {
  letter: string;
  name: string;
  note: string;
  look: LenziLensListLook;
  /** Dots under the list too. */
  dots?: boolean;
  /** The current dot: its shape, a bar, or its shape going into a bar. */
  dotStyle?: LenziLensListDotStyle;
  /** Its height: B's 72, or Material 3's three lines (88) with a word over the name. */
  height: number;
}

/**
 * Inside an entry, B's measures kept (lenzi, 2026-12-06, of B: "fammi anche altre proposte ma per l'impaginazione del
 * li"): each its own idea of what an entry shows and where its clock is.
 */
export const LIST_LOOKS: readonly ListLookProposal[] = [
  { letter: 'B1', name: 'With an icon', note: 'The piece’s icon in a round of 40 before its words; the chosen one’s violet.', look: 'icon', height: 72 },
  { letter: 'B2', name: 'A word over the name', note: 'What kind of piece, in small capitals, over its name (Material’s three lines, 88).', look: 'overline', height: 88 },
  { letter: 'B3', name: 'The entry fills', note: 'No line: the chosen entry fills with violet, left to right, while its slide stays.', look: 'fill', height: 72 },
  { letter: 'B4', name: 'A ring at the end', note: 'The clock a small ring at the entry’s end, filling round.', look: 'ring', height: 72 },
  { letter: 'B5', name: 'A small picture', note: 'A picture 56 by 40 before the words (Material’s leading image).', look: 'thumb', height: 72 },
  { letter: 'B6', name: 'A bar at the edge', note: 'The clock a thin bar at the entry’s left edge, filling down.', look: 'edge', height: 72 },
  { letter: 'B7', name: 'Dots under the list', note: 'The clock out of the entries: a dot a slide beside Pause, each a random shape, the current one larger and filling from the bottom.', look: 'dots', height: 72 },
  { letter: 'B8', name: 'The name a legend, the outline the clock', note: 'Each entry a box, its name on its top edge, its caption in it; the chosen one’s outline fills round from its name back to it.', look: 'legend', height: 48 },
  { letter: 'B9', name: 'B8 with dots', note: 'B8, and under the list a dot a slide beside Pause, each a random shape, the current one filling with the outline.', look: 'legend', dots: true, height: 48 },
  // the current dot a bar, or a shape going into one (lenzi, 2026-12-06: "tenendo forma + bar e forma che transiziona a
  // bar", "per la b7 e b9")
  { letter: 'B7a', name: 'B7, shapes and a bar', note: 'The others random shapes, the current one a bar filling left to right.', look: 'dots', dotStyle: 'bar', height: 72 },
  { letter: 'B7b', name: 'B7, a shape into a bar', note: 'Random shapes; the current one’s shape goes into a bar, which fills, and back out of it.', look: 'dots', dotStyle: 'morph', height: 72 },
  { letter: 'B9a', name: 'B9, shapes and a bar', note: 'B8, and under it the others random shapes, the current one a bar filling with the outline.', look: 'legend', dots: true, dotStyle: 'bar', height: 48 },
  { letter: 'B9b', name: 'B9, a shape into a bar', note: 'B8, and under it random shapes; the current one’s shape goes into a bar, which fills with the outline.', look: 'legend', dots: true, dotStyle: 'morph', height: 48 },
];

/** Each example's icon and kind, for the looks that show them. */
const EXTRAS: Record<string, { icon: string; overline: string }> = {
  player: { icon: 'linear_scale', overline: 'Slider' },
  settings: { icon: 'toggle_on', overline: 'Switch' },
  stock: { icon: 'trending_up', overline: 'Figures' },
  shifts: { icon: 'calendar_month', overline: 'Schedule' },
  month: { icon: 'stacked_bar_chart', overline: 'Chart' },
  find: { icon: 'search', overline: 'Search' },
};

/**
 * The showcase's list in each layout, each in its panel (violet, frosted) over a busy backdrop, so its frost shows:
 * what is behind seen, barely ("giusto vedo non vedo"). Each is live: press, drag, let go.
 */
@Component({
  selector: 'app-list-layouts-page',
  imports: [LenziLensList],
  templateUrl: './list-layouts-page.html',
  styleUrl: './list-layouts-page.css',
})
export class ListLayoutsPage {
  protected readonly layouts = LIST_LAYOUTS;
  protected readonly looks = LIST_LOOKS;
  protected readonly items: readonly LenziLensListItem[] = USAGE_EXAMPLES.map((example) => ({
    name: example.name,
    caption: example.caption,
    ...EXTRAS[example.kind],
  }));

  protected spacingOf(look: ListLookProposal): LenziLensListSpacing {
    return { height: look.height, x: 16, gap: 0, inset: 12 };
  }
}
