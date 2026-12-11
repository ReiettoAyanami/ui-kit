# AI notes: Grainy background

- Import `LenziGrainyBackground` from `@lenzi/ui-kit/backgrounds`; put it once, first thing in the page (or in the box,
  with `class="lenzi-backdrop"` on the box and `fill="box"`). Never a grain of your own (an SVG feTurbulence, a noise
  PNG) on a page: this is the one way.
- Its defaults are lenzi's look on white. On a page of the kit (dark) say the base and the colours with the theme's
  variables (`base="--mat-sys-surface"`, `[colors]="['--mat-sys-primary', …]"`), and pick a `blend` that shows on dark:
  `multiply` darkens, so on a dark base the dots almost vanish.
- `mix` is how the colours meet: leave OKLCH unless lenzi asks; `srgb` is CSS's own gradients.
- Three colours at most, one `at` for each.
- The grain and the dots stay still while the colours drift: never move the whole canvas (a transform, a scroll
  effect) to animate it; change `travel` and `speed`.
- Look at it before presenting: render the page headless at density 1 and 2 and zoom on the dots (the brain's notes on
  headless renders); a change to the grain is judged by eye at the pixel.
- Drawing the grainy gradients somewhere other than behind a page or a box (a picture to use as a mask, lenzi
  2026-12-11's frosted home): `GrainyRenderer.create(canvas)` and `draw(look, width, height, dpr)` on a canvas of your
  own, the look's colours already sRGB 0..1 (`LenziGrainyLook`), `grainySpots` for where they are at a moment; never
  copy the shaders.
