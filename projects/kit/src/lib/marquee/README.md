# Marquee

`<lenzi-marquee>`: one line of text, a title, that never wraps and is never cut with "…": when it is too long it
slides slowly to show its end and back, faded at the sides (lenzi, 2026-12-15, Spowk's cards: "metti testo scorrevole
su una sola linea con fade ambo i lati se il titolo é troppo lungo").

## Rules

- **One line.** Fits: it stands still, with no fade. Too long: it rests at its start, slides to its end, rests, slides
  back, for as long as it runs.
- **A constant speed** (`speed`, 32 px a second): a long title takes longer, never moves faster. **A rest at each end**
  (`pause`, 1.6 s).
- **A fade where words are hidden** (`mask-image`, across only; 0.75em wide, `fade`): at its start on the right, on
  its way on both sides, at its end on the left. A line that fits has none.
- **The tails of g, y, p, j are never cut**: they hang over the line under it, the subtitle's (lenzi, 2026-12-15:
  "permetti ai titoli di andare sotto i sottotitoli, tipo una g che overlappa"). The marquee's box reaches 0.3em above
  and below its line without changing the layout; nothing cuts it from above or below. Its page keeps the subtitle
  close, as it was.
- **Reduced motion: it never moves**; its start, with the fade on the right.
- **Out of view it stops**, back at its start.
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
