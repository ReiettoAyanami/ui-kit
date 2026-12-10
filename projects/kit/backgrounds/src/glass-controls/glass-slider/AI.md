# AI notes: Glass slider

- `import { LenziGlassSlider } from '@lenzi/ui-kit/backgrounds'`.
- Save on `(valueChange)` with a pause (the value moves at every step of a drag), or when the drag ends.
- Show the value beside it as a figure when it matters (`LenziFigure`), formatted by the page.
- Never a native `<input type="range">` in an app.
- The thumb's glass is made by the kit (`glassLens`): never a `lenziLiquidGlass` of your own on it.
- A thinner rail (`--lenzi-slider-rail` under the kit's 8 px): give it a `<lenzi-glass-knob>` as much smaller, its
  `width` and `height` scaled as the rail is (lenzi, 2026-12-10: "Quando scali scala anche i pomelli"): a 4 px rail, a
  pill 18 × 8, a circle or a blob 14. Never the kit's knob over a thin rail.
