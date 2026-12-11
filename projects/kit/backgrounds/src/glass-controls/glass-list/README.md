# Glass list

`<lenzi-glass-list>`: a list of what a panel beside it shows, one chosen, under a lens of Liquid Glass that slides to the
next (`@lenzi/ui-kit/backgrounds`). The showcase's list (`LenziShowcase`), made a piece of its own (lenzi, 2026-11-26:
"Questa mettila nelle componenti e fai in modo che l'highlight della selezione sia una lente di liquid glass
bianchina/violacea").

## Rules

- **Each entry a name, bold, and a caption under it** (one line of what it is); whole words. **B's measures**
  (lenzi, 2026-12-11, list layouts B7b "come definitiva", kept from B, Material 3's list): two lines 72 tall
  (`--lenzi-glass-list-entry-height`), 16 either side, none between.
- **The chosen entry is under a lens of Liquid Glass, milky white and violet** (`--lenzi-glass-list-lens`: the primary
  colour, 60%, in white; 20% of it at rest). A tap on another entry, or the arrows, slide the lens there: on its way it
  is clear glass, a little larger; it settles as it lands (`landing`: solid and dark, the kit's since 2026-12-02;
  milky before). The segmented control's way (kube.io's switch): at rest under the words, **on its way over them, glass
  at once, bending them** (lenzi, 2026-12-02: "quando diventa da solido a lente adesso la lente interagisce anche con il testo"). From 2026-11-26 it stayed under them ("fa degli sfarfallii strani
  prima di arrivare"): the streaks were new at every frame because its size moved, a new filter at every frame; only its
  place and scale move now (below).
- **Only its place slides, never its size**: it takes the size of the entry it goes to at once (a glass's filter is
  made for its size: a size that moves made a new one at every frame, a frame bent by maps not drawn yet, the flicker).
- **Nothing cuts it**: a column does not scroll; a row scrolls with room round the entries for the lens grown on its
  way and the focus ring (lenzi: "si taglia", as the segmented control's capsule cut by its scroller).
- **A column, or a row** where its place says so (`--lenzi-glass-list-direction: row`; then
  `--lenzi-glass-list-captions: none`, `--lenzi-glass-list-wrap: nowrap` and `--lenzi-glass-list-overflow: auto`, the
  names alone, scrolling). A row wider than its
  place scrolls; the lens scrolls with it.
- **Tabs** for a screen reader: the chosen one in the tab order, the arrows walk them (either way, round), Home and End
  go to the ends.
- Under the chosen entry's words, what the app gives (`extra`): the showcase's clock, a count; in the entry's padding,
  so choosing another moves nothing.

## API

| | Name | Type | Default |
| --- | --- | --- | --- |
| input | `items` | `LenziGlassListItem[]` (`{ name, caption? }`) | required |
| input | `label` | `string` | required (for a screen reader) |
| model | `selected` | `number`: the chosen entry's index | `0` |
| input | `extra` | `TemplateRef<{ $implicit: number }> \| null`: under the chosen entry's words | `null` |
| method | `choose(index)` | the lens slides there | |
| const | `GLASS_LIST_LENS` | the lens's glass (`LENS_SETTINGS`, bezel 14, thickness 32, refraction 1.2) | |
| input | `landing` | `'liquid' \| 'milky' \| 'solid'`: what its lens becomes where it lands (lenzi, 2026-11-27: "upon_landing: <material>") | the app's (`provideLenziGlassLanding`), solid |
| input | `landingTone` | `'light' \| 'dark'`: a solid landing's colour | the app's, dark |

## Example

```html
<lenzi-glass-list label="Examples" [items]="examples" [(selected)]="shown" />
```

## Variables

`--lenzi-glass-list-lens` (its tint), `--lenzi-glass-list-radius` (`--lenzi-panel-radius`), `--lenzi-glass-list-entry-height` (72px), `--lenzi-glass-list-direction`,
`--lenzi-glass-list-captions`, `--lenzi-glass-list-wrap`; `--mat-sys-primary`, `--lenzi-border-focus`; the glass:
`GLASS_LIST_LENS`, `LENS_BENDING` (`glass-controls/lens.ts`).

## Origin

New in the kit, 2026-11-26: the list beside `LenziShowcase`'s slide, which uses it.
