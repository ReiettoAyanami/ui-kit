# AI notes: Album palette

- `import { LenziAlbumPalette } from '@lenzi/ui-kit/media'`; put `[lenziAlbumPalette]="cover"` on the element that
  holds what is coloured (a card's host, the bar's host), and read `var(--lenzi-album-primary)` and the others in its
  CSS. One line in the template, one or two in the CSS.
- In a piece of the kit, read the variables with the piece's own colour as fallback
  (`var(--lenzi-album-primary, white)`): without the directive around it, it looks as before.
- Give the cover's address as received, even empty. Unreadable or transparent pictures use the theme's cyan.
  Black and white artwork has a real palette with `neutral: true`. Test for a null palette to choose the fallback.
- No cover, or one that does not load, and a Type cover drawn in its place: give its id or name
  (`[lenziAlbumPaletteId]`/`[lenziAlbumPaletteName]`, the same as the cover art's), so its Play is in its colours. A
  palette from known colours is `lenziPaletteOfColours`; whether an address failed to load is `lenziCoverFailed(url)`.
- Use `lenziPaletteTone(palette, lightness, chroma)` for scene lights, including every stop of a lamp's `colours`.
  The full palette keeps neutral artwork grey. The numeric hue alone carries no information about neutrality.
- For Spowk B, put the active palette on the window and tint the scene's own base. Keep the hero on its own
  `[lenziAlbumPalette]`. A `LenziMediaCard` already reads its own `[cover]` and keeps the local accent for focus.
- The page's colours follow **the last collection put in play**, never the song (lenzi, 2026-12-19): key them on the
  collection whose Play was pressed (its id, kept apart from what is loaded), not on the track, its album, Previous
  and Next, or a remote player's state. An album only when the album itself was put in play. Reveal only when that
  key changes; a pause or a resume of the same one changes nothing.
- A page that takes the colours of what starts playing: `lenziRevealFrom(window, playButton, apply, document, { shape })`.
  Pass the **button** pressed (keep it from the `pointerdown`, `closest('button')`), not the pointer's point: the stain
  starts from its middle, measured after `apply` (a card that grew in a mosaic moved its Play). `apply` changes the
  colours and ticks the app (`appRef.tick()`), inside the transition. No button (a key, a slow cover): the focused one.
- Do not write a rule that matches everything inside the window while it spreads (`[data-lenzi-revealing] *`): the whole
  page's style is worked out again, twice a Play. The names inside are taken and given back by itself.
- Do not wait, block or debounce Plays round `lenziRevealFrom`: it takes calls in a hurry and lets presses through by itself. An
  `update` may run when a newer one has been asked for already: check there that its colours are still wanted.
- Never compute colours from a cover in an app: no canvas, no `getImageData` of its own. `lenziPaletteFrom` caches by
  address, so calling it for the same cover in several places costs once.
- The variables do not animate by themselves; for a soft change between collections give what reads them a `transition` on
  `background-color` and `color` (the computed colours change).
- Do not colour surfaces with it (cards, panels, the page) unless lenzi asked: RULES.md keeps them neutral greys.
- A cover on another origin needs CORS (`Access-Control-Allow-Origin`); without it the palette is null (cyan). Check
  that the app's image server sends it (not yet checked for Spotify's `i.scdn.co`).
- jsdom has no canvas: in unit tests `lenziPaletteFrom` gives null; test the colours with `lenziPaletteOf` and pixels.
