// A flock: boids (Craig Reynolds, 1987). Every boid steers by three rules about the boids it sees
// around it (keep apart, head the same way, stay together), and here also towards a target, the
// pointer (lenzi, 2026-11-13: "The flocks need to be following the mouse (either approximately or like
// a precise target), need to behave like a normal flocking animation and every variable should be
// configurable"). Pure numbers, no drawing: the flock background draws it, the tests run it without
// a screen. Lengths in CSS px, speeds in px a second. A plain module (no schematic makes one).

import { seeded } from './color';

/**
 * How the flock takes the target (the pointer): not at all; around it, loosely; onto it, slowing to a stop;
 * or it is scared of it and flies away (lenzi, 2026-11-14: "make it so that the mouse is a scare away (not
 * obstacle) for the boids").
 */
export type BoidsFollow = 'none' | 'near' | 'target' | 'flee';

/** Something the boids are scared of: near it (inside `radius`, CSS px) they fly away from it, faster the nearer. */
/** A box the boids keep to (a zone of the page: `lenziGather`), CSS px of their space. */
export interface BoidsArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Its corners' radius, px: the boids settle within its rounded shape. */
  radius?: number;
}

/**
 * Out of the box they keep to, how many times its top speed a boid may fly to get back to it, at most (lenzi,
 * 2026-11-19: "spostarsi al prossimo scroll velocemente verso la nuova zona di testo"), and how far out, px, it
 * takes to reach that (nearer, it slows down to its own speed as it comes in).
 */
const HOME_RUSH = 6;
const HOME_RUSH_REACH = 240;
/** The places of a flock in its box: the plastic number's sequence (even in two dimensions), and how fast they drift. */
const HOME_SPREAD_X = 0.7548776662466927;
const HOME_SPREAD_Y = 0.5698402909980532;
/** How far from its place, px, a boid counts as on its way (`away` 1); at its place, 0. */
const HOME_JOIN_REACH = 90;
/** How much a flock kept to boxes holds together, times its cohesion. */
const HOME_COHESION = 0.2;
/** How much a flock kept to boxes heads the same way, times its alignment: not as one, so it spreads on the way. */
const HOME_ALIGNMENT = 0.3;
/** The points of a zone the boids are dealt round (its quarters), and how far inside a line's edge a place keeps, px. */
const HOME_TARGETS = 4;
/** How fast the boids settled in a zone are thrown out of it when they leave for another, px/s (a little more or less each). */
const HOME_BURST = 520;
/** How long a zone takes to empty when the boids leave it for another, s: the side towards the new one first. */
const HOME_LEAVE = 1.6;
/** On the way to a zone, how far aside from the way a boid aims at most, times how far it still has to go. */
const HOME_FAN = 0.35;
const HOME_INSET = 6;
const fraction = (value: number) => value - Math.floor(value);
/** How far a boid settled in a box stirs round its place, px. */
const HOME_STIR = 0.6;

/**
 * At most `count` points of an even honeycomb over a box (`width` × `height`), as shares of it (0 to 1), row by row:
 * the spacing as large as lets them all fit, so they fill it evenly, its edges too.
 */
export function honeycomb(width: number, height: number, count: number, radius = 0): [number, number][] {
  if (count <= 0) return [];
  // within the rounded box: a corner's points only inside its arc
  const r = Math.min(Math.max(0, radius), width / 2, height / 2);
  const inside = (x: number, y: number) => {
    const qx = Math.max(r - x, x - (width - r), 0);
    const qy = Math.max(r - y, y - (height - r), 0);
    return qx === 0 || qy === 0 || Math.hypot(qx, qy) <= r;
  };
  let spacing = Math.sqrt((width * height * 2) / (Math.sqrt(3) * count));
  for (let tries = 0; tries < 40; tries++) {
    const rowGap = spacing * (Math.sqrt(3) / 2);
    const rows = Math.max(1, Math.floor(height / rowGap) + 1);
    const points: [number, number][] = [];
    for (let row = 0; row < rows; row++) {
      const shift = row % 2 ? spacing / 2 : 0;
      const columns = Math.max(1, Math.floor((width - shift) / spacing) + 1);
      for (let column = 0; column < columns; column++) {
        const x = rows === 1 && columns === 1 ? width / 2 : shift + column * spacing;
        const y = rows === 1 ? height / 2 : row * rowGap;
        if (inside(x, y)) points.push([Math.min(1, x / width), Math.min(1, y / height)]);
      }
    }
    if (points.length <= count) {
      // centred: the room left over shared on both sides
      const right = Math.max(...points.map(([x]) => x));
      const bottom = Math.max(...points.map(([, y]) => y));
      return points.map(([x, y]) => [x + (1 - right) / 2, y + (1 - bottom) / 2]);
    }
    spacing *= 1.04;
  }
  return [[0.5, 0.5]];
}

export interface BoidsScare {
  x: number;
  y: number;
  radius: number;
}

