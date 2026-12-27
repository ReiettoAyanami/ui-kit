# Cover art

`<lenzi-cover-art>` (`@lenzi/ui-kit/media`): a cover, and what stands for it when there is none (lenzi, 2026-12-11,
Spowk's home, chosen on the catalog's Spowk covers page: "C · Type cover").

## When to use

- Wherever a playlist, an album, an artist or a podcast shows its picture: a card, a row of a list, a featured item.
- Not for a person's avatar in an app that is not about media (that is the app's identity dot or picture).

## Rules

- **The picture, or the Type cover**: no picture, or one that does not load, gives a grainy gradient of its own with
  its name set large at its foot, as Spotify's mixes. Never a grey square, never a broken image.
- **Its colours come from its id** (two of the kit's identity band, `identityColor`): the same thing is the same
  colours everywhere, never stored, never chosen by the app.
- **Its name only where no title is beside it** (`named`): a card writes the title under it, so its Type cover goes
  without (`[named]="false"`); a row's small cover or a featured cover keep it.
- **Where its detail is, read in turns** (`fit="focus"`; 2026-12-21, "lagga troppo": covers arriving in a scroll held it
  56 ms): decoded off the page's thread, read when the browser has time (within 0.2 s), once an address.
- Square with corners 12; a person round (`round`); `fill` to lie all over what holds it (a card).

## API

| | Name | Type | Default | What |
| --- | --- | --- | --- | --- |
| input | `src` | `string \| null` | `null` | the picture; none or failing: the Type cover |
| input | `name` | `string` | required | what it is the cover of (on the Type cover) |
| input | `id` | `string \| null` | `null` | for its colours; none: its name |
| input | `named` | `boolean` | `true` | the name on the Type cover |
| input | `round` | `boolean` | `false` | round, a person |
| input | `fill` | `boolean` | `false` | as large as what holds it, no corners |
| input | `fit` | `'center' \| 'focus' \| 'whole'` | `'center'` | in a box not as square as itself: cut round its middle, round where its detail is (read once it loads, shown only then: it never moves), or all of it over a blurred copy of itself |
| property | `picture` | `Signal<LenziFrostPicture \| null>` | | what it shows, for a frost over it to blur once (`LenziFrost`'s `picture`); null while it loads and with `whole` |
| function | `lenziFocusOf(pixels, size)` | | | where a picture's detail is, 0 to 1 each way |
| function | `lenziTypeTones(key)`, `lenziSeedOf(text)` | | | the Type cover's two colours; a text's number |

## Example

```html
<lenzi-cover-art [src]="album.cover" [name]="album.name" [id]="album.id" />
```

## Origin

Made for Spowk's home (2026-12-14), from the Type cover lenzi chose on 2026-12-11.
