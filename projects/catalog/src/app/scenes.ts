// The catalog's scenes (LenziScene, @lenzi/ui-kit/backgrounds): the backgrounds of its pages, as data. The
// overview and the components page show the home's (lenzi, 2026-11-14: "put the same scene that there's on
// the overview in the background of the components"); a phone gets a lighter one. A plain data module (no
// schematic makes one).
import { LenziScene } from '@lenzi/ui-kit/backgrounds';

/**
 * The home's (lenzi, 2026-11-14): lamp and glass blobs, one large and two small of each; the boids, flying round
 * every blob and scared of the pointer; a fleet of glass blob-boids that take the light and one of lamp
 * blob-boids, each melting into its own material ("una flotta di boidi normali, una flotta di boidi blob vetro
 * ... per ogni flotta un blob grande, un/due blob piccoli dello stesso materiale"). The blobs can be thrown.
 * In the hero's deep violets, not the accent's pinkish lilac (lenzi, 2026-12-10, of the overview's Scenes tile: "Cambia
 * il colore ... più deep viola che sto rosino"): the large lamp the hero's large one, the rest a step lighter each.
 */
export const HOME_SCENE: LenziScene = {
  name: 'Home',
  blobs: [
    { material: 'lamp', size: 0.2, colour: '#5f00c0' },
    { material: 'glass', size: 0.2 },
    { material: 'lamp', size: 0.085, colour: '#7424e0' },
    { material: 'glass', size: 0.085 },
    { material: 'lamp', size: 0.065, colour: '#7424e0' },
    { material: 'glass', size: 0.065 },
  ],
  fleets: [
    { kind: 'boid', count: 380, colonies: 4, colour: '#8f5cf5' },
    { kind: 'blob-boid', material: 'glass', count: 42, colonies: 3 },
    { kind: 'blob-boid', material: 'lamp', count: 48, colonies: 3, colour: '#6a12d4' },
  ],
  follow: 'flee',
  throwable: true,
};

/** The home's on a phone ("on mobile ... put only the blobs and less around (50%)"): half the blobs, no fleets. */
export const HOME_PHONE_SCENE: LenziScene = {
  name: 'Home on a phone',
  blobs: [
    { material: 'lamp', size: 0.2, colour: '#5f00c0' },
    { material: 'glass', size: 0.2 },
    { material: 'lamp', size: 0.085, colour: '#7424e0' },
  ],
  fleets: [],
  throwable: true,
};

/**
 * The overview's background (lenzi, 2026-11-26: "Per le scene comunque, al posto di metterle come sfondo vorrei
 * applicarlo ad una delle schede della overview, magari nello sfondo mettiamo dei blob che stanno dietro alle finestre,
 * della pagina "statici" ma di diversi materiali, per fare questo imposta anche i blob a liquid nella pagina della
 * overview"; then "I blob devono stare dietro, ma almeno hoverare non completamente statici"): blobs that hover where
 * they are behind its tiles, each of its own material and shape: lamps, liquid glass, solids. No
 * fleets, nothing thrown: the home's scene moves inside the overview's Scenes tile instead. Their places are shares of
 * the window: the tiles bend what is under them, the gaps show the rest.
 */
export const OVERVIEW_SCENE: LenziScene = {
  name: 'Overview',
  // towards the middle of the window, each floating a little (lenzi, 2026-11-26: "falli un po' muovere verso il centro
  // sti blob, possono muoversi, no mouse grab, ma devono essere che si muovono un pochino"): 8% of the space round its
  // place; nothing thrown, nothing pulled by the pointer (a scene's blobs never are). Round shapes only, no corners
  // (lenzi, 2026-12-01: "i corner a caso rispondono male agli highlight dinamici, direi che possiamo rimuoverli quelli
  // dalla nostra pagina e tenerli come opzione però"): the rays, the hexagon and the pentagon stay shapes of the kit.
  blobs: [
    { material: 'lamp', size: 0.2, x: 0.32, y: 0.36, shape: 'circle', hover: 0.08 },
    { material: 'glass', size: 0.22, x: 0.6, y: 0.55, shape: 'squircle', hover: 0.08 },
    { material: 'solid', size: 0.13, x: 0.74, y: 0.3, shape: 'flower', hover: 0.08 },
    { material: 'lamp', size: 0.09, x: 0.68, y: 0.76, shape: 'cookie9', hover: 0.08 },
    { material: 'glass', size: 0.1, x: 0.44, y: 0.2, shape: 'clover4', hover: 0.08 },
    { material: 'solid', size: 0.08, x: 0.3, y: 0.7, shape: 'cookie6', hover: 0.08 },
    { material: 'lamp', size: 0.07, x: 0.5, y: 0.82, shape: 'circle', hover: 0.08 },
  ],
  fleets: [],
  throwable: false,
  glass: 'liquid',
};

