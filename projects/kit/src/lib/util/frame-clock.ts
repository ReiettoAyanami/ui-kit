/*
 * Written by hand (no schematic makes a module of functions). One clock for what moves on a page: every picture of the
 * window makes the browser blend all of it again, blurs too, so things that move 60 times a second each at moments of
 * their own cost a picture each (2026-12-21, "lagga troppo": Spowk's home on a 200 Hz screen, a few titles sliding and
 * the background, 176 pictures a second). On the clock they move together: 60 a second at most, whatever the screen, one
 * timer and one frame asked for all of them, and none when nothing waits for it (2026-12-22).
 */

/** How many times a second the kit's small things move (a title that slides, a sound wave). */
export const LENZI_FRAMES = 60;

/** How long before a moment the clock wakes to ask for its frame, ms: a timer may be a little late. */
const LEAD = 2;

/**
 * The longest a timer is trusted to be on time, ms: on Windows one of 16 or more comes up to 16 late (measured: one in
 * twenty 14 ms late, a picture of the scene at 48 ms and not 33), a shorter one is on time. A longer wait is made of these.
 */
const PRECISE = 15;

/** The next moment of the clock after `now`, ms (on the page's time: `performance.now`, an animation's `startTime`). */
export function lenziTick(now: number, fps: number = LENZI_FRAMES): number {
  const every = 1000 / fps;
  // a hair past a moment is that moment, not the one before it
  return (Math.floor(now / every + 1e-6) + 1) * every;
}

interface Waiting {
  /** The moment it waits for (0: the screen's next frame). */
  due: number;
  draw: (now: number) => void;
  cancelled: boolean;
}

/** A window's clock: what waits, and the one timer or the one frame asked for the first of them. */
class FrameClock {
  private readonly waiting = new Set<Waiting>();
  private frame: number | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private timerDue = 0;
  /** The last moment drawn: a frame may come a hair before it, and what asks again then waits for the one after. */
  private drawn = 0;

  constructor(private readonly view: Window) {}

  next(draw: (now: number) => void, fps: number): () => void {
    const now = this.view.performance.now();
    // only a hair ahead: a page's time that starts again (a test's) is not waited for
    const from = this.drawn - now <= LEAD + 1 ? Math.max(now, this.drawn) : now;
    const due = fps > 0 ? lenziTick(from, fps) : 0;
    const one: Waiting = { due, draw, cancelled: false };
    this.waiting.add(one);
    this.ask();
    return () => {
      one.cancelled = true;
      if (this.waiting.delete(one) && !this.waiting.size) this.rest();
    };
  }

  /** The first moment waited for: its frame at once when it is near, else a timer until then. */
  private ask(): void {
    if (this.frame !== null || !this.waiting.size) return;
    let due = Infinity;
    for (const one of this.waiting) due = Math.min(due, one.due);
    if (this.timer !== null) {
      if (this.timerDue <= due) return;
      clearTimeout(this.timer);
      this.timer = null;
    }
    const wait = due - this.view.performance.now() - LEAD;
    if (wait > 1) {
      this.timerDue = due;
      this.timer = setTimeout(() => {
        this.timer = null;
        this.ask();
      }, wait > 2 * PRECISE + LEAD ? wait - PRECISE - LEAD : Math.min(wait, PRECISE));
    } else {
      this.frame = this.view.requestAnimationFrame(this.step);
    }
  }

  private readonly step = (at: number): void => {
    this.frame = null;
    // the frame asked for a moment is that moment's, even begun a little before it: a second one would be for nothing
    const now = Math.max(at, this.view.performance.now()) + LEAD + 1;
    const ready = [...this.waiting].filter((one) => one.due <= now);
    // all of them out first: what asks again while they draw must find only what is still to come
    for (const one of ready) {
      this.waiting.delete(one);
      this.drawn = Math.max(this.drawn, one.due);
    }
    const errors: unknown[] = [];
    for (const one of ready) {
      // cancelled by one drawn before it
      if (one.cancelled) continue;
      try {
        one.draw(Math.max(at, one.due));
      } catch (error) {
        errors.push(error);
      }
    }
    this.ask();
    if (errors.length) throw errors[0];
  };

  private rest(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    if (this.frame !== null) this.view.cancelAnimationFrame(this.frame);
    this.timer = null;
    this.frame = null;
  }
}

const clocks = new WeakMap<Window, FrameClock>();

/**
 * Calls `draw` in the first frame of the screen at the clock's next moment (`fps` a second; 0: the screen's next frame).
 * All that wait for a moment share its timer and its frame. Gives what cancels it. Call it outside Angular.
 */
export function lenziNextFrame(view: Window, draw: (now: number) => void, fps: number = LENZI_FRAMES): () => void {
  let clock = clocks.get(view);
  if (!clock) clocks.set(view, (clock = new FrameClock(view)));
  return clock.next(draw, fps);
}

/**
 * A move of `places` steps, `fps` a second, from the clock's next moment: `draw(place)` once for each it is at (0 to
 * `places`; one missed is skipped, the time stays right), then `done`. For what a style's animation or `animate()` would
 * do: while one runs, even held in steps, even paused and only told its time, the browser works at more frames than it
 * draws (2026-12-22: Spowk's home, 200 a second for titles that move 60 times). `places` Infinity: until stopped. Gives what
 * stops it. Call it outside Angular.
 */
export function lenziSteps(view: Window, places: number, draw: (place: number) => void, done?: () => void, fps: number = LENZI_FRAMES): () => void {
  let start: number | null = null;
  let cancel: () => void;
  const step = (at: number) => {
    start ??= at;
    const place = Math.min(places, Math.floor(((at - start) * fps) / 1000 + 0.05));
    draw(place);
    if (place >= places) done?.();
    else cancel = lenziNextFrame(view, step, fps);
  };
  cancel = lenziNextFrame(view, step, fps);
  return () => cancel();
}