export interface BoidsSettings {
  /** How many boids. */
  count: number;
  /**
   * Where the boids are born, px: around their leader, who is born on it (a scene's fleet starts where its leader
   * was put); none: anywhere in the space.
   */
  origin?: { x: number; y: number } | null;
  /** The fastest and the slowest a boid flies, px/s. A boid never stops, unless it has arrived on its target. */
  maxSpeed: number;
  minSpeed: number;
  /** How hard it can turn or push, px/s²: small is lazy and wide, large is nervous. */
  maxForce: number;
  /** How far it sees the others, px. */
  perception: number;
  /** How wide it sees, in degrees around its heading: 360 sees behind too. */
  viewAngle: number;
  /** Closer than this, px, it moves away. */
  separationDistance: number;
  /** The weight of each rule: keep apart, head the same way, stay together. */
  separation: number;
  alignment: number;
  cohesion: number;
  follow: BoidsFollow;
  /** The weight of the target. */
  followWeight: number;
  /**
   * "near": inside this distance from the target, px, the pull fades (they mill around it). "target": inside
   * it they slow down to stop on it. "flee": inside it they fly away from it.
   */
  followRadius: number;
  /** How much each boid turns by itself, at random: 0 none. */
  wander: number;
  /** At the edges: come back in from the other side, or turn away before them. */
  edges: 'wrap' | 'avoid';
  /** "avoid": how far from an edge, px, it starts turning. */
  edgeMargin: number;
  /**
   * How many flocks of their own (lenzi, 2026-11-14: "aumenta le colonie"): a boid heads the same way as,
   * and stays with, only the boids of its colony; it keeps apart from every boid. 1: one flock.
   */
  colonies?: number;
  /**
   * How much a boid follows its colony's leader (lenzi, 2026-11-14: "il 'leader' dovrebbe essere piú
   * grande"): the first boid of each colony is its leader; 0, it leads nobody.
   */
  leaderPull?: number;
  /**
   * How much the boids differ in size, 0 (all alike) to 1 (half to one and a half times) (lenzi, 2026-11-14:
   * "i boid dovrebbero essere tutti leggermente di dimensioni diverse"), and how many times larger a colony's
   * leader is.
   */
  sizeVariety?: number;
  leaderSize?: number;
  /**
   * How a boid's size changes how it flies (lenzi, 2026-11-14: "i boidi piú piccoli siano leggermente piú
   * lenti degli adulti, ma che abbiano un range di seguita un po' piú lungo ... che naturalmente i piú grandi
   * stanno in testa"): `sizeSpeed` how much slower a smaller one is (0: all as fast; 1: speed as size);
   * `sizeReach` how much farther a smaller one sees its flock (0: all alike; 1: a fifth smaller, a fifth farther).
   */
  sizeSpeed?: number;
  sizeReach?: number;
  /**
   * Now and then, a crossing (lenzi, 2026-12-10: "una volta ogni tanto passano dei pesciolini da sinistra verso destra
   * (POCHI POCHI)"): the flock waits out of sight past the left edge, then about every `pass` seconds (a little more
   * or less each time) comes in at a height of its own, swims across, and is gone past the right one, to wait again.
   * Across, nothing turns it back at the sides; up and down, the edges as said. 0 or none: it stays on the screen.
   */
  pass?: number;
}

export const DEFAULT_BOIDS: BoidsSettings = {
  count: 240,
  maxSpeed: 150,
  minSpeed: 60,
  maxForce: 220,
  perception: 70,
  viewAngle: 270,
  separationDistance: 26,
  separation: 1.6,
  alignment: 1,
  cohesion: 0.9,
  follow: 'near',
  followWeight: 0.9,
  followRadius: 140,
  wander: 0.25,
  edges: 'wrap',
  edgeMargin: 80,
  colonies: 1,
  leaderPull: 0,
  sizeVariety: 0,
  leaderSize: 1,
  sizeSpeed: 0,
  sizeReach: 0,
};

/**
 * What the flock backgrounds give their boids: a little different each, the leaders nearly twice as large
 * and a little followed, the small ones a little slower and following from a little farther.
 */
export const DEFAULT_BOID_SIZES = { sizeVariety: 0.4, leaderSize: 1.9, leaderPull: 0.4, sizeSpeed: 0.35, sizeReach: 1 } as const;

/** The fastest a large boid (a leader) flies, times its flock's fastest: ahead, not away. */
const MOST_SPEED = 1.15;

/** The most boids a flock holds: beyond this a CPU flock is not smooth. */
export const MAX_BOIDS = 4000;

/**
 * How fast what a current carries a boid slows, per second: its push builds it up, so in a steady current a boid is
 * carried at half the push (px/s², as px/s) on top of its own flight, past its own top speed.
 */
const CARRY_DRAG = 2;

/**
 * A round obstacle, CSS px (lenzi, 2026-11-14: "a background that is the combination of flocks and blobs
 * the latter being a obstacle for the flocks").
 */
export interface BoidsObstacle {
  x: number;
  y: number;
  radius: number;
}

/**
 * What the boids fly around, as a field: how far a point is from the nearest obstacle's edge, CSS px,
 * below 0 inside one. Any shape: the blobs' own, melted where they meet. Near it they turn away and slide
 * along it; one that gets inside (the obstacle moved onto it) is pushed out past its edge.
 */
export type BoidsField = (x: number, y: number) => number;

/**
 * Round obstacles as a field. Exactly the nearest edge, without measuring every obstacle (2026-11-27, a profile of the
 * overview on an Intel UHD: every boid measured every blob-boid's two circles, 119 ms a second): an obstacle is far at
 * least as its farther axis less its radius, so one whose bound is no nearer than the nearest found cannot be nearer,
 * and is not measured.
 *
 * They are kept sorted left to right, in typed arrays, and a point looks from its own x outwards, both ways, and stops
 * where the next one is too far across already, the largest radius taken off (2026-12-12, a profile of 1,880 boids
 * round 360 drops: the field cost as much as the flocking itself; this way about eight times less). The same nearest
 * edge, to a billionth of a px (√ instead of hypot).
 */
export function roundField(obstacles: readonly BoidsObstacle[]): BoidsField | null {
  if (obstacles.length === 0) return null;
  const order = obstacles.map((_, index) => index).sort((a, b) => obstacles[a]!.x - obstacles[b]!.x);
  const xs = Float64Array.from(order, (index) => obstacles[index]!.x);
  const ys = Float64Array.from(order, (index) => obstacles[index]!.y);
  const radii = Float64Array.from(order, (index) => obstacles[index]!.radius);
  let largest = 0;
  for (const radius of radii) largest = Math.max(largest, radius);
  const count = xs.length;
  return (x, y) => {
    // the first one not left of the point
    let low = 0;
    let high = count;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (xs[middle]! < x) low = middle + 1;
      else high = middle;
    }
    let least = Infinity;
    for (let i = low; i < count; i++) {
      const dx = xs[i]! - x;
      // this one and every one after it lie farther across than the nearest found
      if (dx - largest >= least) break;
      const r = radii[i]!;
      const dy = ys[i]! > y ? ys[i]! - y : y - ys[i]!;
      if (dx - r >= least || dy - r >= least) continue;
      const d = Math.sqrt(dx * dx + dy * dy) - r;
      if (d < least) least = d;
    }
    for (let i = low - 1; i >= 0; i--) {
      const dx = x - xs[i]!;
      if (dx - largest >= least) break;
      const r = radii[i]!;
      const dy = ys[i]! > y ? ys[i]! - y : y - ys[i]!;
      if (dx - r >= least || dy - r >= least) continue;
      const d = Math.sqrt(dx * dx + dy * dy) - r;
      if (d < least) least = d;
    }
    return least;
  };
}