/** The overview's on a phone: fewer of them, larger, the same three materials. */
export const OVERVIEW_PHONE_SCENE: LenziScene = {
  name: 'Overview on a phone',
  blobs: [
    { material: 'lamp', size: 0.26, x: 0.36, y: 0.3, shape: 'circle', hover: 0.08 },
    { material: 'glass', size: 0.3, x: 0.62, y: 0.55, shape: 'squircle', hover: 0.08 },
    { material: 'solid', size: 0.16, x: 0.36, y: 0.76, shape: 'flower', hover: 0.08 },
  ],
  fleets: [],
  throwable: false,
  glass: 'liquid',
};

/**
 * A few small fish, now and then, across the hero (lenzi, 2026-12-10: "una volta ogni tanto passano dei pesciolini da
 * sinistra verso destra (POCHI POCHI) Devono passare sopra al solido sotto il vetro", "falli azzurrini un po' eterei"):
 * a shoal of ten pale blue drops of light ("un flock di una decina di pesci che passa una volta ogni tanto"), slow and
 * close together, crossing left to right about every 25 s, out of sight in between. On level 1:
 * over the lamps (level 0), under the glass (level 2), stopped by neither.
 */
const HERO_FISH: LenziScene['fleets'][number] = {
  kind: 'boid',
  count: 10,
  size: 7,
  colour: '#b8ecff',
  maxSpeed: 70,
  minSpeed: 50,
  wander: 0.3,
  separation: 1.2,
  alignment: 1.2,
  cohesion: 1.2,
  pass: 25,
  layer: 1,
  follow: 'none',
};

/**
 * The overview's hero, after the bbros.eu home (lenzi, 2026-12-05: "Uno che ha 50/75% fermo non muovibile sulla
 * sinistra, uno di vetro con lo share al 10% che gli sta sopra e uno che si muove un po' di piú che puó essere inglobato
 * da quello sotto"; then "Fammi la prima proposta in versione dark ... Fammela nel kit"): three blobs only. A large lamp
 * on the left that never moves (about 60% of the window's height across); a glass one over it, a level above, tinted
 * 10%, hovering a little; a small lamp beside them that floats farther, into the large lamp and out of it again (lamps
 * melt into lamps on their level). The large one in the theme's deep violet (primary-container), so the headline over its
 * foot reads; the small one in the primary, its colour blending into the large one's where they join. No fleets, nothing
 * thrown. Then (lenzi, 2026-12-05: "Fai che quello viola un po' piu grande forma che cambia tra triangle e una forma di
 * cookie, quello di vetro di liquidglass e fallo rotare lentamente e fallo cambiare. Quello rosa, piú violaceo"): the
 * large one larger, changing between a triangle and a cookie; the glass liquid, turning slowly (half a turn a minute)
 * and changing among the kit's shapes; the small one a deeper violet. The large one a little under the navigation rail
 * ("il blob viola lo voglio che va sotto la barra di navigazione un poco").
 */
export const OVERVIEW_HERO_SCENE: LenziScene = {
  name: 'Overview hero',
  blobs: [
    { material: 'lamp', size: 0.34, x: 0.19, y: 0.46, shapes: ['triangle', 'cookie9'], fixed: true, colour: '#5f00c0' },
    { material: 'glass', size: 0.17, x: 0.36, y: 0.34, layer: 2, tint: 0.1, hover: 0.02, spin: 0.5 },
    { material: 'lamp', size: 0.065, x: 0.42, y: 0.26, shape: 'circle', hover: 0.1, weight: 0.6, colour: '#9d6bff' },
  ],
  fleets: [HERO_FISH],
  throwable: false,
  glass: 'liquid',
};

/** The hero on a phone: the same three, the large one at the top, across most of the width. */
export const OVERVIEW_HERO_PHONE_SCENE: LenziScene = {
  name: 'Overview hero on a phone',
  blobs: [
    { material: 'lamp', size: 0.38, x: 0.45, y: 0.26, shapes: ['triangle', 'cookie9'], fixed: true, colour: '#5f00c0' },
    { material: 'glass', size: 0.19, x: 0.62, y: 0.2, layer: 2, tint: 0.1, hover: 0.02, spin: 0.5 },
    { material: 'lamp', size: 0.08, x: 0.8, y: 0.38, shape: 'circle', hover: 0.1, weight: 0.6, colour: '#9d6bff' },
  ],
  fleets: [],
  throwable: false,
  glass: 'liquid',
};

/** Every scene of the catalog, as the Scenes page and the playground list them. */
export const SCENES: readonly LenziScene[] = [
  HOME_SCENE,
  HOME_PHONE_SCENE,
  OVERVIEW_SCENE,
  OVERVIEW_PHONE_SCENE,
  OVERVIEW_HERO_SCENE,
  OVERVIEW_HERO_PHONE_SCENE,
];

/**
 * The catalog's scenes by the name a page's background gives them (`{ code: 'home' }`, kept on the server): a name
 * here is a promise, renaming one leaves the pages that chose it with their own background again.
 */
export const CODE_SCENES: Readonly<Record<string, LenziScene>> = {
  home: HOME_SCENE,
  'home-phone': HOME_PHONE_SCENE,
  overview: OVERVIEW_SCENE,
  'overview-phone': OVERVIEW_PHONE_SCENE,
  'overview-hero': OVERVIEW_HERO_SCENE,
  'overview-hero-phone': OVERVIEW_HERO_PHONE_SCENE,
};
