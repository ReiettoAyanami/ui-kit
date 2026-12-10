# AI notes: Sound wave

- `import { LenziSoundWave } from '@lenzi/ui-kit/media'`.
- In a slider: `track="given"` on the `LenziGlassSlider` and `lenziSliderFill` on the wave; the slider shows it up to
  the value. Elsewhere give it a width and a height of its place (it fills them).
- `level` from the app, 5 to 10 times a second (a track's analysis); never from the audio element. `playing` false when
  paused: it lies flat by itself (never set `level` to 0 for that).
- Its colour: set `color` on it only for a reason of the page (a light surface); never a canvas of your own for a wave.
