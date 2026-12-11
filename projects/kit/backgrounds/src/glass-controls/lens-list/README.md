# Lens list

`<lenzi-lens-list>` (`@lenzi/ui-kit/backgrounds`): a list of what a panel beside it shows, one chosen, under the tab
bar's lens; its entries take turns by themselves, and under the list Pause and a dot an entry. The showcase's list
(`LenziShowcase`) since 2026-12-11 (lenzi, on the List layouts mockup: "come definitiva perfavore implementa la B7b · B7,
a shape into a bar", "in components e come lista aggiornata", "qui senza panel dietro"). Tried first in the catalog's
mockups List lens (the lens, 2026-12-06: "Voglio che sia piú come la barra che abbiamo fatto ieri") and List layouts
(the entries' layouts and looks).

## Rules

- **The lens is the tab bar's** (`TAB_LENS_SETTINGS`, gentler at the rim: `listLensGlass`): pressed, glass at once,
  larger (`growAlong` 1.2, `growAcross` 1.05), over the words, at the middle of the entry pressed; dragged, it follows
  the finger up and down, stretched by its speed, past the ends a rubber band; let go, it lands on the nearest entry as a
  spring. A little longer to go when it goes only a little (`lensTravel`, `lensPress`: "leggermentissimamente piú
  lente quando sono corte"). Violet (`tint` 0.22), lightly frosted ("giusto vedo non vedo").
- **The showcase's way (B7b)**: `layout="stacked"`, `look="dots"`, `dotStyle="morph"`, B's spacing
  `{ height: 72, x: 16, gap: 0, inset: 12 }` (Material 3's list: two lines 72 tall, 16 either side, none between; the
  drawer's 12 in), corners concentric with the panel's (`[capsule]="false"`).
- **The dots** (`look="dots"`, or `[dots]="true"` with another look): under the list, beside Pause, a dot an entry,
  small (9 px), each a shape of the kit's at random (never a circle). `dotStyle`: the current one its shape filling from
  the bottom (`shape`), a bar at once filling left to right (`bar`), or **its shape going into the bar, point by point,
  which fills, and back out of it** (`morph`, B7b). A tap on a dot chooses its entry.
- **It is paused until Play** (`[(paused)]`, true by default: "pause them by default"); `hold` holds its clock while
  something says so (a showcase pointed at, focused, out of sight), as a press does.
- **In a panel of its own** (`panel`, by default: a little room round it, violet, frosted) **or none** where it lies in a
  panel already (the showcase: "qui senza panel dietro").
- **Tabs** for a screen reader: the chosen one in the tab order; the arrows walk them, Home and End go to the ends.
- Its other looks and layouts (the mockups' proposals) stay to be tried: `look` (`plain`, `icon`, `overline`, `fill`,
  `ring`, `thumb`, `edge`, `dots`, `legend`), `layout` (`stacked`, `inline`, `reveal`, `numbered`, `divided`).

## API

| | Name | Type | Default |
| --- | --- | --- | --- |
| input | `items` | `LenziLensListItem[]` (`{ name, caption, icon?, overline? }`) | required |
| input | `label` | `string` | `'Pieces of the kit in use'` |
| model | `selected` | `number` | `0` |
| model | `paused` | `boolean` | `true` |
| input | `hold` | `boolean`: its clock waits | `false` |
| input | `interval` | `number` (ms): how long an entry stays | `7000` |
| input | `layout` | `LenziLensListLayout` | `'stacked'` |
| input | `look` | `LenziLensListLook` | `'plain'` |
| input | `dots`, `dotStyle` | `boolean`, `'shape' \| 'bar' \| 'morph'` | `false`, `'shape'` |
| input | `spacing` | `LenziLensListSpacing` (`{ height, x, gap, inset }`) | `{ 64, 16, 0, 12 }` |
| input | `capsule` | `boolean \| null` (null: as tuned) | `null` |
| input | `panel` | `boolean` | `true` |
| input | `tuning` | `LenziListLensTuning` | `LIST_LENS_TUNING` |
| const/fn | `LIST_LENS_TUNING`, `listLensGlass`, `lensTravel`, `lensPress`, `outlinePath`, `LEGEND_CORNER` | | |

## Example

```html
<lenzi-lens-list label="Examples" [items]="examples" [(selected)]="shown" look="dots" dotStyle="morph"
  [spacing]="{ height: 72, x: 16, gap: 0, inset: 12 }" [capsule]="false" />
```

## Variables

`--lenzi-lens-list-height`, `--lenzi-lens-list-x`, `--lenzi-lens-list-gap`, `--lenzi-lens-list-inset` (from `spacing`),
`--lenzi-lens-list-interval`, `--lenzi-lens-list-tint`; `--mat-sys-primary`, `--lenzi-widget-radius`, `--lenzi-border-focus`.

## Origin

New in the kit, 2026-12-11: the catalog's `app-lens-list` (mockups List lens and List layouts), moved here as the
showcase's list.
