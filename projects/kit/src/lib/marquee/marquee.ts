import {
  Component,
  DOCUMENT,
  computed,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { LENZI_FRAMES, lenziSteps } from '../util/frame-clock';

/** Where a line that does not fit is: at its start, on its way, at its end. */
export type LenziMarqueeAt = 'start' | 'moving' | 'end';

/** How far a line `text` px wide must move to show its end in a box `box` px wide: 0 when it fits. */
export function lenziMarqueeDistance(text: number, box: number): number {
  const over = text - box;
  return over > 0.5 ? Math.ceil(over) : 0;
}

/** How long a move of `distance` px takes at `speed` px a second, in ms: the same speed for every length. */
export function lenziMarqueeDuration(distance: number, speed: number): number {
  return speed > 0 ? (Math.abs(distance) / speed) * 1000 : 0;
}

/** How many places a second it slides through: about half a px each at its speed, as a 60 Hz screen shows it. */
export const LENZI_MARQUEE_FPS = LENZI_FRAMES;

/** How long its fade out at its end, and in again at its start, takes (ms). */
export const LENZI_MARQUEE_BACK_MS = 200;

/** How much of it is seen `place` steps into its fade: slow at first on its way out, slow at last on its way in. */
export function lenziMarqueeFade(place: number, places: number, coming: boolean): number {
  return 1 - (coming ? 1 - place / places : place / places) ** 1.7;
}

/** The fades at its sides come and go in 300 ms, on an ease held 60 times a second. */
const SIDES = [0, 0.038, 0.113, 0.221, 0.346, 0.468, 0.576, 0.666, 0.741, 0.802, 0.852, 0.893, 0.925, 0.95, 0.969, 0.983, 0.993, 0.998, 1];
/** How much of the fade there is at its left and at its right. */
const SIDES_AT: Record<LenziMarqueeAt, readonly [number, number]> = { start: [0, 1], moving: [1, 1], end: [1, 0] };

/** A run that is no longer the last one: it stops where it is. */
const STOPPED = Symbol('stopped');

/**
 * One line of text, a title, that never wraps and is never cut with "…" (lenzi, 2026-12-15, Spowk's cards: "metti testo
 * scorrevole su una sola linea con fade ambo i lati se il titolo é troppo lungo"). When it fits it stands still, with no
 * fade. When it does not, it rests at its start (a fade on the right), slides slowly to its end at a constant speed
 * (a fade on both sides), rests there (a fade on the left), fades back to its start and again. With reduced motion it never moves by
 * itself: its start and a fade on the right; it slides only while it is asked to (`asked`): its card pointed at or focused
 * (lenzi, 2026-12-19: "questi dovrebbero ancora essere scorrevoli"), or titles said to slide always (2026-12-21: "ti ho
 * detto di fare questi a scorrimento orizzontale"). Its letters' tails (g, y, p, j) are
 * never cut: they may hang over the line under it
 * ("permetti ai titoli di andare sotto i sottotitoli, tipo una g che overlappa"). Its font is the one it is in.
 */
@Component({
  selector: 'lenzi-marquee',
  templateUrl: './marquee.html',
  styleUrl: './marquee.css',
  host: {
    '[attr.data-overflow]': "distance() > 0 ? '' : null",
    '[attr.data-at]': 'at()',
    '[style.--lenzi-marquee-fade]': "fade() === null ? null : fade() + 'px'",
  },
})
export class LenziMarquee {
  /** Whether it slides when it does not fit: always (the default), or while its page says so (hovered, playing). */
  readonly running = input(true);
  /** Its speed, px a second, the same for a short overflow and a long one. */
  readonly speed = input(32);
  /** How long it rests at each end, ms. */
  readonly pause = input(1600);
  /** How wide the fade at a side is, px; by default three quarters of the text's size (0.75em). */
  readonly fade = input<number | null>(null);
  /** Asked for: its card pointed at or focused, or titles said to slide always. With reduced motion, it slides only then (and while `running`). */
  readonly asked = input(false);

  /** How far the line must move to show its end, px: 0 when it fits. */
  protected readonly distance = signal(0);
  /** Too long: what starts and stops it (a new measure of the same overflow never makes it rest again from its start). */
  private readonly overflows = computed(() => this.distance() > 0);
  protected readonly at = signal<LenziMarqueeAt>('start');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly line = viewChild.required<ElementRef<HTMLElement>>('line');
  /** Reduced motion asked by the system. */
  private readonly still = signal(false);
  /** On the screen: out of it, it stops. */
  private readonly seen = signal(true);
  /** The browser moves things (one with Web Animations): not where there is no window to ask (a server, the tests' jsdom). */
  private readonly canMove = signal(false);

  /** Where the line is: px moved to the left, 0 at its start, `distance` at its end. */
  private x = 0;
  /** The last run: an older one stops at its next step. */
  private run = 0;
  private moving = false;
  /** The line while it fades back to its start. */
  private faded: HTMLElement | null = null;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  /** Stops its slide or its fade, and the run that waits for it. */
  private unclock: (() => void) | null = null;
  /** The fades at its sides as they are now, and what stops their change. */
  private sides: readonly [number, number] = SIDES_AT.start;
  private unside: (() => void) | null = null;
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly zone = inject(NgZone);

  constructor() {
    const view = this.view;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const line = this.line().nativeElement;
      // its size and the box's, measured again whenever either changes (the card grows, the font arrives, new words);
      // offsetWidth: a layout's, a scale on the card does not change it
      const measure = () => {
        const distance = lenziMarqueeDistance(line.offsetWidth, this.host.clientWidth);
        this.distance.set(distance);
        // resting past a new, shorter end: at that end (on its way, the slide gets there by itself)
        if (!this.moving && this.x > distance && distance > 0) this.place(distance);
      };
      measure();
      if (!view) return;
      if (view.ResizeObserver) {
        const sizes = new view.ResizeObserver(measure);
        sizes.observe(this.host);
        sizes.observe(line);
        destroyRef.onDestroy(() => sizes.disconnect());
      }
      if (view.IntersectionObserver) {
        const screen = new view.IntersectionObserver((entries) => this.seen.set(entries.at(-1)?.isIntersecting ?? true));
        screen.observe(this.host);
        destroyRef.onDestroy(() => screen.disconnect());
      }
      const motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
      if (motion) {
        this.still.set(motion.matches);
        const change = (event: MediaQueryListEvent) => this.still.set(event.matches);
        motion.addEventListener('change', change);
        destroyRef.onDestroy(() => motion.removeEventListener('change', change));
      }
      this.canMove.set(typeof line.animate === 'function');
    });

    effect(() => {
      const overflow = this.overflows();
      const moves = this.canMove() && (!this.still() || this.asked()) && this.seen();
      const go = overflow && moves && this.running() && this.speed() > 0;
      this.pause();
      // stopped while it shows (hovered no more, paused): back to its start at its speed; else at once
      untracked(() => (go ? this.start() : this.stop(overflow && moves)));
    });

    destroyRef.onDestroy(() => {
      this.run++;
      this.unside?.();
      this.halt();
    });
  }

  private start(): void {
    const run = ++this.run;
    this.halt();
    this.x = Math.min(this.x, this.distance());
    void this.loop(run);
  }

  private stop(glide: boolean): void {
    const run = ++this.run;
    this.halt();
    if (this.x === 0) {
      this.goes('start');
    } else if (!glide) {
      this.place(0);
      this.goes('start');
    } else {
      this.move(run, 0).then(
        () => this.goes('start'),
        (error: unknown) => {
          if (error !== STOPPED) throw error;
        },
      );
    }
  }

  /**
   * At its start it rests, slides to its end, rests there, then comes back to its start by a quick fade, and again
   * (lenzi, 2026-12-19, of titles seen cut halfway: "che questi scorrano di lato": read from the start to the end each
   * time, never sliding back through the middle); on its way (its box changed) it goes on to the end.
   */
  private async loop(run: number): Promise<void> {
    try {
      for (;;) {
        if (this.x === 0) {
          this.goes('start');
          await this.wait(run);
        } else if (this.x >= this.distance()) {
          this.goes('end');
          await this.wait(run);
          await this.back(run);
          continue;
        }
        await this.move(run, this.distance());
      }
    } catch (error) {
      if (error !== STOPPED) throw error;
    }
  }

  /** From its end to its start: it fades out, is at its start, fades in (with reduced motion, at once). */
  private async back(run: number): Promise<void> {
    if (!this.still()) {
      const line = (this.faded = this.line().nativeElement);
      const places = Math.round((LENZI_MARQUEE_BACK_MS / 1000) * LENZI_MARQUEE_FPS);
      await this.steps(run, places, (place) => (line.style.opacity = `${lenziMarqueeFade(place, places, false)}`));
      this.place(0);
      this.goes('start');
      // it rests while it comes in: nothing waits for it
      void this.steps(run, places, (place) => (line.style.opacity = place < places ? `${lenziMarqueeFade(place, places, true)}` : '')).catch(() => undefined);
      return;
    }
    if (run !== this.run) throw STOPPED;
    this.place(0);
  }

  private wait(run: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.waiting = setTimeout(() => {
        this.waiting = undefined;
        if (run === this.run) resolve();
        else reject(STOPPED);
      }, this.pause());
    });
  }

  private async move(run: number, to: number): Promise<void> {
    const from = this.x;
    if (from === to) return;
    this.goes('moving');
    // LENZI_MARQUEE_FPS places a second, a whole number of them, not one at every frame of a faster screen: each makes the
    // browser draw again what is round it, a card's blur too (2026-12-21: at 200 Hz, 33 frames a second with no title, 78
    // with them)
    const places = Math.max(1, Math.round((lenziMarqueeDuration(to - from, this.speed()) / 1000) * LENZI_MARQUEE_FPS));
    this.moving = true;
    await this.steps(run, places, (place) => this.place(from + ((to - from) * place) / places));
    this.moving = false;
  }

  /** Moves it on the kit's clock, in the same frames as every line on the page; stopped (`halt`), it stays where it is. */
  private steps(run: number, places: number, draw: (place: number) => void): Promise<void> {
    const view = this.view;
    return new Promise((resolve, reject) => {
      this.unclock?.();
      if (!view || run !== this.run) return reject(STOPPED);
      const stop = this.zone.runOutsideAngular(() =>
        lenziSteps(view, places, draw, () => {
          this.unclock = null;
          resolve();
        }, LENZI_MARQUEE_FPS),
      );
      this.unclock = () => {
        this.unclock = null;
        stop();
        reject(STOPPED);
      };
    });
  }

  /** Where it is now: the fades at its sides go there too, softly (with reduced motion, at once: the styles' own). */
  private goes(at: LenziMarqueeAt): void {
    if (at === untracked(this.at)) return;
    this.at.set(at);
    const view = this.view;
    this.unside?.();
    this.unside = null;
    const from = this.sides;
    const to = SIDES_AT[at];
    const show = (sides: readonly [number, number] | null) => {
      this.sides = sides ?? to;
      for (const [i, name] of ['--lenzi-marquee-left', '--lenzi-marquee-right'].entries()) {
        if (sides) this.host.style.setProperty(name, `${sides[i]}`);
        else this.host.style.removeProperty(name);
      }
    };
    if (!view || this.still() || !this.canMove()) return show(null);
    show(from);
    this.unside = this.zone.runOutsideAngular(() =>
      lenziSteps(
        view,
        SIDES.length - 1,
        (place) => show([from[0] + (to[0] - from[0]) * SIDES[place]!, from[1] + (to[1] - from[1]) * SIDES[place]!]),
        () => {
          this.unside = null;
          show(null);
        },
        LENZI_MARQUEE_FPS,
      ),
    );
  }

  /** Stops what it is doing; a slide cut short leaves the line where it got to. */
  private halt(): void {
    clearTimeout(this.waiting);
    this.waiting = undefined;
    this.unclock?.();
    this.moving = false;
    this.faded?.style.removeProperty('opacity');
    this.faded = null;
  }

  private place(x: number): void {
    this.x = x;
    this.line().nativeElement.style.translate = x ? `${-x}px 0` : '';
  }
}
