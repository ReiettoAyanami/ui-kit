import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, booleanAttribute, effect, inject, input, numberAttribute, untracked, viewChild } from '@angular/core';

/** How fast what it shows reaches the sound's level, s (the time constant of its easing). */
const EASE = 0.1;
/** How many bars either side of where it is the sound swells, about. */
const REACH = 5;
/** How fast the dots grow into bars when it plays, and back when it stops, s (the time constant of its easing). */
const GROW = 0.18;
/** How much its curves are drawn out (lenzi, 2026-12-11: "accentua leggermente le curve"): 1, as the track is. */
const CURVE = 1.4;
/** How much taller than wide a dot is (2026-12-11: "smilza un po' in larghezza i singoli punti"): 3 px wide, 4 tall. */
const DOT = 4 / 3;

/**
 * The bars a track's loudness makes in a width (lenzi, 2026-12-10: "Sum like soundcloud man"): each bar the loudest of
 * the part of the track it stands for, 0 to 1 (at least a little: a silent part still shows a dot).
 */
export function soundBars(peaks: readonly number[], count: number): number[] {
  if (count <= 0) return [];
  if (!peaks.length) return Array.from({ length: count }, () => 0.5);
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i / count) * peaks.length);
    const to = Math.max(from + 1, Math.floor(((i + 1) / count) * peaks.length));
    let most = 0;
    for (let j = from; j < to && j < peaks.length; j++) most = Math.max(most, peaks[j]!);
    return Math.min(1, Math.max(0.08, most));
  });
}

/**
 * The bars with their curves drawn out (lenzi, 2026-12-11: "accentua leggermente le curve ... mantenendo comunque la
 * stessa altezza"): the quiet parts lower, the loudest as tall as it was.
 */
export function soundCurve(bars: readonly number[], curve = CURVE): number[] {
  const loudest = Math.max(0, ...bars);
  if (loudest <= 0) return [...bars];
  return bars.map((bar) => loudest * (bar / loudest) ** curve);
}

/**
 * How tall a bar is drawn, a share of its own (1): the played ones breathe with the sound, and round where it is the
 * sound swells them, the more the louder it is now (`level`); stopped, as the track is.
 */
export function soundSwell(index: number, at: number, level: number, played: boolean): number {
  const near = Math.exp(-(((index - at) / REACH) ** 2));
  return (played ? 0.8 + 0.2 * level : 1) * (1 + 0.45 * level * near);
}

/**
 * How far a bar reaches from the middle, a share of the room (lenzi, 2026-12-10: "rendi la barra fatta da punti che
 * diventano barre arrotondate", when it plays): its loudness, swelled, times how grown it is (0, stopped: a dot; 1,
 * playing: the track's bar).
 */
export function soundReach(peak: number, swell: number, grown: number): number {
  return peak * swell * 0.8 * grown;
}

/**
 * A track as SoundCloud shows it (lenzi, 2026-12-10, Spowk's player: "crea un nuovo componente che fa le onde
 * dinamiche", then a picture of upright bars, "Sum like soundcloud man"): upright bars, each the loudness of its part of
 * the track (`peaks`), mirrored about the middle; the played ones in its colour (`color`, the accent), the rest faint, no
 * glow. Alive with the sound: playing, its dots grow into the track's round bars, where it is they swell with how loud it
 * is now (`level`) and the played ones breathe; stopped, they shrink back to dots and it stops drawing (lenzi,
 * 2026-12-10: "punti che diventano barre arrotondate", "riduci la quantitá e rendile non glowing"). A slider's fill
 * (`lenziSliderFill`, `track="given"`).
 */
