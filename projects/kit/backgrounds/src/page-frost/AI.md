# AI notes: Page frost

- `import { LenziPageFrost } from '@lenzi/ui-kit/backgrounds'`; first inside the page's box:
  `<main class="page"><lenzi-page-frost [under]="first" /><section #first>…</section>…</main>`.
- The page's box: `position: relative`, nothing that makes a stacking context, on it or between it and the scene.
- The scene behind it is the page's (`fill="page"`, the default) and comes before the page in the DOM.
- Never write a page's frost by hand, never slow or hide the scene yourself: covered, it rests by itself.
- `(covered)` for the layout. **What it changes must not move the foot of `under`**: a section that grows when covered
  pushes the frost down, the window is no longer covered, it shrinks, and so on. Keep its room, or grow it by `transform`.
- `shade` is dark by default (0.16): the app sets nothing, and draws no dark layer of its own over the frost.
- Leave `band`, `blur`, `raise` as they are: they are lenzi's choice.
- Check it by jumping (End, back to a kept scroll), not only by scrolling, and on a wide window: it reaches the edges.
