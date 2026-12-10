# Sound wave

`<lenzi-sound-wave>` (`@lenzi/ui-kit/media`): a track as SoundCloud shows it, alive with the sound (lenzi, 2026-12-10,
Spowk's player: "crea un nuovo componente che fa le onde dinamiche", then a picture of upright bars, "Sum like
soundcloud man").

## When to use

- Where a track is, in a player: the rail of a `LenziGlassSlider` (`track="given"`), in `LenziPlayerBar`.
- Not a level meter alone, not a chart of data.

## Rules

- **Upright bars mirrored about the middle**, each the loudness of its part of the track (`peaks`, fitted to as many
  bars as fit: each the loudest of its part; a silent part still a dot). Bars 2 px, 2 px apart, round ends.
- **The played ones in its colour** (CSS `color`, the accent) with a little glow; **the rest faint**
  (`--lenzi-sound-wave-rest`).
- **Alive with the sound** (`level`, 0 to 1, eased about 100 ms): where it is the bars swell, the louder the more, five
  bars or so either side; the played ones breathe with it.
- **Stopped, still**: the bars as the track is, and it stops drawing (no frame while nothing moves). With reduced
  motion, always still.
- The app gives `peaks` and `level` (a protected stream cannot be listened to: a track's analysis gives its loudness).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `peaks` | `readonly number[]` | `[]` | the track's loudness along it, 0 to 1 each; none: even bars |
| input | `progress` | `number` 0 to 1 | `0` | how much is played |
| input | `level` | `number` 0 to 1 | `1` | how loud it is now |
| input | `playing` | `boolean` | `true` | alive; false: still |
| input | `bar`, `gap` | px | `2`, `2` | a bar's width and the gap after it |
| variable | `--lenzi-sound-wave-rest` | colour | the text's at 26 % | the bars not played |
| function | `soundBars(peaks, count)`, `soundSwell(index, at, level, played)` | | | the bars of a width; how much a bar swells |

## Example

```html
<lenzi-glass-slider label="Position" track="given" [max]="duration()" [value]="position()" (valueChange)="seek($event)">
  <lenzi-sound-wave lenziSliderFill [peaks]="peaks()" [progress]="position() / duration()" [level]="level()" [playing]="playing()" />
</lenzi-glass-slider>
```

## Origin

Made for Spowk (2026-12-10), after SoundCloud's waveform.
