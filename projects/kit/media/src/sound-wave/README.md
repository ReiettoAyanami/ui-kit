# Sound wave

`<lenzi-sound-wave>` (`@lenzi/ui-kit/media`): a line that undulates with the sound (lenzi, 2026-12-10, Spowk's player:
"facciamo che la barra è dinamica per il suono", "crea un nuovo componente che fa le onde dinamiche").

## When to use

- What plays, shown as alive: the played part of a player's progress (`LenziGlassSlider track="given"`, in
  `LenziPlayerBar`), a "now playing" mark.
- Not a chart of a sound (a waveform of a whole track) and not a level meter.

## Rules

- **Its height is how loud it is now** (`level`, 0 to 1), eased (about 120 ms), never jumping; at full level
  `amplitude` either side of its middle.
- **Alive, not regular**: its height swells and sinks along it in slow bumps that drift, and it flows along while it
  plays.
- **Silent or stopped, a straight line**: it lies down into one and stops drawing (no frame while nothing moves).
- **Its colour is its CSS `color`**: the accent by default. A line 3.5 px wide, round ends.
- With reduced motion it does not flow: its height follows the level at once.
- The app gives the level (a protected stream cannot be listened to: a track's analysis gives its loudness along it).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `level` | `number` 0 to 1 | `1` | how loud it is now |
| input | `playing` | `boolean` | `true` | it flows; false: it lies flat |
| input | `amplitude` | px | `5` | its height either side at full level |
| input | `wavelength` | px | `22` | one wave's length |
| input | `stroke` | px | `3.5` | its line's width |
| function | `soundWaveAt(x, time, phase, height, wavelength)` | px | | where the line is at a place |

## Example

```html
<lenzi-glass-slider label="Position" track="given" [max]="duration()" [value]="position()" (valueChange)="seek($event)">
  <lenzi-sound-wave lenziSliderFill [level]="level()" [playing]="playing()" />
</lenzi-glass-slider>
```

## Origin

Made for Spowk (2026-12-10), after Android's music player's wave, made to follow the sound.
