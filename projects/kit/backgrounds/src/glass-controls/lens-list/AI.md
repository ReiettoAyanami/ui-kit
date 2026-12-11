# AI notes: Lens list

- `import { LenziLensList } from '@lenzi/ui-kit/backgrounds'`.
- For a few entries (2 to 8) that take turns showing what a panel beside them shows: a showcase's slides. `LenziShowcase`
  already has one (B7b): use the showcase, not a list of your own beside a panel.
- The showcase's way: `look="dots" dotStyle="morph" [spacing]="{ height: 72, x: 16, gap: 0, inset: 12 }"
  [capsule]="false"`; `[panel]="false"` when it lies in a panel already.
- Give the entries as data (`{ name, caption }`) and keep the chosen index in the page: `[(selected)]`; `[(paused)]` to
  start it running.
- The lens is made by the kit (`glassLens`, `listLensGlass`): never a `lenziLiquidGlass`, a fill or a border of your own
  on it.
