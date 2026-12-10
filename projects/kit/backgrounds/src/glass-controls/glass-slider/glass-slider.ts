import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, booleanAttribute, computed, contentChild, effect, inject, input, model, numberAttribute, signal, untracked, viewChild } from '@angular/core';

import { LenziGlassKnob, LenziKnobShape } from '../glass-knob/glass-knob';

/** The wave's line, px. */
const WAVE_STROKE = 4;

/** How long the thumb stays glass after it is let go, ms. */
const SETTLE = 260;

/**
 * Dragged past an end, the thumb follows less and less, like a rubber band, never further than this share of its glass's
 * width; let go, it springs back to the end (lenzi, 2026-11-26: "anche le barre di scorrimento devono avere il
 * comportamento a molla", as the switch's thumb).
 */
export const SLIDER_OVERSHOOT = 0.4;

/**
 * One length of the wave's line as a picture in px of the screen, each px as much of the line as covers it (lenzi,
 * 2026-11-27, on a screen of density 1: "ma ste scalette sull'onda?"). Drawn by the browser from an SVG, the line was the
 * GPU's: its antialiasing takes four samples a px, so a gentle slope came out in steps of a quarter. Here each px is its
 * distance from the line's middle: within half the line's width all line, a px past it none, a mix between. The line is
 * the SVG's: two quadratic halves, their control points at twice the amplitude (a parabola each, up then down).
 */
export function waveCoverage(length: number, amplitude: number, density: number): { width: number; height: number; alpha: Uint8ClampedArray } {
  const tall = 2 * amplitude + WAVE_STROKE;
  const width = Math.max(1, Math.round(length * density));
  const height = Math.max(1, Math.round(tall * density));
  // px of the picture for each px of the page, across and down (a whole number of px a length: the lengths meet)
  const across = width / length;
  const down = height / tall;
  const radius = (WAVE_STROKE / 2) * Math.min(across, down);
  // the line's middle as points close together, in px of the picture, from half a length before to half after (a px
  // near an end is nearest the next length's line)
  const per = Math.max(32, Math.ceil(width * 4));
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = -per / 2; i <= per + per / 2; i++) {
    const x = (i / per) * length;
    const phase = ((x % length) + length) % length;
    const half = phase < length / 2 ? 1 : -1;
    const u = (phase % (length / 2)) / (length / 2);
    xs.push(x * across);
    ys.push((tall / 2 - half * 4 * amplitude * u * (1 - u)) * down);
  }
  const alpha = new Uint8ClampedArray(width * height);
  const step = xs[1]! - xs[0]!;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      // the segments within reach across
      const from = Math.max(0, Math.floor((px - radius - 2 - xs[0]!) / step));
      const to = Math.min(xs.length - 2, Math.ceil((px + radius + 2 - xs[0]!) / step));
      let nearest = Infinity;
      for (let k = from; k <= to; k++) {
        const ax = xs[k]!;
        const ay = ys[k]!;
        const dx = xs[k + 1]! - ax;
        const dy = ys[k + 1]! - ay;
        const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
        nearest = Math.min(nearest, Math.hypot(px - ax - t * dx, py - ay - t * dy));
      }
      alpha[y * width + x] = Math.round(255 * Math.min(1, Math.max(0, radius + 0.5 - nearest)));
    }
  }
  return { width, height, alpha };
}

/** The wave's pictures made, by length, amplitude and density (every wavy slider of a page shares them). */
const WAVES = new Map<string, string>();

/** The wave's mask: its picture (`waveCoverage`), or where there is no canvas to make one, the SVG the browser draws. */
function waveImage(document: Document, length: number, amplitude: number, density: number): string {
  const key = `${length}|${amplitude}|${density}`;
  const known = WAVES.get(key);
  if (known) return known;
  const { width, height, alpha } = waveCoverage(length, amplitude, density);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext?.('2d');
  let image: string;
  if (context) {
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < alpha.length; i++) pixels[i * 4 + 3] = alpha[i]!;
    context.putImageData(new ImageData(pixels, width, height), 0, 0);
    image = `url("${canvas.toDataURL()}")`;
  } else {
    const tall = 2 * amplitude + WAVE_STROKE;
    const middle = tall / 2;
    const path = `M0 ${middle} Q${length / 4} ${middle - 2 * amplitude} ${length / 2} ${middle} T${length} ${middle}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${length}" height="${tall}" viewBox="0 0 ${length} ${tall}"><path d="${path}" fill="none" stroke="black" stroke-width="${WAVE_STROKE}" stroke-linecap="round"/></svg>`;
    image = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }
  if (WAVES.size >= 16) WAVES.delete(WAVES.keys().next().value!);
  WAVES.set(key, image);
  return image;
}

/** A thumb's shape: a lying capsule (Apple's), a circle, an upright bar (Android's), or a blob's (`LenziKnobShape`). */
export type LenziSliderThumb = LenziKnobShape;


