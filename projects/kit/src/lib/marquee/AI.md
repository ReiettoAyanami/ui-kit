# AI notes: Marquee

- Put the text inside it: `<lenzi-marquee class="title">{{ title }}</lenzi-marquee>`. Style the text's font on the
  marquee (its class), never on its inner `.line`.
- **Never `overflow: hidden`, `line-clamp`, `text-overflow` or a mask on what holds it, in its height**: the tails of
  its letters hang below its line and must show. A card that cuts its corners (`overflow: hidden` on the card) is
  fine; a box round the title that cuts across is not.
- Do not add padding at its sides to "make room for the fade": the fade is inside its box, where words are hidden.
- Its line's own box is its line: leave the subtitle under it as close as it was; the tails go over it.
- `running`: the page decides when it moves (the catalog's Marquee mockup: always, on hover, while it plays). Pass a
  signal; it goes back to its start by itself when it turns false.
- No glass inside it (its mask makes it a Backdrop Root, RULES.md, Glass): words only.
- `asked`: bind what says its card is pointed at or focused (`LenziMediaCard` does it). With reduced motion it is the
  only time it slides.
- One marquee per title. Never two moving lines in one card.
- jsdom has no Web Animations: in a test it never moves, it only sets `data-overflow` and `data-at` from the widths
  (stub `offsetWidth` of `.line` and `clientWidth` of the marquee, as its spec does).
