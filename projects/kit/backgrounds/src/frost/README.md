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
- **A colour of its own only for a featured item** (`tint`, its cover's colour): never a colour of the app's.
- As large as what holds it puts it (absolute, all over its holder); nothing that holds it has a mask, a filter or an
  opacity under 1 (the frost would blur only what that holds).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `blur` | `number` px | `56` | how much what is behind is blurred |
| input | `band` | `number` px | `0` | over how many px from its top it comes in |
| input | `from` | `'top' \| 'right' \| 'play'` | `'top'` | the side it comes in from: its top, its right (a column beside a picture), or round from its bottom right corner (`play`, a small card's Play) |
| input | `curve` | `'home' \| 'eased' \| 'progressive'` | `'home'` | how it comes in over its band (from the top, or round Play), never higher: as the home's; on an ease curve with no edge; or a progressive blur, lighter blurs first, each a little further in |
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
