# Grainy background

`<lenzi-grainy-background>` (`@lenzi/ui-kit/backgrounds`): grainy gradients behind the page or behind a box (lenzi,
2026-12-03: "implementa il grainy-blur nel kit come opzione (tieni il 9 come implementazione definitiva e come valori di
default il miei valori) OKLCH come blending ma rendila un'opzione"). Panel 9 of his experiment
(`~/experiments/grainy-gradients`): radial gradients of up to three colours, a soft grain over them, and dots of the
colours on top.

## What it does

- **Radial gradients**, each colour full up to `inner` of its reach (`radius`), then falling along the `full` curve
  into the `base`; where colours meet they mix in **OKLCH** by default, or OKLab, or sRGB like CSS (`mix`).
- **A grain over them** like CSS's feTurbulence in overlay (`grain`, `grainContrast`, `grainFrequency`,
  `grainOctaves`), **softened** as a `blur()` of `grainBlur` px (lenzi, 2026-12-03: "devi leggermente sfocare la grana
  del grain"), and **never repeating** (feTurbulence repeats every 256 / frequency px; here every layer of the noise is
  turned by its own random angle: "usa + layer di noise girati di angoli randomici").
- **Dots of the colours** (`dot` px each, all the same size) laid on the gradient with a blend (`blend`, CSS's
  mix-blend-mode, `blendOpacity`): **lumps** where a colour is full, bigger towards its middle (`lumpMax`), smaller and
  fewer where it ends (`lumpMin`), down to single dots; the rest is **dust**, evenly spread. As many dots as there is
  colour. Where colours overlap a dot takes one of them (dithered), a fuller colour more often, never all of them
  (a full colour taking every dot drew discs with a hard edge: "cosa sono questi cerchi?").
- **The colours drift** on slow loops round their places (`travel`, `speed`); **the grain and the dots stay still** on
  the screen (lenzi, 2026-12-03: "la grana continua a muoversi durante l'animazione dei colori"): where a colour passes
  its dots turn on and off.
- **Stops** out of view and in a hidden tab; **one still picture** with reduced motion or `animate` false; **a still CSS
  picture** of the gradients where there is no WebGL.
- **Decoration**: hidden from screen readers, never takes a click. Behind the whole page it tells the page it has a
  background (its glass pane, its lit surfaces).

## Rules

- **The defaults are lenzi's** (the experiment's values when he chose panel 9): three colours (red `#e3262f`, blue
  `#2440d8`, yellow `#f2a900`) on white, OKLCH, dots of 0.5 px, lumps 0.5 to 3 px, multiply at 50%, grain 70% softened
  0.5 px. White is not the kit's dark page: on a page of the kit give it `base="--mat-sys-surface"` and colours of the
  theme, and a `blend` that shows on a dark base (`normal`, `screen`, `lighten`).
- **One background per page** (or per box). **Three colours at most.**
- **Readable first**: the page's words over it keep their contrast; keep the colours away from text or dim them.

## API

| | Name | Type | Default |
| --- | --- | --- | --- |
| input | `fill` | `'page' \| 'box'` | `'page'` |
| input | `base` | `string` (a CSS variable or colour) | `'#ffffff'` |
| input | `colors` | `string[]`, three at most | `['#e3262f', '#2440d8', '#f2a900']` |
| input | `at` | `[x, y][]`, 0..1 of the box | `[[0.36, 0.34], [0.62, 0.5], [0.42, 0.7]]` |
| input | `radius` | `number`, share of the shorter side | `0.39` |
| input | `inner` | `number` 0..1, full up to this share of the reach | `0.19` |
| input | `full` | `number` (1 straight down, more fuller) | `2.4` |
| input | `mix` | `'oklch' \| 'oklab' \| 'srgb'` (`LenziGrainyMix`) | `'oklch'` |
| input | `dot` | `number` px | `0.5` |
| input | `lumpMax`, `lumpMin` | `number` px | `3`, `0.5` |
| input | `lumpy` | `number` 0..1, the share gathered in lumps | `0.8` |
| input | `lumpEdge` | `number` 0..1, how frayed their edges are | `0.36` |
| input | `blend` | `LenziGrainyBlend` (CSS's mix-blend-modes) | `'multiply'` |
| input | `blendOpacity` | `number` 0..1 | `0.5` |
| input | `grain` | `number` 0..1, how much grain | `0.7` |
| input | `grainContrast` | `number` (3 = contrast(300%)) | `3` |
| input | `grainFrequency` | `number` (feTurbulence's baseFrequency) | `0.65` |
| input | `grainOctaves` | `number` 1..8 | `3` |
| input | `grainBlur` | `number` px (0 sharp) | `0.5` |
| input | `travel` | `number` (0 still, 1 the kit's) | `1` |
| input | `speed` | `number` | `1` |
| input | `seed` | `number` | `0` |
| input | `animate` | `boolean` | `true` |

## Example

```html
<lenzi-grainy-background
  base="--mat-sys-surface-container-lowest"
  [colors]="['--mat-sys-primary', '--mat-sys-tertiary']"
  [at]="[[1, 0], [0, 1]]"
  blend="normal"
  [travel]="0.3"
/>
```

## Origin

New in the kit (2026-12-03), from lenzi's grainy gradients experiment, panel 9.
