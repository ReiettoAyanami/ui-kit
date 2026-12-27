# Page frost

`<lenzi-page-frost>` (`@lenzi/ui-kit/backgrounds`): the home's frost over a whole page, between its scene and its
content (lenzi, 2026-12-11, the catalog's home: "tieni queste impostazioni e aggiungile alla home", "blur strong";
2026-12-21, Spowk's home: "sotto la sezione recently played ... fino in fondo alla pagina intera a livello di z (tra le
card e i blob) possiamo introdurre una blur, come la home").

## When to use

- A page over a scene whose first section shows the scene, and whose rest is a long wall of cards: the frost starts
  under the first section and goes down to the page's foot.
- Not over a part of a page or a card (that is `LenziFrost`), nor for a page to read (that is `lenziGlassPage`).

## Rules

- **The home's look, always**: blurred Strong (56 px) in one blur, saturated 1.5, the light dark tint, the static grain,
  and a little black over it (`shade`; lenzi, 2026-12-22, Spowk's home: "tinta scura leggermente"): smoked glass, never a
  grey wall. The catalog's overview keeps the home's own, `[shade]="0"`;
  it comes in over 100 px along a plain gradient, from 56 px above the foot of the section it starts under.
- **To every edge** (lenzi, 2026-12-11: "fixa che il blur non arriva a tutti i bordi della pagina"): out to the window's
  sides, down to the document's foot, however wide the page is.
- Behind the content (z-index -1), over the scene. It lies in the page's own box: that is `position: relative` and **not
  a stacking context** (no z-index, transform, filter, opacity under 1, isolation), or the grain has nothing to blend into.
- **Covered, the scene rests** (lenzi, 2026-12-21: "Il blur ci permette inoltre di ottimizzare e ridurre i dettagli del
  blob quando copre lo schermo interamente"): 64 px (`LENZI_PAGE_FROST_REST`) after its band has left the window, the
  background behind the page (`lenzi-scene`, `lenzi-blob-background`, any glowing one with `fill` page) is drawn with less
  in it (2026-12-22: "non devono essere solo rallentati"): half the px each way (`LENZI_COVERED_HALVINGS`), no
  noise, without its clear glass blobs; what shines and what is solid stays, and moves on, as many
  pictures a second as before ("non deve perdere frame"), each handed to the frost, which blurs it once; the live blur is off. Only the scene's own canvas
  changes: the liquid glass of cards and panels over the frost is never touched.
- **In and out softly, no step seen** (lenzi, 2026-12-22: no jerk at the change): the scene stays whole while its still
  picture comes over the live blur, in 240 ms (`LENZI_PAGE_FROST_FADE`); only then it is drawn with less, under its last
  whole picture, which leaves in 240 ms more. Seen again, it is whole before its picture leaves. The app wires nothing. In
  Safari the blur stays live: there half the px alone, the clear glass stays (it would be seen going).
- Through the blur the two are the same (Spowk's scene: 0.5 levels of 255 on average). The glow is as wide because the
  engine skips its first halvings: never lower `resolution` to get there, the glow would spread.
- One on a page.

## API

| | Name | Type | Default | |
| --- | --- | --- | --- | --- |
| input | `under` | `HTMLElement \| ElementRef \| null` | `null` | the section it starts under; followed when it changes size |
| input | `top` | `number` | `0` | without `under`: where it starts, px from the page's top |
| input | `raise` | `number` | `56` | how far above the foot of `under` it starts, px |
| input | `band` | `number` | `100` | over how many px it comes in |
| input | `blur` | `number` | `56` | px |
| input | `shade` | `number` | `0.16` | how dark it is, a share of black over the blur; 0: none |
| output | `covered` | `boolean` | | it covers the whole window, or no longer |
| signal | `covering` | `Signal<boolean>` | | the same, to read from a template reference |
| const | `LENZI_PAGE_FROST_REST` | `64` | | px past the window's top where the scene rests |
| const | `LENZI_PAGE_FROST_FADE` | `240` | | ms the resting picture takes to come and to leave |
| const | `LENZI_COVERED_HALVINGS` | `1` | | how many times its px are halved each way |
