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
- **Play stays readable** with at least 4.5:1 contrast between the icon and its fill. A dark cover gets a lighter
  Play. A muted cover with a distinct hue keeps that hue.
- **Grey is a colour** (lenzi, 2026-12-15, Spowk B, "also grey is a color too"). For black, white and greyscale
  pictures the source keeps the mean OKLab lightness of the sampled pixels. All five roles and scene lights stay
  neutral. The directive reports `data-album-palette="cover"`.
- **A Type cover has its colours too** (lenzi, 2026-12-15: "ogni card deve usare i suoi colori per il play"): with no
  cover, or a cover whose address does not load (`LenziCoverArt` draws its Type cover then), the tones it draws it in
  (`lenziTypeTones` of its id, else its name) make the palette, no pixel read (`[lenziAlbumPaletteId]`,
  `[lenziAlbumPaletteName]`; `LenziMediaCard` passes its own). The same roles and the same 4.5:1.
- **Unreadable or transparent pictures** give a null palette: a picture that loads but the canvas may not read (no
  CORS), or one whose pixels all have alpha below 128. The element uses the theme's cyan tertiary roles and reports
  `data-album-palette="theme"`. So does a cover with neither a picture nor an id or name.
- **Read once, small**: the cover reduced to 64 × 64 px, read in about a millisecond, kept by its address (the last
  100). No worker: it is too little work to send away.
- **Read when near the screen** (IntersectionObserver, 300 px ahead): a home of 33 covers reads 10 at first, the rest as
  they scroll in; until then the theme's colours. `[lenziAlbumPaletteLazy]="false"` reads at once.
- **Every card's Play in its own album's colours, always** (lenzi, 2026-12-15: "MANTENENDO I COLORI SINGOLI DEL PLAY
  PER LE CARD"): `LenziMediaCard` carries its own palette; a page's palette (on an element round it) never reaches it.
- **The page takes the album that starts, from its Play** (lenzi, 2026-12-15: "una volta che usiamo il play tutto si
  colora da li partendo dal play"): `lenziRevealFrom(element, from, update, document, options)` spreads the new
  colours from the Play pressed (a view transition), **as an oil stain** (lenzi, 2026-12-19: "fate in modo che
  l'animazione parta macchia d'olio a partire dal play della card"): a soft edge, a little irregular, growing
  organically, a new stain each time. `from` is the Play itself: its middle is measured once the new colours are there
  (after a mosaic's card has grown, after a scroll), else where it was. Shapes (`shape`): `oil` (the default, 950 ms),
  `drops` (it throws drops ahead and swallows them, 900 ms), `seep` (very soft and wide, slow to start, 1.1 s),
  `circle` (the first one, sharp, 700 ms); the proposals are on the catalog's /spowk-reveal. What has a transition name
  of its own inside the element (a mosaic's cells) goes under the stain with the rest. It covers what of the element
  is on the screen in its time. With reduced motion only a fade (250 ms). Paused, the colours stay.
- **Only the last collection put in play colours the page** (lenzi, 2026-12-19: "il cambio deve avvenire solo per quanto riguarda la playlist attuale. non altre risorse come per esempio il colore della canzone o del suo album ( a meno che quello che non sia stato messo in play é il suo album ) deve essere il colore dell'ultima collection messa in play"): the playlist, album or mix whose Play was
  pressed (a card's, a hero's, a song picked inside it). A new song in it, Previous and Next, the song's own album,
  what Spotify plays elsewhere: the colours stay, and no stain. Another collection put in play: its colours, a stain.
  Keep the collection apart from what is loaded (Spowk's `SpowkPlayback.collection`, the app's
  `Player.playingCover`) and call `lenziRevealFrom` only when it changes.
- **A new collection keeps the old colours until its own are ready**: nothing flashes back to cyan between two.
- **Spowk colour B** on `/spowk-app` applies the palette of the collection put in play to the player, accents and background.
  The hero and each media card keep their own palettes. In A the scene stays cyan.
- **One stain at a time, and it never takes a press** (2026-12-21: Pause pressed under the stain did nothing). While a view
  transition runs the browser gives every press to its pictures: a press ends the stain at once, its colours whole, and
  goes to what is under it, with its click. Another change asked for while one spreads ends it at once too, and the last
  one asked for spreads; every `update` runs, in order.
- The stain of `lenziRevealFrom` is an animation of the new look's mask, its frames worked out before it starts
  (`lenziRevealFrames`, `LENZI_REVEAL_FPS` 60 a second; lenzi, 2026-12-19: "lagga tutto"): rewriting a sheet's rule at
  every frame made the browser work out the whole page's style again at every frame. Each disc of the mask is painted in
  a box of its own, one under the core's solid part not at all, and the stain is over as soon as nothing of the old look
  shows (`lenziRevealWhole`); only what has a transition name of its own inside is written, for the time of the stain
  (2026-12-21, "lagga troppo": eight gradients over 3.7 million px at every frame, and about 1,000 elements' style twice
  a Play, at 2560 × 1440). It looks the same.
- **Covers are read in turns** (2026-12-21): decoded off the page's thread, then each when the browser has time, never
  many in one frame of a scroll.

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
| input | `lenziAlbumPaletteId`, `lenziAlbumPaletteName` | `string \| null` | `null` | no cover: the Type cover it is drawn from (id first), its tones' palette |
| function | `lenziPaletteOfColours(...colours)` | `LenziPalette \| null` | | a palette from colours (`oklch(…)` or hex): the most colourful the source; none coloured, null |
| function | `lenziCoverFailed(url)` | `boolean` | | the picture at this address did not load (its cover art draws its Type cover) |
| token | `LENZI_PALETTE_READER` | | `lenziPaletteFrom` | what reads a cover (a test gives its own) |
| function | `lenziRevealFrom(element, from, update, document, options?)` | `Promise<void>` | | new colours spreading from a Play (`Element`) or a point, as `options.shape` (`'oil'`) |
| type | `LenziRevealShape` | `'oil' \| 'drops' \| 'seep' \| 'circle'` | `'oil'` | how they spread |
| function | `lenziRevealMask(stain, t, x, y, cover)`, `lenziRevealStain(shape, seed)`, `lenziRevealCover(...)` | | | the stain's mask at a time (tests, other uses) |
| function | `lenziPaletteTone(paletteOrHue, lightness, chroma)` | `string` | | a hex tone for a lamp or glow. Pass the palette to preserve greys, or a numeric hue in degrees |

`LenziPalette`: `source`, `primary`, `onPrimary`, `container`, `onContainer`, `tint` (hex), `contrast` (of the icon on
Play), `corrected` (`'dark'` for a lifted source, `'grey'` for a boosted faint hue), `hue` (degrees) and optional
`neutral` (boolean). With `neutral: true`, `lenziPaletteTone(palette, lightness, chroma)` uses zero chroma and ignores
the numeric hue. A numeric hue of zero alone is a valid colour.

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
