# AI notes: Player bar

- `import { LenziPlayerBar } from '@lenzi/ui-kit/media'`; put it in the shell with `lenziShellDock`, once, in the app's
  root: never in a page, never positioned by the app.
- It holds no player: bind what the app's player says (`item`, `playing`, `position`, `duration`) and send its outputs
  to it. `toggled` does not say play or pause: the app knows from `playing`.
- `item.by` is one line the app writes ("Artist, Other artist"); never two facts joined by "·".
- `position` changes often: give it from a signal the player updates (a few times a second is enough); `seek` comes at
  every step of a drag, so the player may wait for a pause before seeking.
- Never a second play button of the app's beside it, never restyle it.
- `level`: how loud it is now, 0 to 1, from the app (a track's analysis: loudness along it), 5 to 10 times a second. Never
  read the audio element to make it (a protected stream gives nothing); none is fine (the wave stays high while it plays).
- `lyrics`: the app's synced lines (`{ at, text }`, seconds), or `null` when it has none (no button then; never an empty
  list for "unknown"). The bar opens their page itself (over the window, under the bar): never a lyrics page of the
  app's beside it. A line pressed comes out as `seek`.
- Never set `position` in big steps for a clock: a jump of more than 1.5 s (not dragged) springs the knob; a player that
  ticks once a second is fine.
- The lyrics' line takes the cover's colour by itself (`lenziCoverColor`): give covers that allow reading (CORS, as
  Spotify's `i.scdn.co`); never a colour of your own on it.
