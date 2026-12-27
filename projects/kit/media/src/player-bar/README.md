# Player bar

`<lenzi-player-bar>` (`@lenzi/ui-kit/media`): the bar of what plays, at the bottom of every page of an app that plays
music (lenzi, 2026-12-10, Spowk, the Spotify client: "Come il catalogo del kit", the player in a glass bar at the
bottom; and "i pezzi nuovi ... nel kit").

## When to use

- An app that plays music, a podcast, a video: one bar, in the shell's dock (`lenziShellDock`), on every page.
- Not for a player inside a page (a clip in a card): that one is the page's own.

## Rules

- **In the shell's dock**: it floats at the bottom, as tall as `--lenzi-dock-height` (100 px, 64 on a phone), and the
  pages, the "+" and the version end above it.
- **H, "Two lines"** (lenzi, 2026-12-11, chosen on the catalog's Player spacing and Player H pages: "Mi piace la H,
  tienila cosi com'é"): 100 tall (12 + the first line 40 + 12 + the wave 24 + 12), as wide as
  its holder (`--lenzi-player-width`, 100 %), corners 24. On the first line, all their middles at 32: the title bold and who made it
  under it (never joined by "·"; a tap opens what plays, as the cover's), previous, play and next in the middle (play
  in the middle of the bar), and shuffle, repeat, the volume and the lyrics at the end. On the second the wave of where
  it is, as wide as all of it, with its times. The cover 76, square, as tall as both lines, corner 12.
- **Liquid Glass** behind it, bending whatever the app, a little blur, **a dark grey**, a little see-through (2026-12-11,
  after a violet ever darker and less saturated: "grigio meglio mi sa"); no border (highlights or a border, never both).
- **Play white**, as the knobs, 40 (its icon 28); the other buttons 34 (icons 20), 8 apart at the end, **each on a
  solid circle** (lenzi, 2026-12-11: "metti ogni icona su un cerchio solido"), their middles on the line's
  ("leggermente piú spacing tra questi tasti e leggermente piú piccoli ... il play piú grande dei lati"). Shuffle and
  repeat on are in the accent, with a dot under them; repeat goes off, all, one.
- **Where it is: the track's bars, as SoundCloud's** (`LenziSoundWave` as the slider's rail): its loudness along it
  (`peaks`), alive with the sound (`level`), dots that grow into round bars when it plays, still when paused. The knob
  the upright pill, 8 × 28, its lens strong (`KNOB_STRONG_LENS`).
- **A jump springs** (lenzi, 2026-12-11: "fare l'effetto spring l'handle torna indietro quando torna indietro al next
  song"): when what plays changes, or where it is jumps (more than a second and a half, not dragged), the knob and the
  played bars go after it on a spring (420 ms, bounce 30 %), a little past the start as they land.
- **The volume: a menu out of its button** (the catalog's Menu open, lenzi 2026-12-11: "Hai presente l'animazione di
  apertura/chiusura delle app di ios?"): its box and corners grow from the button's to the menu's on a spring (300 ms,
  bounce 30 %), over the bar's end, **solid** ("fai il popup del volume solido"); in it the speaker that mutes (it gives the volume back) and a slider. The button a
  ✕ while it is out ("metti una X quando apri il menu"); a press outside, the button again or Escape close it. The
  speaker drawn so it moves: muted, the waves go out and the slash is drawn from the foot up.
- **The lyrics** (only when the app gives `lyrics`): the pointer on the button, a small window with the line sung now,
  one line, the next coming up from under it ("mostra solo una linea nel preview con animazione da giù a su"). It comes
  **out of the button** on the menus' spring ("rimetti l'animazione che parte da sopra il tasto") to **over the button** ("metti la preview sopra al
  tasto"; its middle on the button's, within the bar), 420 by 48, **on glass, blurred** (40 px, one blur),
  the cover's colour a light tint on it, white words (lenzi, 2026-12-21: "questo sfondo delle lyrics dev essere
  leggermente blurrato"; solid until then; the colour read from the cover, `lenziCoverColor`: the cover
  must allow it, CORS, else the theme's deep violet). Pressed, **their page** over the whole window, under the bar ("no
  popup an actual page like spotify", "with the new bar of course"), **grown from the line's box** ("fallo diventare
  le lyrics con un'animazione che espande il box della preview"; from the button when the line was not out), 460 ms,
  bounce 14 %; **on the same glass, in the cover's colour** too ("la cui pagina deve mantenere il colore dell album"): every line large and
  bold, the one sung now white, those sung a little less, those to come fainter, the line sung now a third of the way
  down; a line pressed says where (`seek`). The button a ✕ while it is open; Escape closes it, back into the button.
  **Open, it stays open from a song to the next** (2026-12-22, as Spotify's): the new song's words at once where it is
  (from the top before its first line), or "No words for this one", said after 1.2 s while `lyrics` is `null` (they may
  still be coming), at once when it is empty; the button stays with it. Nothing playing closes it. **It scrolls only when
  the line sung changes**, never at a step of the clock on the same line.
  **Its first opening loses no frame** (2026-12-23): it looks the same, drawn only with what the GPU has already used for
  the Home (a fade of four stops, the darker ground in the tint's own colour, the icon fading in its colour). In an app
  that shows no other fade of four stops before it, that one is still made at the first opening.
- **On a phone** the cover and the words, play and next; where it is, a thin line along its foot.
- **Nothing playing**: it says "Nothing is playing" and its controls are off.
- It shows and says; the app plays (no media in it).
- **As wide as the page's content** (lenzi, 2026-12-20: "la prima pagina é ancora tutta impiccata nel centro"): it
  fills its holder; in the shell's dock, wider than a phone, it keeps to the page's side, `clamp(24px, 3vw, 48px)` (the
  home's) less the dock's gap, so it lines up with the page's sections. A phone's bar as before. With the room of a wide
  screen (`wide`): `grow`, the wave as long as the bar (the default, the simplest); `gathered`, the wave under the
  controls, 960 px at most; `held`, all of it in the middle, 1280 px at most, the glass as wide as the bar. Proposals
  on the catalog's Player wide page, until lenzi chooses.

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `item` | `LenziMediaItem \| null` | `null` | what plays: `title`, `by` (one line), `cover` |
| input | `playing` | `boolean` | `false` | it plays (pause shown), or not (play shown) |
| input | `position`, `duration` | `number` | `0` | seconds |
| input | `level` | `number \| null` | `null` | how loud it is now, 0 to 1 (the bars swell with it); none: full |
| input | `peaks` | `readonly number[]` | `[]` | the track's loudness along it, 0 to 1 each (its bars); none: even bars |
| input | `lyrics` | `readonly LenziLyricLine[] \| null` | `null` | its words, synced (`{ at, text }`, `at` in seconds); none: no lyrics button |
| model | `shuffle` | `boolean` | `false` | |
| model | `repeat` | `LenziRepeat` | `'off'` | `'off' \| 'all' \| 'one'` |
| model | `volume` | `number` | `70` | 0 to 100 |
| input | `label` | `string` | `'Player'` | its name for a screen reader |
| input | `wide` | `'grow' \| 'gathered' \| 'held'` | `'grow'` | what it does with the room when wide (Rules) |
| variable | `--lenzi-player-width` | length | `100%` | its widest (it was 880 px until 2026-12-20) |
| variable | `--lenzi-player-tint` | colour | the cover's | the lyrics' line and page (set by the bar from the cover) |
| variable | `--lenzi-player-lyrics-blur` | length | `40px` | how much the lyrics' ground blurs what is behind it (lenzi, 2026-12-22: "troppo poco blur" at 8 px, then "alto blur di più" at 20); one blur, drawn again at every frame |
| const | `PLAYER_GLASS` | | | its glass: the bar of pages', blurred 3 px |
| const | `PLAYER_KNOB_SPRING`, `PLAYER_PAGE_SPRING` | | | the knob's spring, the lyrics' page's |
| function | `playerVolumeBox(bar, window)`, `playerLyricBox(button, bar)` | `Box` | | where the volume's menu and the lyrics' line stand open |
| output | `toggled` | `void` | | play or pause pressed |
| output | `previous`, `next` | `void` | | |
| output | `seek` | `number` | | a place chosen, seconds (the wave, or a line of the lyrics) |
| output | `opened` | `void` | | what plays tapped |
| function | `lenziPlayTime(seconds)` | `string` | | `m:ss`, `h:mm:ss` from an hour |
| function | `lenziLyricAt(lines, seconds)` | `{ index, text } \| null` | | the line sung at a second |
| function | `lenziCoverColor(url, document)`, `lenziCoverColorOf(pixels)` | `Promise<string \| null>`, `string \| null` | | a cover's colour, deep enough for white words |

## Example

```html
<lenzi-app-shell navigation="bar">
  …
  <lenzi-player-bar
    lenziShellDock
    [item]="now()"
    [playing]="playing()"
    [position]="position()"
    [duration]="duration()"
    [(shuffle)]="shuffle"
    [(repeat)]="repeat"
    [(volume)]="volume"
    (toggled)="player.toggle()"
    (next)="player.next()"
    (previous)="player.previous()"
    (seek)="player.seek($event)"
  />
</lenzi-app-shell>
```

## Origin

Made for Spowk (lenzi's Spotify client, 2026-12-10), after the players of Spotify and Android.
