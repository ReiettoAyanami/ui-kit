# Marquee

`<lenzi-marquee>`: one line of text, a title, that never wraps and is never cut with "…": when it is too long it
slides slowly to show its end, then fades back to its start and again, faded at the sides (lenzi, 2026-12-15, Spowk's cards: "metti testo scorrevole
su una sola linea con fade ambo i lati se il titolo é troppo lungo").

## Rules

- **One line.** Fits: it stands still, with no fade. Too long: it rests at its start, slides to its end, rests, fades
  out and in again at its start (0.2 s, `LENZI_MARQUEE_BACK_MS`), for as long as it runs: read from its start to its
  end every time, never sliding back through the middle (lenzi, 2026-12-19, of titles seen cut halfway in Spowk: "che
  questi scorrano di lato"). With reduced motion it is back at its start at once.
- **A constant speed** (`speed`, 32 px a second): a long title takes longer, never moves faster. **A rest at each end**
  (`pause`, 1.6 s).
- **A fade where words are hidden** (`mask-image`, across only; 0.75em wide, `fade`): at its start on the right, on
  its way on both sides, at its end on the left. A line that fits has none.
- **The tails of g, y, p, j are never cut**: they hang over the line under it, the subtitle's (lenzi, 2026-12-15:
  "permetti ai titoli di andare sotto i sottotitoli, tipo una g che overlappa"). The marquee's box reaches 0.3em above
  and below its line without changing the layout; nothing cuts it from above or below. Its page keeps the subtitle
  close, as it was.
- **Reduced motion: it never moves by itself**; its start, with the fade on the right. **It slides when it is asked to**
  (`asked`): while its card is pointed at or focused (lenzi, 2026-12-19, of titles that stood cut: "questi dovrebbero
  ancora essere scorrevoli"), or always where its page says its titles slide always (a card's `titleMotion="always"`;
  2026-12-21: "ti ho detto di fare questi a scorrimento orizzontale").
- **Every line on the page moves in the same frames** (`lenziTick`, the kit's clock): each at moments of its own, a few
  titles made the browser draw the page 176 times a second. The clock moves its slide and its fades (`lenziSteps`),
  never a style's animation or a transition: one keeps the browser working at every frame of the screen, 200 a second,
  even held in steps (2026-12-22). At rest, and when it fits, it asks for no frame.
- **A new measure does not start its rest again**: a box that changes a little (a font that arrives, a card that
  grows by a pixel) leaves it where it is, going on to its new end.
- **Out of view it stops**, back at its start. On its way it takes 60 places a second (`LENZI_MARQUEE_FPS`), not one at
  every frame of a faster screen, and has a layer of its own only then (2026-12-21: each place makes the card round it be
  drawn again).
- **When it runs is its page's choice** (`running`): always, while its card is pointed at, while its card plays. Not
  running, it goes back to its start at its speed.
- **Its font is the one it is in**: the title's (`--lenzi-font-title`, `--lenzi-font-display`), its size, its weight.
  It measures again when the font arrives or its box changes (`ResizeObserver`).

## API

| | Name | Type | Default |
| --- | --- | --- | --- |
| content | the text | text | |
| input | `running` | `boolean` | `true` |
| input | `speed` | `number` (px a second) | `32` |
| input | `pause` | `number` (ms at each end) | `1600` |
| input | `fade` | `number \| null` (px) | `null` (0.75em) |
| input | `asked` | `boolean` (its card pointed at or focused, or titles that slide always: with reduced motion too) | `false` |

Attributes it sets on itself, for its page's styles: `data-overflow` (too long), `data-at` (`start`, `moving`,
`end`).

## Example

```html
<div class="words">
  <lenzi-marquee class="title" [running]="hovered() || playing()">{{ title() }}</lenzi-marquee>
  <span class="by">{{ by() }}</span>
</div>
```

```css
.title {
  font-family: var(--lenzi-font-title);
  font-weight: 800;
  line-height: 0.98;
}
```

## Origin

Spowk's media cards (lenzi, 2026-12-15): their titles were two lines at most, cut with "…".
