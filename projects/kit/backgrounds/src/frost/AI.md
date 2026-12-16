# AI notes: Frost

- `import { LenziFrost } from '@lenzi/ui-kit/backgrounds'`; put it first inside a positioned holder, the words after it.
- Never write a `backdrop-filter`, a grain or a tint of your own for a frost: this is the one, the home's.
- `band` for a soft top (the home: `HOME_FROST.band`), `0` where its edge must be sharp.
- `tint` only for a featured item, from its cover (`lenziCoverColor`); never a hex of the app's.
- Its holder: no mask, no filter, no opacity under 1, no blend (each would cut what it can blur).
