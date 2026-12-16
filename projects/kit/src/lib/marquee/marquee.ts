import {
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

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

/** A run that is no longer the last one: it stops where it is. */
const STOPPED = Symbol('stopped');

/**
 * One line of text, a title, that never wraps and is never cut with "…" (lenzi, 2026-12-15, Spowk's cards: "metti testo
 * scorrevole su una sola linea con fade ambo i lati se il titolo é troppo lungo"). When it fits it stands still, with no
 * fade. When it does not, it rests at its start (a fade on the right), slides slowly to its end at a constant speed
 * (a fade on both sides), rests there (a fade on the left) and slides back. With reduced motion it never moves: its
 * start and a fade on the right. Its letters' tails (g, y, p, j) are never cut: they may hang over the line under it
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

  /** How far the line must move to show its end, px: 0 when it fits. */
  protected readonly distance = signal(0);
  protected readonly at = signal<LenziMarqueeAt>('start');

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly line = viewChild.required<ElementRef<HTMLElement>>('line');
  /** Reduced motion asked by the system. */
  private readonly still = signal(false);
  /** On the screen: out of it, it stops. */
  private readonly seen = signal(true);
  /** The browser moves things (Web Animations): not where there is no window to ask (a server, the tests' jsdom). */
  private readonly canMove = signal(false);

  /** Where the line is: px moved to the left, 0 at its start, `distance` at its end. */
  private x = 0;
  /** The last run: an older one stops at its next step. */
  private run = 0;
  private moving: Animation | null = null;
  private waiting: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const line = this.line().nativeElement;
      // its size and the box's, measured again whenever either changes (the card grows, the font arrives, new words);
      // offsetWidth: a layout's, a scale on the card does not change it
      const measure = () => this.distance.set(lenziMarqueeDistance(line.offsetWidth, this.host.clientWidth));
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
      const overflow = this.distance() > 0;
      const moves = this.canMove() && !this.still() && this.seen();
      const go = overflow && moves && this.running() && this.speed() > 0;
      this.pause();
      // stopped while it shows (hovered no more, paused): back to its start at its speed; else at once
      untracked(() => (go ? this.start() : this.stop(overflow && moves)));
    });

    destroyRef.onDestroy(() => {
      this.run++;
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
      this.at.set('start');
    } else if (!glide) {
      this.place(0);
      this.at.set('start');
    } else {
      this.move(run, 0).then(
        () => this.at.set('start'),
        (error: unknown) => {
          if (error !== STOPPED) throw error;
        },
      );
    }
  }

  /** At an end it rests, then slides to the other; on its way (its box changed) it goes on to the end. */
  private async loop(run: number): Promise<void> {
    try {
      for (;;) {
        const distance = this.distance();
        if (this.x === 0 || this.x >= distance) {
          this.at.set(this.x === 0 ? 'start' : 'end');
          await this.wait(run);
        }
        await this.move(run, this.x >= this.distance() ? 0 : this.distance());
      }
    } catch (error) {
      if (error !== STOPPED) throw error;
    }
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
    this.at.set('moving');
    const line = this.line().nativeElement;
    const animation = line.animate([{ translate: `${-from}px 0` }, { translate: `${-to}px 0` }], {
      duration: lenziMarqueeDuration(to - from, this.speed()),
      easing: 'linear',
      fill: 'forwards',
    });
    this.moving = animation;
    try {
      await animation.finished;
    } catch {
      throw STOPPED; // cancelled: halt() has kept where it got to
    }
    if (run !== this.run) throw STOPPED;
    this.moving = null;
    this.place(to);
    animation.cancel();
  }

  /** Stops what it is doing; a slide cut short leaves the line where it got to. */
  private halt(): void {
    clearTimeout(this.waiting);
    this.waiting = undefined;
    const animation = this.moving;
    if (!animation) return;
    this.moving = null;
    const now = parseFloat(getComputedStyle(this.line().nativeElement).translate);
    this.place(Number.isFinite(now) ? Math.max(0, -now) : 0);
    animation.cancel();
  }

  private place(x: number): void {
    this.x = x;
    this.line().nativeElement.style.translate = x ? `${-x}px 0` : '';
  }
}