/**
 * A slider the way Apple's is, built as kube.io's (lenzi, 2026-11-25: "implementa gli slider ... nel kit come quelli di
 * apple"): a thin capsule rail filled with the accent up to the value; a solid thumb that, dragged, gives way to a larger
 * thumb of Liquid Glass (you see the rail and its fill through it, its sides bending what is around); let go, it is solid
 * again. Both shapes are the page's to choose (lenzi: "la forma dei knob dovrebbe essere configurabile, sia quello di
 * vetro nell'animazione che quello che poi è solido"), and the fill may be a wave, Android's music player's ("una barra
 * ondulata come su android per la musica"). A tap on the rail jumps there; the arrow keys step, Page Up/Down by ten
 * steps, Home and End to the ends.
 */
@Component({
  selector: 'lenzi-glass-slider',
  imports: [LenziGlassKnob],
  templateUrl: './glass-slider.html',
  styleUrl: './glass-slider.css',
})
export class LenziGlassSlider {
  /** The value: `[(value)]`. */
  readonly value = model(0);
  readonly min = input(0, { transform: numberAttribute });
  readonly max = input(100, { transform: numberAttribute });
  readonly step = input(1, { transform: numberAttribute });
  /** What it sets, for a screen reader. */
  readonly label = input.required<string>();
  /** How the value reads aloud ("40 %"); the number by default. */
  readonly valueText = input<string | null>(null);
  readonly disabled = input(false, { transform: booleanAttribute });
  /** The solid thumb's shape. */
  readonly thumb = input<LenziSliderThumb>('capsule');
  /** The glass thumb's shape, while it is dragged. */
  readonly lens = input<LenziSliderThumb>('capsule');
  /** The rail: a line, or the fill as a wave (Android's music player). */
  readonly track = input<'line' | 'wave'>('line');
  /** The wave's height above and below its middle, px. */
  readonly waveAmplitude = input(3, { transform: numberAttribute });
  /** One wave's length, px. */
  readonly waveLength = input(28, { transform: numberAttribute });
  /** The wave flows along (as music plays); false: still. */
  readonly waveMoving = input(true, { transform: booleanAttribute });
  /**
   * Still, the wave lies down into a straight line, and rises again when it flows (lenzi, 2026-12-10, Spowk's player:
   * "Quando si ferma fai diventare la barra dritta"; Android's player does so when paused).
   */
  readonly waveFlatWhenStill = input(false, { transform: booleanAttribute });
  /**
   * How loud it is now, 0 to 1: the wave's height follows it, 0 a straight line (lenzi, 2026-12-10, Spowk's player:
   * "facciamo che la barra è dinamica per il suono"). The app gives it a few times a second; the wave eases to each.
   */
  readonly waveLevel = input(1, { transform: numberAttribute });

  private readonly document = inject(DOCUMENT);
  /** The screen's density (its px for each px of the page), followed (a window moved to another screen, a zoom). */
  private readonly density = signal(1);

  /** The wave's line, 4 px thick, as a mask of one length (the fill shows through it, repeated along). */
  protected readonly waveMask = computed(() => {
    const length = Math.max(8, this.waveLength());
    const amplitude = this.waveShown();
    return { image: waveImage(this.document, length, amplitude, this.density()), length, height: 2 * amplitude + WAVE_STROKE };
  });

  /** The wave's height now, px: its amplitude, or on its way to and from flat (`waveFlatWhenStill`). */
  private readonly waveShown = signal(-1);

  protected readonly active = signal(false);
  protected readonly dragging = signal(false);
  /** How far past an end the thumb is pulled now, px (the rubber band; 0 within the ends, and once let go). */
  protected readonly over = signal(0);
  /** Where the value is along the track, 0 to 1. */
  protected readonly fraction = computed(() => {
    const span = this.max() - this.min();
    return span > 0 ? Math.min(1, Math.max(0, (this.value() - this.min()) / span)) : 0;
  });

