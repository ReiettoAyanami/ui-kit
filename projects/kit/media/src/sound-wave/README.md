# Sound wave

`<lenzi-sound-wave>` (`@lenzi/ui-kit/media`): a track as SoundCloud shows it, alive with the sound (lenzi, 2026-12-10,
Spowk's player: "crea un nuovo componente che fa le onde dinamiche", then a picture of upright bars, "Sum like
soundcloud man").

## When to use

- Where a track is, in a player: the rail of a `LenziGlassSlider` (`track="given"`), in `LenziPlayerBar`.
- Not a level meter alone, not a chart of data.

## Rules

- **Upright bars mirrored about the middle**, each the loudness of its part of the track (`peaks`, fitted to as many
  bars as fit: each the loudest of its part; a silent part still a dot). **Bars 3 px, 6 px apart, round ends** (lenzi,
  2026-12-11: "smilza un po' in larghezza i singoli punti"; 2026-12-10 they were 4 px, 5 px apart, at first 2 and 2).
  A dot a little taller than wide (3 by 4 px).
- **Its curves drawn out** (2026-12-11: "accentua leggermente le curve ... mantenendo comunque la stessa altezza"): the
  quiet parts lower, the loudest as tall as it was (`soundCurve`).
- **Dots that grow into bars when it plays** (lenzi, 2026-12-10: "rendi la barra fatta da punti che diventano barre
  arrotondate", when it plays): stopped, every bar is a dot; playing, the dots grow into the track's bars (about 0.2 s);
  stopped again, back to dots.
- **The played ones in its colour** (CSS `color`, the accent), **no glow** (2026-12-10: "rendile non glowing"); **the
  rest faint** (`--lenzi-sound-wave-rest`).
- **Alive with the sound** (`level`, 0 to 1, eased about 100 ms): where it is the bars swell, the louder the more, five
  bars or so either side; the played ones breathe with it.
- **Stopped, still**: dots, and it stops drawing (no frame while nothing moves). **Only what is seen moves** (lenzi, 2026-12-19: "lagga tutto"):
  a stopped wave does not wake for the sound's level (a page may give it to every card), one off the screen or in a
  hidden tab asks for no frame (seen again, it goes on); its colours are read when it starts and four times a second
  while it moves (`LENZI_SOUND_WAVE_COLOURS_EVERY`), never at every frame and just after one, when the page's style is worked out already; its size comes from its
  `ResizeObserver`, never from a measure that lays the page out; 60 frames a second at most, on the kit's clock with what else moves
  (`lenziNextFrame`); outside Angular. With reduced motion, never moving: dots
  or bars at once, as it stops or plays.
- The app gives `peaks` and `level` (a protected stream cannot be listened to: a track's analysis gives its loudness).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `peaks` | `readonly number[]` | `[]` | the track's loudness along it, 0 to 1 each; none: even bars |
| input | `progress` | `number` 0 to 1 | `0` | how much is played |
| input | `level` | `number` 0 to 1 | `1` | how loud it is now |
| input | `playing` | `boolean` | `true` | alive; false: still |
| input | `bar`, `gap` | px | `3`, `6` | a bar's width (a dot's) and the gap after it |
| input | `ease`, `grow` | s | `0.1`, `0.18` | how gently it follows the sound's level, and how gently the dots grow into bars and back; larger is smoother (a media card: 0.3, 0.5) |
| variable | `--lenzi-sound-wave-rest` | colour | the text's at 26 % | the bars not played |
| function | `soundBars(peaks, count)`, `soundCurve(bars)`, `soundSwell(index, at, level, played)`, `soundReach(peak, swell, grown)` | | | the bars of a width; their curves drawn out; how much a bar swells; how far it reaches, grown from a dot |

## Example

```html
<lenzi-glass-slider label="Position" track="given" [max]="duration()" [value]="position()" (valueChange)="seek($event)">
  <lenzi-sound-wave lenziSliderFill [peaks]="peaks()" [progress]="position() / duration()" [level]="level()" [playing]="playing()" />
</lenzi-glass-slider>
```

## Origin

Made for Spowk (2026-12-10), after SoundCloud's waveform.
