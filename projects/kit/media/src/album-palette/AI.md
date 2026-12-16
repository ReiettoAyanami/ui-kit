# AI notes: Album palette

- `import { LenziAlbumPalette } from '@lenzi/ui-kit/media'`; put `[lenziAlbumPalette]="cover"` on the element that
  holds what is coloured (a card's host, the bar's host), and read `var(--lenzi-album-primary)` and the others in its
  CSS. One line in the template, one or two in the CSS.
- In a piece of the kit, read the variables with the piece's own colour as fallback
  (`var(--lenzi-album-primary, white)`): without the directive around it, it looks as before.
- Give the cover's address as the source gives it, even empty: no cover is the theme's cyan, never an error.
- Never compute colours from a cover in an app: no canvas, no `getImageData` of its own. `lenziPaletteFrom` caches by
  address, so calling it for the same cover in several places costs once.
- The variables do not animate by themselves; for a soft change between songs give what reads them a `transition` on
  `background-color` and `color` (the computed colours change).
- Do not colour surfaces with it (cards, panels, the page) unless lenzi asked: RULES.md keeps them neutral greys.
- A cover on another origin needs CORS (`Access-Control-Allow-Origin`); without it the palette is null (cyan). Check
  that the app's image server sends it (not yet checked for Spotify's `i.scdn.co`).
- jsdom has no canvas: in unit tests `lenziPaletteFrom` gives null; test the colours with `lenziPaletteOf` and pixels.