  /** The rail itself (inside the track's room for its thumbs): where the values lie. */
  private readonly line = viewChild.required<ElementRef<HTMLElement>>('line');
  /** The knob the page gives (`<lenzi-glass-knob>` as its content), or its own. */
  private readonly given = contentChild(LenziGlassKnob);
  private readonly own = viewChild(LenziGlassKnob);
  protected readonly hasKnob = computed(() => !!this.given());
  private readonly knob = computed(() => this.given() ?? this.own() ?? null);
  /** Room at its ends for its knob's lens, px: half of it. */
  protected readonly room = computed(() => (this.knob()?.lensSize().width ?? 0) / 2);
  /** Its knob's width at rest, px: the line's fill reaches almost to its far end. */
  protected readonly knobWidth = computed(() => this.knob()?.size().width ?? 0);
  protected readonly focused = signal(false);
  private settle: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // its knob is held while it is active (dragged, and a moment after), and shows the focus ring with the slider's
    effect(() => this.knob()?.held.set(this.active()));
    effect(() => this.knob()?.focused.set(this.focused()));
    // the screen's density now, and again when it changes (the wave's picture is in its px)
    const view = this.document.defaultView;
    let query: MediaQueryList | null = null;
    const watch = () => {
      const density = view?.devicePixelRatio || 1;
      this.density.set(density);
      query?.removeEventListener?.('change', watch);
      query = view?.matchMedia?.(`(resolution: ${density}dppx)`) ?? null;
      query?.addEventListener?.('change', watch);
    };
    watch();
    inject(DestroyRef).onDestroy(() => query?.removeEventListener?.('change', watch));
    // the wave lying down and rising again, and following how loud it is: 280 ms to each height, eased, in quarter px
    // steps (each step's picture made once, shared)
    const reduced = !!view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame: number | null = null;
    effect(() => {
      const level = Math.min(1, Math.max(0, Number.isFinite(this.waveLevel()) ? this.waveLevel() : 1));
      const target = this.waveFlatWhenStill() && !this.waveMoving() ? 0 : Math.max(0, this.waveAmplitude()) * level;
      if (frame !== null) view?.cancelAnimationFrame(frame);
      const from = untracked(this.waveShown);
      if (from < 0 || reduced || !view) {
        this.waveShown.set(target);
        return;
      }
      // its start the first frame's time (the frames' clock, which may not be performance.now()'s)
      let start: number | null = null;
      const step = (now: number) => {
        start ??= now;
        const t = Math.min(1, Math.max(0, (now - start) / 280));
        const eased = t * t * (3 - 2 * t);
        this.waveShown.set(Math.round((from + (target - from) * eased) * 4) / 4);
        frame = t < 1 ? view.requestAnimationFrame(step) : null;
      };
      frame = view.requestAnimationFrame(step);
    });
    inject(DestroyRef).onDestroy(() => frame !== null && view?.cancelAnimationFrame(frame));
  }

  protected down(event: PointerEvent): void {
    if (this.disabled() || event.button !== 0) return;
    // no text selection and no drag of the browser's own while it is dragged (either takes the pointer away: lenzi,
    // 2026-11-26, "quando dragghi (spesso tornando indietro) il dragging si disabilita del tutto"); the focus still comes
    event.preventDefault();
    (event.currentTarget as HTMLElement).focus?.({ preventScroll: true });
    // Keep the pointer's moves while it is held (a pointer the browser does not know, a test's or a probe's, is let be).
    try {
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } catch {
      /* not a live pointer */
    }
    if (this.settle) clearTimeout(this.settle);
    this.active.set(true);
    this.dragging.set(true);
    this.setFrom(event.clientX);
  }

  protected move(event: PointerEvent): void {
    if (!this.dragging()) return;
    // let go where it could not tell (outside the window, a frame): the button is up, so is the drag
    if (event.pointerType === 'mouse' && event.buttons === 0) return this.up();
    this.setFrom(event.clientX);
  }

  protected up(): void {
    if (!this.dragging()) return;
    this.dragging.set(false);
    // back to the end, as a spring (the thumbs' transition)
    this.over.set(0);
    this.letGo();
  }

  /**
   * Focused: its knob shows the ring only when the keyboard brought it here (lenzi, 2026-12-01, the white knob after a
   * drag: "questo inoltre ha una linea attorno per qualche ragione": a tap focuses it too, and the ring stayed).
   */
  protected focusedBy(event: FocusEvent): void {
    const target = event.target as HTMLElement | null;
    let byKeyboard = true;
    try {
      byKeyboard = target?.matches?.(':focus-visible') ?? true;
    } catch {
      /* a browser that does not know :focus-visible: the ring, as before */
    }
    this.focused.set(byKeyboard);
  }

  protected key(event: KeyboardEvent): void {
    if (this.disabled()) return;
    // the keyboard is in use now: the ring, as it moves
    this.focused.set(true);
    const step = this.step();
    const moves: Record<string, number> = {
      ArrowRight: step,
      ArrowUp: step,
      ArrowLeft: -step,
      ArrowDown: -step,
      PageUp: step * 10,
      PageDown: -step * 10,
      Home: -Infinity,
      End: Infinity,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    this.set(this.value() + moves[event.key]!);
  }

  /** The value at a point of the screen; past an end, the value stays at it and the thumb stretches (a rubber band). */
  private setFrom(x: number): void {
    const box = this.line().nativeElement.getBoundingClientRect();
    const fraction = box.width > 0 ? (x - box.left) / box.width : 0;
    this.set(this.min() + fraction * (this.max() - this.min()));
    const past = (fraction < 0 ? fraction : fraction > 1 ? fraction - 1 : 0) * box.width;
    const most = Math.max(1, (this.knob()?.lensSize().width || 40) * SLIDER_OVERSHOOT);
    this.over.set(Math.sign(past) * most * (1 - Math.exp(-Math.abs(past) / most)));
  }

  /** A value on a step, inside the ends. */
  private set(raw: number): void {
    const step = this.step() > 0 ? this.step() : 1;
    const stepped = this.min() + Math.round((raw - this.min()) / step) * step;
    const value = Math.min(this.max(), Math.max(this.min(), Number(stepped.toFixed(10))));
    if (value !== this.value()) this.value.set(value);
  }

  private letGo(): void {
    if (this.settle) clearTimeout(this.settle);
    this.settle = setTimeout(() => this.active.set(false), SETTLE);
  }
}
