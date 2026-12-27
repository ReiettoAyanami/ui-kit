# Liquid Glass

`lenziLiquidGlass` (`@lenzi/ui-kit/backgrounds`; lenzi, 2026-11-19: "deve essere quasi come il liquid glass di IOS,
prova a fare un materiale che si chiama appunto LenziLiquidGlass diverso dal classico vetro"; "il bordo voglio che
rimanga nascosto fino all'ultimo"). The way: kube.io, "Liquid Glass in the Browser: Refraction with CSS and SVG"
(Chris Feijoo), chosen by lenzi; the reference for this material: https://kube.io/blog/liquid-glass-css-svg/

## What

- **Clear glass that bends light**, not the kit's frosted glass (`lenziLit`): a slab with a curved bezel round its
  edge. What is behind it is bent near the edge, the middle flat and clear, as Apple's Liquid Glass does ("lensing").
- **How it bends** (`liquidGlassMaps`): the bezel's height is a profile of the distance from the edge (`surface`:
  `squircle`, Apple's convex default; `circle`; `lip`, convex then concave), `thickness` px tall, `bezel` px wide. A
  ray from behind meets the bezel's slope and bends by Snell's law (air 1, glass `ior` 1.5); crossing the glass it
  moves sideways. That shift, at each distance from the edge, along the edge's normal (round corners too), is drawn
  into a displacement map (red and green, 128 none; blue the line on the edge, below) and given to `feDisplacementMap`,
  its scale the largest shift. One picture a glass: every picture of the filter is drawn again at every frame (three
  maps under six cards took the home from 200 frames a second to 51; one, in nine shared pieces, to 188; 2026-11-26).
- **Its corners, whatever they are** (lenzi, 2026-11-26: "Usa la formula giusta per ogni tipo arrotondazione
  differente"): round corners of one radius from their exact distance; elliptical ones (two radii) and squircles (CSS
  `corner-shape`, a superellipse of exponent 4) from their outline drawn into pixels, as the cat's, so the bezel and the
  rim follow the corner the browser draws. A layer inside a border has concentric corners (`concentric()`).
- **Antialiased** (lenzi, 2026-11-25: "attiva antialiasing"): a pixel the outline crosses is four points of the maps
  averaged, so the rim and the bending fade across the round corners instead of stepping with the pixels.
- **A little blur and saturation** of what is behind (`blur` 1.5 px, `saturation` 1.5).
- **No border; its edge is lit by the light under it** (lenzi, 2026-11-26: "i bordi ancora non sono dinamici alle luci,
  sono tutti scattanti e la direzione della luce deve cambiare rispetto a quello che sta sotto, no il mouse o roba che
  ti inventi"; before, a rim lit by the pointer and the boids, one of eight sides at a time): kube.io's line on the very
  edge (about 1.5 px, the same all round; on a screen of density 1 wider, so it has px to fade over and to narrow by:
  lenzi, 2026-11-27, "sti cazzo di bordi non sono come ti ho chiesto ieri", there it was two px alike, a hard border),
  as bright as what is under each point of it is (what is behind, gathered
  `lightReach` px round it, 24; nothing below the page's dark colour; whole a little past half; rising and dying
  smoothly along the edge, so each highlight ends soft, almost faded: lenzi, 2026-11-26, "che terminano bene soffici
  quasi sfumati"), in its colour (the saturated copy) with a highlight in the light's own colour over it
  (`specularOpacity`). All in the filter: at every frame the page draws, the edge lights on the side a light is under
  it and follows it smoothly. No fixed side, no pointer, no script.
- **The line's measures are the kit's variables** (tokens.json, "Highlights"; lenzi, 2026-12-01: "vorrei che questi nel
  mezzo fossero più fini, così sono troppo spessi, ma ci siamo quasi, fammi una pagina che facciamo il fine tuning di
  questi highlight"): its width on a dense screen and on a screen of density 1 (`--lenzi-liquid-line`,
  `--lenzi-liquid-line-low`: from one to the other between densities 1 and 2), how much of it is whole where its light
  is (`--lenzi-liquid-line-core`), how softly its sides fade (`--lenzi-liquid-line-softness`), how bright the light over
  it is (`--lenzi-liquid-line-strength`, times `specularOpacity`) and how quickly the light under it lights it
  (`--lenzi-liquid-light-gain`). Each glass reads them from its own style (`lineOf`), so a glass may have its own, and
  draws its filter again when they change (`check`, about twice a second). The catalog's **Highlights** page tunes them
  over tiles like the overview's, and its admin saves them.
- **The pixel nearest where it bends to** (`FLAT_TAPS`; 2026-12-01): Chromium's feDisplacementMap takes the pixel whose
  corner is at or before the point, and moves a pixel half its scale at most; every glass takes from half a px past the
  point (the map moved half a px down and right), so what it bends is no longer half a px up and left (a switch held
  showed a dark bar over its track and none under it).
- **Fine, sixteen points a pixel** (`fine`, `FINE_TAPS`; lenzi, 2026-12-01: "Prediligi solo la qualità adesso"): each
  pixel of what it bends from sixteen points over a whole pixel, averaged: smooth as a picture the GPU enlarges.
  `true` always (the search field), `'held'` while a thumb is held (a twin filter it points at, the same maps).
- **The line drawn over whole pixels** (2026-12-01, the corners: "i corner a caso rispondono male agli highlight
  dinamici", "è comunque tutto a zigzag"): each px of the line on the edge is as much of it as covers it, from sixteen
  points; taken at its middle alone, a line about a px wide came out round a corner in steps. Made once with the maps.
- **Its rim may show what it bends there** (`reflection`, kube.io's specular layer; lenzi, 2026-12-01, kube.io's slider:
  "come mai il nostro non ha questa specie di riflesso?"): a little saturated (`REFLECTION_SATURATION`, 1.5), only
  where it is brighter than what lies under the rim (lenzi: "ma sto viola di contorno?", a violet line all round over a
  blob's light). The kit's thumbs; never a panel.
- **On a layer behind what it holds** (lenzi, 2026-11-26: "il liquidglass non funziona bene, non funziona con altri
  layer di liquidglass ... funziona solo con quello che gli sta sotto direttamente ma non con gli altri livelli"): the
  filter is the backdrop-filter of the glass's `::before` (`lenzi-liquid-layered`), not of the glass itself. In
  Chromium an element with a backdrop-filter is the root of the backdrop of every glass inside it (a Backdrop Root): a
  glass in a glass saw only what the outer one holds. On a layer, the inner glass bends every level under it, the outer
  glass too. On the glass itself where a layer cannot be (`glassPlace`): a glass that scrolls (its layer would scroll
  away), one that is a root anyway (a mask, a clip-path, a filter, a blend: the cat's shape), a control's thumb (it holds
  no glass, and its fill lies over its glass). The layer covers the border when the border is clear; a border that
  shows, or one the glass cuts at, keeps the layer inside it.
- **A new filter only once its pictures are decoded** (2026-11-26): until then the glass keeps the one it had, never a
  frame bent by a picture not drawn yet (the flicker of a glass drawn again). Maps of a shape (a path) are kept, so a
  blob knob's turning steps are made once.
- **One filter per glass, made for its size**, again when it changes size or a setting (the maps are as large as it
  is), or its corners (`border-radius`, from any CSS: looked at about twice a second; lenzi, 2026-11-21, "tanti input non
  si aggiornano automaticamente").
- **Any shape** (lenzi, 2026-11-19: Liquid Glass on the cat): `glassPath`, an SVG path stretched over the element as
  `glassViewBox` says, and the bezel follows its outline: the path is drawn into pixels and each pixel's distance from
  the outline found (an exact distance transform, softened a little). The element still takes the shape's mask
  (`mask-image`) to show only inside it. Without a path: the element's box and its corners' radius.

## Rules

- **Chromium only bends** (an SVG filter as `backdrop-filter` is not drawn by Safari or Firefox): there the glass is
  blur and saturation only, still clear and borderless.
- **No frame of its own while nothing changes** (lenzi, 2026-12-19: "lagga tutto"): its corners are looked at twice a second by a timer
  (`look()`, `LENZI_GLASS_LOOK_EVERY`), only while it is on the screen and the tab is seen, outside Angular; a frame
  only to draw a filter again. `check()` (counting frames) stays for a loop of the app's own.
- **Few of them**: each has its own maps (as many pixels as it has); resizing it all the time costs.
- **Over a background**: clear glass needs something behind it to bend (a scene, a picture). On a plain page it is
  only its rim.
- It is a material like `lenziLit` and `lenziSolid`: never two of them on one element.
- **Nothing that holds glass is a root of its backdrop**: no mask, filter, opacity under 1 or blend on an element with
  glass inside it, or that glass bends only what the element holds (it shows its tint and nothing else). A shelf
  (`LenziShelf`) of glass does not fade at its edges for this (its fade is a mask): it is cut, as the App Store's.
- **Its `::before` is its layer**: never one of the app's own on a glass.

## API

| | Name | Type | Default |
| --- | --- | --- | --- |
| input | `bezel` | px | `28` |
| input | `thickness` | px | `56` |
| input | `ior` | refractive index | `1.5` |
| input | `refraction` | how much of the bending, 0 to 1 and beyond | `1` |
| input | `surface` | `'squircle' \| 'circle' \| 'lip'` | `'squircle'` |
| input | `blur` | px | `0.2` |
| input | `saturation` | 1: as it is | `1` |
| input | `specularOpacity` | 0 to 1: how bright the edge gets over a full light | `0.5` |
| input | `specularSaturation` | the edge's copy of what is behind, saturated | `6` |
| input | `lightReach` | px: how far round the edge the light under it is gathered (frosted glass: as far as it is frosted) | `24` (the kit's controls: 12) |
| input | `lightBase` | 0 to 1: the edge's light with nothing bright under it, the same all round (a line all round: never in the kit, its controls' 0.45 taken away on 2026-11-27, lenzi: "sti cazzo di bordi non sono come ti ho chiesto ieri") | `0` (highlights or a border, never both: lenzi, 2026-11-26) |
| input | `chromaticAberration` | 0 to 1: how much it disperses light, as glass does (lenzi, 2026-12-01: "l'aberrazione non funziona così. è da rifare l'aberrazione"): each colour bent by its own refractive index, blue's higher, so blue a little more than the rest and red a little less (`colourShares`); 1 is Abbe number 10 (`ABBE_AT_FULL`, about rutile's, the most dispersive clear crystal), 0.5 is 20 (a dense flint), optical glass 20 to 65. A fringe a px wide where the light under the bezel ends, never a copy of it. Was ybouane's (2026-11-26): one bending, red 1 + it, blue 1 − it | `0` |
| input | `brightness` | -0.5 to 0.5: brighter or darker than what is behind (ybouane's) | `0` |
| input | `distortion` | 0 to 1: a fine ripple all over it, rough glass (ybouane's) | `0` |
| input | `dome` | curved to its middle, as a real pill: the bezel half its smaller side, no flat middle (ybouane's dome; the kit's thumbs and capsules; lenzi, 2026-11-26: "più rotonde sopra come una pillola vera, senza che si tagli a metà") | `false` |
| setting | `fine` | `true \| 'held'` | none (one point a pixel; a dome two) |
| setting | `reflection` | 0 to 1: its rim shows what it bends there, brighter than what is under it | `0` (the kit's thumbs: 1) |
| setting | `reachMiddle` | its bezel may take from as far as its middle (the slider's knob) | `false` |
| input | `glassPath` | an SVG path (even-odd): the glass's own shape | `null` (its box) |
| input | `glassViewBox` | the path's view box | `'0 0 100 100'` |
| function | `liquidGlassMaps(shape)` | the displacement and rim maps, and the scale | |
| function | `liquidGlassOutlineMaps(outline)` | the same for any shape, from what it covers (one alpha a pixel) | |
| function | `glassPlace(style, width, height, corner, layered)` | where a glass draws its bending: on its layer or on itself, and the layer's size and corners | |
| function | `cornerOf(style, width, height)`, `concentric(shape)` | a glass's corners (`{ rx, ry, shape }`: round or squircle); how many times a gap a corner inside shrinks by (1, 1.84) | |
| function | `provideLenziLiquidGlass({ selectors?, settings? })` | the whole app of Liquid Glass | |
| class | `LenziLiquidSurface(element, document, settings, layered = true)` | one glass: `build()`, `check()` (its corners and its place, now and then), `destroy()`; `layered` false: always on itself (a thumb) | |

## Example

```html
<lenzi-scene [scene]="scene" />
<section class="window" lenziLiquidGlass>…</section>
```

```css
.window { border-radius: 28px; padding: 24px 32px; }
```

## An app of Liquid Glass

`provideLenziLiquidGlass(options?)`, Apple's way (lenzi, 2026-11-25: "usa le regole di Apple per capire dove applicarlo e
come in modo ottimale"; the Human Interface Guidelines, Materials and Color, read on 2026-11-25):

- **Every surface** (lenzi, 2026-11-26: "Non c'è ancora nulla che sia stato convertito in liquid glass, come i pannelli
  o altro, stiamo rifacendo l'interfaccia del kit praticamente"; Apple keeps the content layer solid, lenzi does not):
  what floats (`LENZI_LIQUID_SURFACES`: the top bar and the drawer, dialogs, menus, the panels of selects and
  autocompletes, the "+", `.lenzi-floating`, the pane of `lenziGlassPage`) and the page's own surfaces
  (`LENZI_LIQUID_PAGE_SURFACES`: cards, `.lenzi-surface`, the expansion panels but a flat one; lenzi, 2026-11-26:
  "ancora i pannelli non sono glass, cioé alcuni, ma solo quelli che volevi te"), and every lit surface: `lenziLit` gives itself to the app's
  glass (`adopt`) instead of taking the background's light. `{ pages: false }`: only what floats.
- **Not glass**: a lamp (`lenziGlow`: a light), a surface kept lit glass (`lenziLit litOnly`: a demo of that material).
- **Never glass on glass** (Apple, Adopting Liquid Glass: "avoid overcrowding or layering Liquid Glass elements on top of
  each other"; lenzi, 2026-12-01, of a card and its preview, two glasses whose edges 8 px apart drew two bands of bent
  light and two lines along every side: "Facciamo che seguiamo gli esperti in apple", "Solo mai vetro su vetro"; from
  2026-11-26 a panel in a panel had been glass too): only the outermost glass bends, every level under it. A surface
  inside a glass one is a veil on it (`lenzi-liquid-inside`): the light tint (`--lenzi-liquid-tint`: its words already
  read on the tint of the glass that holds it), no fill, border or shadow of its own, no bending, no light of its own, no
  filter drawn. A menu, a select or an autocomplete over a window is the kit's frosted glass. A glass control seen all the
  time (`glassLens(…, always)`: the search field, the bar's capsules) is none inside a glass surface; a thumb's, a
  capsule's or a lens's, seen as glass while it is used, stays (Apple's controls in the content layer).
- **LiquidFrosted, a light frost** (lenzi, 2026-12-03: "sul kit di default (nelle mie regole) metti che il vetro di base
  deve sfocare leggermente quello che ha dietro (LiquidFrosted)"; before, from 2026-11-26, clear: "i pannelli di vetro
  devono tutti essere convertiti in liquid glass, adesso sono solo glass blurrati"): every glass blurs what is behind it
  by `--lenzi-liquid-frost-base` (1.5 px), and it still bends at its edge; what floats over the page's words by
  `--lenzi-liquid-frost-over` (3 px). Words are
  read on a darker tint: the pane, cards and panels, windows, menus and the drawer take `--lenzi-liquid-tint-large`; the
  bar, the "+" and the controls `--lenzi-liquid-tint`. The tint is drawn by the filter (`--lenzi-liquid-fill`, its own,
  never inherited) under the edge's light. `--lenzi-liquid-frost` (px) is each glass's own frost: the base glass's, or more where the kit says.
- **The kit's glass**: a squircle bezel 24 px wide, 48 thick (at most a third of the glass's smaller side: 18 on the
  56 px bar): wide enough that the bending shows on a large panel.
- **A control's light is what under it is brighter than round it** (`lightAround`, settings only; lenzi, 2026-11-27):
  a control sits on a surface often lighter than the page (a segmented control's capsule on its track), and lit by
  what is under it, as a panel is, it was lit all round, a ring again. Its light is what under it is brighter than
  what lies round it (`lightAround` px): a bright thing under its edge lights it there (a slider's wave under a thumb),
  the surface it sits on never. `lightReach` and `lightAround` of the kit's controls: 3 and 12 (`LENS_SETTINGS`), the
  search field's 6 and 24.
- **A dome takes each pixel at two points and averages them** (`DOME_TAPS`, `domeBend`; lenzi, 2026-11-27, on a
  screen of density 1: "è normale che il vetro sotto sta pixelato?", "ma perchè è pixelato?"): Chromium's
  feDisplacementMap takes the one pixel nearest the point it bends to, never a mix of two, and a dome magnifies (a
  slider's lens up to 1.8 times): some pixels came out twice, some once, steps on every slanted edge. Two bendings, each
  with its map moved a quarter of a px across and down (a GPU's 2× antialiasing, in px of the screen), averaged: a point
  between two pixels is a mix of them. Measured with the slider lens's map over a wave, against the same bent smoothly
  (0 to 255): the nearest pixel 13.5 off, blurred 0.8 px after it 15.9 (soft and still stepped), the two 8.9, four 7.5.
  On an Intel UHD, 60 lenses: two cost what that blur did, four half as much again; each pass of a filter costs there,
  whatever its size. Only domes (thumbs): a panel's bezel would pay it over all of it.
- **The default optics, the edge in the colours under it** (lenzi, 2026-11-25: "guarda come i bordi prendono il colore
  di quello che sta sotto"; "per il vetro tieni i valori dafault di apple per ora"): kube.io's filter chain: what is
  behind blurred a little (0.2) and bent (refraction 1); on the edge, where the specular map says, a much more saturated
  copy of it (`specularSaturation` 6) and over it a highlight (`specularOpacity` 0.5), both as strong as the light under
  each point of the edge (2026-11-26, above). The line is kube.io's, measured from its maps: about 1.5 px wide on the
  very edge (kube.io lit it from a fixed angle, -60°: no more); a light tint of the page's
  colour to read on (`--lenzi-liquid-tint`, 30%). **Larger glass more opaque** ("more opaque in larger elements like
  sidebars"): the drawer, the windows and a page's pane, `--lenzi-liquid-tint-large` (50%). Apple's clear variant is for what floats over photos and videos,
  with a 35% dark layer: not used by the kit's surfaces.
- **No colour of its own**; the primary action alone is coloured glass ("For primary actions, color the background"):
  the "+" keeps its accent.
- **Its edge lives with the light under it** (above), never with the pointer; pressed, the "+" gives a little ("reacts
  to touch and pointer interactions in real time").
- **Its edges, Apple's way** (lenzi, 2026-11-25: "Fai la stessa cosa anche per i bordi, guarda cosa dice apple e
  replica"; Adopting Liquid Glass, Applying Liquid Glass to custom views, HIG Layout):
  - **no stroke**: a glass has no border, its rim is light;
  - **concentric corners** ("rounded shapes that are concentric to their containers"): a control is a capsule ("within a
    Capsule shape"): the top bar, a bar of actions, the "+" (a circle); a larger panel's radius is its content's plus
    the gap: menus 8 + 6 px, the drawer 28 + 12, windows 20 + 16;
  - **a scroll edge effect** instead of a fill under the bar ("use a scroll edge effect to visually elevate controls
    above content"): what scrolls under the bar is blurred and fades at its edge;
- A kit or Material surface keeps its border's width, not its colour; a bezel is never wider than a third of the
  surface's smaller side. Snackbars and tooltips stay frosted glass. **Reduce transparency** turns it all off.
- `LenziLiquidSurface` is one glass, the engine the directive uses too.

## The blobs' liquid glass

The glass blobs of a background (`glass="liquid"`, `[liquid]`) and of a scene (`glass: 'liquid'`, `liquid`) take the
same optics, drawn by WebGL instead of an SVG filter: `bezel`, `thickness`, `ior`, `refraction`, `surface`,
`saturation` (`LenziLiquidBlobGlass`, `LIQUID_GLASS`; no rim of their own: their edge takes the scene's light). Their
blur is each glass's own (`blur` of a blob or a fleet, with its `tint` and `transparency`; 2026-11-21). See the blob
background's README.

## Origin

New in the kit (2026-11-19), for lenzi-dev. Its page in the catalog, every setting a parameter over a scene, blobs, a
flock or a picture (2026-11-20: "nella pagina del liquid glass nei components per regolare le varie proprietá dello
stesso").
