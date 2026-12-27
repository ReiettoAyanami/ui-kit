/**
 * The springs of the media pieces (the catalog's Menu open, lenzi 2026-12-11: menus that open as iOS opens an app): one
 * step of a spring, the box between a button and what opens out of it, and the menus that do so. Inside the kit only.
 */

/** Where a thing is and how large, px. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A spring's place and speed, and where it is going (for a menu: 0 closed, 1 open). */
export interface SpringState {
  x: number;
  v: number;
  target: number;
}

/**
 * One step of a spring, as SwiftUI's (its `response`, s: how long one swing takes without damping; its `damping`, 1 no
 * bounce, less a bounce: SwiftUI's `bounce` is 1 less it). In small steps, so a long frame does not throw it off; from
 * the place and speed it has, so opening it again while it closes carries on from where it is, as iOS does. `rest` is
 * how near its target it may stop (in its own unit: a menu's 0 to 1 by default, seconds for a song's place).
 */
export function springStep(state: SpringState, dt: number, response: number, damping: number, rest = 0.0005): SpringState {
  const stiffness = (2 * Math.PI / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  const steps = Math.max(1, Math.ceil(dt * 480));
  const h = dt / steps;
  let { x, v } = state;
  for (let i = 0; i < steps; i++) {
    v += (-stiffness * (x - state.target) - friction * v) * h;
    x += v * h;
  }
  return Math.abs(x - state.target) < rest && Math.abs(v) < rest * 10 ? { x: state.target, v: 0, target: state.target } : { x, v, target: state.target };
}

/** The box between the button and the menu at `p` (0 the button, 1 the menu, past them as the spring bounces). */
export function morphBox(from: Box, to: Box, p: number): Box {
  const lerp = (a: number, b: number) => a + (b - a) * p;
  const width = Math.max(0, lerp(from.width, to.width));
  const height = Math.max(0, lerp(from.height, to.height));
  const cx = lerp(from.x + from.width / 2, to.x + to.width / 2);
  const cy = lerp(from.y + from.height / 2, to.y + to.height / 2);
  return { x: cx - width / 2, y: cy - height / 2, width, height };
}

/** 0 before `a`, 1 after `b`, smooth between. */
export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** The parts of a menu that opens out of its button, as the page finds them now. */
export interface MorphParts {
  /** What the boxes are measured from (the menu is placed in it, absolutely). */
  frame: HTMLElement;
  button: HTMLElement;
  menu: HTMLElement;
  /** Its box open, from its button's and its frame's (both from the frame's corner). */
  to: (button: Box, frame: Box) => Box;
  /** Its corners open, px. */
  radius: number;
  /**
   * Where it grows from instead of its button (in the window, as getBoundingClientRect gives it), and that box's
   * corners: a page out of a window that was already out (the lyrics' page out of their line). No icon then.
   */
  from?: DOMRect | null;
  fromRadius?: number;
}

/**
 * Menus that open out of their buttons, each on a spring (Menu open's, for any number of them): the page says which is
 * open, and where to find a menu's parts; the springs write the menus' boxes straight into their styles, frame by frame.
 */
export class MorphMenus {
  private readonly states = new Map<string, SpringState>();
  private frame: number | null = null;
  private last = 0;
  private readonly still: boolean;

  constructor(
    private readonly view: (Window & typeof globalThis) | null,
    private readonly parts: (key: string) => MorphParts | null,
    /** The spring: 300 ms, bounce 30 % (Menu open's, lenzi 2026-12-11: "up the bounce 2x", "response 300 ms"). */
    private readonly responseMs = 300,
    private readonly bounce = 30,
    /** Every one of them where it was going, open or back in its button. */
    private readonly landed: () => void = () => {},
  ) {
    this.still = !!view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  /** The one menu open (or none): the others go back into their buttons. */
  show(open: string | null, keys: readonly string[]): void {
    for (const key of keys) {
      const state = this.states.get(key) ?? { x: 0, v: 0, target: 0 };
      this.states.set(key, { ...state, target: key === open ? 1 : 0 });
    }
    this.run();
  }

  /** At once where they go, no spring (one thing taking another's place). */
  snap(open: string | null, keys: readonly string[]): void {
    for (const key of keys) {
      const target = key === open ? 1 : 0;
      this.states.set(key, { x: target, v: 0, target });
      this.place(key);
    }
  }

  /** Every menu where its spring is now (after a layout change). */
  placeAll(): void {
    for (const key of this.states.keys()) this.place(key);
  }

  destroy(): void {
    if (this.frame !== null) this.view?.cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  private run(): void {
    if (!this.view?.requestAnimationFrame || this.still) {
      for (const [key, state] of this.states) {
        this.states.set(key, { x: state.target, v: 0, target: state.target });
        this.place(key);
      }
      this.landed();
      return;
    }
    if (this.frame !== null) return;
    this.last = this.view.performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      let moving = false;
      for (const [key, state] of this.states) {
        const next = springStep(state, dt, this.responseMs / 1000, 1 - this.bounce / 100);
        this.states.set(key, next);
        if (next.x !== next.target || next.v !== 0) moving = true;
        this.place(key);
      }
      this.frame = moving ? this.view!.requestAnimationFrame(tick) : null;
      if (!moving) this.landed();
    };
    this.frame = this.view.requestAnimationFrame(tick);
  }

  /** A menu where its spring is: between its button's box and its own. */
  private place(key: string): void {
    const state = this.states.get(key);
    const parts = this.parts(key);
    if (!state || !parts) return;
    const origin = parts.frame.getBoundingClientRect();
    const relative = (rect: DOMRect): Box => ({ x: rect.left - origin.left, y: rect.top - origin.top, width: rect.width, height: rect.height });
    const button = relative(parts.from ?? parts.button.getBoundingClientRect());
    const frame: Box = { x: 0, y: 0, width: origin.width, height: origin.height };
    const to = parts.to(button, frame);
    const p = state.x;
    const box = morphBox(button, to, p);
    const out = !(p <= 0.001 && state.target === 0);
    const fromRadius = parts.from ? (parts.fromRadius ?? 0) : button.width / 2;
    const radius = Math.max(0, Math.min(fromRadius + (parts.radius - fromRadius) * p, box.width / 2, box.height / 2));
    Object.assign(parts.menu.style, {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      borderRadius: `${radius}px`,
      visibility: out ? 'visible' : 'hidden',
      // as it lands in its button it melts into it, as iOS's apps do: a solid colour would blink out at the end (lenzi,
      // 2026-12-11: "il colore della finestra lampeggia dopo la chiusura"); grown from another box, solid from the start
      opacity: parts.from ? '1' : String(smooth(0, 0.3, p)),
    });
    // the button's icon becomes the menu: it fades as what the menu holds comes, grown from the button's size (how, its
    // CSS says: its opacity, or its colour)
    const ghost = parts.menu.querySelector<HTMLElement>('.ghost');
    ghost?.style.setProperty('--ghost-shown', parts.from ? '0' : String(1 - smooth(0, 0.35, p)));
    const content = parts.menu.querySelector<HTMLElement>('.content');
    if (content && to.width > 0 && to.height > 0) {
      // at its own size open (narrower on a narrow page), scaled with the box
      content.style.width = `${to.width}px`;
      content.style.height = `${to.height}px`;
      const scale = Math.max(box.width / to.width, box.height / to.height);
      content.style.opacity = String(smooth(0.15, 0.6, p));
      content.style.transform = `translate(${(box.width - to.width * scale) / 2}px, ${(box.height - to.height * scale) / 2}px) scale(${scale})`;
    }
  }
}
