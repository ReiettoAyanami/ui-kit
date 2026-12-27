# Scene

`<lenzi-scene [scene]="…">`: a glowing background described as data (lenzi, 2026-11-14: "una Scena e questa é
tipo la scena che usiamo nel background della home ... La scena si riferisce ad uno sfondo come quello in home
contenente boidi, blob, boidi-blob").

## What

- **A scene is plain data** (`LenziScene`): its blobs (each a material and a size), its fleets (boids or
  blob-boids, how many, in how many colonies, how wide), what the boids do with the pointer (`follow`, the
  default of every fleet that does not say its own) and whether the pointer throws the blobs (`throwable`). Plain JSON: it can be kept, listed and, next, shared by a
  link ("Voglio che peró una scena sia ricreabile tramite un link (corto) condivisibile e iframe").
- **`<lenzi-scene>` draws it**: with fleets the blobs and their flocks (`LenziBlobFlockBackground`), with only
  blobs the blob background (`LenziBlobBackground`, no flock to compute). Everything those do (materials,
  layers, lit surfaces, the cat's sights, reduced motion, the still picture without WebGL2) a scene does.
- **A fleet is its leader** ("si decide un capo e ogni capo avrá una flotta di n boidi. questa flotta avrá tutte
  le proprietá del leader, tranne la grandezza che va configurata a parte e anche il displacement della
  stessa"): each fleet flies as its own flock, with its leader's ways (`maxSpeed`, `minSpeed`, `separation`,
  `alignment`, `cohesion`, `wander`, and `follow`, what it does with the pointer: 2026-11-17, "This should be
  configurable for every boid"), which all of it takes; its `size` and `sizeVariety` are said apart. What a
  fleet does not say, the background gives its kind (blob-boids a little slower and closer than boids); a fleet
  without `follow` takes the scene's. A fleet with `pass` (seconds) only crosses now and then (lenzi, 2026-12-10: "una
  volta ogni tanto passano dei pesciolini da sinistra verso destra"): out of sight past the left edge, then in at a
  height of its own, across, and gone past the right one, about every `pass` seconds.

- **Every object is put somewhere, on a level, of a shape** (lenzi, 2026-11-14: "make every object selectable and
  moveable", "make the user decide the z index also by a property", "make user choose shape of blob"): a blob's
  and a leader's `x`, `y` (a share of the space; a fleet is born around its leader), their `layer` (an object
  stops only what is on its own; not said: glass on 1, the rest on 0), a blob's `shape` (kept; not said: it
  changes from one into another).
- **What each thing looks like** (lenzi, 2026-11-15: "it should be solid/glass and emitting/not emitting", "both for
  boids and blobs", "every blob and boid/blob boid leader should have a configurable color", "glass should have a
  tint parameter", "opzione color: multi ... colori tra cui shiftare come la home"): a blob or a blob-boid fleet is
  solid (`material: 'solid'`, opaque in its colour) or glass (`'glass'`), and shines or not (a solid that shines
  is `'lamp'`; glass that shines, `emitting: true`). Its `colour` (a `#rrggbb`), or `colours` it shifts among,
  slowly, each one at its own place along the loop; glass's `tint`, how much of its colour it takes. Boids take a
  colour or colours too.
- **Levels kept apart**: blobs and blob-boids of one material melt only on the same level; a higher level is drawn
  over a lower one ("same material blobs on different z index shouldnt fuse"). A lamp is solid: what is on a level
  under it (boids, blob-boids, lamps, solid things, glass) does not show through it; boids on its level or above fly
  over it (lenzi, 2026-11-15: "under solid blobs you can see the boids still"). Glass that shines covers nothing, and
  its light has the glass's own shape: it melts into glass, never into a lamp of its level ("solid and glass
  interacting").
- **A blob of its own shapes, turning at its own pace** (lenzi, 2026-12-05, the overview's hero: "forma che cambia tra
  triangle e una forma di cookie", "fallo rotare lentamente e fallo cambiare"): `shapes`, two or more it changes among
  (only those; `shape`, one kept, wins); `spin`, how fast it turns, turns a minute (0: it does not turn; not said, the
  background's, a little different for each blob). A heavy blob turns slower still (`weight`).
- **A blob that hovers where it is** (`hover`, a share of the space: how far it floats from its place; 0.03 floats,
  `fixed` stays put; lenzi, 2026-11-26: "I blob devono stare dietro, ma almeno hoverare non completamente statici").
- **A blob that stays put** (`fixed`: it does not wander, it cannot be thrown) and **its weight** (`weight`, 0.25 to
  4: the heavier, the slower it turns; 2026-11-15: "an option to make a blob unmovable and a weigh parameter so
  that it spins more/less"). **The heavier, the more it sinks and the less a current carries it** (2026-11-17:
  "when a shape is heavier we should make it sink more than the other and respond less to currents"): heavier than
  1, it goes down to the floor of the space and lies there (weight 4 at about 45 px/s), a current carries it by the
  square of its weight (4: a sixteenth); lighter than 1, it rises as slowly, and a current carries it more. Weight 1
  neither sinks nor rises.
- **A blob that is an obstacle** (`obstacle`; lenzi, 2026-11-15: "a toggle that decides if a blob is an obstacle for
  the same z-level or not, so some blobs will be able to collide too", "only for other blobs of different
  matierials ofc, boids and same materials have their rules already"): the blobs of another material on its level
  bounce off it, and it off them (the heavier or larger one is pushed less, one that stays put not at all; a
  thrown one bounces back). Its own material still melts into it; the flocks keep their rules. Not said: blobs
  pass over or under each other, as before.
- **Solid things are lit surfaces**: their colour times the light that reaches them from beyond their edge, all round,
  less the farther in (the light outside every solid thing, shadows taken, blurred into them: a lamp beside one lights
  it, a lamp under it does not show through, one in another's shadow is dark; lenzi, 2026-11-15, "solid non emitting
  objects (the one on top) lets light get through still", "the shadows too"); dark far from light, coloured by it,
  their edge lit on the light's side. They are drawn into the picture before glass blurs it, so glass on their level
  or above (shining or not) shows them; opaque always. Their shadow takes all the lamps' glow behind them (the boids'
  own glow is theirs: a boid in a shadow still glows and lights what is near it; lenzi, 2026-11-22, "normal boids stop
  producing light when in shadow"), with a soft edge
  (a lamp is wide: the edge is wider the farther from what casts it), and falls on solid things and glass too, on its
  own level and the ones under it, never on one above it (lenzi, 2026-11-20: a glass star over a solid blob was half
  in its shadow, "found this other bug"; by default glass is a level above, so out of the solid things' shadows). A
  solid that shines (a lamp) is far brighter: its light is `LAMP_SHINE` (2.6) times what glass that shines has (lenzi,
  2026-11-17: "fai in modo che gli oggetti solidi ed emittenti ... siano piú luminosi"; it was 1, and the lamps looked
  dull beside shining glass; the words on lit glass over a lamp are a little less clear for it). Its body shows its own
  colour all but full, a little more towards its middle (`LAMP_BODY`; lenzi, 2026-11-17: "sono ancora colorate troppo
  scure ... devono essere piú vibrant, cosí sono proprio spente"): its light alone, through the picture's curve, left it
  at about 70% of its colour. Only its body: the light it sheds round it stays `LAMP_SHINE`'s. Glass has three settings of its own, each doing one thing
  (lenzi, 2026-11-21: "tre proprietà indipendenti per ogni vetro"): its `tint`, how much its colour's hue colours what is
  seen through it (black and greys have no hue: they colour nothing); its `transparency`, how much of what is behind
  shows through against its own body, itself lit (so a dark glass is a dark colour with little transparency); its `blur`,
  how much what is seen through it is blurred, 0 (sharp) to `GLASS_BLUR` (24 px, the page's frosted glass; not said:
  frosted 24, liquid 0). Within a level: lamps, solids, glass.
- **Currents** (`currents`; lenzi, 2026-11-14: "una corrente (definita da una serie di segmenti, con ognuno le sue
  forze indipendenti) che instrada i boidi e i blob verso la direzione del segmento (tipo una corrente marina)"):
  points (shares of the space), each segment's push (`strengths`, px/s², up to `STRONGEST_CURRENT`, 2000), a reach
  (`width`). Near a segment the boids are turned along it and carried by it, past their own top speed (about half
  the push, as px/s, on top of their flight; 2026-11-17, "a stronger push"), and the blobs drift with it (a blob that
  stays put not at all, a heavy one less); out on one side, back on the other.
- **Where the fleets live** (`space`; lenzi, 2026-11-19: "La posizione dei boidi non deve ignorare la pagina"):
  `'page'`, on the whole page (they scroll with it and fly across it, turning at its edges); `'screen'` or not said,
  the window. The blobs stay on the window.
- **Its glass** (`glass`; lenzi, 2026-11-19): `'liquid'`, the glass blobs and blob-boids bend what is behind them near
  their edge (see the blob background's README); `'frosted'` or not said, the page's glass. **Its liquid glass**
  (`liquid`; lenzi, 2026-11-20: "una sezione per il liquidglass ... per regolare le varie proprietá dello stesso"): only
  what differs from `LIQUID_GLASS` (`bezel`, `thickness`, `ior`, `refraction`, `surface`, `saturation`, `blur`), kept
  within `LIQUID_GLASS_LIMITS`; it counts only with liquid glass. The catalog's scene maker sets it in the window of
  its liquid glass (the button beside its switch).
- **A lighter scene on a phone** (`phoneScene`; lenzi, 2026-11-20: "B: A, più la scena che sceglie da sola"): on a
  window under 600 px (`lenziPhone()`, the kit's line) it draws that one instead, and changes with the window. The
  app writes no code to choose it. Not given: `scene` everywhere.
- **Zones of the page** (`lenziGather`): the fleets gather under the one the window shows most of (see
  `gather/README.md`); nothing to say in the scene.
- **Being made** (`editing`, a scene maker paused; "the fleet should only be visible when playing the
  simulation"): no fleets, the blobs still on their places, nothing thrown, nothing carried by a current (a blob
  is drawn exactly where the scene puts it, whatever happened while it played; it plays on from there).

## Rules

- One scene behind a page (`fill="page"`); another may fill a box of it (`fill="box"` in a `.lenzi-backdrop`): the
  catalog's overview has its blobs behind and the home's scene in a tile (lenzi, 2026-11-26: "al posto di metterle
  come sfondo vorrei applicarlo ad una delle schede della overview"). A scene in a small box looks as behind a window
  when drawn at a window's size and shrunk (`scale`) to the box.
- Surfaces over it are `lenziLit` or solid. A page over it is `<main lenziGlassPage>` (the glass pane behind its
  elements); behind the page, the scene tells the page itself (`lenziOverBackground()`).
- Under a frost that covers the whole window (`<lenzi-page-frost>`) a scene behind the page rests by itself: drawn
  half as large, without its clear glass blobs, as many pictures a second, each blurred once (lenzi, 2026-12-21, 2026-12-22).
  The app wires nothing.
- An app keeps its scenes as data (a constant, a file, the server), never as a template full of attributes.
- A phone gets a lighter scene of its own (fewer blobs, no fleets), as `phoneScene`.

## API

| | Name | Type | Default | |
| --- | --- | --- | --- | --- |
| input | `scene` | `LenziScene` | required | what it draws |
| input | `phoneScene` | `LenziScene \| null` | `null` | what it draws on a phone instead |
| input | `fill` | `'page' \| 'box'` | `'page'` | behind the page, or behind its box |
| input | `animate` | `boolean` | `true` | off: a still frame |
| input | `keepPicture` | `boolean` | `false` | its last picture stays readable in its canvas (preserveDrawingBuffer), for a piece that makes something from what is behind it (the frosted home's grain, 2026-12-11); costs a copy of every picture |
| input | `editing` | `boolean` | `false` | being made: no fleets, the blobs still on their places |
| input | `pauseUnfocused` | `boolean` | `true` | it stops while the window has not the focus; off for a desktop wallpaper, which never has it (2026-12-12, Wallpaper Engine) |
| input | `fps` | `number` | `30` | at most this many pictures a second |
| input | `resolution` | `number` | `Infinity` | at most this many canvas px for each CSS px |
| input | `adapt` | `boolean` | `false` | fewer px when the computer cannot keep up |
| function | `sceneLayout(scene)` | `LenziSceneLayout` | | the scene as the backgrounds take it |

`LenziScene`: `{ name?, blobs: LenziBlobSpec[], fleets: { kind: 'boid' | 'blob-boid', material?, emitting?, colour?,
colours?, tint?, shapes?, count, colonies?, size?, sizeVariety?, maxSpeed?, minSpeed?, separation?, alignment?, cohesion?,
wander?, follow?, pass?, x?, y?, layer? }[], follow?, throwable?, space?, glass?, liquid? }`; `LenziBlobSpec`: `{ material, size, emitting?, colour?, colours?,
tint?, transparency?, blur?, shape?, shapes?, spin?, x?, y?, layer?, fixed?, hover?, weight?, obstacle? }`; a glass fleet takes `tint?`, `transparency?`,
`blur?` too.

## Example

```ts
readonly scene: LenziScene = {
  blobs: [{ material: 'lamp', size: 0.2 }, { material: 'glass', size: 0.2 }],
  fleets: [{ kind: 'boid', count: 380, colonies: 4 }, { kind: 'blob-boid', material: 'glass', count: 42, colonies: 3 }],
  follow: 'flee',
};
/** On a phone: half the blobs, no fleets. */
readonly phoneScene: LenziScene = { ...this.scene, blobs: this.scene.blobs.slice(0, 1), fleets: [] };
```

```html
<lenzi-scene [scene]="scene" [phoneScene]="phoneScene" />
```
