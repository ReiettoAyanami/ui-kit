# Frost

`<lenzi-frost>` (`@lenzi/ui-kit/backgrounds`): the catalog's home's frost as a piece (lenzi, 2026-12-11, the home:
"tieni queste impostazioni e aggiungile alla home", "blur strong"; 2026-12-15, Spowk's card: "Usa lo stesso
pezzo/effetto della Home del kit, non rifarlo").

## When to use

- Where something must lie frosted over what is behind it: the foot of a media card over its cover, a featured item's
  panel over the page's scene, the home under its hero.
- Not a window, a menu or a bar (those are the kit's glass, `--lenzi-glass`), nor a card of a page (solid).

## Rules

- **The home's look, the same everywhere**: what is behind blurred Strong (56 px), saturated 1.5, a light dark tint
  over it ("una leggera tinta scura"), **the common static grain** on a layer of its own (overlay, 45 %).
- **It comes in over `band` px from its top with the home's own mask** (clear at its top, whole from the band's last
  third on; the home's over 100 px, a media card's over 40, lenzi 2026-12-15: "make it so the blur fades at the end
  like the home"); `0`: a sharp edge.
- **Deep** (`curve` deep; lenzi, 2026-12-15: "i blur sono ancora dei muri"): as high, but the blur grows from nothing at
  its top edge and is whole only at `reach` (a share of its height: half, two thirds), six blurs each twice the last
  (the last the whole one), each coming in on its own window of the way, the windows overlapping, on an S curve; the
  tint and the grain on the same curve (`tintFrom`, `tintReach`), lighter by `veil`. No layer has an edge of its own.
  Round Play, as far out as the others, whole only the last fifth of the way, near Play.
- **Lighter where the picture should show** (lenzi, 2026-12-15: "abbassa i blur per permetter che si veda l'immagine",
  "non esagerato troppo"): a smaller `blur` and `veil` (a media card's deep fades: 38 px and 32 px, about a third less
  than the home's); words over it helped by a soft text shadow, not by more blur.
- **Even: blur, grain and tint on one curve** (`even` with `curve` deep; lenzi, 2026-12-19: "il fade/blur si esente piú
  del grain che dovrebbe fadare di piú", then "la fine del blur, la sfumatura dello stesso e quanto questa é netta devono
  essere le stesse, troppo netta, sarebbe da scurire un pelissimo"): the three start at the same line (its top edge, or
  the edge of its round) and are whole at the same depth (`reach`), on one smoother S (smootherstep, flat where it starts
  to its second derivative); none comes out past the others or ends sharper. The blur follows the curve as the eye sees a
  blur, by its log ((1 + blur)^curve − 1: half a px at a tenth of it, a seventh of the whole at half), each of the six
  blurs taking over where the one under it is whole. Its tint as strong as `shade` (a media card's even fades: 0.19, a
  hair darker than the deep ones' 0.15). Its grain fainter towards the top, or (`grainIn` dissolve)
  fewer specks of it, each whole; round Play on the blur's own circle (the frost measures itself for it, only then).
- **A colour of its own only for a featured item** (`tint`, its cover's colour): never a colour of the app's.
- As large as what holds it puts it (absolute, all over its holder); nothing that holds it has a mask, a filter or an
  opacity under 1 (the frost would blur only what that holds).
- **Far from the screen it is not drawn** (lenzi, 2026-12-19: "lagga tutto"): more than `LENZI_FROST_NEAR` px (200)
  from the screen its layers are hidden (`data-away`); near, all of them, as before. Inside a scroller of its own (a
  strip) it stays drawn up to `LENZI_FROST_NEAR_SCROLLER` px (1600) past what shows: hiding it there while the strip
  scrolls cost more than it saved. Every blur of a deep frost is a layer of its own with its mask: a home of 48 cards had about 940 layers,
  recomposed at every frame, though 8 cards were on the screen (measured: 54% of the frames dropped scrolling).
- Every blur is a layer the GPU draws again at every frame of a scroll (lenzi, 2026-12-19: "lagga tutto"). `layers`
  draws a deep or even frost with fewer of them, from the same lightest blur to the same whole one; six, the chosen look,
  when not said. Proposals on the catalog's Spowk frost cost page, with the numbers (lenzi, 2026-12-20: "get the least
  costing one", B, one blur). **One blur** keeps the fade's rule: its mask is the tint's and the grain's very mask, the
  same start, softness and end (deep and even alike; an even frost's log, made for six, would keep it clear down to half
  the way, the cover sharp under a tint and a grain already there).
- **Over a picture that stands still it blurs once** (`picture`: a card gives its cover's; 2026-12-21, "lagga troppo"): a
  live blur is worked out again at every picture of the page, whatever moves on it. The part of the picture under the
  frost is drawn small, blurred with its own mirror image round it (as `backdrop-filter`), and stretched back: it looks
  the same. Only a deep frost of one blur, and where the browser blurs on a canvas (not Safari); else live.
- **One blur with no double picture** (`lenziFrostLook`, set round the frosts: a page, a section, the home; lenzi,
  2026-12-20, B chosen, then the double seen close up: one 38 px blur over two thirds of the frost is the sharp cover and
  the blurred one laid one over the other behind the title, its grain and tint there before it): `soft`, one 16 px blur
  whole where the title starts (its `band`); `early`, the whole blur whole 8 px before it, a little more tint under the
  title; `two`, two blurs (6 and 24 px) whole 8 px into it. Each: blur, tint and grain on one curve (the smoother S,
  from nothing at the frost's top edge), the same start, softness and end; the tint 4 points darker. Only deep frosts
  from their top; round Play and the others as they are. Proposals on the catalog's Spowk frost cost page, until lenzi
  chooses; none set, the frost's own.

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `blur` | `number` px | `56` | how much what is behind is blurred |
| input | `band` | `number` px | `0` | over how many px from its top it comes in |
| input | `from` | `'top' \| 'right' \| 'play'` | `'top'` | the side it comes in from: its top, its right (a column beside a picture), or round from its bottom right corner (`play`, a small card's Play) |
| input | `curve` | `'home' \| 'eased' \| 'progressive' \| 'deep'` | `'home'` | how it comes in over its band (from the top, or round Play), never higher: as the home's; on an ease curve with no edge; a progressive blur, lighter blurs first, each a little further in; or deep: from nothing at its top, whole at `reach` |
| input | `reach` | `number` 0..1 | `0.6` | deep: the share of its height where the blur is whole |
| input | `tintFrom`, `tintReach` | `number` 0..1 | `0`, `reach` | deep: where its tint and grain start and are whole |
| input | `veil` | `number` 0..1 | `1` | deep: how much of its tint and grain |
| function | `lenziDeepFrost({ from, reach, tintFrom, tintReach, blur })` | `{ layers, wash }` | | a deep frost's blurs and masks |
| function | `lenziFrostMask(from, start, end)`, `lenziSmoothstep(u)` | `string`, `number` | | a mask on the S curve, the curve |
| const | `DEEP_FROST_STEPS`, `PLAY_FROST_REACH`, `PLAY_FROST_WHOLE` | | | the deep frost's numbers |
| input | `even` | `boolean` | `false` | deep: the blur, the tint and the grain on one curve, whole at `reach` (`tintFrom`, `tintReach` not used) |
| input | `grainIn` | `'fade' \| 'dissolve'` | `'fade'` | even: the grain fainter towards the top, or fewer specks of it (round Play too: measured, until then it fades) |
| input | `shade` | `number \| null` | `null` | how much of its tint: the home's 0.2 of its dark tint, 0.46 of a `tint`, when not said |
| input | `layers` | `number` | `6` | how many blurs a deep or even frost is drawn with: six as chosen; fewer, from the same lightest to the same whole (`lenziFrostSteps`), cheaper to draw |
| input | `picture` | `LenziFrostPicture \| null` | `null` | what is behind it, when it stands still and is all there is: blurred once, not live |
| directive | `lenziFrostLook` | `'soft' \| 'early' \| 'two' \| null` | `null` | set on a holder: every deep frost from its top inside it drawn with that look, one or two blurs whole where its title starts (`LENZI_FROST_LOOKS`) |
| function | `lenziFrostLookLayers(plan, whole, blur)`, `lenziFrostPxMask(curve, whole, from?)` | `{ layers, wash, under }`, `string` | | a look's blurs and masks, whole at `whole` px; a mask over px |
| const | `LENZI_FROST_LOOKS`, `LENZI_FROST_UNDER_IN` | | | the looks' numbers |
| function | `lenziEvenFrost({ from, reach, blur })` | `{ layers, wash, curve }` | | an even frost's blurs, its one mask for the tint and the grain, its curve |
| function | `lenziFrostCurveMask(from, curve, end)`, `lenziDissolveMask(curve, reach, round?)`, `lenziSmootherstep(u)` | `string`, `number` | | a mask from a curve, the grain's specks, the smoother S |
| input | `tint` | `string \| null` | `null` | a colour over it; none: the home's light dark tint |
| const | `HOME_FROST`, `FROST_SATURATE`, `FROST_BRIGHTNESS`, `FROST_TINT_CSS`, `STATIC_GRAIN_TILE`, `STATIC_GRAIN_OPACITY` | | | the home's numbers |
| function | `staticGrainImage()` | `string` | | the static grain's tile, as a CSS `url()` |

## Example

```html
<div class="foot">
  <lenzi-frost />
  <span class="title">{{ album.name }}</span>
</div>
```

## Origin

The catalog's home (2026-12-11, `shared/home-frost`), a kit piece since Spowk's card (2026-12-15).
