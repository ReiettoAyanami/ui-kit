# AI notes: Frost

- `import { LenziFrost } from '@lenzi/ui-kit/backgrounds'`; put it first inside a positioned holder, the words after it.
- Never write a `backdrop-filter`, a grain or a tint of your own for a frost: this is the one, the home's.
- `band` for a soft top (the home: `HOME_FROST.band`), `0` where its edge must be sharp.
- No wall: `curve="deep"` with `reach` (0.5 to 0.67) where a frost must come in over a long way; lower `blur` and `veil`
  where the picture must show, and a soft text shadow on the words, never more blur. Check it at 2× on a light cover.
- Blur, grain and tint must end together, as soft: `even` (with `curve="deep"`, `reach` about 0.8), `shade` a few points
  over 0.15 at most; never a grain or a tint mask of your own beside the blur's. Look at the frost's top at 3× or more,
  on a light cover and a dark one, before saying it is soft.
- `tint` only for a featured item, from its cover (`lenziCoverColor`); never a hex of the app's.
- Its holder: no mask, no filter, no opacity under 1, no blend (each would cut what it can blur).
- Never bind it to be drawn all the time far off the screen: it hides its layers itself beyond `LENZI_FROST_NEAR` (`data-away`); never style `[data-away]` from an app.
- `layers` under 6 only where lenzi chose it (the Spowk frost cost page); never lower it on your own to save GPU.
- One blur (`layers` 1, lenzi's choice on 2026-12-20): its mask is the tint's and the grain's; never give it a mask of its own.
- `lenziFrostLook` (soft, early, two) only where lenzi chose it (the Spowk frost cost page's B1, B2, B3); on a holder,
  never on the frost itself, never a mask of your own. Check it at 4× on a cover with fine lines (Discover Weekly's ropes):
  behind the title nothing sharp, the cover still seen.
- `picture` only when nothing between the frost and that picture moves or changes: the blur does not see it. A media card
  does it by itself with its cover (`LenziCoverArt.picture`).
