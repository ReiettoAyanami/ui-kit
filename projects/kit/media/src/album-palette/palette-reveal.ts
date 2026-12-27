/*
 * Written by hand (no schematic makes a module of functions): a change of colours that starts from where it was asked
 * (lenzi, 2026-12-15, Spowk: "una volta che usiamo il play tutto si colora da li partendo dal play"), as an oil stain
 * (lenzi, 2026-12-19: "fate in modo che l'animazione parta macchia d'olio a partire dal play della card"). A view
 * transition of one element: its new look spreads from a point (the middle of the Play pressed) over the old one, with
 * a soft edge that is a little irregular and grows organically; or, as before, as a circle. With reduced motion it only
 * fades in. Where there are no view transitions, the change happens at once.
 */

/** A point on the screen (client coordinates), as a pointer event gives it. */
export interface LenziPoint {
  x: number;
  y: number;
}

/**
 * Where the new look starts: a point, or an element (the Play pressed), whose middle is measured when the new look is
 * there (after a mosaic's card has grown, after the page has scrolled); null, the element's middle.
 */
export type LenziRevealOrigin = LenziPoint | Element | null;

/**
 * How the new look spreads: `circle`, a sharp circle (the first one); `oil`, an oil stain, a soft edge with a few lobes
 * that grow at their own pace; `drops`, a stain that throws a few drops ahead of it and swallows them; `seep`, a very
 * soft, wide edge, like a dye soaking through cloth, slower to start.
 */
export type LenziRevealShape = 'circle' | 'oil' | 'drops' | 'seep';

export interface LenziRevealOptions {
  /** The shape: `oil` by default (lenzi, 2026-12-19). */
  shape?: LenziRevealShape;
  /** The stain's own irregularity: the same seed, the same stain (tests); by default a new one each time. */
  seed?: number;
}

/** How long the circle takes to cover the element, and the fade with reduced motion. */
export const LENZI_REVEAL_MS = 700;
export const LENZI_REVEAL_FADE_MS = 250;
/** How long each shape takes: a stain a little longer than the circle, its edge soft and its end slow. */
export const LENZI_REVEAL_SHAPE_MS: Record<LenziRevealShape, number> = { circle: LENZI_REVEAL_MS, oil: 950, drops: 900, seep: 1100 };

/** The name the element takes while it changes (one change at a time on a page). */
const NAME = 'lenzi-reveal';
const NEW = `::view-transition-new(${NAME})`;

/**
 * The old look stays as it is under the new one (no cross-fade, no adding of the two), and nothing of the new look shows
 * until its animation starts (each animation takes that first mask away). Once a document, and never rewritten: a rule
 * changed or a selector that matches everything inside the element made the browser work out the style of the whole page
 * again, before and after each stain (2026-12-21: about 1,000 elements, 25 ms at 2560 px).
 */
const sheets = new WeakMap<Document, CSSStyleSheet | null>();
function prepare(document: Document): CSSStyleSheet | null {
  if (sheets.has(document)) return sheets.get(document)!;
  const view = document.defaultView;
  if (!view?.CSSStyleSheet || !('adoptedStyleSheets' in document)) {
    sheets.set(document, null);
    return null;
  }
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(
    `::view-transition-old(${NAME}), ${NEW} { animation: none; mix-blend-mode: normal; }\n` +
      `${NEW} { mask-image: linear-gradient(transparent, transparent); }`,
  );
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  sheets.set(document, sheet);
  return sheet;
}

/** The element is one picture: what has a transition name of its own inside it, taken away until `giveBack`. */
interface Taken {
  element: HTMLElement;
  value: string;
  priority: string;
}

/**
 * Takes the transition name of whatever has one inside the element (a mosaic's cells): it goes under the stain with the
 * rest. Only those are written, so only their style is worked out again.
 */
