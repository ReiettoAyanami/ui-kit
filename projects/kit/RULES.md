# Rules

The look and the behaviour of every app built with the kit: **Angular Material 3, heavily modified**.
They come from substance-tracker's frontend design (`wiki/projects/substance-tracker/design-frontend.md`,
2026-09-29 → 2026-10-10), where lenzi asked for each of them; the quotes are the reasons, keep them with
the rules. A rule changes only when lenzi says so, and the change is written here with its date.

Every value below lives in a global variable (`styles/tokens.json`, the catalog's **Variables** page):
the rule says what, the variable says how much.

## Material, and nothing else

- **Angular Material 3 is the only UI library.** No Tailwind, no Bootstrap, no other component library.
  Our own CSS only for layout and for what Material does not have (a segmented bar, identity colours).
- **The kit modifies Material once, globally** (`styles/global.css`). An app never restyles a Material
  component locally: if something must look different everywhere, it changes in the kit.
- **Kit first.** An app composes the kit's components and Material's. A piece that more than one app
  could use is added to the kit (with its page, rules and AI notes) before an app uses it.

## Theme

- **Dark only**, violet on neutral greys, "like Obsidian" (lenzi, 2026-10-02: "Come in foto, quindi
  viola/g scuro come obsidian"). `color-scheme: dark`: the system's light setting is not followed.
- **Accents from Material's violet palette** (primary), cyan for the tertiary. The accent roles are
  global variables too (2026-11-12, "Accents"), with the palette's own values.
- **An app may have cyan as its accent** (lenzi, 2026-12-15, Spowk: "Spowk con tema azzurro", "'Azzurro' vuol dire
  CIANO (cyan), non azzurro chiaro"): `.lenzi-accent-cyan` on its root, the accent roles from the cyan palette (the
  tertiary's); the surfaces stay the neutral greys. No other accent, no colours of the app's own.
- **What plays may take its cover's colours** (lenzi, 2026-12-15, Spowk: "il play il colore fai adattare il pulsante play
  ecc all'album. Hai presente la cosa del pixel di generare delle palette automaticamente con l'immagine dello
  sfondo?"): `LenziAlbumPalette` (`@lenzi/ui-kit/media`) grows a palette from the cover, Material You's way, and the
  Plays read it (`--lenzi-album-*`); Play's icon always at 4.5:1 or more; no cover, the theme's cyan. The only colours
  an app does not take from the theme. **Every card's Play keeps its own album's colours**; once a Play starts, the page
  takes that album's, spreading from the Play (lenzi, 2026-12-15: "una volta che usiamo il play tutto si colora da li
  partendo dal play. (MANTENENDO I COLORI SINGOLI DEL PLAY PER LE CARD)"), **as an oil stain from the middle of the Play
  pressed** (lenzi, 2026-12-19: "fate in modo che l'animazione parta macchia d'olio a partire dal play della card"): a
  soft edge, a little irregular, growing organically, never a perfect circle; `lenziRevealFrom`, its shapes on
  /spowk-reveal. With reduced motion, only a fade.
- **The page's colours are the last collection put in play, and only its** (lenzi, 2026-12-19: "il cambio deve avvenire solo per quanto riguarda la playlist attuale. non altre risorse come per esempio il colore della canzone o del suo album ( a meno che quello che non sia stato messo in play é il suo album ) deve essere il colore dell'ultima collection messa in play"): the playlist, album or mix whose
  Play was pressed (a card's, a hero's, a song of that album or playlist picked in it). The song changing inside it,
  the bar's Previous and Next, the song's own album cover, what Spotify plays from another device: never a change.
  Only another collection put in play changes them (an album only when the album itself was put in play), and only
  then the oil stain. Paused, they stay. The cards keep their own colours.
- **Grey covers keep a neutral palette** (lenzi, 2026-12-15, Spowk colour B, "no, the other cards stays colored his
  own color, also grey is a color too, why do you still use cyan"). On `/spowk-app` the collection put in play colours the
  player, accents and scene. Each card, including the hero, keeps its own colours. A missing, unreadable or transparent
  cover falls back to the theme's cyan.
- **Surfaces are neutral greys**, not the palette's violet-tinted ones: the page anthracite (`#1f1f22`),
  the chart cards almost black (`surface-container-lowest`), windows and menus lighter.
- **Colours come from the theme's variables** (`--mat-sys-*`, `--lenzi-*`), never written by hand in a
  component.
- **Status colours are the only colours with a meaning**: `--lenzi-status-good` (green) and
  `--lenzi-status-bad` (red), a pair for the dark theme (lenzi, 2026-10-09). Nothing else is green or red
  because of what it says.

## Typography

- **One font for the interface: Roboto** (lenzi, 2026-11-25: "il font proviamo roboto perfavore. così da non andare in
  contro ad apple"; Roboto Mono for everything from 2026-10-02), bundled with the app (`styles/fonts.css`). Code in
  Roboto Mono, bundled too. Never Apple's SF: its licence lets it be used only for Apple's platforms.
- **Bold (700)** for display, headline, title and label styles: titles, buttons, chips, tabs, toggles,
  menus, the drawer's entries, the names of figures and of table rows. **Values regular.**
- Material's sizes, untouched.
- **An accent font for the few words a page sets apart: Instrument Serif** (lenzi, 2026-12-05, on the overview's
  hero after the bbros.eu home: "usa il font del titolo come "Accent" più che per tutto"), `--lenzi-font-accent`,
  bundled (`styles/fonts.css`). A hero's headline, a pull quote, a big number on its own: regular, its italic for the
  stressed words (in the primary colour). **Never for everything**: not for controls, labels, figures' names or
  values, lists, tables, body text. One accent per screen, two at most.
- **A display font for the one name a page shows large: Bricolage Grotesque** (lenzi, 2026-12-06, the overview's hero:
  "Just lowk is okay enough, change font in another one", then from the Fonts page's proposals: "19"),
  `--lenzi-font-display`, bundled (`styles/fonts.css`), 700 or 800: a hero's title, a word or two, once on a screen.
  Never words to read.
- **A title font for the titles of things to play: Syne 800** (lenzi, 2026-12-15, Spowk's cards: "Titoli delle card più
  grandi e un po' stilizzati: NON Roboto per i titoli, scegli un font da titolo con carattere"),
  `--lenzi-font-title`, bundled (`styles/fonts.css`): a media card's title on its cover, large (it grows with the
  card), tight, and the names of a media home's sections. Many on a screen, a few words each;
  never for controls, lists, body text or values.
- **A title on its cover is one line; too long, it slides** (lenzi, 2026-12-15, Spowk's cards: "metti testo scorrevole
  su una sola linea con fade ambo i lati se il titolo é troppo lungo"; two lines at most until then): `LenziMarquee`,
  slowly, at one speed, resting at its ends, faded at the side where words are hidden; never cut with "…". **Its tails
  hang over its subtitle** ("permetti ai titoli di andare sotto i sottotitoli, tipo una g che overlappa"): nothing cuts a
  title from above or below. **With reduced motion it does not slide by itself, only while its card is pointed at or
  focused** (lenzi, 2026-12-19, of titles that stood cut: "questi dovrebbero ancora essere scorrevoli").

## Figures

- **A figure is its name on top, bold, and its value under it** (lenzi, 2026-10-02: "Voglio cos'è sopra
  e il valore sotto"). `LenziFigure`.
- **Never two pieces of data on one line joined by "·"** in a card, a list or a tree: one line, one
  fact.
- **The server computes, the page shows.** A number that means something comes from the API, already
  computed; the page formats it (currency, decimals, dates) and never does money arithmetic with
  JavaScript numbers. A value the API does not give means extending the API.
- Numbers line up: `font-variant-numeric: tabular-nums`.

## Glass

- **The glass is a classic blur, the Pixel's; Liquid Glass is a gimmick** (lenzi, 2026-12-03: "per ora possiamo tenere
  il glass solo come gimmick, lasciando il lavoro alla GPU (anche se non dedicata)"; "Cerchiamo di alleggerire
  l'interfaccia per poter permettere a tutti di fare questa cosa ... preferendo una sfumatura classica, ma mantenendo il
  funzionamento degli attuali componenti che usano il glass in questa maniera (la barra laterale, il selettore, il
  toggle, gli slider)"; "Guarda se riesci a riprodurre le sfocature che il pixel usa nell'interfaccia. Resta il piú
  fedele alla foto"). Surfaces are frosted glass; **only what moves is Liquid Glass**: the lenses and thumbs of the
  glass controls (the tab bar's and the glass list's lens, the segmented control's capsule, the switch's and the
  slider's thumbs). Glass a control shows all the time (the tab bar's capsules, the search field) is frosted too.
  `provideLenziLiquidGlass()` stays an app's option; the catalog no longer uses it. Corners are Material's rounded ones
  (`--lenzi-corner-shape` round).
- **No moving light, solid panels** (lenzi, 2026-12-04: "togli anche highlight dinamici, e il glow dinamico, Inoltre i
  pannelli lasciali pure solidi"): by default the kit's light does not move (`LENZI_DYNAMIC_LIGHT` false): Liquid Glass
  only bends, with no light on its edge and no reflection; a lit surface (`lenziLit`) is the solid one it is and takes no
  light; a lamp (`lenziGlow`) glows in its own colour but lights nothing round it; a solid element (`lenziSolid`) casts
  no shadow. `provideLenziDynamicLight()` (and `provideLenziLiquidGlass()`) turn it all on for an app; the catalog's demos
  of these pieces turn it on for themselves. What the rules below say of light, highlights and lit glass holds only
  with it on.
- **Windows, menus and bars are see-through** (lenzi, 2026-10-01: "un po' di trasparenza nelle
  finestre", like Android 17's app menu and notification shade): they keep `--lenzi-glass` (72%) of their
  colour, the top bar `--lenzi-glass-bar` (66%), and blur what is under them as a Pixel does (40 px, saturation 120%;
  2026-12-03, before 56%, 24 px, 160%). Panels and cards stay solid (2026-12-04).
- **Glass**: dialogs, page windows, the drawer, menus, selects, autocomplete, date and time pickers,
  snackbars, tooltips, the top bar. **Solid**: cards, tables and panels of a page (nothing is under
  them), and the info bars (they must stand out).
- **The scrims blur the page** behind a dialog, a page window or the drawer (16 px; 6 px until 2026-12-03).
- **Liquid Glass is another material** (lenzi, 2026-11-19: "quasi come il liquid glass di IOS ... diverso dal classico
  vetro"; "il bordo voglio che rimanga nascosto fino all'ultimo"): `lenziLiquidGlass`, clear, it bends what is behind it
  near its curved edge, and has no border, only a rim of light on its very edge. Chromium only bends.
- **An app may be Liquid Glass** (lenzi, 2026-11-25: "usa le regole di Apple per capire dove applicarlo e come in modo
  ottimale"; Apple's Human Interface Guidelines, Materials and Color): `provideLenziLiquidGlass()`.
  - **Every surface, the panels too** (lenzi, 2026-11-26: "Non c'è ancora nulla che sia stato convertito in liquid
    glass, come i pannelli o altro, stiamo rifacendo l'interfaccia del kit praticamente"; before, Apple's "Don't use
    Liquid Glass in the content layer" kept them solid): what floats (the top bar, the drawer, windows, menus and select
    panels, the "+", a bar of actions `.lenzi-floating`), the pane behind a page, cards, the app's panels
    (`.lenzi-surface`) and every lit surface (`lenziLit` gives itself to the app's glass). **LiquidFrosted: the base glass
    blurs what is behind it a little** (lenzi, 2026-12-03: "sul kit di default (nelle mie regole) metti che il vetro di
    base deve sfocare leggermente quello che ha dietro (LiquidFrosted)"; `--lenzi-liquid-frost-base`, 1.5 px; before,
    from 2026-11-26, clear: "i pannelli di vetro devono tutti essere convertiti in liquid glass, adesso sono solo glass
    blurrati"): what is behind still shows and bends at the edge, never the old frosted glass; those with words on them
    have a darker tint to read on. **What floats over the page's words is lightly frosted** (lenzi,
    2026-11-26: "opacizzare lievemente (lieve frosting) dietro ... cose che hanno dietro del testo"): windows, menus,
    select and autocomplete panels, the drawer, a bar of actions (`--lenzi-liquid-frost-over`, 3 px), and a little darker
    (`--lenzi-liquid-tint-over`, 64 %; lenzi, 2026-11-26: "fammeli leggermente scuriti"). Lamps (`lenziGlow`) stay lights; a demo of lit glass says `litOnly`. `pages: false`: only what floats.
  - **Every panel, not only some** (lenzi, 2026-11-26: "ancora i pannelli non sono glass, cioé alcuni, ma solo quelli che
    volevi te"): the expansion panels (a flat one inside a window has no panel), the preview of a `LenziPreviewCard` (a veil when its card is glass, below), the
    card of `LenziNotFound` and of `LenziBlockingScreen` too; a panel of the kit is a `.lenzi-surface`. **Never glass on
    glass** (Apple, Adopting Liquid Glass: "avoid overcrowding or layering Liquid Glass elements on top of each other";
    lenzi, 2026-12-01, of the two bands of bent light and two lines a card and its preview drew along their edges, 8 px
    apart: "Facciamo che seguiamo gli esperti in apple", "Solo mai vetro su vetro"): only the outermost glass bends; a
    panel inside a glass panel (the preview in a card) is a veil on it, the light tint (`--lenzi-liquid-tint`, its words
    already read on the tint of the glass that holds it), no bending and no light of its own (`lenzi-liquid-inside`); a
    menu over a window is the kit's frosted glass; a control's glass seen all the time (the search field, the bar's
    capsules) is none inside a glass panel. A thumb's or a lens's glass, seen while it is used, stays (Apple: "controls in
    the content layer with a transient interactive element like sliders and toggles ... take on a Liquid Glass
    appearance"). Apple keeps the content layer solid; the kit's panels stay glass (lenzi, 2026-11-26, and 2026-12-01:
    "Solo mai vetro su vetro").
  - **Every glass bends every level under it** (lenzi, 2026-11-26: "il liquidglass non funziona bene, non funziona con
    altri layer di liquidglass ... funziona solo con quello che gli sta sotto direttamente ma non con gli altri
    livelli"): its bending is drawn on a layer behind what it holds, so a glass inside it sees through it. **Nothing that
    holds glass has a mask, a filter, an opacity under 1 or a blend** (each makes it the root of the backdrop of the glass
    in it, which then bends only what that holds: in Chromium, a Backdrop Root); a shelf of glass is cut at its edges
    instead of fading. **Nor an animation of its opacity that keeps filling** (`both`, `forwards`): over, it is still an
    animation of its opacity, and a root (2026-11-26: the showcase's slide, `backwards` now).
  - **A page of tiles has no pane** (`lenziGlassPage [pane]="false"` with a `LenziBento`): the tiles are the glass.
  - **Its edge is lit by what is under it** (lenzi, 2026-11-26: "i bordi ancora non sono dinamici alle luci, sono tutti
    scattanti e la direzione della luce deve cambiare rispetto a quello che sta sotto, no il mouse o roba che ti
    inventi"): bright where a light is under it, on that side, nothing over the dark page, following it at every frame,
    smoothly. Never a light of its own: no pointer, no fixed angle, no boids, no reflection on the opposite side (tried
    after kube.io's rim, 2026-11-26; lenzi: "non voglio la specularità dell'esempio ... come venivano calcolate le
    posizioni degli highlight andava bene"). **Each highlight ends soft, almost faded** (lenzi, 2026-11-26: "voglio che
    vengano disegnati che terminano ... bene soffici quasi sfumati"): the light gathered 24 px round the edge, rising and
    dying smoothly along it, its colour the light's (never a sharp copy of what is behind: over words and boids it broke
    the line into dashes), **and narrows as its light fades** ("al termine del nostro highlight diminuire gradualmente
    la larghezza"), **on every screen** (lenzi, 2026-11-27, on a screen of density 1: "non c'è nemmeno l'ombra di quella
    implementazione": the line had two px alike there, so it could neither fade across nor narrow; it is drawn wider
    at density 1, `--lenzi-liquid-line-low`). **Its measures are the variables of "Highlights"** (width, core, softness,
    brightness, the light it takes), tuned over glass on the catalog's Highlights page (lenzi, 2026-12-01: "vorrei che
    questi nel mezzo fossero più fini, così sono troppo spessi, ma ci siamo quasi, fammi una pagina che facciamo il fine
    tuning di questi highlight"). **No dark border round it** (lenzi, 2026-11-26: "ci sono come dei bordi neri a tutto"): every
    glass's border is clear, the panels' (`.lenzi-surface`) too.
  - **The default optics** (lenzi, 2026-11-25: "per il vetro tieni i valori dafault di apple per ora"; kube.io's: refraction
    1, blur 0.2, specular opacity 0.5, specular saturation 6): **its edge takes the colour of what is under it** (a
    saturated copy of it, kube.io's way: "guarda come i bordi prendono il colore di quello che sta sotto"), with a light
    tint to read on (`--lenzi-liquid-tint` 30%; larger glass more opaque, `--lenzi-liquid-tint-large` 50%).
  - **Controls of glass, Apple's** (`@lenzi/ui-kit/backgrounds`): `LenziGlassSwitch`, `LenziGlassSegmented`,
    `LenziGlassSlider`, `LenziGlassSearch`: a thumb of milky glass at rest that becomes clear glass while held, larger,
    and settles milky again; thicker glass than kube.io's, bending more, convex (a lip drew a box inside the thumb)
    (lenzi, 2026-11-26: "configura gli elementi più piccoli per fare in modo che l'effetto liquidglass si veda meglio, come lo slider, toggle ecc.").
    **No line all round a control either** (lenzi, 2026-11-27, of a slider's lens: "sti cazzo di bordi non sono come ti
    ho chiesto ieri ... sono stato molto chiaro a riguardo su come voglio sti highlight"; it had `lightBase` 0.45 from
    2026-11-26): only highlights, and a control's light is **what under it is brighter than round it** (`lightAround`),
    so the surface it sits on never lights it all round (a capsule on its light track was a ring again) and a bright
    thing under its edge does. A field shows by its milky glass, never by a border (the search field, 8% light).
    `LenziGlassList`: the chosen entry of a list under a lens of glass, milky white and violet (lenzi, 2026-11-26).
  - **Where a moving lens lands is the app's choice, or the control's** (lenzi, 2026-11-27: "vorrei che avessero una
    proprietà upon_landing: <material>, che determina se il pomello deve diventare lente o diventare solido/vetro solido"):
    the segmented control's capsule, the tab bar's, the glass list's lens land `liquid` (a lens of clear glass), `milky`
    or `solid`, light (white, the words on it dark) or dark (the page's highest surface). **The kit's: solid and dark**
    (lenzi, 2026-12-02, of the three options of 2026-11-27: "usiamo la proposta solid-on-glass di venerdì. è quella che
    mi piace di più"; milky until then):
    `provideLenziGlassLanding({ material, tone })` for the app, `landing` and `landingTone` on a control. On their way they
    are always clear glass.
  - **The tab bar's lens goes everywhere it has tabs** (lenzi, 2026-11-27: "qui la lente non ci va, falla spostare anche
    qua"): from the pages' capsule to the rest's (Admin) and back; the capsules' glass is apart from them, behind, so the
    lens slides over both glasses and under the tabs, and sees them.
  - **Knobs are thin, and pieces of their own** (`LenziGlassKnob`; lenzi, 2026-11-26: "i pomelli più fini,
    leggermente più larghi della barra che hanno sopra, stessa lunghezza, magari leggermente più corti, che si espande
    gradualmente diventando la lente leggermente più grande del pomello magari 25-50%"; "rendi il pomello la sua entità
    propria"): a slider's capsule 32 × 14 over its 8 px rail; held, it grows gradually into a lens 1.25 to 1.5 times it
    (1.35), never more; any shape, a blob's too, which may turn from shape to shape at rest.
  - **Every thumb is a spring** (lenzi, 2026-11-26: "anche le barre di scorrimento devono avere il comportamento a
    molla"): dragged past an end, it follows less and less, a rubber band (`OVERSHOOT` for the switch, a little over
    half of itself; `SLIDER_OVERSHOOT` for the slider, 0.4 of its glass), the value staying at the end; let go, it springs
    back, a little past, then home. The switch's and the slider's thumbs alike, and any thumb the kit adds.
  - **Every thumb is kube.io's** (lenzi, 2026-12-01, kube.io's switch and slider beside ours: "vedi che i nostri non sono
    così? ... anche come il verde proprio curva su tutto in questa foto, il nostro non lo fa", "come mai il nostro non ha
    questa specie di riflesso? ... Io dall'inizio ti avevo detto di implementarlo come questo"): **the switch's a lip**
    (`SWITCH_GLASS`: convex at its rim, concave inside it, a quarter of its height, round a flat middle: its rim shows the
    track, the concave part the dark between the track and the rim, the track inside narrower); **the slider's knob
    convex** (`KNOB_GLASS`: a third of its height round a flat middle, its rim reaching the rail under its middle,
    `reachMiddle`). **Its middle flat**: what is under it as it is, sharp (from 2026-11-26 a dome, lenzi: "più rotonde
    sopra come una pillola vera, senza che si tagli a metà"; it magnified its middle, and the screen's px it took came out
    in steps: "fatto male e sgranato"). **Its rim shows what it bends there** (`reflection`, kube.io's specular layer):
    a bright rail or track it bends in from its middle, a little saturated (`REFLECTION_SATURATION`, kube.io's 6 to 9
    turned the kit's lilac magenta); **only what is brighter than what lies under the rim** (lenzi, 2026-12-01, a thumb
    over a blob's violet light: "ma sto viola di contorno?"), so never a line all round. **Held, each pixel of what it
    bends taken at sixteen points over a whole pixel and averaged** (lenzi, 2026-12-01: "Prediligi solo la qualità
    adesso"; `FINE_TAPS`): smooth, as a picture enlarged by the GPU (two taps, `DOME_TAPS`, reached half a pixel: steps;
    blurred after, soft and still stepped, 2026-11-27). **Every glass takes the pixel nearest where it bends to**
    (`FLAT_TAPS`, half a px past the point: Chromium takes the pixel whose corner is at or before it, and what a glass
    bent came out half a px up and left, a dark bar over a track and none under it). **But a capsule that slides over
    words keeps a flat middle**
    (`CAPSULE_SETTINGS`: the segmented control's; lenzi, 2026-11-26: "non so cosa succede con il testo": a dome magnifies
    all that is under it, the words came out large and doubled). **The tab bar's lens is the App Store's** (lenzi, 2026-12-05, four videos of it,
    then of the catalog's Tab lens mockup: "replace it with the one we use now"; `TAB_LENS_SETTINGS`): a capsule, its
    middle flat, its 12 px rim of thick glass bending hard (it takes the tabs from farther in and curves them round its
    edge), thin colour fringes on it (`chromaticAberration` 0.6), all it shows in the accent (`inColour`: what it bends
    in its CSS `color`, each pixel's lightness kept); on its way 1.3 times its tab (`TAB_LENS_GROW`), out of the bar,
    stretched the way it goes as it sets off; **held, it is dragged along the bar** and let go it lands on the nearest
    page's tab, which opens; past the first tab or the last a rubber band, landing a spring ("fallo anche springare").
    The same day it was a sphere first ("deve diventare sferica e voglio un po' di aberration"): the videos showed it is
    not. The bar's own glass stays without fringes (2026-12-01). And **a thumb never goes over the
    words beside its control** (the slider has room at its ends for its glass).
  - **What a moving glass must never do** (lenzi, 2026-11-26, the glass list: "ha gli stessi primi problemi degli altri
    selettori, come vedi si taglia e soprattutto fa degli sfarfallii strani prima di arrivare"):
    - **never change size while it moves**: its filter is made for its size, so a size that moves makes a new filter at
      every frame, its maps pictures the browser has not drawn yet: it flickers. It takes its new size at once and only
      its place and scale move (translate, scale: they leave the filter as it is). A shape may turn (a blob knob), its
      outline at every frame and its bending in a few steps whose maps are kept; the kit writes a new filter only once
      its pictures are decoded;
    - **never be cut by what holds it**: a scroller (overflow) cuts it, grown on its way, and the focus ring; give it
      room (padding, the same negative margin), or do not scroll where nothing needs to (the segmented control's
      capsule, 2026-11-26, and the glass list's lens);
    - **never slide its bezel over words**: it stretches their lines into streaks, new ones at every frame. A lens over
      a few letters (a segmented control's word, a thumb) may; a lens over lines of text (a list) moves under them.
  - **No colour of its own**: it takes the colours behind it; **only the primary action is coloured glass** (the "+").
  - **Its edges, Apple's way** (lenzi, 2026-11-25: "Fai la stessa cosa anche per i bordi, guarda cosa dice apple e
    replica"): no stroke; corners concentric to what they hold (controls are capsules, a panel's radius is its
    content's plus the gap); a scroll edge effect under the bar instead of a fill.
  - **Concentric, each kind of corner its own formula** (lenzi, 2026-11-26: "i border-radius qui sono impostati male.
    Usa la formula giusta per ogni tipo arrotondazione differente"): a corner d px inside another has the outer radius
    less d × `--lenzi-concentric`: 1 for round corners, 1.84 for squircles (a superellipse is flatter: the gap stays d
    across the corner). Where the gaps across and down differ, the inner corner is an ellipse, one gap each axis (a
    preview card's preview: 12 / 8 px in a 20 px corner). The glass's bend and rim follow the corner the browser draws
    (round, elliptical, squircle).
  - **The page's title is in the page** (lenzi, 2026-11-25: "togli la barra sopra che non ha senso, metti un titolo
    normale un po' grande"; "il titolo è troppo vicino al lato"): with the bar of pages there is no top bar; the title
    is large and bold at the top of the page's column (`lenziGlassPage`), one per page (a page's own h1 wins).
- **Reduce transparency** (`LenziAppearance`, and the system's own `prefers-reduced-transparency`) makes
  every surface solid again.

## Motion

- **Windows never grow** (lenzi, 2026-10-02: a spring that looked like lag, "sembra che lagga"): full
  size from their first frame; their content fades in (250 ms), they fade out closing (150 ms).
- **Every window rises into place**: 24 px in 300 ms, Material 3's emphasized decelerate (lenzi,
  2026-10-02: "aggiungi animazione apertura"). Every other panel that appears over the page rises the
  same way, 8 px; the snackbar 24 px (lenzi: "La voglio su ogni pannello che appare in quel modo").
- **The blur is whole from the first frame** (lenzi, 2026-10-02: "metti il blur all'apertura di ogni
  pagina che sotto mostra il resto"): the glass never fades in, what it holds does.
- **A window waits for its content** (hidden, at most 400 ms) so it appears at its size: mark what it
  waits for with `lenzi-not-ready`.
- **None of it with reduced motion.**

## Borders and shape

- **Highlights or a border, never both** (lenzi, 2026-11-26, his general rule of style: "Come mia generale regola di
  stile si possono scegliere o gli highlight o un bordo su un elemento. Appuntala"): an element is outlined by one
  thing. A glass has its highlights (the light under it on its edge), so no border and no faint line all round; a
  surface with a border has no light on it.

- **Every border is 1 px** (`--lenzi-border`), Material's and ours (lenzi, 2026-11-25: "in generale dovrebbero essere
  dappertutto il 50% di quello che sono ora, tante outline sono troppo spesse"; before, 2 px, from 2026-10-02: "i
  bordi agli angoli non hanno lo stesso spessore dei lati", a 1 px border being fainter along a corner at 100%
  scale). A focused field, and a focus ring, 2 px (`--lenzi-border-focus`). A chosen swatch's ring 1 px too.
- **Every corner takes one shape** (`--lenzi-corner-shape`, round or squircle; lenzi, 2026-11-14: "a toggle
  for squircle/normal rounded squares ... a global variable and should act everywhere"): Material's and
  ours, from the global styles. Never set `corner-shape` in a piece, except to keep a circle a circle: next
  to a `border-radius: 50%` write `corner-shape: round`, or give the element the class `lenzi-round`.
- **Every surface that rises above the page has a border** in `outline-variant`: cards, panels,
  dialogs, page windows, the drawer, tables.
- **The top bar and the drawer float** 8 px from the screen's edges, rounded 16 px on every side
  (lenzi, 2026-10-02: "la barra in cima deve avere bordi arrotondati in entrambe le versioni"). **Scrolled
  past its height it closes from the right onto its menu button**, the edge covering the title (lenzi,
  2026-11-14: "the top bar should slide in from right to left and close on the icon"). A page's search bar stays in
  the page: it no longer rides into the closed bar (lenzi, 2026-11-25: "Da rimuovere l'animazione che abbiamo fatto
  per la barra di ricerca perchè non mi piace tanto"; `lenziShellSearch` is gone).
- **Menus, selects and autocomplete panels are rounded on every side** (12 px), a few px away from
  their field; **the chosen option is a pill** inside them (lenzi, 2026-10-02).

## App shell and navigation

- **A drawer on every screen**, opened from the menu button in the top bar, closed after a tap on a
  link (lenzi, 2026-10-02: "la barra di fianco si apra con un tasto come la versione android"). 240 px
  wide. `LenziAppShell` + `LenziNavList`.
- **The drawer holds links only, no data**: the app's name at the top, one link per page with its icon,
  the current one highlighted (also on its child routes), the rest at the bottom (settings, sign out).
- **Or a bar of pages at the bottom** (lenzi, 2026-11-25: "una barra orizzontale (magari da usare su mobile invece che
  su web, ma in realtà anche su web deve funzionare e può essere un'alternativa)"): `LenziGlassTabBar` in
  `lenziShellTabs`, `navigation="bar"` (at the bottom on a phone, **upright on the left on a computer**, in place of the
  drawer: lenzi, 2026-11-25, "mettimela anche su pc al posto di quella che abbiamo adesso ma in verticale a sinistra")
  or `"auto"` (the bar at the bottom on a phone, the drawer wider). Apple's tab bar: it
  floats over the page, its tabs are pages only (no actions), a word each, five at most, never hidden or disabled; the
  current one on a capsule that slides there as glass; the rest (Admin, Sign out) in a capsule of its own at the end.
  With the bar the top bar has no menu button and stays whole; the page and the "+" keep clear of it.
- **Controls of the kit's own, not Google's** (lenzi, 2026-11-25: "riadatta il kit per usare questi elementi al posto
  di quelli default di google"): a switch is `LenziGlassSwitch`, a slider `LenziGlassSlider`, choices side by side
  `LenziGlassSegmented` (32 px with its track, as every toggle), in the catalog and in a new page; Material's slide
  toggle, slider and button toggle group are not used for them any more. Apple (HIG, Toggles): a switch for a setting
  in a list row; elsewhere a button that toggles.
- **The top bar shows the current route's title** and sticks while the page scrolls under its glass.
- **The document scrolls, not the shell.**
- **Scroll bars are the kit's** (lenzi, 2026-11-26: "Anche la barra di scroll usa quella del kit"): thin, a faint thumb
  of the text's colour on nothing, dark like the rest (the window's too), from the global styles; never the browser's light one.
- **Unknown addresses** get the not-found page (`LenziNotFound`) with one way out.
- **The version** sits in the bottom right corner of every page, small and faint (lenzi, 2026-10-03).

## Actions and words

- **Whole words on buttons, never abbreviations** (lenzi, 2026-09-30: "avg lo uso io con te al massimo,
  ma in UI mai come nome di un tasto"): "last | average", not "avg". An app may name one exception and
  write it in its own design.
- **The language of the interface is the app's** (substance-tracker and vtiger-reader: English); code,
  names, comments always English.
- **The floating "+"** (`LenziAddButton`) is the page's one way of adding: bottom right, 64 px (a little
  larger than Material's 56, lenzi 2026-09-29). It says it was pressed; the page decides what opens.
- **Toggles are pills, 32 px high** (lenzi, 2026-09-30: 48 px was "ciccio in altezza"), each label with
  14 px at its sides. **Less tall never means less round.** Two or more choices side by side: a toggle
  group; one pill that switches what a figure shows: `LenziPillToggle`.
- **Search bars are elongated circles** like a browser's (lenzi, 2026-09-30: "come la barra di Chrome …
  non quadrato con i bordi smussati"), 48 px high, a magnifier and what they look for inside them; they
  search as you type (300 ms pause), a ✕ clears them, the text lives in the page's URL. **Only search
  bars** have this shape. `LenziSearchBar`.
- **A colour is changed from the colour itself** (lenzi, 2026-11-12: "se mostri un colore o che, fammi
  cliccare sul colore e mostrare un selector di colore"): wherever a colour the user may change is shown,
  it is a round swatch that opens the colour selector at a click, a glass panel like a menu's (the shade,
  the hue, the hex, the colours the app offers). `LenziColorPicker`; never the browser's own colour input.
  **A changed colour always has a way back** (lenzi, 2026-11-12: "Need a way to go back and put a snackbar
  asking sum like "U sure?""): a button in the selector, and a snackbar that asks to keep the new colour
  when the selector closes, with "Go back".
- **No tap highlight** (lenzi, 2026-10-10): Material's own state layers are the feedback.

## Cards

- **A card opens its page or its details on a tap.** It is not a button or a link when it holds
  something interactive (a toggle, a menu): their taps never reach the card.
- **Its actions are in a ⋮ menu at its top right** (`LenziCardMenu`): Edit, Delete, Details.
- **A card that previews what it opens is YouTube's video card** (`LenziPreviewCard`; lenzi, 2026-11-14: "usa
  questa di youtube come base, paddin ai lati leggermente meno"): the preview on top, rounded; under it the title,
  bold, its facts one a line, the ⋮ beside the title; a tinted surface behind it only while it is pointed at. **A
  preview that moves starts only then** ("fai partire solo la simulazione di quella on hover").
- **A media card has a very light shadow, a title over the page none** (lenzi, 2026-12-22, Spowk: "Togli l'ombra da Home e
  dai titoli e mettila, moltoooo leggera alle card"): `--lenzi-card-shadow`. **A card is never cut by what scrolls it**,
  lifted or not (the same day: "le card si tagliano a fine animazione perché escono dal border").
- **The same thing is the same colour everywhere**: its identity colour (below), shown as a dot next to
  its name.

## Dialogs and forms

- **One form component per entity**, used everywhere that entity is created or edited; it decides its
  mode (new or edit) from its input.
- **The back button closes a dialog** (it has its own history entry): open dialogs with `LenziDialogs`.
- **Every save button is disabled on tap** (no double submit); the dialog closes on the server's
  success; on a 400 it stays open with each error under its field, in the API's words; errors of no
  field above the buttons.
- **Destructive actions ask first** (`LenziConfirmDialog`), and their button is in the error colour.
- **A lighter window** (details): `panelClass: 'lenzi-dialog-raised'`.

## Lists and empty states

- **What a list says instead of its content** (`LenziStatusMessage`): "…" while it loads, a short
  sentence when there is nothing, and why it failed ("Could not load the substances: Not found (404)").
  A failure is never a blank page.
- **A list keeps what it shows while the next page loads** (`keptValue`): nothing shrinks or blinks.
- **More items**: "Show more", never a jump.

## Tables

- **Names fixed at the left, bold, with their identity dot; numbers at the right in columns.**
- **A table scrolls sideways inside its own box**, never the page (`LenziDataTable`).
- A tap on a header orders by it; a tap on a row opens it.

## Identity colours

- **An entity's colour is computed from its id**, never stored, and never a status colour
  (`identityColor`). All violet: a band from blue-violet to magenta (lenzi, 2026-10-02: "terrei tutto
  viola anche per le sostanze e i batch").
- **The algorithm is frozen**: changing it repaints every entity of every app.

## Charts

- **Only through `LenziChart`** (Apache ECharts, the modular import, SVG).
- **Bars with rounded ends**; in a stack only the outer pieces are rounded. **Soft lines** (2.5 px) that
  never dip under zero. **No axis lines or ticks**, a faint horizontal grid.
- **The period in progress** is striped, its label in the theme's violet, a line's last stretch dashed
  (lenzi, 2026-10-02: "Si tratteggio").
- **Each line in its identity colour**; chips above the chart hide lines by hand.
- **The chart's card** (`LenziWidgetCard`): almost black, 24 px corners, an icon in a round well, a large
  title, its own interval toggle (lenzi, 2026-10-01: "ogni card suo toggle").
- **Tooltips in dark glass**, like every tooltip.

## Phones

- **A phone is a window under 600 px wide** (`@media (max-width: 599px)`), in the styles and in code (`lenziPhone()`,
  `LENZI_PHONE_QUERY`; lenzi, 2026-11-20): one line, never a width of an app's own.
- **Comfortable at 390 px wide**, no horizontal scroll of the page anywhere.
- **On a phone a panel's header keeps only its title** (lenzi, 2026-10-03: "su mobile non mostrino le
  informazioni dei toggle"); the rest is inside it.
- **Edge to edge** (an Android app): what must stay readable keeps away from the system bars by the
  safe-area insets; the kit's shell already does.

## Backgrounds

- **Three kinds** (lenzi, 2026-11-13: "normal (color, photo, ecc) and the glowing ones (for now blob and
  flock)"): `LenziBackground` (a colour, a gradient, a photo; only CSS), `LenziBlobBackground` and
  `LenziFlockBackground` (WebGL2, no library). **One background per page**, behind it or behind one box.
- **Grainy gradients are one more** (lenzi, 2026-12-03: "implementa il grainy-blur nel kit come opzione (tieni il 9 come
  implementazione definitiva e come valori di default il miei valori) OKLCH come blending ma rendila un'opzione"):
  `LenziGrainyBackground`, radial gradients with a soft grain that never repeats and dots of the colours in lumps and
  dust; the grain stays still while the colours drift; the colours mix in OKLCH unless `mix` says otherwise.
- **The glowing objects take the accent**, each moved a little from it (lenzi: "some displacement variable
  ... the displacement shouldn't be too much by default"): the hue by ±12° by default (`spread` 0.2).
- **On a solid colour, dark or light** (lenzi: "a solid color (dark or light depending on the theme)"): on a
  dark one the glow is added light; on a light one a haze of colour. The kit stays dark only: the light base
  is ready for a light theme, not a light theme.
- **Every background has a blur** over the finished picture (lenzi: "so that you can also use the
  blobs/flocks for other artistic purposes").
- **Readable first**: a blob is a deep shade of the accent at the default brightness; text over a background
  keeps its contrast.
- **Surfaces over a background are lit only where the app asks** (`lenziLit`; lenzi: "like the youtube
  backlight feature where elements get slightly alominated by it"): glass that shows the background through
  it, with its light as a veil and along the border. Without it, cards stay solid. Reduce transparency makes
  them solid and unlit.
- **A page over a background has a glass pane behind its elements** (lenzi, 2026-11-17: "whenever we have a
  background like this, we need a glass panel behind like in overview and components"): lit glass with a panel's
  border, away from the screen's edges; on a phone the whole screen. Without a background, no pane. It is
  `<main lenziGlassPage>`; the kit knows by itself whether a background is behind the page (lenzi, 2026-11-19).
- **Over a background, every card and element of the page is lit; without one, solid** (lenzi, 2026-11-17:
  "wherever page we have a background cards or any elements over the background should turn into lit elements,
  also the menu on the right should also a lit element. not an emitter"): the page's own surfaces (cards, panels,
  a card's ⋮), `[lenziLit]="lit()"` with `lit = lenziOverBackground()`; what is inside them (code, an editor, a demo) stays as it is. Lit is
  not glowing: a lit element takes light, a glowing one (`lenziGlow`) sheds it.
- **Decoration**: hidden from screen readers, never in the way of a click; stopped out of view and with
  reduced motion; a still picture where there is no WebGL2.
- **Blobs are made of the page's materials** (lenzi, 2026-11-14: "Fai in modo che i blob possano anche essere
  di vetro o solidi e interagire allo stesso modo delle componenti che abbiamo fatto oggi"): a lamp glows and
  lights; glass blurs what is behind it and takes the light around it, as `lenziLit` (the same glass %, veil,
  rim); solid is the page's surface, lit on its edge on the side of the light, and casts a hard shadow on
  the glow, as `lenziSolid` (the same `--lenzi-shadow`). **Blobs melt only into blobs of their own material.**
- **A background of blobs and fleets is a scene** (lenzi, 2026-11-14: "una Scena ... é tipo la scena che usiamo
  nel background della home"): data (`LenziScene`: blobs, fleets, the pointer), drawn by `<lenzi-scene>`. An app
  keeps its scenes as data, and a phone gets a lighter scene of its own (`[phoneScene]`: the scene changes it
  with the window, the app writes no code for it; lenzi, 2026-11-20).
- **What stops what is on one layer** (lenzi, 2026-11-14: "they're obstacles only to objects that are on the
  same z-level"): the lamps, the solid things and the boids share one; glass is above it, and the boids fly
  under the glass.
- **Flocks keep to their own** (lenzi, 2026-11-14): boids flock only with boids, and fly round every blob;
  blob-boids (boids that are blobs of a material) flock only with their fleet, melt only into their own
  material, and fly round the rest. **Small boids are a little slower and follow from a little farther**, so
  the large ones, the leaders, fly ahead.

## Light

- **A glowing element is a lamp on the page's plane** (lenzi, 2026-11-14: "a lit surface and projects light
  directly onto the others component ... this elements must act on the same plain as the other elements
  unlike the backhgorund"): `lenziGlow` on any element (a button, a list, a card, a chip). It glows in its
  colour and lights the lit surfaces (`lenziLit`) near it, centred on itself (lenzi, 2026-11-14: "they're
  generally uncentered"): the light fades with the distance from its outline.
- **Any colour, and lights add up** (lenzi: "ovviamente la luce di tutti i colori").
- **Lamps are few**: they say that something is alive. **Only lit surfaces take light**; the rest stays solid.
- **Solid elements cast a faint hard shadow** (lenzi, 2026-11-14: "a faint hard shadow ... for if a solid
  component is interacting with light"): `lenziSolid`. Glass lets the light through. A shadow falls only on
  what lies under the element ("The one on the bottom shouldn't be able to cast to the one on top").
- **A blob background's blobs are lights** for the glass over them (lenzi, 2026-11-14), gently: the words on
  the glass stay readable. **And the light behind a lit surface lies on it too** (lenzi, 2026-11-17: "the buttons on
  top i think arent litElements or they aren't receiveing light properly": a card far from every blob was darker
  than the glass under it): all of it along its border, `--lenzi-lit-picture-veil` of it over its words.
- **The light lies over what an element holds**, never under its children only (lenzi, 2026-11-14: the
  selector "shouldn't ignore the light at all").
- **How much light lies on a surface, and how dark a shadow is, is global** (`--lenzi-glow-veil`,
  `--lenzi-glow-rim`, `--lenzi-shadow`); a lamp has its own colour, strength and reach.

## 3D

- **Only through `LenziThreeCanvas`**, in the theme's colours, on a lazy route.

## Code

- **Every Angular artifact is made with `ng generate`**, never written by hand (lenzi, 2026-09-29).
  Files no schematic makes (a data module, a config) are written by hand and said so in their first
  comment.
- **Standalone components, signals** (`input()`, `output()`, `model()`, `computed()`), the new control
  flow.
- **Gateways are the only code that calls `HttpClient`**; failures arrive as `ApiError`
  (`lenziErrorInterceptor`).
- **Every page is a lazy route.**
- **Code in English**: names, comments, messages.
