/**
 * Spowk's "Playlists and albums" on a computer (lenzi, 2026-12-19: "non é che se l'interfaccia deve girare anche su
 * mobile poi su web dev'essere una striscia orizzontale"): the proposals of /spowk-desktop. On a phone and an upright
 * tablet every one is the strip, as now; from `LENZI_MEDIA_STRIP_GRID_FROM` (1024 px of window) each its own grid.
 * Now first, to compare. Aligned as a table, never staggered.
 */
export type SpowkDesktopKey = 'strip' | 'down' | 'beside' | 'row';

export interface SpowkDesktop {
  key: SpowkDesktopKey;
  name: string;
  note: string;
}

export const DESKTOPS: readonly SpowkDesktop[] = [
  {
    key: 'strip',
    name: 'Now · The strip',
    note: 'As now at every width: mosaic A small, beside Recently played, going on sideways with its arrows. To compare.',
  },
  {
    key: 'down',
    name: 'A · Mosaic going down',
    note: 'From 1024 px of window: under Recently played and the artists, as wide as the page, mosaic A’s own pattern (a big square, a tall one, wide ones), eight cards a block; “Show more” adds the next eight under it. Below 1024 px the strip.',
  },
  {
    key: 'beside',
    name: 'B · Grid beside the hero',
    note: 'From 1024 px: where the strip is, beside Recently played, a grid of square cards, three to a row, two rows as tall as the hero; “Show more” adds a row, the page grows down. Below 1024 px the strip.',
  },
  {
    key: 'row',
    name: 'C · Rows that fill',
    note: 'From 1024 px: under Recently played and the artists, as wide as the page, square cards as many as fit in a row (200 px at least), two rows always full; “Show more” adds two rows. Below 1024 px the strip.',
  },
];