function takeNames(root: HTMLElement, taken: Map<HTMLElement, Taken>): void {
  const view = root.ownerDocument.defaultView;
  if (!view?.getComputedStyle) return;
  // a page without `CSS.supports` has no transitions of its own (jsdom, where a computed style costs a ms each): only the
  // names written on the elements
  const every = typeof view.CSS?.supports === 'function' ? '*' : '[style*="view-transition-name"]';
  const named = [...root.querySelectorAll<HTMLElement>(every)].filter((element) => {
    const name = view.getComputedStyle(element).getPropertyValue('view-transition-name');
    return !!name && name !== 'none' && !!element.style;
  });
  for (const element of named) {
    if (!taken.has(element)) {
      taken.set(element, { element, value: element.style.getPropertyValue('view-transition-name'), priority: element.style.getPropertyPriority('view-transition-name') });
    }
    element.style.setProperty('view-transition-name', 'none', 'important');
  }
}

function giveBack(taken: Map<HTMLElement, Taken>): void {
  for (const { element, value, priority } of taken.values()) {
    // written again meanwhile by its own page: that one stays
    const { style } = element;
    if (style.getPropertyValue('view-transition-name') !== 'none' || style.getPropertyPriority('view-transition-name') !== 'important') continue;
    if (value) style.setProperty('view-transition-name', value, priority);
    else style.removeProperty('view-transition-name');
  }
  taken.clear();
}

type Transition = { ready: Promise<void>; finished: Promise<void>; skipTransition?: () => void };
type Transitions = Document & { startViewTransition?: (update: () => void | Promise<void>) => Transition; activeViewTransition?: Transition | null };

/** A change asked for, until it is on the page. */
interface Request {
  element: HTMLElement;
  from: LenziRevealOrigin;
  update: () => void;
  options: LenziRevealOptions;
}
/** A document's changes: the ones waiting, the one on its way (all of them, until none is left), its transition. */
interface Queue {
  waiting: Request[];
  drained: Promise<void> | null;
  transition: Transition | null;
}
const queues = new WeakMap<Document, Queue>();

/**
 * Changes an element's look (`update` changes the DOM, at once), the new look spreading over the old from `from` (the
 * middle of an element given, measured once the new look is there; the element's middle without one): an oil stain by
 * default. Resolves when it has finished. A view transition already running (a mosaic's card growing) finishes first: a
 * second would cut it short. One stain at a time (2026-12-21): asked again while one spreads, that one ends at once, whole,
 * and the last change asked for spreads; the ones in between are made with it (every `update` runs, in order). It never
 * takes a press (`letPressesThrough`).
 */
export function lenziRevealFrom(
  element: HTMLElement,
  from: LenziRevealOrigin,
  update: () => void,
  document: Document,
  options: LenziRevealOptions = {},
): Promise<void> {
  let queue = queues.get(document);
  if (!queue) queues.set(document, (queue = { waiting: [], drained: null, transition: null }));
  queue.waiting.push({ element, from, update, options });
  if (queue.drained) {
    queue.transition?.skipTransition?.();
    return queue.drained;
  }
  return (queue.drained = drain(queue, document));
}

async function drain(queue: Queue, document: Document): Promise<void> {
  try {
    while (queue.waiting.length) {
      for (let running = active(document); running; running = active(document)) {
        const release = letPressesThrough(document, running);
        await running.finished.catch(() => undefined);
        release();
        // over, but still said to be the active one: do not wait for it again
        if (active(document) === running) break;
      }
      const batch = queue.waiting.splice(0);
      const { element, from, options } = batch.at(-1)!;
      await reveal(element, from, () => batch.forEach((request) => request.update()), document, options, queue);
    }
  } finally {
    // in the same step as the last look at what waits, so nothing asked for in between is lost
    queue.drained = null;
  }
}

function active(document: Document): Transition | null {
  return (document as Transitions).activeViewTransition ?? null;
}

/** How long after a press its click may still come (a touch's comes late), ms. */
const CLICK_WAIT = 700;

/**
 * While a view transition runs, the browser gives every press to its pictures (the page's root), none to the page: a
 * Pause pressed under the stain did nothing (2026-12-21). A press then ends the transition at once (its new look whole)
 * and is given to what is under it, and so is its click. Returns what stops it; a press already begun still gets its
 * click.
 */
