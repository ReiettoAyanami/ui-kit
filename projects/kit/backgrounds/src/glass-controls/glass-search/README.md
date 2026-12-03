# Glass search

`<lenzi-glass-search>`: a search field the way Apple's is in its new design (`@lenzi/ui-kit/backgrounds`).

## Rules

- **Frosted outside an app of Liquid Glass** (lenzi, 2026-12-03: "preferendo una sfumatura classica"): the kit's frosted
  glass (`lenzi-glass-frosted`); Liquid Glass, as below, only with `provideLenziLiquidGlass()`.
- **A capsule of Liquid Glass**, a magnifier and what it looks for inside it, an ✕ that clears it (lenzi, 2026-11-25:
  "implementa ... searchbar nel kit come quelli di apple").
- **It searches as you type**, after a 300 ms pause (at once when cleared), as `LenziSearchBar` does; the page keeps the
  text (the URL) and gives it back.
- A floating control: over the content, never inside a card (Apple: Liquid Glass is the layer of controls). Inside a
  glass panel it is no glass, its own light tint only (never glass on glass: lenzi, 2026-12-01, "Solo mai vetro su
  vetro"; `glassLens(…, always)`).
- **kube.io's search box's optics**: a convex bezel, refraction 0.7, specular 0.2 and 4; **no blur** (kube.io's 1:
  lenzi, 2026-12-01, a blob behind the field: "qui ancora tutto blurrato. Prediligi solo la qualità adesso"), what is
  behind it sharp.

## API

| | Name | Type | Default |
| --- | --- | --- | --- |
| model | `value` | `string` | `''` |
| input | `placeholder` | `string` | required: what it searches ("Search shifts") |
| output | `search` | `string` | the text once typing paused |

## Example

```html
<lenzi-glass-search placeholder="Search shifts" [value]="query()" (search)="find($event)" />
```

## Variables

`--mat-sys-primary`, `--mat-sys-inverse-surface`, `--lenzi-border-focus`; the glass: `LENS_SETTINGS` (`glass-controls/lens.ts`:
a lip bezel, refraction 1, blur 0.2, specular 0.5 and 6), `LENS_BENDING` (0.4 at rest, 0.9 held).

## Origin

New in the kit, 2026-11-25, after Apple's controls and kube.io's demonstrations.
