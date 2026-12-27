# Track list

`<lenzi-track-list>` (`@lenzi/ui-kit/media`): the tracks of a playlist, an album, a search, a row each (lenzi,
2026-12-10, Spowk).

## When to use

- A list of things that play, in an order: a playlist, an album, an artist's popular tracks, a search's songs.
- Not for things to open (albums, playlists): those are cards (`LenziPreviewCard`, in a `LenziShelf` or a grid).

## Rules

- **A row a track**: its number, its title **bold** and who made it **under it** (never joined by "·"), its album, its
  length at the right in tabular numbers. A header names the columns over a hairline.
- **A tap on a row plays it**; pointed at, its number becomes ▶ and the row is tinted.
- **The one that plays** has its title in the accent and, while it plays, a moving sign in place of its number (still
  with reduced motion).
  The sign moves 30 times a second on the kit's clock, only while it is seen.
- `album` off for an album's own tracks (they are all of it); `covers` on for a playlist (each its own cover).
- **On a phone** no header and no album.
- Empty, loading, failed: the page shows `LenziStatusMessage` instead of the list.

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `tracks` | `readonly LenziTrack[]` | required | `id`, `title`, `by`, `album?`, `duration` (s), `cover?` |
| input | `current` | `string \| null` | `null` | the id of the one that plays or is paused on |
| input | `playing` | `boolean` | `false` | it plays |
| input | `album` | `boolean` | `true` | the album column |
| input | `covers` | `boolean` | `false` | each track's cover |
| input | `label` | `string` | `'Tracks'` | what they are of, for a screen reader |
| output | `played` | `{ track, index }` | | a row tapped |

## Example

```html
<lenzi-track-list [label]="playlist.name" [tracks]="tracks()" covers [current]="nowId()" [playing]="playing()" (played)="player.playFrom(playlist, $event.index)" />
```

## Origin

Made for Spowk (2026-12-10), after Spotify's lists of tracks.
