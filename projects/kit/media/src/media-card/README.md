# Media card

`<lenzi-media-card>` (`@lenzi/ui-kit/media`): a playlist, an album, an artist as a card (lenzi, 2026-12-14, a drawing
of Spowk's card: red, "Delete", the sign in a corner and the strip at the foot; green, "Do", the title large at the
foot, "Album, The Authors" under it, and a line, "Line is blur"; 2026-12-15: the line is the top edge of the home's
frost, "Sopra la linea la copertina nitida, sotto il frost del kit con titolo e 'Album, The Authors'", "Usa lo stesso
pezzo/effetto della Home del kit, non rifarlo"; and "mettici anche un tasto play; quando quella card sta suonando,
mostra sulla card una piccola barra dinamica").

## When to use

- The cards of a media app's pages: a home, a library, the releases of an artist.
- Not for things that do not play (that is `LenziPreviewCard`).

## Rules

- **4 by 5, corners 20, the cover all over it, sharp** (`LenziCoverArt`; the Type cover when there is none, without its
  name). **No sign in a corner, no box at the foot.**
- **A very light shadow under it** (lenzi, 2026-12-22, taking it off Spowk's titles: "mettila, moltoooo leggera alle
  card"): one, `0 2px 6px`, black at `--lenzi-card-shadow` (24 %), just seen on a dark page. It never moves nor grows (the
  lift carries it) and reaches 8 px at most, what a `LenziMediaStrip` leaves round its cards: another scroller must
  leave as much.
- **From the title down, the home's frost** (`LenziFrost`, the same piece as the catalog's home: blurred Strong, the
  light dark tint, the static grain). **Its top edge is the line**, at the title's height: above it the cover sharp,
  under it the title large and one line, its kind and who made it ("Album, The Authors"; never joined by "·").
- **The title in the kit's title font** (`--lenzi-font-title`, Syne 800; lenzi, 2026-12-15: "Titoli delle card più
  grandi e un po' stilizzati: NON Roboto"; then "falli leggermente più piccoli", and after that "il font è leggermente basso"), tight, growing
  with the card (11 % of its width less 1 px, 18 to 48 px: narrow cards as before), **one line, sliding when too long**
  (`LenziMarquee`, faded at its sides, never "…", its tails over the line under it; lenzi, 2026-12-15: "metti testo
  scorrevole su una sola linea con fade ambo i lati se il titolo é troppo lungo"; two lines until then); **its line right under it** ("avvicina in altezza il sottotitolo"),
  Play apart at the foot's right.
- **In a mosaic, as large as its cell** (`fill`): Spowk's home has cards of different sizes (lenzi, 2026-12-15:
  "Home a mosaico, 'un po' de fuori'").
- **The frost fades in at its edge as the home's** (lenzi, 2026-12-15: "make it so the blur fades at the end like the
  home"): over 40 px, the home's own mask, never a cut.
- **What lies on the edge, over the fade** (`edge`; three proposals on the catalog's Spowk home page, until lenzi
  chooses): `progress`, a line lit as far as it got (where it was left); `wave`, the track's wave, still, its dots;
  `soft`, nothing, only the fade. Then three more (lenzi, 2026-12-15: "al posto di linea fammi mockup per outline che
  fa segnatempo e barra ... che torna ad essere puntini quando si ferma, fammi mockup in basso e in alto"):
  `outline`, the card's own outline, faint, lit clockwise from the top left as far as it got (no wave on it, playing or
  not); `dots`, the wave at the foot on Play's row, as tall as Play, fading out as it goes under it ("come se andasse
  sotto"), dots stopped, bars playing; the title over it has the whole width (one line, as every title), in the display font
  (Bricolage Grotesque 800: "usa più spazio per il titolo in altezza magari usando un altro font"), as large as the card's width and height allow (it is a size container); `dots-top`, the
  wave on the frost's edge always, fading in and out at its ends.
- **Play** sits at the end of that line and becomes **Pause** during playback. Its fill, icon and focus ring
  follow this card's own `LenziAlbumPalette` even while another album colours the page (lenzi, 2026-12-15).
  Greyscale artwork keeps neutral tones. No picture, or one that does not load: its Type cover's tones (from its
  `id`, else its `title`). A picture that loads but cannot be read (no CORS), or a transparent one: the theme's cyan.
- **Playing, the player bar's wave on the edge**, alive with the sound (`LenziSoundWave`, white), its played bars how
  far it is: the same in `progress`, `wave` and `soft` (`dots` keeps it at the foot, `outline` has none).
