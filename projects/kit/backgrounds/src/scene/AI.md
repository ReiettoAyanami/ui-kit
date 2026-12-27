# AI notes: Scene

- A page's glowing background with blobs, boids and blob-boids is a **scene**: write it as a `LenziScene` (a
  constant of the app, or data from its server) and give it to `<lenzi-scene>`. Do not spell the same thing out
  as attributes of `LenziBlobFlockBackground` in a page.
- The page over the scene is `<main lenziGlassPage>`, its cards `[lenziLit]="lit()"` with `lenziOverBackground()`
  (`glass-page/AI.md`): never a flag of your own saying the scene is there.
- Phones get a lighter scene of their own (fewer blobs, no fleets): `<lenzi-scene [scene]="scene"
  [phoneScene]="phoneScene" />`, both constants of the app. Never choose it in the page's code (no `matchMedia`, no
  `lenziPhone()` for this): the scene changes it with the window.
- Keep a scene JSON: no functions, no class instances, nothing a link could not carry.
- Never: two scenes on one page; a scene inside a card (a scene in a box is `fill="box"` in a `.lenzi-backdrop`).
- `keepPicture` only when a piece reads the scene's canvas (the frosted home's grain made from the frame, 2026-12-11):
  off by default, it costs a copy of every picture.
- A scene that is a desktop wallpaper (or anywhere nothing has the focus): `[pauseUnfocused]="false"`, else it shows a
  still frame. In the catalog its link with `&wallpaper` does it (24 pictures a second, `adapt` on). Leave it on in a
  page: a window in the background stops costing.
- Its glass and solid passes are drawn only where those objects are (`partsOf`, 2026-12-21): glass that covers the whole
  window costs the whole window. A new pass over the picture goes through the engine's `under` and `within`.