export class Boids {
  x = new Float32Array(0);
  y = new Float32Array(0);
  vx = new Float32Array(0);
  vy = new Float32Array(0);
  /** What a current carries each boid at, px/s, on top of its own flight (`vx`, `vy`, its heading): 0 with none. */
  carriedX = new Float32Array(0);
  carriedY = new Float32Array(0);
  /** Each boid's own number, 0..1, drawn once: what makes it a little different (its size). */
  own = new Float32Array(0);
  /** Each boid's size, times the flock's: its own number spread by `sizeVariety`; a leader `leaderSize`. */
  scales = new Float32Array(0);
  private scaleKey = '';

  private settings: BoidsSettings;
  private width: number;
  private height: number;
  private target: { x: number; y: number } | null = null;
  private flow: ((x: number, y: number) => readonly [number, number]) | null = null;
  private field: BoidsField | null = null;
  private scares: readonly BoidsScare[] = [];
  private scareWeight = 3;
  private avoid = 2;
  /** How far outside an obstacle's edge a boid stays: its own length, so none of it is drawn over the obstacle. */
  private pad = 0;
  private readonly random: () => number;
  // the space in cells as wide as a boid sees: only the boids of the cells around are looked at
  private cellOf = new Int32Array(0);
  private cellStart = new Int32Array(0);
  /** Where the next boid of each cell goes, kept from step to step (one less array a step). */
  private cellFill = new Int32Array(0);
  private sorted = new Int32Array(0);
  private ax = new Float32Array(0);
  private ay = new Float32Array(0);
  /** On its target: it may stop. */
  private arrived = new Uint8Array(0);
  /** How many times its top speed a boid may fly now: more than 1 while it hurries back to its box. */
  private rush = new Float32Array(0);
  /**
   * How far each boid still is from its place in the boxes it keeps to, 0 (there) to 1 (on its way, HOME_JOIN_REACH or
   * farther), eased: what a drawing reads to melt the drops only near their places (lenzi, 2026-11-19: "dovrebbero unirsi
   * solo quando sono più vicini"). 0 with no boxes.
   */
  away = new Float32Array(0);
  /** The boxes the boids keep to, and where each starts and ends in their total area (shares, 0..1). */
  private homes: readonly BoidsArea[] = [];
  private homeShares: number[] = [];
  /** The box round all of them. */
  private homeBounds: BoidsArea | null = null;
  /** Each boid's box and its place in it (shares of the box inside its inset), for the boxes of `homeKey`. */
  private homeBox = new Uint16Array(0);
  private homeU = new Float32Array(0);
  private homeV = new Float32Array(0);
  private homeKey = '';
  /** The zone being left, slowly: its boxes, each boid's place in them, its middle; and when each boid goes (NaN: not waiting). */
  private leaving: { homes: readonly BoidsArea[]; box: Uint16Array; u: Float32Array; v: Float32Array; cx: number; cy: number } | null = null;
  private leaveAt = new Float32Array(0);
  /** Seconds kept to a box: its places drift along it with them. */
  private homeTime = 0;
  private homeWeight = 2;
  /** Crossing (`pass`): whether the flock is on its way across, and how long it still waits when it is not, s. */
  private passing = false;
  private passWait = 0;
  /** Crossing: how long it has been on its way, s, and where its way's slow sway starts (a share of a turn). */
  private passTime = 0;
  private passPhase = 0;

  constructor(settings: Partial<BoidsSettings>, width: number, height: number, seed = 1) {
    this.settings = { ...DEFAULT_BOIDS, ...settings };
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.random = seeded(seed);
    this.populate(this.settings.count);
    // crossing: the first one sooner than the rest, so it is seen
    if (this.crossing) {
      this.passWait = this.settings.pass! * (0.15 + 0.2 * this.random());
      this.park();
    }
  }

  /** Whether it crosses now and then (`pass`), instead of staying on the screen. */
  private get crossing(): boolean {
    return (this.settings.pass ?? 0) > 0;
  }

  /** Waiting: every boid out of sight past the left edge, still. */
  private park(): void {
    for (let i = 0; i < this.count; i++) {
      this.x[i] = -1000;
      this.vx[i] = 0;
      this.vy[i] = 0;
      this.carriedX[i] = 0;
      this.carriedY[i] = 0;
    }
  }

  /** A crossing begins: the boids just past the left edge, close together at a height of their own, heading right. */
  private setOff(): void {
    const s = this.settings;
    const height = this.height;
    const middle = height * (0.2 + 0.6 * this.random());
    const speed = (s.minSpeed + s.maxSpeed) / 2;
    const crowd = Math.max(24, Math.sqrt(this.count) * 18);
    for (let i = 0; i < this.count; i++) {
      this.x[i] = -20 - (i === 0 ? 0 : this.random() * crowd * 2);
      this.y[i] = Math.min(height, Math.max(0, middle + (this.random() - 0.5) * crowd));
      const tilt = (this.random() - 0.5) * 0.4;
      this.vx[i] = Math.cos(tilt) * speed;
      this.vy[i] = Math.sin(tilt) * speed;
    }
    this.passing = true;
    this.passTime = 0;
    this.passPhase = this.random();
  }

  get count(): number {
    return this.x.length;
  }

  /** How many leaders: one a colony (the first boid of each). */
  get leaders(): number {
    return Math.min(this.count, Math.max(1, Math.floor(this.settings.colonies ?? 1)));
  }

  /** Whether a boid leads its colony. */
  isLeader(index: number): boolean {
    return index < this.leaders;
  }

  /** New settings: the boids there stay where they are; more or fewer when the count changes. */
  configure(settings: Partial<BoidsSettings>): void {
    this.settings = { ...this.settings, ...settings };
    if (this.settings.count !== this.count) this.populate(this.settings.count);
    this.sizeUp();
  }

