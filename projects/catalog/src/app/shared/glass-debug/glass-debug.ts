import { Component, DOCUMENT, DestroyRef, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';

import { lenziLiveGlass } from '@lenzi/ui-kit/backgrounds';

import { CpuGlassEngine, nameOf } from '../cpu-glass/cpu-glass-engine';
import { CPU_POWERS, REFERENCE_CPU } from '../cpu-glass/cpu-power';

/** A glass outlined on the page, where it is now. */
interface Outline {
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * MOCKUP (branch cpu-glass-mockup, throwaway; lenzi, 2026-12-03: "modalitá di debug premendo F3"): F3 shows and hides
 * what the glass costs: the page's frames a second, who draws the glass and on what processor, each worker's load, each
 * glass's time, the page's photo; and every glass outlined where it is (on the GPU too).
 */
@Component({
  selector: 'app-glass-debug',
  imports: [DecimalPipe],
  templateUrl: './glass-debug.html',
  styleUrl: './glass-debug.css',
  host: { 'data-cpu-glass-ignore': '', '(window:keydown)': 'key($event)' },
})
export class GlassDebug {
  protected readonly engine = inject(CpuGlassEngine);
  private readonly document = inject(DOCUMENT);

  protected readonly open = signal(false);
  /** The page's frames a second (its own count: on the GPU too) and its slowest frame in the last second, ms. */
  protected readonly fps = signal(0);
  protected readonly worst = signal(0);
  protected readonly outlines = signal<Outline[]>([]);
  protected readonly profile = computed(() => CPU_POWERS[this.engine.power()]);
  protected readonly reference = REFERENCE_CPU;

  private frameId = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.document.defaultView?.cancelAnimationFrame(this.frameId));
  }

  protected key(event: KeyboardEvent): void {
    if (event.key !== 'F3') return;
    event.preventDefault();
    this.open.update((open) => !open);
    const view = this.document.defaultView;
    if (!view) return;
    view.cancelAnimationFrame(this.frameId);
    if (!this.open()) return;
    let frames = 0;
    let worst = 0;
    let last = view.performance.now();
    let since = last;
    const tick = (now: number) => {
      frames++;
      worst = Math.max(worst, now - last);
      last = now;
      if (now - since >= 1000) {
        this.fps.set(Math.round((frames * 1000) / (now - since)));
        this.worst.set(worst);
        frames = 0;
        worst = 0;
        since = now;
      }
      // the outlines follow the glass (it scrolls, it moves)
      if (frames % 6 === 0) {
        this.outlines.set(
          lenziLiveGlass()
            .map((surface) => ({ name: nameOf(surface.element), box: surface.element.getBoundingClientRect() }))
            .filter(({ box }) => box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < view.innerHeight)
            .map(({ name, box }) => ({ name, left: box.left, top: box.top, width: box.width, height: box.height })),
        );
      }
      this.frameId = view.requestAnimationFrame(tick);
    };
    this.frameId = view.requestAnimationFrame(tick);
  }
}
