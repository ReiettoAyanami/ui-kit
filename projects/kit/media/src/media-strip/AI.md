# AI notes: Media strip

- `import { LenziMediaStrip, LenziMediaStripItem } from '@lenzi/ui-kit/media'`; its children are laid side by side
  (flex): give them their width (`flex: none; width: …`), and `lenziMediaStripItem` on every card or cell it should stop
  at. Pages may keep their own `scroll-snap-align: start`.
- Its arrows read the page's palette: put `[lenziAlbumPalette]` (or the album's `lenziPaletteStyle`) on what holds it,
  as Spowk's window; never colour the arrows from the app, never add arrows or a scroll bar of your own.
- `arrows` is the same for every strip of an app, from the catalog's `/spowk-arrows` choice (`over` until lenzi chooses);
  with `title`, keep the section's title right above the strip (set `--lenzi-media-strip-head` if it is not 24 px, 16 px
  above); with `edge`, leave 18 px free round the strip.
- It keeps 8 px of room round its cards (`LENZI_MEDIA_STRIP_ROOM`) so a lifted card and its shadow are never cut: never
  add padding, margins or `overflow` of the app's own for that; keep 8 px free on both its sides (else the page would
  scroll sideways) and no `overflow: hidden` right round it. Measure its edges on `<lenzi-media-strip>`, not `.strip`.
- Never a horizontal scroll of the page itself: only the strip scrolls.
- On a computer, `[gridFrom]="LENZI_MEDIA_STRIP_GRID_FROM"` once lenzi has chosen a grid on `/spowk-desktop` (until then
  the strip): `#strip` on it, `@if (strip.gridded())` for the grid's children, set `--lenzi-media-strip-columns`, and the
  "Show more" outside it. Never a media query of the app's own for the same switch.
- In a unit test (jsdom, no layout) give `.strip` its `scrollWidth`, `clientWidth` and `scrollLeft`, then a `scroll`
  event; test `lenziStripStep` with spans; check the stops in a browser (`tools/spowk-cards.test.mjs`).
