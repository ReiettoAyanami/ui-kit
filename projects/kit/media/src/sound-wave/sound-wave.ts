import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, booleanAttribute, effect, inject, input, numberAttribute, untracked, viewChild } from '@angular/core';

/** How fast the wave's height reaches the level, s (the time constant of its easing). */
const EASE = 0.12;

/**
 * Where the wave is at a place along it, px from its middle line: a wave of `wavelength` whose height swells and sinks
 * along it in slow bumps that drift (two long waves multiplied), all of it as high as `height` says (0: a straight line).
 */
export function soundWaveAt(x: number, time: number, phase: number, height: number, wavelength: number): number {
  const swell = 0.6 + 0.4 * Math.sin((2 * Math.PI * x) / 170 + time * 1.1) * Math.sin((2 * Math.PI * x) / 290 - time * 0.6);
  return height * swell * Math.sin((2 * Math.PI * x) / wavelength - phase);
}

/**
 * A wave that follows the sound (lenzi, 2026-12-10, Spowk's player: "crea un nuovo componente che fa le onde dinamiche"):
 * a line, in its colour (`color`, the accent by default), that undulates as it plays: its height the sound's level, eased,
 * swelling and sinking along it in slow drifting bumps, flowing along. Silent or stopped, it lies down into a straight
 * line and stops drawing. Drawn on a canvas, as wide and tall as itself; a slider's fill (`lenziSliderFill`).
 */
@Component({
  selector: 'lenzi-sound-wave',
  templateUrl: './sound-wave.html',
  styleUrl: './sound-wave.css',
  host: { 'aria-hidden': 'true' },
})
export class LenziSoundWave {
  /** How loud it is now, 0 to 1 (a few times a second is enough: it eases between). */
  readonly level = input(1, { transform: numberAttribute });
  /** It plays: it flows; stopped, it lies flat. */
  readonly playing = input(true, { transform: booleanAttribute });
  /** Its height either side of its middle at full level, px. */
  readonly amplitude = input(5, { transform: numberAttribute });
  /** One wave's length, px. */
  readonly wavelength = input(22, { transform: numberAttribute });
  /** Its line's width, px. */
  readonly stroke = input(3.5, { transform: numberAttribute });

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** The height drawn now, px (eased towards the level), how far it has flowed, its own time. */
  private shown = 0;
  private phase = 0;
  private time = 0;

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    const destroyRef = inject(DestroyRef);
    const still = !!view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame: number | null = null;
    let last: number | null = null;
    let size = { width: 0, height: 0, density: 1 };

    const target = () => (this.playing() ? Math.min(1, Math.max(0, this.level())) * this.amplitude() : 0);

    const draw = () => {
      const canvas = this.canvas().nativeElement;
      const context = canvas.getContext('2d');
      if (!context || size.width === 0) return;
      const { width, height, density } = size;
      context.setTransform(density, 0, 0, density, 0, 0);
      context.clearRect(0, 0, width, height);
      const middle = height / 2;
      const stroke = this.stroke();
      context.lineWidth = stroke;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.strokeStyle = view?.getComputedStyle(this.host).color ?? '#fff';
      context.beginPath();
      const start = stroke / 2;
      const end = width - stroke / 2;
      const wavelength = Math.max(6, this.wavelength());
      for (let x = start; x <= end; x += 1) {
        const y = middle + soundWaveAt(x, this.time, this.phase, this.shown, wavelength);
        if (x === start) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    };

    const step = (now: number) => {
      frame = null;
      const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      const goal = target();
      this.shown = still ? goal : this.shown + (goal - this.shown) * (1 - Math.exp(-dt / EASE));
      if (!still && this.playing()) {
        this.phase += dt * 2 * Math.PI * 1.3;
        this.time += dt;
      }
      draw();
      // it goes on while it plays or is still on its way to its height; flat and stopped, it rests
      const settled = Math.abs(goal - this.shown) < 0.05;
      if (settled) this.shown = goal;
      if ((this.playing() && !still) || !settled) frame = view?.requestAnimationFrame(step) ?? null;
      else last = null;
    };

    const wake = () => {
      if (frame === null && view) frame = view.requestAnimationFrame(step);
    };

    // a new level, playing or not, another size: it moves again
    effect(() => {
      void [this.level(), this.playing(), this.amplitude(), this.wavelength(), this.stroke()];
      untracked(wake);
    });

    afterNextRender(() => {
      const canvas = this.canvas().nativeElement;
      const measure = () => {
        const box = this.host.getBoundingClientRect();
        const density = view?.devicePixelRatio || 1;
        size = { width: box.width, height: box.height, density };
        canvas.width = Math.max(1, Math.round(box.width * density));
        canvas.height = Math.max(1, Math.round(box.height * density));
        draw();
      };
      measure();
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
      observer?.observe(this.host);
      destroyRef.onDestroy(() => observer?.disconnect());
      wake();
    });

    destroyRef.onDestroy(() => frame !== null && view?.cancelAnimationFrame(frame));
  }
}
