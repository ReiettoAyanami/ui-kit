# Media strip

`<lenzi-media-strip>` (`@lenzi/ui-kit/media`): a media home's row that goes on sideways, Spowk's "Playlists and albums"
(lenzi, 2026-12-15: "come sezione più piccola che ti scrollando di lato continua per un po'", "metti una > al posto
dello scroll"). Moved into the kit from the catalog's Spowk mosaic (2026-12-19), so the app uses the same one.

## When to use

- A section of a media home that goes on past the screen: pages of a mosaic, a row of cards, of covers.
- Not for a few things that fit (a grid), not for a page of the catalog's shelves (`LenziShelf`, with its title and
  "Show all").

## Rules

- **One row that scrolls sideways, no scroll bar**: a round **">"** at its right edge while there is more after, a
  **"<"** at its left once it has moved on; neither while it all shows.
- **The arrows in the interface's colours** (lenzi, 2026-12-19: "anche le > devono cambiare colore con ui"): the
  playing album's palette where the page has it (`--lenzi-album-primary`, `--lenzi-album-on-primary`), so they change
  with it, in its circle from the Play (`lenziRevealFrom` on what holds the strip); the theme's cyan without one
  (`--mat-sys-tertiary`). Rounds as the cards' Play, 44 px, over the row's middle, 8 px from its edge.
- **Where the arrows are** (`arrows`; proposals on the catalog's Spowk arrows page, 2026-12-19: over the row they
  sometimes covered a cut card by its Play; `over` until lenzi chooses): `over`, over the row's middle, 8 px in from its
  edges; `title`, both side by side above the row at the right of the section's title, 32 px, the one with nothing past
  it dimmed (`--lenzi-media-strip-head`: how far above the row their top is, 44 px for a 24 px title 16 px above it);
  `edge`, on the row's edges, half outside it, 36 px (leave 18 px round the strip); `hover`, as `over`, only while the
  row is pointed at or has the focus, never on a touch screen.
- **Every thing can be seen whole** (lenzi, 2026-12-19: "ancora bug sulle foto": a 790 px page in a 623 px strip,
  snapping a page at a time, never showed its right column whole). It stops at the start of each
  `lenziMediaStripItem` (and of anything else with a `scroll-snap-align`); ">" takes the first thing cut at the right
  edge to the left edge, "<" brings the nearest thing cut or hidden at the left edge back whole.
- **Its last child can always come to its start**: the space after it grows to what the strip needs (at least `end`),
  so its end shows no sliver of the one before.
- **On a computer it may be a grid** (`gridFrom`; lenzi, 2026-12-19: "non é che se l'interfaccia deve girare anche
  su mobile poi su web dev'essere una striscia orizzontale"): from that width of the window, `LENZI_MEDIA_STRIP_GRID_FROM`
  (1024 px) for a media home, its children go in rows down the page: no scroll, no arrows, columns from
  `--lenzi-media-strip-columns`. Below it, phones and tablets held upright, the strip. What holds it reads `gridded()`
  to give it other children (cards instead of pages) and its own "Show more". 0 (the default): always a strip. Which
  grid Spowk takes: lenzi's choice on the catalog's `/spowk-desktop`.
- **It never cuts a card** (lenzi, 2026-12-22: "le card si tagliano a fine animazione perché escono dal border"): 8 px of
  room round what it holds (`LENZI_MEDIA_STRIP_ROOM`), taken back outside, for a card lifted while pointed at, its shadow
  and its focus ring. Its cards start and stop where they did, at the strip's own edges; on the way they are cut 8 px
  further out. Leave 8 px free round the strip (a page's side padding), and 10 px or more between its cards.
- Smooth; at once with reduced motion.
- Where it is (its arrows) is read by a passive scroll listener of its own, never a `(scroll)` of a template: that ran
  the whole app's change detection at every scroll event (lenzi, 2026-12-19: "lagga tutto").

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `label` | `string` | required | what it is, for a screen reader ("…, scroll sideways") |
| input | `end` | `number` px | `16` | space after its last child, at least |
| input | `arrows` | `'over' \| 'title' \| 'edge' \| 'hover'` | `'over'` | where its arrows are (Rules) |
| input | `gridFrom` | `number` px | `0` | from this width of the window a grid going down (0: never) |
| signal | `gridded()` | `boolean` | | a grid now |
| constant | `LENZI_MEDIA_STRIP_GRID_FROM` | `1024` | | where a media home stops being a strip |
| constant | `LENZI_MEDIA_STRIP_ROOM` | `8` | | px of room round its cards, so none is cut |
| variable | `--lenzi-media-strip-columns` | grid columns | `repeat(auto-fill, minmax(180px, 1fr))` | a grid's columns |
| variable | `--lenzi-media-strip-head` | length | `44px` | `title`: how far above the row the arrows' top is |
| method | `step(-1 \| 1)` | | | back or on to the next thing cut at an edge |
| directive | `lenziMediaStripItem` | | | a thing it stops at (a cell, a card), at any depth inside it |
| function | `lenziStripStep(spans, left, width, max, direction)` | `number` | | where an arrow takes it (px), from its things' spans |
| variable | `--lenzi-media-strip-gap` | length | `12px` | the gap between its children |
| content | (anything) | | | its children side by side (pages, cards); give them their width |

## Example

```html
<lenzi-media-strip label="Playlists and albums">
  @for (page of pages; track $index) {
    <div class="page">
      @for (card of page; track card.id) {
        <div class="cell" lenziMediaStripItem>
          <lenzi-media-card fill [title]="card.title" [cover]="card.cover" [id]="card.id" />
        </div>
      }
    </div>
  }
</lenzi-media-strip>
```

## Origin

Spowk's home, the strip of mosaic A (lenzi, 2026-12-15); its arrows coloured and its stops per card on 2026-12-19.
