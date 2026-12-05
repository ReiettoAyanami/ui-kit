# Glass tab bar

`<lenzi-glass-tab-bar>`: the navigation as Apple's tab bar, an alternative to the drawer (`@lenzi/ui-kit/backgrounds`).

## Rules

- **Frosted capsules, a lens of Liquid Glass** (lenzi, 2026-12-03: "per ora possiamo tenere il glass solo come gimmick";
  "preferendo una sfumatura classica, ma mantenendo il funzionamento degli attuali componenti che usano il glass in
  questa maniera"): outside an app of Liquid Glass (`provideLenziLiquidGlass()`) the capsules are the kit's frosted glass,
  the top bar's colour; the lens that slides to the current page stays Liquid Glass, as below.
- **The lens goes to the rest too** (lenzi, 2026-11-27: "qui la lente non ci va, falla spostare anche qua"): Admin, Settings, any
  link apart from the pages; it slides from one capsule to the other. The capsules' glass is apart from them, behind
  (one per capsule, as large as it): the lens lies over both and under the tabs. Its size is taken at once and drawn as
  it was, then grown or shrunk by its scale (FLIP), never a size that moves.
- **Capsules of glass floating at the bottom** (Apple, HIG Tab bars: "A tab bar floats above content at the bottom of
  the screen. Its items rest on a Liquid Glass background"; lenzi, 2026-11-25: "una barra orizzontale (magari da usare
  su mobile invece che su web, ma in realtà anche su web deve funzionare e può essere un'alternativa) ... come il
  selettore che abbiamo creato prima").
- **Its glass is the App Store's** (lenzi, 2026-12-01, a video of Instagram's tab bar and the App Store's: "come quella
  dell'app store non instagram"): clear, thick at its edges (`BAR_GLASS`: thickness 72, refraction 1.5), so a light
  under an edge bends a long way in, as the light round the App Store's bar (its orange and blue are the light's own,
  not the bar's); Instagram's is milky and bends little. **No colour fringes** (lenzi, 2026-12-01: "no zero proprio
  aberrazione"; it had them, red bent half again as far and blue half as far: "l'aberrazione non funziona così"):
  `chromaticAberration` stays the kit's option, as glass disperses light, 0 here. Inside a glass panel (a demo's) its
  capsules are no glass, their tint only (never glass on glass: lenzi, 2026-12-01, "Solo mai vetro su vetro"); its lens
  stays glass on its way. **Its lens is a lens** (lenzi, 2026-12-05: "rendi piú evidente che la lente della barra di
  navigazione sia una lente. Nel senso che: deve diventare sferica e voglio un po' di aberration"; `TAB_LENS_SETTINGS`):
  a sphere, which magnifies the icon and name under it on its way, and a little chromatic aberration (red and blue
  fringes on their edges); before, a flat middle (2026-11-26). **On its way, the App Store's** (lenzi, 2026-12-05, two
  videos of the App Store's tab bar: "Fallo come la barra del play store, vedi come viene? Mica come la nostra..."):
  larger than the bar, out of it on both sides (1.45 times its tab; 1.12 before), stretched the way it goes as it sets
  off and round again as it arrives, and what is under it in the accent (its glass's `inColour`: the tabs it passes
  over show lilac, as the App Store's blue). It lands as before (`landing`). Over the dark page there is nothing to bend: it shows
  where a light passes under it.
- **A tab per page**, its icon and its name: on a phone the icon over the name and the bar as wide as the screen;
  wider, the icon beside the name and the bar as wide as its tabs, in the middle.
- **The current page on a capsule**, its icon and name in the accent; when the page changes the capsule slides there as
  Liquid Glass (the fill to 10%, larger, bending the tabs) and settles; also on a child route. **Glass at once** (lenzi,
  2026-12-02: "quando diventa da solido a lente adesso la lente interagisce anche con il testo"): its fill goes in no time as it leaves, so the tabs show bent through it from its first
  frame, never under a solid capsule fading out; on its way each pixel from sixteen points (`fine`), the icons and names
  bent smooth.
- **The rest** (Settings, Admin, Sign out) in a capsule of its own at the end, as Apple keeps search apart.
- **Upright on the left on a computer** (lenzi, 2026-11-25: "mettimela anche su pc al posto di quella che abbiamo adesso
  ma in verticale a sinistra"; visionOS's tab bar is "always vertical, floating ... fixed relative to the window's
  leading side"): in a shell with `navigation="bar"`, wider than a phone, a slim column (56 px; lenzi: "meno tozza")
  floating in the middle of the screen's height: round tabs, icons only, the name in a tooltip on the right (and for a
  screen reader), the round capsule sliding up and down, the rest under it, 4 px round and between everything; the
  page starts after it. `orientation` (`'auto'`, `'horizontal'`, `'vertical'`) forces one way.
- **Pages only, no actions** ("Use a tab bar to support navigation, not to provide actions"), **a word each**, **five
  at most** (more scroll inside the capsule), never hidden or disabled.

## API

| | Name | Type | Default | |
| --- | --- | --- | --- | --- |
| input | `pages` | `LenziNavEntry[]` | required | a tab each |
| input | `bottom` | `LenziNavEntry[]` | `[]` | apart, at the end |
| input | `label` | `string` | `'Pages'` | the navigation's accessible name |
| input | `orientation` | `'auto' \| 'horizontal' \| 'vertical'` | `'auto'` | auto: upright when the shell says so |
| output | `navigated` | `LenziNavEntry` | | a link was tapped |
| output | `pressed` | `string` | | a button entry's id |
| input | `landing` | `'liquid' \| 'milky' \| 'solid'`: what its lens becomes where it lands (lenzi, 2026-11-27: "upon_landing: <material>") | the app's (`provideLenziGlassLanding`), solid |
| input | `landingTone` | `'light' \| 'dark'`: a solid landing's colour | the app's, dark |

The entries are `LenziNavList`'s (`LenziNavEntry`). Height: `--lenzi-tab-bar-height` (60 px on a phone, 52 px wider); upright, its width: `--lenzi-tab-rail-width` (56 px) and its gap `--lenzi-tab-rail-gap` (4 px).

## Example

```html
<lenzi-app-shell navigation="bar">
  <lenzi-nav-list lenziShellNav appName="Shifts" [pages]="pages" [bottom]="bottom" />
  <lenzi-glass-tab-bar lenziShellTabs [pages]="pages" [bottom]="bottom" />
  <router-outlet />
</lenzi-app-shell>
```

## Variables

`--lenzi-tab-bar-height`, `--lenzi-glass-pill` (the current page's capsule), `--lenzi-glass`, `--lenzi-glass-filter`,
`--lenzi-liquid-tint`; the capsules are Liquid Glass of their own (`BAR_GLASS`: a squircle bezel, the default optics;
lenzi, 2026-11-25: "non è liquidglass, solo di nome"), whatever the app; the current page's capsule `LENS_SETTINGS`,
`LENS_BENDING`.

## Origin

New in the kit, 2026-11-25, after Apple's tab bar (iOS 26) and the drawer it stands in for.
