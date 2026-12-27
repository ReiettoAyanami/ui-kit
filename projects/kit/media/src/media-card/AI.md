# AI notes: Media card

- `import { LenziMediaCard } from '@lenzi/ui-kit/media'`; in a grid of equal columns (`repeat(4, minmax(0, 1fr))` on
  a computer, two on a phone), never a shelf that staggers.
- `by` is one line the app writes, kind first: "Album, Lowk", "Playlist, lenzi", "Artist" (never "·").
- `toggled` does not say play or pause: the app knows from `playing`; `playing` only for the one that plays now.
- Give the player's `peaks` and `level` to the card that plays, the same the player bar takes.
- Give each card its own `[cover]`. Its host reads the album palette, including greyscale covers, so Play and the
  focus ring stay independent of the playing album's page accent. No cover (or one that does not load): it passes its
  own `id` and `title`, and Play takes its Type cover's colours; give it an `id` where the item has one.
- `progress` is real: where it was left (keep it per item while another plays), and while it plays where it is.
- In a mosaic give it `fill` and the cell's size (grid spans); never set its title's size or font from the app.
- Its frost is `LenziFrost`, the home's: never a blur, a strip or a gradient of the app's on it, never restyle it.
- `edge` is what keeps its time (README); the cards of one page all on the same `edge`. With `dots` the title's font
  is the card's own (the display font): never change it from the app.
- Its title is one line, a `LenziMarquee` (lenzi, 2026-12-15): never clamp it, cut it with "…" or hide what hangs
  below it (its tails go over the line under it). `titleMotion` says when it slides: the same for every card of a page,
  from the catalog's `/marquee` choice. `always` slides with reduced motion too: lenzi asked for it.
- Its shadow is the card's own (`--lenzi-card-shadow`, very light): never a second one from the app, never a larger or a
  blurrier one. Whatever scrolls or cuts round a card leaves it 8 px (`LenziMediaStrip` does).
- Nothing between its cover and its frost: the frost blurs the cover once, not what lies on it.
- `small` (where a small low card's title goes, 2026-12-17): the same for every card of a page, from the catalog's
  `/spowk-small-title` choice; `beside` until lenzi chooses. Never move Play or resize the title from the app.
- `frostLayers` and `restLayers` (2026-12-19, the frost's cost): one and none, lenzi's choice on the catalog's `/spowk-frost-cost` (2026-12-20, B, One blur); the same for every card of a page. Never raise them on your own: each blur is drawn again at every frame of a scroll.
