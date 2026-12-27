# AI notes: Sound wave

- `import { LenziSoundWave } from '@lenzi/ui-kit/media'`.
- In a slider: `track="given"` on the `LenziGlassSlider` and `lenziSliderFill` on the wave, with `progress` the
  slider's share (value over its range); `--lenzi-slider-given-height` on the slider for its height (24 px in a player).
- `peaks` once per track (its analysis, a few hundred numbers is plenty); `level` 5 to 10 times a second; never from the
  audio element. `playing` false when paused: it goes still by itself.
- Its colour: `color` on it only for a reason of the page; never a canvas of your own for a waveform.
- No `getComputedStyle` at every frame: its colours are read when it wakes and every `LENZI_SOUND_WAVE_COLOURS_EVERY` ms. Give a stopped wave any `level`: it does not wake for it. Off the screen or in a hidden tab it asks for no frame.