- **A low card shows its cover** (`low`, 180 px tall or less (never a mosaic's 200 px cell), a mosaic's wide and short cell; lenzi, 2026-12-15: "questi
  mostrano troppo poco l'immagine"; proposals on the catalog's Spowk low cards page, until lenzi chooses): `frost`, as
  a tall one; `side`, the words in a column of frost on its left, coming in from the right (`LenziFrost` `from`; only when it is 240 px wide or more, a narrow one stays as `frost`);
  `float`, no frost, the words over the sharp cover on a soft shade; `slim`, one line, the title beside Play, the dots
  on the frost's edge, no "Album, …".
- **Its frost softer if asked, as high as ever** (`fade`; lenzi, 2026-12-15: "aumenta la sfumatura un pochino. é troppo
  netta così", then "il blur deve sì arrivare alla stessa altezza, ma il blur deve essere meno netto"; proposals on the
  catalog's Spowk card fade page): `short`, the home's mask (as it was); `soft`, the same 40 px on an ease curve;
  `progressive`, the same 40 px, the blur itself growing (`LenziFrost` `curve="progressive"`). The same for a small
  square's frost round Play. `eased` (80 px) and `hero` (100 px) start higher: kept, not the home's. Then the deep ones
  (lenzi, 2026-12-15: "i blur sono ancora dei muri"; "abbassa i blur per permetter che si veda l'immagine", "non
  esagerato troppo"), as high again, no wall: the blur grows from nothing at the frost's top (`LenziFrost`
  `curve="deep"`, six blurs, an S curve) and is whole at half (`half`) or two thirds (`two-thirds`) of the frost;
  `late-tint`, two thirds, its tint and grain later still; their blur about a third less than the home's (38 px; 32
  px `two-thirds-light`), the tint and grain lighter, the words on a soft text shadow so they read on a light cover.
  Round Play the same, as far out, whole only near Play. Then the even ones (lenzi, 2026-12-19: "la fine del blur, la
  sfumatura dello stesso e quanto questa é netta devono essere le stesse, troppo netta, sarebbe da scurire un
  pelissimo"; `LenziFrost` `even`): blur, grain and tint on one smoother S from the frost's top, whole at four fifths of
  it, a hair darker (tint 0.19): `even`; `dissolve`, its grain as specks; `haze`, its tint the album's own
  (`--lenzi-album-tint`, half of it).
- **Its cover in a cell not square** (`coverFit`, the kit cover art's `fit`; lenzi, 2026-12-15: "le foto si tagliano
  male"): cut round its middle (`center`), round where its detail is (`focus`), or all of it over a blurred copy of
  itself (`whole`).
- **A small square** (220 px or less both ways, a mosaic's small cell) **has its frost round from Play** (lenzi,
  2026-12-15: "un radiale dal che parte dal play"): whole round Play and the words, fading to the top left on an ease
  curve, the cover showing above (`LenziFrost` `from="play"`). Only as `low` frost.
- **A small low card's title** (200 px wide or less, 180 px tall or less: a phone's mosaic cells) had 30 to 90 px beside
  Play at 390 px, a bit of a word at a time (2026-12-17; `small`, proposals on the catalog's Spowk small titles page,
  until lenzi chooses): `beside`, as before; `corner`, Play 28 px at the top right, the title the whole width;
  `stacked`, the title on its own line, Play's row under it, the dots fading under Play; `cramped`, `stacked` only under
  120 px wide.
- A tap on the card opens it (`opened`); Play is apart (`toggled`), its tap never reaches the card.
- Laid out in a grid of equal columns, aligned like a table (never staggered).
- **Far off the screen it is not laid out nor drawn** (`content-visibility: auto`; lenzi, 2026-12-19: "lagga tutto"):
  its size is always its cell's, never its content's. Its frost does the same nearer (`LenziFrost`, `LENZI_FROST_NEAR`).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `title` | `string` | required | |
| input | `by` | `string` | `''` | its kind and who made it, one line |
| input | `cover`, `id` | `string \| null` | `null` | its picture; its id for the Type cover's colours |
| input | `edge` | `'progress' \| 'wave' \| 'soft'` | `'soft'` | what lies on the frost's edge, stopped |
| input | `progress` | `number` 0 to 1 | `0` | where it was left, or where it is |
| input | `playing` | `boolean` | `false` | it plays now |
| input | `peaks`, `level` | | | what plays's loudness along it and now (the wave) |
| input | `fill` | `boolean` | `false` | as large as its cell (a mosaic's), not 4 by 5 |
| input | `titleMotion` | `'always' \| 'hover' \| 'playing'` | `'always'` | when its title, one line (`LenziMarquee`), slides if too long; `always` with reduced motion too (2026-12-21) (lenzi, 2026-12-15: "testo scorrevole su una sola linea con fade ambo i lati"; never "…") |
| input | `small` | `'beside' \| 'corner' \| 'stacked' \| 'cramped'` | `'beside'` | where a small low card's title goes (Rules) |
| input | `frostLayers` | `number` | `1` | how many blurs its frost is drawn with (`LenziFrost`'s `layers`): one, lenzi's choice (2026-12-20) |
| input | `restLayers` | `number \| null` | `null` | while it does not play, that many instead (the whole frost only on the card that plays) |
| input | `fade` | `'short' \| 'soft' \| 'progressive' \| 'eased' \| 'hero' \| 'half' \| 'two-thirds' \| 'two-thirds-light' \| 'late-tint' \| 'even' \| 'dissolve' \| 'haze'` | `'short'` | how its frost comes in (the deep ones: no wall, lighter, see Rules) |
| variable | `--lenzi-card-shadow` | percent | `24%` | how dark its shadow is (global, the Variables page) |
| output | `opened` | `void` | | the card tapped |
| output | `toggled` | `void` | | Play or Pause pressed |

## Example

```html
<lenzi-media-card [title]="album.name" [by]="'Album, ' + album.artist" [cover]="album.cover" [id]="album.id"
  edge="progress" [progress]="leftAt(album)" [playing]="isPlaying(album)" [peaks]="player.peaks()" [level]="player.level()"
  (opened)="open(album)" (toggled)="play(album)" />
```

## Origin

Made for Spowk's home (2026-12-14/15), from lenzi's drawing and notes.