function letPressesThrough(document: Document, transition: Transition): () => void {
  const root = document.documentElement;
  void transition.ready.catch(() => undefined);
  const press = (event: PointerEvent) => {
    // the page under it already answers
    if (!event.isTrusted || event.target !== root) return;
    transition.skipTransition?.();
    const under = document.elementFromPoint(event.clientX, event.clientY);
    if (!under || under === root) return;
    event.stopImmediatePropagation();
    const click = (after: MouseEvent) => {
      stop();
      // the browser's own click found what is under it: nothing to give
      if (!after.isTrusted || (after.target !== root && after.target !== document.body && !(after.target as Element).contains(under))) return;
      if (after.target === under) return;
      const now = document.elementFromPoint(after.clientX, after.clientY);
      if (!now || !(now === under || now.contains(under) || under.contains(now))) return;
      after.stopImmediatePropagation();
      after.preventDefault();
      now.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: after.detail, clientX: after.clientX, clientY: after.clientY, button: after.button, ctrlKey: after.ctrlKey, shiftKey: after.shiftKey, altKey: after.altKey, metaKey: after.metaKey }));
    };
    const stop = () => {
      document.removeEventListener('click', click, true);
      clearTimeout(late);
    };
    let late: ReturnType<typeof setTimeout> | undefined;
    document.addEventListener('click', click, true);
    document.addEventListener('pointerup', () => (late = setTimeout(stop, CLICK_WAIT)), { capture: true, once: true });
    under.dispatchEvent(new PointerEvent('pointerdown', event));
  };
  document.addEventListener('pointerdown', press, true);
  return () => document.removeEventListener('pointerdown', press, true);
}

