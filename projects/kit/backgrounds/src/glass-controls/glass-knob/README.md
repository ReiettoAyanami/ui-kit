# Glass knob

`<lenzi-glass-knob>`: a control's knob, a piece of its own (`@lenzi/ui-kit/backgrounds`; lenzi, 2026-11-26: "rendi il
pomello la sua entità propria. Permettendo di cambiare la forma nelle forme dei blob per esempio, permettendo di
animare"). `<lenzi-glass-slider>` takes one as its content, or makes its own.

## Rules

- **White at rest, thin** (lenzi, 2026-11-26: "i pomelli più fini, leggermente più larghi della barra che hanno sopra,
  stessa lunghezza, magari leggermente più corti"): the kit's capsule 32 × 14, a little taller than a slider's rail (8),
  a circle 18, a bar 6 × 22, a blob 24 (`KNOB_SIZES`).
- **Held, a lens of Liquid Glass a little larger than itself** (lenzi: "si espande gradualmente diventando la lente
  leggermente più grande del pomello magari 25-50% ... qualcosa di non troppo grande"): `grow`, 1.35 (1.25 to 1.5 in the
  kit, never past 2), in `growDuration` (240 ms) with `growEasing` (a little past, then back). Let go, it shrinks back
  white. Its glass kube.io's slider's (below).
- **Any shape**: `capsule`, `circle`, `bar`, or one of the blobs' (`squircle`, `clover4`, `cookie9`, `flower`, `sunny`
  …, `BLOB_SHAPES`). Its glass may have its own (`lensShape`); by default the shape it has when it is grabbed.
- **A blob may turn** from shape to shape (`morph`: the shapes it turns through, round; `morphDuration` each): the
  blobs' own way, their radii mixed, so it never tears; **held too** (lenzi, 2026-11-26: "la forma non cambia quando
  dragghi"): its lens's outline follows it at every frame, its bending in four steps a turn, each step's maps made once
  and decoded before they are shown (never a frame of glass bent by a picture not drawn yet). Its size never moves.
  Still with reduced motion. **Told to stop** (`morphing` false: a player's knob while it is paused), it ends the turn
  it is on and stays on that shape, never halfway (lenzi, 2026-12-10: "quando si ferma fallo stare nella forma in cui è
  (non a metà animazione)"); told to go on, it goes on from there.
- **kube.io's slider's glass** (`KNOB_GLASS`; lenzi, 2026-12-01, kube.io's slider beside ours: "come mai il nostro
  non ha questa specie di riflesso? ... Io dall'inizio ti avevo detto di implementarlo come questo"): a convex bezel a
  third of its height round a flat middle, so what is under its middle shows as it is, sharp, and its sides bend it;
  its rim reaches the rail under its middle (`reachMiddle`) and shows it (`reflection`), only where the rail is brighter
  than what lies under the rim (2026-12-01: "ma sto viola di contorno?"). Refraction 1, thickness 16, specular 0.4 and
  7. Held, each pixel of what it bends from sixteen points over a whole pixel (`fine`, FINE_TAPS: "Prediligi solo la
  qualità adesso"). It was a gentle dome (2026-11-26 to 2026-12-01), which magnified its middle: steps, "sgranato".
- **A strong lens, when the page asks** (`lensGlass`; lenzi, 2026-12-11, Spowk's player: "rendi l'effetto lente molto
  forte"): settings over `KNOB_GLASS`; `KNOB_STRONG_LENS` is a dome, thick (56), refraction 2.5, bezel 14, so what is under
  all of it is magnified and its edge bends hard; a little dispersion (0.35), its rim brighter (0.7), what is under it a
  little blurred (0.8 px: "aumenta effetto lente per gli effetti del vetro e blurra leggermente"). Its size stays the
  kit's ("Non cosí grande"). Its highlights, reflection and sixteen points a pixel held stay.
- Its control places it, says when it is held (`held`) and focused (`focused`), and leaves room at its ends for its lens
  (`lensSize`).

## API

| | Name | Type | Default |
| --- | --- | --- | --- |
| input | `shape` | `LenziKnobShape`: `'capsule' \| 'circle' \| 'bar' \| BlobShapeName` | `'capsule'` |
| input | `lensShape` | its glass's shape, held | `null` (the shape it has then) |
| input | `width`, `height` | px at rest | `KNOB_SIZES` for its shape |
| input | `grow` | how much larger its lens is (1.25 to 1.5) | `1.35` |
| input | `growDuration` | ms | `240` |
| input | `growEasing` | a CSS easing | `cubic-bezier(0.3, 1.35, 0.6, 1)` |
| input | `morph` | `BlobShapeName[]`: the shapes a blob turns through | `[]` (still) |
| input | `morphDuration` | ms a turn | `1600` |
| input | `morphing` | it turns now; false: it rests on a whole shape | `true` |
| input | `lensGlass` | `Partial<LenziLiquidGlassSettings>` over its glass held (`KNOB_STRONG_LENS`) | `null` (the kit's) |
| signal | `held`, `focused` | set by its control | `false` |
| computed | `size`, `lensSize` | px | |
| computed | `settings` | its glass held: `KNOB_GLASS` and `lensGlass` over it | |
| function | `knobOutline(width, height, from, to?, mix?)` | a blob's outline in px, between two shapes | |
| function | `knobMorphAt(clock, duration, shapes)`, `knobMorphRest(clock, duration)` | where a morph is; where it rests when told to stop | |
| const | `KNOB_SIZES`, `KNOB_GROW`, `KNOB_GLASS`, `KNOB_STRONG_LENS` | the kit's sizes, growth and glass; a lens that magnifies | |

## Example

```html
<lenzi-glass-slider label="Played" track="wave" [(value)]="played">
  <lenzi-glass-knob shape="cookie9" [morph]="['flower', 'clover4', 'sunny']" />
</lenzi-glass-slider>
```

## Variables

`--knob-width`, `--knob-height`, `--knob-lens-width`, `--knob-lens-height`, `--knob-grow`, `--knob-grow-duration`,
`--knob-grow-easing` (written by the component); `--lenzi-glass-thumb` (white); the glass: `KNOB_GLASS`.

## Origin

New in the kit, 2026-11-26: the slider's thumbs made a piece of their own, for the showcase's player (a blob that turns,
on a wavy rail).
