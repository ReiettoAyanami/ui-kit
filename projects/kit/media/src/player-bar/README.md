# Player bar

`<lenzi-player-bar>` (`@lenzi/ui-kit/media`): the bar of what plays, at the bottom of every page of an app that plays
music (lenzi, 2026-12-10, Spowk, the Spotify client: "Come il catalogo del kit", the player in a glass bar at the
bottom; and "i pezzi nuovi ... nel kit").

## When to use

- An app that plays music, a podcast, a video: one bar, in the shell's dock (`lenziShellDock`), on every page.
- Not for a player inside a page (a clip in a card): that one is the page's own.

## Rules

- **In the shell's dock**: it floats at the bottom, as tall as `--lenzi-dock-height` (72 px, 64 on a phone), and the
  pages, the "+" and the version end above it.
- **A capsule in the middle, not the screen's width** (lenzi, 2026-12-10: "mettila in basso al centro, non che prende
  tutto lo schermo", "Tipo barretta che fluttua"): 860 px at most (`--lenzi-player-width`), narrower with the window;
  the cover inside its rounded end, one curve within the other. Above the bar of pages on a phone; beside it when that one is upright.
- **The kit's frosted glass of a bar**, as the bar of pages: no border (highlights or a border, never both).
- **Three columns, each in the middle of the bar's height** (lenzi, 2026-12-10, of the first one: "lo spacing non
  c'entra un cazzo"): what plays and the volume alike at the sides, so the controls stand in its middle; the controls
  (32 px, play 36) over where it is, 4 px apart; the sliders' rails thin (4 px).
- **Where it is: a knob that changes shape** (lenzi, 2026-12-10: "usa una forma che cambia per il pomello"): a blob
  (`LenziGlassKnob`, cookie, flower, clover, sun) that turns from shape to shape while it plays, and rests on a whole one
  when it stops, never halfway ("quando si ferma fallo stare nella forma in cui è"). **The volume: the lying pill**
  (2026-12-10: "per il volume usa la pill orizzontale").
- **What plays at the left**: its cover, the title bold and who made it under it (never joined by "·"); a tap opens it.
- **The controls in the middle**: shuffle, previous, play or pause (the one filled button, round), next, repeat. Shuffle
  and repeat on are in the accent, with a dot under them; repeat goes off, all, one.
- **Where it is under them**: the times either side (tabular numbers), the wave of Android's music player between them
  (`LenziGlassSlider`, `track="wave"`), flowing only while it plays.
- **The volume at the right**: mute (it gives the volume back) and a slider.
- **On a phone** the cover and the words, play and next; where it is, a thin line along its foot.
- **Nothing playing**: it says "Nothing is playing" and its controls are off.
- It shows and says; the app plays (no media in it).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `item` | `LenziMediaItem \| null` | `null` | what plays: `title`, `by` (one line), `cover` |
| input | `playing` | `boolean` | `false` | it plays (pause shown), or not (play shown) |
| input | `position`, `duration` | `number` | `0` | seconds |
| model | `shuffle` | `boolean` | `false` | |
| model | `repeat` | `LenziRepeat` | `'off'` | `'off' \| 'all' \| 'one'` |
| model | `volume` | `number` | `70` | 0 to 100 |
| input | `label` | `string` | `'Player'` | its name for a screen reader |
| variable | `--lenzi-player-width` | length | `860px` | its widest |
| output | `toggled` | `void` | | play or pause pressed |
| output | `previous`, `next` | `void` | | |
| output | `seek` | `number` | | a place chosen, seconds |
| output | `opened` | `void` | | what plays tapped |
| function | `lenziPlayTime(seconds)` | `string` | | `m:ss`, `h:mm:ss` from an hour |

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