@Component({
  selector: 'lenzi-sound-wave',
  templateUrl: './sound-wave.html',
  styleUrl: './sound-wave.css',
  host: { 'aria-hidden': 'true' },
})
export class LenziSoundWave {
  /** The track's loudness along it, 0 to 1 each (any number of them: they are fitted to the bars). */
  readonly peaks = input<readonly number[]>([]);
  /** How much of it is played, 0 to 1. */
  readonly progress = input(0, { transform: numberAttribute });
  /** How loud it is now, 0 to 1 (a few times a second is enough: it eases between). */
  readonly level = input(1, { transform: numberAttribute });
  /** It plays: alive with the sound; stopped, still. */
  readonly playing = input(true, { transform: booleanAttribute });
  /** A bar's width (a dot's too) and the gap after it, px. */
  readonly bar = input(3, { transform: numberAttribute });
  readonly gap = input(6, { transform: numberAttribute });
  /**
   * How gently it moves, s (the time constants of its easing): `ease`, how fast what it shows reaches the sound's level;
   * `grow`, how fast the dots grow into bars and back. Larger is smoother (a card's: lenzi, 2026-12-15, "make the
   * animation of the bar smoother").
   */
  readonly ease = input(EASE, { transform: numberAttribute });
  readonly grow = input(GROW, { transform: numberAttribute });

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** The level shown now (eased towards the sound's while it plays, to none when it stops). */
  private shown = 0;
  /** How grown the dots are now, 0 (dots) to 1 (the track's bars): eased towards 1 while it plays, to 0 when it stops. */
  private grown = 0;

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    const destroyRef = inject(DestroyRef);
    const still = !!view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame: number | null = null;
    let last: number | null = null;
    let size = { width: 0, height: 0, density: 1 };

    const target = () => (this.playing() && !still ? Math.min(1, Math.max(0, this.level())) : 0);
    const grownTarget = () => (this.playing() ? 1 : 0);

    const draw = () => {
      const context = this.canvas().nativeElement.getContext('2d');
      if (!context || size.width === 0) return;
      const { width, height, density } = size;
      context.setTransform(density, 0, 0, density, 0, 0);
      context.clearRect(0, 0, width, height);
      const bar = Math.max(1, this.bar());
      const pitch = bar + Math.max(0, this.gap());
      const count = Math.max(1, Math.floor((width + Math.max(0, this.gap())) / pitch));
      const bars = soundCurve(soundBars(this.peaks(), count));
      const played = Math.min(1, Math.max(0, this.progress())) * count;
      const style = view?.getComputedStyle(this.host);
      const colour = style?.color ?? '#fff';
      const rest = style?.getPropertyValue('--lenzi-sound-wave-rest').trim() || 'rgb(255 255 255 / 0.28)';
      const middle = height / 2;
      const room = middle - bar / 2;
      // a dot: its round ends, a little apart (taller than wide)
      const dot = (bar * (DOT - 1)) / 2;
      context.lineWidth = bar;
      context.lineCap = 'round';
      for (const playedPart of [false, true]) {
        context.beginPath();
        for (let i = 0; i < count; i++) {
          const isPlayed = i < played;
          if (isPlayed !== playedPart) continue;
          // never less than a dot (and never nothing: the canvas drops a line of no length)
          const reach = Math.min(room, Math.max(dot, 0.05, room * soundReach(bars[i]!, soundSwell(i, played, this.shown, isPlayed), this.grown)));
          const x = i * pitch + bar / 2;
          context.moveTo(x, middle - reach);
          context.lineTo(x, middle + reach);
        }
        context.strokeStyle = playedPart ? colour : rest;
        context.stroke();
      }
    };

    const step = (now: number) => {
      frame = null;
      const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      const goal = target();
      this.shown += (goal - this.shown) * (1 - Math.exp(-dt / Math.max(0.01, this.ease())));
      const grownGoal = grownTarget();
      // with reduced motion the dots become bars at once, never growing
      this.grown = still ? grownGoal : this.grown + (grownGoal - this.grown) * (1 - Math.exp(-dt / Math.max(0.01, this.grow())));
      const settled = Math.abs(goal - this.shown) < 0.01 && Math.abs(grownGoal - this.grown) < 0.01;
      if (settled) {
        this.shown = goal;
        this.grown = grownGoal;
      }
      draw();
      // it draws while the sound or the growing moves it; stopped and settled, it rests
      if (!settled || goal > 0) frame = view?.requestAnimationFrame(step) ?? null;
      else last = null;
    };

    const wake = () => {
      if (frame === null && view) frame = view.requestAnimationFrame(step);
    };

    effect(() => {
      void [this.peaks(), this.progress(), this.level(), this.playing(), this.bar(), this.gap()];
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
