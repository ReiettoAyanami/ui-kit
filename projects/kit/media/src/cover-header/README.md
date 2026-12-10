# Cover header

`<lenzi-cover-header>` (`@lenzi/ui-kit/media`): the top of a page of one thing that has a cover: a playlist, an album,
an artist, a podcast (lenzi, 2026-12-10, Spowk).

## Rules

- **The cover large** (160 to 240 px), rounded, with a shadow; **round for a person** (`shape="round"`).
- **Beside it, at its foot**: what kind of thing it is (bold, small), **its name in the display font** (Bricolage
  Grotesque 800: the one name the page shows large, RULES.md, Typography), its facts one a line (never joined by "·"),
  and its actions under them (`[lenziCoverActions]`: play, shuffle, save).
- **On a phone** the cover over the words, in the middle.
- The name is the page's `h1`: the page writes no other title (with the shell's bar of pages, `lenziGlassPage` shows
  this one instead of the route's).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `title` | `string` | required | its name |
| input | `kind` | `string \| null` | `null` | "Playlist", "Album", "Artist" |
| input | `lines` | `readonly string[]` | `[]` | its facts, one a line |
| input | `cover` | `string \| null` | `null` | the cover's address |
| input | `shape` | `'square' \| 'round'` | `'square'` | |
| content | `[lenziCoverActions]` | | | its buttons |

## Example

```html
<lenzi-cover-header kind="Album" [title]="album.name" [cover]="album.cover" [lines]="[album.artist, album.year, album.tracks + ' tracks']">
  <button lenziCoverActions mat-flat-button (click)="play()"><mat-icon>play_arrow</mat-icon>Play</button>
</lenzi-cover-header>
```

## Origin

Made for Spowk (2026-12-10), after Spotify's pages of albums and playlists.
