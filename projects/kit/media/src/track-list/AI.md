# AI notes: Track list

- `import { LenziTrackList } from '@lenzi/ui-kit/media'`.
- `played` gives the index: play the list it is in from there (a playlist from its fourth track), not the track alone.
- `by` is one line the app writes; `duration` in seconds (the list writes it).
- Never put it in a `mat-card` or a panel of the page's own: it lies on the page (or on its glass pane).
- A long list: give it all the tracks that are loaded and "Show more" under it (never a jump of the page).