  /** The sizes again, when what makes them changed (the count, the variety, the leaders). */
  private sizeUp(): void {
    const s = this.settings;
    const key = `${this.count}|${s.sizeVariety ?? 0}|${s.leaderSize ?? 1}|${this.leaders}`;
    if (key === this.scaleKey) return;
    this.scaleKey = key;
    const variety = Math.min(1, Math.max(0, s.sizeVariety ?? 0)) * 0.5;
    const leader = Math.max(0.1, s.leaderSize ?? 1);
    this.scales = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) this.scales[i] = this.isLeader(i) ? leader : 1 + variety * (this.own[i]! * 2 - 1);
  }

  /** The space changed size: the boids keep their place in it, in proportion. */
  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    for (let i = 0; i < this.count; i++) {
      this.x[i] = (this.x[i]! / this.width) * w;
      this.y[i] = (this.y[i]! / this.height) * h;
    }
    this.width = w;
    this.height = h;
  }

  /** Where the flock goes (the pointer), or nowhere. */
  setTarget(target: { x: number; y: number } | null): void {
    this.target = target;
  }

  /**
   * A push at every place, px/s² (currents: lenzi, 2026-11-14, "una corrente ... che instrada i boidi"), or none. It
   * turns the boids its way, and carries them along, like water, past their own top speed (2026-11-17: "a stronger
   * push"): in a steady push p a boid is carried at p / 2 px/s more; out of it, that slows down within a second or so.
   */
  setFlow(flow: ((x: number, y: number) => readonly [number, number]) | null): void {
    this.flow = flow;
  }

  /**
   * The boxes the boids keep to now (they may move: the lines of a block of text), or none, and how hard they keep to
   * them (lenzi, 2026-11-19: "i boidi devono rimanere sulla zona di testo e spostarsi al prossimo scroll velocemente
   * verso la nuova zona di testo e andare sotto tutta a quella zona di testo"; "usa più zone nell'area di testo
   * altrimenti i boidi si mettono solo su una parte della scritta"; "usa 4 punti di target così che si spalmano meglio";
   * "quando si muovono tra una zona e l'altra che si dividano un po' di più e tornino lì che si uniscono"). The boids
   * are shared among the boxes by their area and dealt round the zone's quarters; each keeps to its own place in its
   * quarter of its box, the places spread evenly and drifting slowly along it and back. Out of its box a boid hurries
   * back, up to HOME_RUSH times its top speed: far off to its quarter's point, fanned out from the others (HOME_FAN)
   * and holding to none of them, then into its place, where the flock comes together again. While they keep to boxes
   * they hardly hold together and follow no leader, so they spread over all of them.
   */
  setHome(areas: BoidsArea | readonly BoidsArea[] | null, weight = 2): void {
    const before = this.homeBounds;
    const was = { homes: this.homes, box: this.homeBox, u: this.homeU, v: this.homeV };
    const all = areas === null ? [] : 'left' in areas ? [areas] : areas;
    this.homes = all.filter((area) => area.right > area.left && area.bottom > area.top);
    const sizes = this.homes.map((area) => (area.right - area.left) * (area.bottom - area.top));
    const total = sizes.reduce((sum, size) => sum + size, 0);
    let start = 0;
    this.homeShares = sizes.map((size) => (start += size / total));
    this.homeBounds = this.homes.length
      ? {
          left: Math.min(...this.homes.map((area) => area.left)),
          top: Math.min(...this.homes.map((area) => area.top)),
          right: Math.max(...this.homes.map((area) => area.right)),
          bottom: Math.max(...this.homes.map((area) => area.bottom)),
        }
      : null;
    this.homeWeight = Math.max(0, weight);
    this.placeInHomes();
    if (before && this.homeBounds && this.homeWeight > 0) this.leave(was, before, this.homeBounds);
  }

  /**
   * Each boid's place in the boxes: the boids shared among the boxes by their area (the plastic number's sequence),
   * then each box's boids on an even honeycomb over it, as many points as boids (lenzi, 2026-11-19: "il blob con una
   * forma più decente"). Made again only when the boxes' sizes or the count change.
   */
  private placeInHomes(): void {
    const n = this.count;
    const key = `${n}|${this.homes.map((area) => `${Math.round(area.right - area.left)}x${Math.round(area.bottom - area.top)}r${Math.round(area.radius ?? 0)}`).join(',')}`;
    if (key === this.homeKey || this.homes.length === 0) return;
    this.homeKey = key;
    this.homeBox = new Uint16Array(n);
    this.homeU = new Float32Array(n);
    this.homeV = new Float32Array(n);
    const members: number[][] = this.homes.map(() => []);
    for (let i = 0; i < n; i++) {
      const share = fraction(0.5 + HOME_SPREAD_Y * i);
      let box = 0;
      while (box < this.homeShares.length - 1 && share >= this.homeShares[box]!) box++;
      this.homeBox[i] = box;
      members[box]!.push(i);
    }
    members.forEach((boids, box) => {
      const home = this.homes[box]!;
      const inset = Math.min(HOME_INSET, (home.right - home.left) / 4, (home.bottom - home.top) / 4);
      const points = honeycomb(Math.max(1, home.right - home.left - inset * 2), Math.max(1, home.bottom - home.top - inset * 2), boids.length, Math.max(0, (home.radius ?? 0) - inset));
      boids.forEach((i, k) => {
        const point = points[k % Math.max(1, points.length)] ?? [0.5, 0.5];
        this.homeU[i] = point[0];
        this.homeV[i] = point[1];
      });
    });
  }

  /**
   * Off to another zone (lenzi, 2026-11-19: "quando ripartono il blob circa esplode e ripartono verso la prossima";
   * "non deve sparire tutto in una volta andrebbe fatto scomparire pian piano"): the boids settled in the zone they
   * leave stay in their places a while, the side towards the new zone first to go, the far side last (HOME_LEAVE in
   * all, a little more or less each); each, as it goes, is thrown out from the old zone's middle and flies on.
   */
  private leave(was: { homes: readonly BoidsArea[]; box: Uint16Array; u: Float32Array; v: Float32Array }, from: BoidsArea, to: BoidsArea): void {
    const cx = (from.left + from.right) / 2;
    const cy = (from.top + from.bottom) / 2;
    const size = Math.max(from.right - from.left, from.bottom - from.top);
    const dx = (to.left + to.right) / 2 - cx;
    const dy = (to.top + to.bottom) / 2 - cy;
    const far = Math.hypot(dx, dy);
    if (far < size / 2) return;
    this.leaving = { ...was, cx, cy };
    if (this.leaveAt.length !== this.count) this.leaveAt = new Float32Array(this.count).fill(Number.NaN);
    for (let i = 0; i < this.count; i++) {
      if (this.away[i]! > 0.5) {
        this.leaveAt[i] = Number.NaN;
        continue;
      }
      // how far towards the new zone it is in the old one: -1 the far side, 1 the near side (the zone's half-extent that way)
      const reach = (Math.abs(dx / far) * (from.right - from.left) + Math.abs(dy / far) * (from.bottom - from.top)) / 2;
      const toward = ((this.x[i]! - cx) * dx + (this.y[i]! - cy) * dy) / far / Math.max(1, reach);
      const order = (1 - Math.max(-1, Math.min(1, toward))) / 2;
      this.leaveAt[i] = this.homeTime + HOME_LEAVE * order * (0.8 + 0.4 * this.own[i]!);
    }
  }

  /** A boid's turn to leave the zone it waited in: thrown out from its middle, on its way. */
  private depart(i: number): void {
    const leaving = this.leaving;
    this.leaveAt[i] = Number.NaN;
    if (!leaving) return;
    const dx = this.x[i]! - leaving.cx;
    const dy = this.y[i]! - leaving.cy;
    const length = Math.hypot(dx, dy) || 1;
    const push = HOME_BURST * (0.6 + 0.8 * this.own[i]!);
    this.carriedX[i] = this.carriedX[i]! + (dx / length) * push;
    this.carriedY[i] = this.carriedY[i]! + (dy / length) * push;
    this.away[i] = 1;
  }

  /** The space is this large now; the boids keep their places (a page that grew: they stay where they were on it). */
  setSize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
  }

  /** They keep to boxes now (`setHome`). */
  get homed(): boolean {
    return this.homes.length > 0 && this.homeWeight > 0;
  }

  /** What the boids are scared of now (they may move), and how much (0: not at all). */
  setScares(scares: readonly BoidsScare[], weight = 3): void {
    this.scares = scares;
    this.scareWeight = Math.max(0, weight);
  }

  /** Round obstacles the boids fly around now (they may move), and how hard they turn away (0: they fly through). */
  setObstacles(obstacles: readonly BoidsObstacle[], weight = 2, pad = 0): void {
    this.setField(roundField(obstacles), weight, pad);
  }

  /**
   * What the boids fly around now, as a field (any shape); how hard they turn away from it (0: they fly
   * through); how far outside its edge they stay, px.
   */
  setField(field: BoidsField | null, weight = 2, pad = 0): void {
    this.field = field;
    this.avoid = Math.max(0, weight);
    this.pad = Math.max(0, pad);
  }

  /** The boid nearest a point (CSS px of the space), or null when there is none. */
  nearest(x: number, y: number): { x: number; y: number } | null {
    let best = -1;
    let least = Infinity;
    for (let i = 0; i < this.count; i++) {
      const d = (this.x[i]! - x) ** 2 + (this.y[i]! - y) ** 2;
      if (d < least) {
        least = d;
        best = i;
      }
    }
    return best < 0 ? null : { x: this.x[best]!, y: this.y[best]! };
  }

  private populate(wanted: number): void {
    const count = Math.max(0, Math.min(MAX_BOIDS, Math.floor(wanted)));
    const kept = Math.min(count, this.count);
    const grow = (old: Float32Array) => {
      const next = new Float32Array(count);
      next.set(old.subarray(0, kept));
      return next;
    };
    this.x = grow(this.x);
    this.y = grow(this.y);
    this.vx = grow(this.vx);
    this.vy = grow(this.vy);
    this.carriedX = grow(this.carriedX);
    this.carriedY = grow(this.carriedY);
    this.own = grow(this.own);
    const speed = (this.settings.minSpeed + this.settings.maxSpeed) / 2;
    const origin = this.settings.origin;
    // born around their origin, in a round crowd as large as their number needs; the first (a leader) on it
    const crowd = Math.max(16, Math.sqrt(count) * 9);
    for (let i = kept; i < count; i++) {
      const heading = this.random() * Math.PI * 2;
      if (origin) {
        const away = i === 0 ? 0 : Math.sqrt(this.random()) * crowd;
        const towards = this.random() * Math.PI * 2;
        this.x[i] = origin.x + Math.cos(towards) * away;
        this.y[i] = origin.y + Math.sin(towards) * away;
      } else {
        // the numbers drawn as before origins: a flock without one is the same flock
        this.x[i] = this.random() * this.width;
        this.y[i] = this.random() * this.height;
      }
      this.vx[i] = Math.cos(heading) * speed;
      this.vy[i] = Math.sin(heading) * speed;
      this.own[i] = this.random();
    }
    this.cellOf = new Int32Array(count);
    this.sorted = new Int32Array(count);
    this.ax = new Float32Array(count);
    this.ay = new Float32Array(count);
    this.arrived = new Uint8Array(count);
    this.rush = new Float32Array(count).fill(1);
    this.away = new Float32Array(count);
    this.scaleKey = '';
    this.sizeUp();
  }

  /** One step of `dt` seconds: every boid looks around, steers, moves. */
  step(dt: number): void {
    const s = this.settings;
    const n = this.count;
    if (n === 0 || dt <= 0) return;
    // crossing now and then: waiting, nothing to move; its time come, on its way
    const crossing = this.crossing;
    if (crossing && !this.passing) {
      this.passWait -= dt;
      // out of sight while it waits (whatever put it in view meanwhile: a background places a new flock in its view)
      if (this.passWait > 0) {
        this.park();
        return;
      }
      this.setOff();
    }
    // crossing: the way the shoal heads, the same for all of it, swaying slowly up and down around the right
    // (lenzi, 2026-12-10: "si muovono solo dritti, devono flockare un po' di più"): it curves together, and its own
    // rules (apart, alike, together) show inside it
    let wayX = 1;
    let wayY = 0;
    if (crossing) {
      this.passTime += dt;
      const sway = 0.75 * Math.sin(2 * Math.PI * (this.passPhase + this.passTime / 7)) + 0.25 * Math.sin(2 * Math.PI * (this.passTime / 2.9));
      wayX = Math.cos(sway);
      wayY = Math.sin(sway);
    }
    const { x, y, vx, vy, carriedX, carriedY, ax, ay, width, height } = this;
    const wrap = s.edges === 'wrap';
    const scales = this.scales;
    const keeping = this.homes.length > 0 && this.homeWeight > 0;
    if (keeping) this.homeTime += dt;
    // a boid's size sets how fast it flies and how far it sees its flock: the small ones a little slower,
    // following from a little farther, so the large ones (the leaders) end up ahead
    const sizeSpeed = Math.max(0, s.sizeSpeed ?? 0);
    const sizeReach = Math.max(0, s.sizeReach ?? 0);
    const speedOf = (i: number) => Math.min(MOST_SPEED, Math.max(0.5, 1 + sizeSpeed * (scales[i]! - 1)));
    const reachOf = (i: number) => 1 + sizeReach * Math.max(0, 1 - scales[i]!);
    let farthest = 1;
    for (let i = 0; i < n; i++) farthest = Math.max(farthest, reachOf(i));
    // the cells are as wide as the farthest sight
    const see = Math.max(1, s.perception) * farthest;
    const apart = Math.max(0, s.separationDistance);
    const cosHalfView = s.viewAngle >= 360 ? -2 : Math.cos((Math.max(0, s.viewAngle) * Math.PI) / 360);
    const colonies = Math.max(1, Math.floor(s.colonies ?? 1));
    const field = this.avoid > 0 ? this.field : null;
    /**
     * Which way is out of the obstacles at a point: the field's slope, of length 1. `here`: the field at the point,
     * already known (two more readings then, not four: a profile, 2026-11-25, "troppo pesante sul mio pc").
     */
    const outward = (fx: number, fy: number, here?: number): [number, number] => {
      const centre = here ?? field!(fx, fy);
      const gx = field!(fx + 1, fy) - centre;
      const gy = field!(fx, fy + 1) - centre;
      const length = Math.hypot(gx, gy);
      return length > 1e-6 ? [gx / length, gy / length] : [1, 0];
    };

    // 1. the boids by cell: half as wide as the farthest sight, the 5 by 5 round a boid's own looked at (a third less
    // ground than 3 by 3 cells as wide as the sight, for the same boids seen; 2026-12-12, a profile of a dense flock)
    const columns = Math.max(1, Math.floor(width / (see / 2)));
    const rows = Math.max(1, Math.floor(height / (see / 2)));
    const cellW = width / columns;
    const cellH = height / rows;
    if (this.cellStart.length !== columns * rows + 1) this.cellStart = new Int32Array(columns * rows + 1);
    const { cellOf, cellStart, sorted } = this;
    cellStart.fill(0);
    for (let i = 0; i < n; i++) {
      const cx = Math.min(columns - 1, Math.max(0, Math.floor(x[i]! / cellW)));
      const cy = Math.min(rows - 1, Math.max(0, Math.floor(y[i]! / cellH)));
      cellOf[i] = cy * columns + cx;
      cellStart[cellOf[i]! + 1]!++;
    }
    for (let c = 0; c < columns * rows; c++) cellStart[c + 1]! += cellStart[c]!;
    if (this.cellFill.length < columns * rows) this.cellFill = new Int32Array(columns * rows);
    const fill = this.cellFill;
    fill.set(cellStart.subarray(0, columns * rows));
    for (let i = 0; i < n; i++) sorted[fill[cellOf[i]!]!++] = i;

    // 2. what every boid wants
    for (let i = 0; i < n; i++) {
      const px = x[i]!;
      const py = y[i]!;
      const hx = vx[i]!;
      const hy = vy[i]!;
      const speed = Math.hypot(hx, hy) || 1;
      const own = Math.max(1, s.perception) * reachOf(i);
      const see2 = own * own;
      const top = Math.max(1, s.maxSpeed) * speedOf(i);
      let awayX = 0;
      let awayY = 0;
      let headX = 0;
      let headY = 0;
      let centreX = 0;
      let centreY = 0;
      let seen = 0;
      const cx = cellOf[i]! % columns;
      const cy = (cellOf[i]! - cx) / columns;
      for (let oy = -2; oy <= 2; oy++) {
        let ny = cy + oy;
        if (ny < 0 || ny >= rows) {
          if (!wrap || rows < 5) continue;
          ny = (ny + rows) % rows;
        }
        for (let ox = -2; ox <= 2; ox++) {
          let nx = cx + ox;
          if (nx < 0 || nx >= columns) {
            if (!wrap || columns < 5) continue;
            nx = (nx + columns) % columns;
          }
          const cell = ny * columns + nx;
          for (let k = cellStart[cell]!; k < cellStart[cell + 1]!; k++) {
            const j = sorted[k]!;
            if (j === i) continue;
            let dx = x[j]! - px;
            let dy = y[j]! - py;
            if (wrap) {
              // the nearest way round
              if (dx > width / 2) dx -= width;
              else if (dx < -width / 2) dx += width;
              if (dy > height / 2) dy -= height;
              else if (dy < -height / 2) dy += height;
            }
            const d2 = dx * dx + dy * dy;
            if (d2 > see2 || d2 === 0) continue;
            const d = Math.sqrt(d2);
            if ((hx * dx + hy * dy) / (speed * d) < cosHalfView) continue;
            // another colony: it only keeps apart from it
            if (colonies <= 1 || i % colonies === j % colonies) {
              seen++;
              headX += vx[j]!;
              headY += vy[j]!;
              centreX += dx;
              centreY += dy;
            }
            if (d < apart) {
              const push = 1 - d / apart;
              awayX -= (dx / d) * push;
              awayY -= (dy / d) * push;
            }
          }
        }
      }

      let fx = 0;
      let fy = 0;
      /** The push that turns the boid towards a direction, at a speed, no harder than it can. */
      const steer = (towardX: number, towardY: number, weight: number, atSpeed = top, force = s.maxForce) => {
        const length = Math.hypot(towardX, towardY);
        if (length < 1e-6 || weight === 0) return;
        let sx = (towardX / length) * atSpeed - hx;
        let sy = (towardY / length) * atSpeed - hy;
        const size = Math.hypot(sx, sy);
        if (size > force) {
          sx = (sx / size) * force;
          sy = (sy / size) * force;
        }
        fx += sx * weight;
        fy += sy * weight;
      };
      if (seen > 0) {
        steer(awayX, awayY, s.separation);
        // kept to boxes, they hardly head the same way or hold together (their places spread them), and not at all on
        // the way to them (rushing at the last step): the flock comes apart on the way and together in its box
        const onTheWay = keeping && this.rush[i]! > 1;
        // at its place, none at all: it keeps still (lenzi, 2026-11-19: "non deve continuare a muoversi")
        const calm = keeping ? Math.min(1, this.away[i]! * 2) : 1;
        steer(headX, headY, keeping ? (onTheWay ? 0 : s.alignment * HOME_ALIGNMENT * calm) : s.alignment);
        steer(centreX, centreY, keeping ? (onTheWay ? 0 : s.cohesion * HOME_COHESION * calm) : s.cohesion);
      } else {
        steer(awayX, awayY, s.separation);
      }
      // its colony's leader, if it has one and is not it: towards it, the nearest way round
      const leaderPull = keeping ? 0 : (s.leaderPull ?? 0);
      const leader = i % colonies;
      if (leaderPull > 0 && leader !== i && leader < n) {
        let lx = x[leader]! - px;
        let ly = y[leader]! - py;
        if (wrap) {
          if (lx > width / 2) lx -= width;
          else if (lx < -width / 2) lx += width;
          if (ly > height / 2) ly -= height;
          else if (ly < -height / 2) ly += height;
        }
        // close to it, it flies with the others instead of piling onto it
        const distance = Math.hypot(lx, ly);
        steer(lx, ly, leaderPull * Math.min(1, distance / (see * 2)));
      }

      let arrived = false;
      // what scares it: away, at full speed and with more force than the rules have, the harder the nearer
      const flee = (sx: number, sy: number, radius: number, weight: number) => {
        const ax = px - sx;
        const ay = py - sy;
        const distance = Math.hypot(ax, ay);
        if (distance >= radius || weight <= 0) return;
        const fear = 1 - distance / radius;
        steer(distance > 1e-6 ? ax : 1, distance > 1e-6 ? ay : 0, weight * fear * (1 + fear), top, s.maxForce * 2);
      };
      for (const scare of this.scares) flee(scare.x, scare.y, scare.radius, this.scareWeight);
      if (this.target && s.follow === 'flee') {
        flee(this.target.x, this.target.y, Math.max(1, s.followRadius), s.followWeight * 3);
      } else if (this.target && s.follow !== 'none') {
        const tx = this.target.x - px;
        const ty = this.target.y - py;
        const distance = Math.hypot(tx, ty);
        const radius = Math.max(1, s.followRadius);
        if (s.follow === 'target') {
          // onto it: slower and slower inside the radius, with more force than the rules have
          arrived = distance < radius;
          steer(tx, ty, s.followWeight, top * Math.min(1, distance / radius), s.maxForce * 2);
        } else {
          // around it: the pull fades inside the radius, so the flock circles instead of piling up
          steer(tx, ty, s.followWeight * Math.min(1, distance / radius));
        }
      }
      let rush = 1;
      let homeDistance = 0;
      if (keeping) {
        // its quarter of the zone (lenzi, 2026-11-19: "usa 4 punti di target così che si spalmano meglio sulla zona di
        // testo"): the boids are dealt round the HOME_TARGETS quarters, so they go to the zone in as many streams
        // its box and its place in it: a point of an even honeycomb over the box (lenzi, 2026-11-19: "il blob con una
        // forma più decente": places spread at random left a lumpy edge), stirring a little round it
        // still waiting in the zone being left (its turn to go not come yet), or there now: off it goes
        const leaving = this.leaving;
        const waiting = leaving !== null && this.leaveAt[i]! > this.homeTime;
        if (!waiting && leaving && !Number.isNaN(this.leaveAt[i] ?? Number.NaN)) this.depart(i);
        const place = waiting ? leaving : { homes: this.homes, box: this.homeBox, u: this.homeU, v: this.homeV };
        const box = place.box[i] ?? 0;
        const home = place.homes[box] ?? place.homes[0] ?? this.homes[0]!;
        const inset = Math.min(HOME_INSET, (home.right - home.left) / 4, (home.bottom - home.top) / 4);
        const innerWidth = home.right - home.left - inset * 2;
        const innerHeight = home.bottom - home.top - inset * 2;
        const u = place.u[i] ?? 0.5;
        const v = place.v[i] ?? 0.5;
        const placeX = home.left + inset + u * innerWidth + HOME_STIR * Math.sin(this.homeTime * 0.25 + i * 1.7);
        const placeY = home.top + inset + v * innerHeight + HOME_STIR * Math.cos(this.homeTime * 0.21 + i * 2.3);
        // its quarter of the zone (lenzi: "usa 4 punti di target"): the one its place is in, so its stream goes there
        const quarter = Math.min(HOME_TARGETS - 1, Math.floor(((placeX - (this.homeBounds?.left ?? 0)) / Math.max(1, (this.homeBounds?.right ?? 1) - (this.homeBounds?.left ?? 0))) * HOME_TARGETS));
        const toPlace = Math.hypot(placeX - px, placeY - py);
        homeDistance = toPlace;
        // out of its line: hurry, the faster the farther; far off, to its quarter's point of the zone, then to its place
        const outX = Math.max(home.left - px, 0, px - home.right);
        const outY = Math.max(home.top - py, 0, py - home.bottom);
        const out = Math.hypot(outX, outY);
        if (out > 0) {
          rush = 1 + (HOME_RUSH - 1) * Math.min(1, out / HOME_RUSH_REACH);
          const bounds = this.homeBounds!;
          const far = out > HOME_RUSH_REACH;
          let aimX = far ? bounds.left + ((quarter + 0.5) / HOME_TARGETS) * (bounds.right - bounds.left) : placeX;
          let aimY = far ? (bounds.top + bounds.bottom) / 2 : placeY;
          // fanned out: aside from the way to it, each boid its own side and how far, less and less as it comes in
          const wayX = aimX - px;
          const wayY = aimY - py;
          const way = Math.hypot(wayX, wayY);
          if (way > 1e-6) {
            const aside = (fraction(0.5 + HOME_SPREAD_X * i * 3.1) * 2 - 1) * HOME_FAN * Math.min(way, HOME_RUSH_REACH * 2);
            aimX += (-wayY / way) * aside;
            aimY += (wayX / way) * aside;
          }
          steer(aimX - px, aimY - py, this.homeWeight * 2, top * rush, s.maxForce * (2 + rush));
        } else {
          // in it: to its own place, more than the flock's own rules, so the flock spreads under every line
          // near it, slower and slower onto it (it may stop there): settled, it hardly moves
          arrived = toPlace < HOME_JOIN_REACH;
          steer(placeX - px, placeY - py, this.homeWeight * 1.5 * Math.min(1, toPlace / 40), top * Math.min(1, toPlace / HOME_JOIN_REACH), s.maxForce * 2);
        }
      }
      this.rush[i] = rush;
      // how far it still is from its place, eased over a few tenths of a second
      const awayNow = keeping ? (rush > 1 ? 1 : Math.min(1, homeDistance / HOME_JOIN_REACH)) : 0;
      this.away[i] = this.away[i]! + (awayNow - this.away[i]!) * Math.min(1, dt * 5);
      if (field) {
        // an obstacle near it: away from it, and along it the way it is already going, so it flows round
        const margin = Math.max(24, see * 0.8);
        const gap = field(px, py) - this.pad;
        if (gap < margin) {
          const near = Math.min(2, 1 - gap / margin);
          const [nx, ny] = outward(px, py, gap + this.pad);
          // along it: the side of the tangent its heading is on
          const side = -ny * hx + nx * hy >= 0 ? 1 : -1;
          // mostly along it, out more the closer it is: it flows round instead of turning back
          const out = 0.35 * near;
          steer(nx * out + -ny * side, ny * out + nx * side, this.avoid * near);
        }
      }
      if (s.wander > 0) {
        // a turn of its own, across its heading
        // settled, no turn of its own: it keeps still at its place
        const settled = keeping ? Math.min(1, this.away[i]! * 2) : 1;
        const turn = (this.random() * 2 - 1) * s.wander * s.maxForce * settled;
        fx += (-hy / speed) * turn;
        fy += (hx / speed) * turn;
      }
      // crossing: on its way right, whatever else it wants
      if (crossing) steer(wayX, wayY, 0.45);
      if (!wrap) {
        const margin = Math.max(1, s.edgeMargin);
        if (crossing) {
          // across, no side turns it back
        } else if (px < margin) steer(1, 0, (margin - px) / margin + 0.5);
        else if (px > width - margin) steer(-1, 0, (px - (width - margin)) / margin + 0.5);
        if (py < margin) steer(0, 1, (margin - py) / margin + 0.5);
        else if (py > height - margin) steer(0, -1, (py - (height - margin)) / margin + 0.5);
      }
      if (this.flow) {
        // a current turns it its way (its push added to its own steering) and carries it along, past its top speed
        const [wx, wy] = this.flow(px, py);
        fx += wx;
        fy += wy;
        carriedX[i] = carriedX[i]! + wx * dt;
        carriedY[i] = carriedY[i]! + wy * dt;
      }
      ax[i] = fx;
      ay[i] = fy;
      this.arrived[i] = arrived ? 1 : 0;
    }

    // the zone being left: forgotten once no boid waits in it
    if (this.leaving && !this.leaveAt.some((at) => !Number.isNaN(at))) this.leaving = null;

    // 3. the move: each as fast as its size lets it, and what a current carries it at on top
    const slowing = Math.exp(-CARRY_DRAG * dt);
    for (let i = 0; i < n; i++) {
      const carryX = (carriedX[i] = carriedX[i]! * slowing);
      const carryY = (carriedY[i] = carriedY[i]! * slowing);
      const fastest = Math.max(1, s.maxSpeed) * speedOf(i) * this.rush[i]!;
      const slowest = Math.min(fastest, Math.max(0, s.minSpeed) * speedOf(i));
      let nvx = vx[i]! + ax[i]! * dt;
      let nvy = vy[i]! + ay[i]! * dt;
      const speed = Math.hypot(nvx, nvy);
      const least = this.arrived[i] === 1 ? 0 : slowest;
      if (speed > fastest) {
        nvx = (nvx / speed) * fastest;
        nvy = (nvy / speed) * fastest;
      } else if (speed < least && speed > 1e-6) {
        nvx = (nvx / speed) * least;
        nvy = (nvy / speed) * least;
      }
      vx[i] = nvx;
      vy[i] = nvy;
      let nx = x[i]! + (nvx + carryX) * dt;
      let ny = y[i]! + (nvy + carryY) * dt;
      if (crossing) {
        // across: in from the left, out past the right; up and down as the edges say
        if (wrap) ny = ((ny % height) + height) % height;
        else if (ny <= 0 || ny >= height) {
          vy[i] = ny <= 0 ? Math.abs(nvy) : -Math.abs(nvy);
          ny = Math.min(height, Math.max(0, ny));
        }
      } else if (wrap) {
        nx = ((nx % width) + width) % width;
        ny = ((ny % height) + height) % height;
      } else {
        // a boid that still reaches an edge (flying straight at it, it can only brake, and it never
        // flies slower than its slowest) bounces off it; the edge stops what a current carries it at, that way
        if (nx <= 0 || nx >= width) {
          vx[i] = nx <= 0 ? Math.abs(nvx) : -Math.abs(nvx);
          carriedX[i] = 0;
          nx = Math.min(width, Math.max(0, nx));
        }
        if (ny <= 0 || ny >= height) {
          vy[i] = ny <= 0 ? Math.abs(nvy) : -Math.abs(nvy);
          carriedY[i] = 0;
          ny = Math.min(height, Math.max(0, ny));
        }
      }
      // over an obstacle (it moved onto the boid, or the boid was pushed): out past its edge, by its own
      // length, no longer flying into it (2026-11-14, "capisci come mai i boidi ogni tanto vanno sopra i
      // blob": they were let in up to 86% of a round obstacle, and a blob's shape reaches its full radius)
      if (field) {
        for (let tries = 0; tries < 3; tries++) {
          const gap = field(nx, ny) - this.pad;
          if (gap >= 0) break;
          const [ux, uy] = outward(nx, ny, gap + this.pad);
          nx -= ux * (gap - 0.5);
          ny -= uy * (gap - 0.5);
          const inward = vx[i]! * ux + vy[i]! * uy;
          if (inward < 0) {
            vx[i] = vx[i]! - inward * ux;
            vy[i] = vy[i]! - inward * uy;
          }
          // nor is it carried into it: along its edge instead
          const carriedIn = carriedX[i]! * ux + carriedY[i]! * uy;
          if (carriedIn < 0) {
            carriedX[i] = carriedX[i]! - carriedIn * ux;
            carriedY[i] = carriedY[i]! - carriedIn * uy;
          }
        }
      }
      x[i] = nx;
      y[i] = ny;
    }
    // crossing: once every boid is gone past the right edge, it waits out of sight again
    if (crossing) {
      let gone = true;
      for (let i = 0; i < n && gone; i++) gone = x[i]! > width + 40;
      if (gone) {
        this.passing = false;
        this.passWait = s.pass! * (0.7 + 0.6 * this.random());
        this.park();
      }
    }
  }
}
