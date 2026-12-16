# Album palette

`[lenziAlbumPalette]` (`@lenzi/ui-kit/media`): the colours of a cover, Material You's way, as variables on an element
(lenzi, 2026-12-15, Spowk: "il play il colore fai adattare il pulsante play ecc all'album. Hai presente la cosa del
pixel di generare delle palette automaticamente con l'immagine dello sfondo?").

## When to use

- What plays takes its cover's colour: a card's Play, the player bar's Play, a progress, a hero's tint.
- Not for an entity's own colour (that is its identity colour, from its id), and not for a page without a cover.

## Rules

- **The palette grows from the cover, as a Pixel's from its wallpaper**: the cover's pixels gathered into clusters,
  the one both common and colourful is the source (Material's Score), and the roles are tones of its hue for the dark
  theme (Material's Tonal Spot), in OKLCH. No library: `@material/material-color-utilities` is not one of the kit's
  (94 kB minified, 22.6 kB gzip; lenzi decides if it comes in).
- **Five roles**, variables on the element: `--lenzi-album-primary` (a filled Play, a progress),
  `--lenzi-album-on-primary` (Play's icon), `--lenzi-album-container` (a quiet fill: a ring's track, a chip),
  `--lenzi-album-on-container`, `--lenzi-album-tint` (a background: dark, a little of the hue).
- **Always readable**: Play's icon reads on its fill at 4.5:1 or more, on every cover (it darkens until it does). A
  dark cover is lifted, a greyish one made more colourful, keeping its hue.
- **No colour, no palette**: no cover, a cover that cannot be read (no CORS, an error) or one in black and white gives
  the theme's cyan (its tertiary roles). The variables are always there.
- **Read once, small**: the cover reduced to 64 × 64 px, read in about a millisecond, kept by its address (the last
  100). No worker: it is too little work to send away.
- **Read when near the screen** (IntersectionObserver, 300 px ahead): a home of 33 covers reads 10 at first, the rest as
  they scroll in; until then the theme's colours. `[lenziAlbumPaletteLazy]="false"` reads at once.
- **Every card's Play in its own album's colours, always** (lenzi, 2026-12-15: "MANTENENDO I COLORI SINGOLI DEL PLAY
  PER LE CARD"): `LenziMediaCard` carries its own palette; a page's palette (on an element round it) never reaches it.
- **The page takes the album that starts, from its Play** (lenzi, 2026-12-15: "una volta che usiamo il play tutto si
  colora da li partendo dal play"): `lenziRevealFrom(element, point, update, document)` grows the new colours as a
  circle from the Play pressed (700 ms, a view transition); with reduced motion only a fade (250 ms). Paused, the
  colours stay.
- **A new cover keeps the old colours until its own are ready**: nothing flashes back to cyan between two songs.
- **Surfaces only where lenzi chose it**: an app's page may take the album's tint and its scene the album's hue (Spowk,
  /spowk-app's "Album colour"); everywhere else the surfaces stay the kit's neutral greys (RULES.md, Theme).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `lenziAlbumPalette` | `string \| HTMLImageElement \| null` | `null` | the cover: its address, or an `<img>` on the page |
| property | `palette` | `Signal<LenziPalette \| null>` | | the palette in use; null: the theme's (`exportAs: 'lenziAlbumPalette'`) |
| host | `data-album-palette` | `'cover' \| 'theme'` | | whose colours the element carries |
| function | `lenziPaletteFrom(cover, document)` | `Promise<LenziPalette \| null>` | | a cover's palette, cached by address |
| function | `lenziPaletteOf(pixels)` | `LenziPalette \| null` | | the palette of RGBA pixels (64 × 64) |
| function | `lenziPaletteStyle(palette)` | `Record<string, string>` | | the five variables; null: the theme's cyan |
| function | `lenziContrast(a, b)` | `number` | | WCAG contrast of two hex colours |
| input | `lenziAlbumPaletteLazy` | `boolean` | `true` | read only once near the screen |
| token | `LENZI_PALETTE_READER` | | `lenziPaletteFrom` | what reads a cover (a test gives its own) |
| function | `lenziRevealFrom(element, point, update, document)` | `Promise<void>` | | new colours as a circle from a point |
| function | `lenziPaletteTone(hue, lightness, chroma)` | `string` | | a colour of the palette's hue (a scene's lamps) |

`LenziPalette`: `source`, `primary`, `onPrimary`, `container`, `onContainer`, `tint` (hex), `contrast` (of the icon on
Play), `corrected` (`'dark'`, `'grey'`), `hue`.

## Example

```html
<div class="now-playing" [lenziAlbumPalette]="item.cover">
  <button class="play">…</button>
</div>
```

```css
.play {
  background-color: var(--lenzi-album-primary);
  color: var(--lenzi-album-on-primary);
}
```

## Origin

Made for Spowk (2026-12-15), the catalog's Album palette mockup: the Play filled, ringed, or the whole bar tinted.
