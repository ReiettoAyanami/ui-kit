# Glass switch

`<lenzi-glass-switch>`: on or off, the way Apple's switch is (`@lenzi/ui-kit/backgrounds`).

## Rules

- **A capsule track**, grey off, the accent on; **a light capsule thumb** on its side.
- **Held, the thumb is Liquid Glass, kube.io's switch's** (`SWITCH_GLASS`; lenzi, 2026-12-01, kube.io's switch beside
  ours: "vedi che i nostri non sono così? ... anche come il verde proprio curva su tutto in questa foto, il nostro non
  lo fa"; "Io dall'inizio ti avevo detto di implementarlo come questo"): a lip bezel a quarter of its height, convex at
  its rim and concave inside it, round a flat middle. The track's edges lie under the bezel: its rim shows the track,
  its colour running round it (`reflection`, only where it is brighter than what lies under the rim), the concave part
  the dark between the track and the rim, so the track inside shows narrower; its middle the track as it is. Larger
  held, it settles **white** on the side it is let go (lenzi, 2026-11-26: "il toggle non diventa piú bianco
  all'arrivo"). Held, each pixel of what it bends from sixteen points (`fine`). Its size in whole px (38 × 62 on the 28
  px track): its glass's map is the same size, its bending centred on the track (half a px off showed more dark over
  the track than under it). (lenzi, 2026-11-25: "implementa gli slider/toggle/searchbar nel kit come quelli di apple").
- **A tap switches it; a drag puts it where it is let go**; Space and Enter switch it.
- **A `role="switch"`** with its name and `aria-checked`.
- **Its words beside it** are its content (`<lenzi-glass-switch>Notifications</lenzi-glass-switch>`): a tap on them
  switches it too.
- Apple (HIG, Toggles): a switch for a setting, in a list row or a panel of settings.
- Chromium bends; elsewhere the glass is blurred only.
- **Built as kube.io's** (read from its code): one thumb, always glass under a white fill (`--lenzi-glass-thumb`);
  held, the fill goes to 10%, the thumb grows from 0.65 to 0.9 and bends from 0.4 to 0.9 of its bending; past an end
  it follows less and less, a rubber band, at most a little over half of itself (lenzi, 2026-11-26: "fai in modo che
  arrivi a un po' di più della sua metà (MASSIMO)"); let go, it springs back to its side, a little past it and back
  ("tipo molla ... lieve effetto").

## API

| | Name | Type | Default |
| --- | --- | --- | --- |
| model | `checked` | `boolean` | `false` |
| input | `label` | `string` | required (for a screen reader) |
| input | `disabled` | `boolean` | `false` |

## Example

```html
<lenzi-glass-switch label="Notifications" [(checked)]="notifications">Notifications</lenzi-glass-switch>
```

## Variables

`--mat-sys-primary`, `--mat-sys-inverse-surface`, `--lenzi-border-focus`; the glass: `LENS_SETTINGS` (`glass-controls/lens.ts`:
a lip bezel, refraction 1, blur 0.2, specular 0.5 and 6), `LENS_BENDING` (0.4 at rest, 0.9 held).

## Origin

New in the kit, 2026-11-25, after Apple's controls and kube.io's demonstrations.
