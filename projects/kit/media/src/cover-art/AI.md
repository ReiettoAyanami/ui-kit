# AI notes: Cover art

- `import { LenziCoverArt } from '@lenzi/ui-kit/media'`.
- Give `src` as the source gives it, even empty (Spotify gives no image for a new playlist): never an `<img>` of the
  app's with a fallback of its own, never a placeholder picture.
- Give `id` (the thing's own id), so its colours are the same on every page; the name alone only when there is no id.
- `[named]="false"` where the title is written next to it (a card), else the name shows twice.
- Size it from outside (a grid column, a width); it keeps itself square, unless `fill`.
- Never read its pixels or its crop in the app to go faster: it takes turns with the others and remembers each address.