/** An element's middle, or the point itself. */
function middleOf(from: LenziPoint | Element): LenziPoint {
  if (!isElement(from)) return from;
  const box = from.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function isElement(from: LenziPoint | Element): from is Element {
  return typeof (from as Element).getBoundingClientRect === 'function';
}

function reveal(element: HTMLElement, from: LenziRevealOrigin, update: () => void, document: Document, options: LenziRevealOptions, queue: Queue): Promise<void> {
  const start = (document as Transitions).startViewTransition;
  if (!start) {
    update();
    return Promise.resolve();
  }
  const sheet = prepare(document);
  const view = document.defaultView;
  const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const shape = options.shape ?? 'oil';
  const seed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
  // where the Play was before the change: if the change takes it away, the stain still starts there
  const before = from ? middleOf(from) : null;
  const previous = element.style.getPropertyValue('view-transition-name');
  element.style.setProperty('view-transition-name', NAME);
  element.setAttribute('data-lenzi-revealing', '');
  const taken = new Map<HTMLElement, Taken>();
  takeNames(element, taken);
  const transition = start.call(document, () => {
    update();
    // what came with the change, or was named again by it
    takeNames(element, taken);
  });
  queue.transition = transition;
  const release = letPressesThrough(document, transition);
  let animation: Animation | null = null;
  void transition.ready
    .then(() => {
      const box = element.getBoundingClientRect();
      const point = from && isElement(from) && from.isConnected ? middleOf(from) : (before ?? { x: box.left + box.width / 2, y: box.top + box.height / 2 });
      const x = point.x - box.left;
      const y = point.y - box.top;
      const cover = lenziRevealCover(x, y, box, view ? { width: view.innerWidth, height: view.innerHeight } : null);
      const easing = 'cubic-bezier(0.2, 0, 0, 1)';
      if (reduced) {
        animation = document.documentElement.animate({ opacity: [0, 1], maskImage: ['none', 'none'] }, { duration: LENZI_REVEAL_FADE_MS, easing, fill: 'forwards', pseudoElement: NEW });
        return;
      }
      if (shape === 'circle' || !sheet) {
        animation = document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${cover}px at ${x}px ${y}px)`], maskImage: ['none', 'none'] },
          { duration: LENZI_REVEAL_MS, easing, fill: 'forwards', pseudoElement: NEW },
        );
        return;
      }
      // the stain as an animation of the new look's mask, one picture a frame worked out before it starts (lenzi,
      // 2026-12-19: "lagga tutto"): rewriting the sheet's rule at every frame made the browser work out the style of the
      // whole page again at every frame (measured, the CPU slowed four times: about 1 s of style in the stain's 950 ms)
      const stain = lenziRevealStain(shape, seed);
      // and over as soon as nothing of the old look shows on the screen: its last frames, the whole over the whole, held
      // the page under the transition for nothing (2026-12-21)
      const whole = lenziRevealWhole(stain, x, y, cover, LENZI_REVEAL_SHAPE_MS[shape], shownOf(box, view));
      const duration = LENZI_REVEAL_SHAPE_MS[shape] * whole;
      animation = document.documentElement.animate(lenziRevealFrames(stain, x, y, cover, LENZI_REVEAL_SHAPE_MS[shape], whole), { duration, easing: 'linear', fill: 'forwards', pseudoElement: NEW });
    })
    .catch(() => undefined);
  return transition.finished
    .catch(() => undefined)
    .finally(() => {
      release();
      queue.transition = null;
      // kept at its end (`forwards`), it would show the next stain's new look whole before its first frame
      animation?.cancel?.();
      giveBack(taken);
      element.removeAttribute('data-lenzi-revealing');
      if (previous) element.style.setProperty('view-transition-name', previous);
      else element.style.removeProperty('view-transition-name');
    });
}

/** A part of an element, px from its top left. */
interface Shown {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What of an element is on the screen; all of it where the screen is not known, or none of it is there. */
function shownOf(box: { left: number; top: number; width: number; height: number }, view: { innerWidth: number; innerHeight: number } | null): Shown {
  const all = { left: 0, top: 0, right: box.width, bottom: box.height };
  if (!view || !(view.innerWidth > 0) || !(view.innerHeight > 0)) return all;
  const shown = { left: Math.max(0, -box.left), top: Math.max(0, -box.top), right: Math.min(box.width, view.innerWidth - box.left), bottom: Math.min(box.height, view.innerHeight - box.top) };
  return shown.right > shown.left && shown.bottom > shown.top ? shown : all;
}

/**
 * How far the new look must reach from (x, y) (in the element's box) to cover what of the element is on the screen: its
 * farthest corner there. An element taller than the screen (a whole page) is covered on the screen in the stain's time,
 * not somewhere below it.
 */
export function lenziRevealCover(x: number, y: number, box: { left: number; top: number; width: number; height: number }, screen: { width: number; height: number } | null): number {
  let left = 0;
  let top = 0;
  let right = box.width;
  let bottom = box.height;
  if (screen && screen.width > 0 && screen.height > 0) {
    const l = Math.max(left, -box.left);
    const t = Math.max(top, -box.top);
    const r = Math.min(right, screen.width - box.left);
    const b = Math.min(bottom, screen.height - box.top);
    if (r > l && b > t) [left, top, right, bottom] = [l, t, r, b];
  }
  return Math.hypot(Math.max(Math.abs(x - left), Math.abs(right - x)), Math.max(Math.abs(y - top), Math.abs(bottom - y)));
}

/** One lobe of a stain: a soft disc around the point, pushed out along its angle. */
interface Lobe {
  /** Its direction, radians. */
  angle: number;
  /** How far out its middle goes, and how large it is, as shares of the stain's radius. */
  out: number;
  size: number;
  /** When it starts, a share of the time: a lobe late is a bulge that comes after. */
  lag: number;
  /** How much and how fast its size breathes, and from where. */
  wobble: number;
  pace: number;
  phase: number;
  /** A drop: thrown ahead of the stain, small, then swallowed. */
  drop?: boolean;
}

/** A stain: its shape's lobes, its core, its soft edge, its time curve. */
export interface LenziRevealStain {
  shape: Exclude<LenziRevealShape, 'circle'>;
  /** The core's radius, a share of the stain's. */
  core: number;
  /** The soft edge, a share of each disc's radius, plus px. */
  soft: number;
  softPx: number;
  lobes: Lobe[];
  /** The stain's radius over time, 0 to 1. */
  ease: (t: number) => number;
}

/** A small seeded random: the same seed, the same stain. */
function random(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A cubic Bézier time curve, as CSS's (x1, y1, x2, y2). */
function bezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < t) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/** The lobes and the curve of a shape, its irregularity from the seed. */
export function lenziRevealStain(shape: Exclude<LenziRevealShape, 'circle'>, seed: number): LenziRevealStain {
  const next = random(seed);
  const between = (a: number, b: number) => a + (b - a) * next();
  const ring = (count: number, make: (angle: number) => Lobe) =>
    Array.from({ length: count }, (_, i) => make(((i + between(-0.35, 0.35)) / count) * 2 * Math.PI));
  if (shape === 'drops') {
    const lobes = ring(5, (angle) => ({ angle, out: between(0.3, 0.42), size: between(0.48, 0.6), lag: between(0, 0.1), wobble: between(0.04, 0.1), pace: between(0.8, 1.6), phase: next() }));
    const drops = ring(6, (angle) => ({ angle, out: between(0.36, 0.56), size: between(0.035, 0.07), lag: between(0, 0.1), wobble: 0, pace: 0, phase: 0, drop: true }));
    // the stain gathers, slower to start than the drops it throws
    return { shape, core: 0.8, soft: 0.14, softPx: 4, lobes: [...lobes, ...drops], ease: bezier(0.3, 0, 0.2, 1) };
  }
  if (shape === 'seep') {
    const lobes = ring(4, (angle) => ({ angle, out: between(0.22, 0.34), size: between(0.62, 0.74), lag: between(0, 0.15), wobble: between(0.05, 0.1), pace: between(0.5, 1), phase: next() }));
    // slow to start, as a dye soaking through
    return { shape, core: 0.85, soft: 0.42, softPx: 12, lobes, ease: bezier(0.45, 0, 0.25, 1) };
  }
  const lobes = ring(7, (angle) => ({ angle, out: between(0.34, 0.56), size: between(0.34, 0.5), lag: between(0, 0.16), wobble: between(0.08, 0.16), pace: between(0.8, 1.8), phase: next() }));
  // out of the Play at once, then spreading steadily, slow at its end: its shape shows on the way, it never floods
  return { shape, core: 0.7, soft: 0.2, softPx: 6, lobes, ease: bezier(0.35, 0.15, 0.45, 1) };
}

/** Pictures a second of the stain is drawn with (as a screen at 60 Hz draws it). */
export const LENZI_REVEAL_FPS = 60;

/** A disc of the stain at a moment: its middle, its radius, and how far out it is solid. */
interface Disc {
  x: number;
  y: number;
  radius: number;
  solid: number;
}

/**
 * The stain's frames as keyframes of its mask, one every 1/LENZI_REVEAL_FPS s of `duration` ms, from nothing at the point
 * to the whole, each held until the next. Each disc is painted in a box of its own (`maskPosition`, `maskSize`), and one
 * inside the solid part of the core is left out: the same mask as `lenziRevealMask`, which paints every disc over the
 * whole element (2026-12-21, "lagga troppo": eight gradients over 3.7 million px at every frame, 2560 × 1440). `until`:
 * only as far as this share of the time (`lenziRevealWhole`).
 */
export function lenziRevealFrames(stain: LenziRevealStain, x: number, y: number, cover: number, duration: number, until = 1): Keyframe[] {
  const count = framesIn(duration);
  const last = Math.max(1, Math.round(count * until));
  // held (steps), not blended: positions and sizes would move between two frames while the pictures do not. Each from
  // half a frame before its time to half a frame after
  const frames: Keyframe[] = Array.from({ length: last + 1 }, (_, i) => ({ offset: Math.max(0, (i - 0.5) / last), easing: 'steps(1, end)', ...maskOf(discsAt(stain, i / count, x, y, cover)) }));
  return [...frames, { ...frames.at(-1)!, offset: 1 }];
}

/** How many frames a stain of `duration` ms has, its first not counted. */
const framesIn = (duration: number) => Math.max(2, Math.ceil((duration / 1000) * LENZI_REVEAL_FPS));

/** How finely what shows is looked at for places the stain has not reached: this many squares each way. */
const LOOKS = 24;

/**
 * The share of its time from which the stain covers all of `shown`, solid, to its end: every small square of it inside
 * the solid part of one disc (never said too early).
 */
export function lenziRevealWhole(stain: LenziRevealStain, x: number, y: number, cover: number, duration: number, shown: Shown): number {
  const count = framesIn(duration);
  const w = (shown.right - shown.left) / LOOKS;
  const h = (shown.bottom - shown.top) / LOOKS;
  const covered = (discs: readonly Disc[]) => {
    for (let i = 0; i < LOOKS * LOOKS; i++) {
      const cx = shown.left + ((i % LOOKS) + 0.5) * w;
      const cy = shown.top + (Math.floor(i / LOOKS) + 0.5) * h;
      if (!discs.some((one) => Math.hypot(Math.abs(one.x - cx) + w / 2, Math.abs(one.y - cy) + h / 2) <= one.solid)) return false;
    }
    return true;
  };
  let whole = count;
  while (whole > 1 && covered(discsAt(stain, (whole - 1) / count, x, y, cover))) whole--;
  return whole / count;
}

/** Discs as a mask, each in its own box. */
function maskOf(discs: readonly Disc[]): { maskImage: string; maskPosition: string; maskSize: string; maskRepeat: string } {
  const core = discs[0]!;
  const seen = discs.filter((one, i) => i === 0 || (one.radius > 0 && Math.hypot(one.x - core.x, one.y - core.y) + one.radius > core.solid));
  const boxes = seen.map((one) => {
    const reach = Math.ceil(one.radius) + 1;
    return { one, left: Math.floor(one.x) - reach, top: Math.floor(one.y) - reach, size: 2 * reach + 1 };
  });
  return {
    maskImage: boxes.map(({ one, left, top }) => disc({ ...one, x: one.x - left, y: one.y - top })).join(', '),
    maskPosition: boxes.map(({ left, top }) => `${left}px ${top}px`).join(', '),
    maskSize: boxes.map(({ size }) => `${size}px ${size}px`).join(', '),
    maskRepeat: 'no-repeat',
  };
}

/** A disc of the mask: solid to its soft edge, clear past its radius. */
function disc({ x, y, radius, solid }: Disc): string {
  return `radial-gradient(circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, #000 ${solid.toFixed(1)}px, transparent ${radius.toFixed(1)}px)`;
}

/**
 * The stain's mask at time `t` (0 to 1) from (x, y), `cover` px being what it must reach: a core and its lobes (and
 * drops), each a soft disc, added together. At its end the core alone covers `cover` with its solid part.
 */
export function lenziRevealMask(stain: LenziRevealStain, t: number, x: number, y: number, cover: number): string {
  return discsAt(stain, t, x, y, cover).map(disc).join(', ');
}

/** The stain's discs at time `t`: its core first, then its lobes and drops. */
function discsAt(stain: LenziRevealStain, t: number, x: number, y: number, cover: number): Disc[] {
  const make = (cx: number, cy: number, radius: number, soft: number): Disc => {
    const r = Math.max(0, radius);
    return { x: cx, y: cy, radius: r, solid: Math.max(0, r - soft) };
  };
  const edge = (radius: number) => radius * stain.soft + stain.softPx;
  // the core's solid part reaches `cover` at the end: core·R·(1 - soft) - softPx = cover
  const full = (cover + stain.softPx + 1) / (stain.core * (1 - stain.soft));
  const radiusAt = (s: number) => stain.ease(Math.min(1, Math.max(0, s))) * full;
  const R = radiusAt(t);
  const layers = [make(x, y, stain.core * R, edge(stain.core * R))];
  for (const lobe of stain.lobes) {
    const s = lobe.lag >= 1 ? 0 : (t - lobe.lag) / (1 - lobe.lag);
    if (s <= 0) continue;
    const r = radiusAt(s);
    if (lobe.drop) {
      // thrown out fast ahead of the front, it stops (out · full, short of where the core ends), and the stain catches it
      const size = lobe.size * full * Math.min(1, s * 6) * (1 - 0.4 * s);
      const away = lobe.out * full * (1 - (1 - s) ** 6);
      layers.push(make(x + Math.cos(lobe.angle) * away, y + Math.sin(lobe.angle) * away, size, size * 0.35 + 1));
      continue;
    }
    const breath = 1 + lobe.wobble * Math.sin(2 * Math.PI * (s * lobe.pace + lobe.phase));
    const size = lobe.size * r * breath;
    const away = lobe.out * r;
    layers.push(make(x + Math.cos(lobe.angle) * away, y + Math.sin(lobe.angle) * away, size, edge(size)));
  }
  return layers;
}
