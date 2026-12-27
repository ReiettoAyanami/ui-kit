import { Component, ElementRef, booleanAttribute, computed, inject, input, signal, viewChild } from '@angular/core';

/** How a cover fills a box not as square as itself (a wide or tall cell). */
export type LenziCoverFit = 'center' | 'focus' | 'whole';
import { identityColor } from '@lenzi/ui-kit';
import { LenziFrostPicture } from '@lenzi/ui-kit/backgrounds';

import { lenziDecoded, lenziPictureTurn } from '../picture-turns';

/** Where pictures' details are, by address: the same cover on two cards, or shown again, is read once (the last 200). */
const FOCUSES = new Map<string, { x: number; y: number }>();
const FOCUSES_SIZE = 200;

/** A number of its own for a text (the same text, the same number), for a cover's colours. */
export function lenziSeedOf(text: string): number {
  let seed = 0;
  for (const char of text) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  return seed;
}

/** The Type cover's two colours, from its id (or its name): of the kit's identity band, always the same. */
/**
 * Where a picture's detail is, 0 to 1 each way: the centre of its edge energy (how much each pixel differs from its
 * neighbours, the colourful ones weighed more), pushed away from the middle a little, as a cover's subject is where it
 * is busiest. `pixels` is RGBA, `size` by `size`.
 */
export function lenziFocusOf(pixels: Uint8ClampedArray, size: number): { x: number; y: number } {
  let total = 0;
  let sx = 0;
  let sy = 0;
  const luma = (i: number) => pixels[i]! * 0.3 + pixels[i + 1]! * 0.59 + pixels[i + 2]! * 0.11;
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const i = (y * size + x) * 4;
      const edge = Math.abs(luma(i + 4) - luma(i - 4)) + Math.abs(luma(i + size * 4) - luma(i - size * 4));
      const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!;
      const saturation = Math.max(r, g, b) - Math.min(r, g, b);
      const weight = (edge * (1 + saturation / 255)) ** 2;
      total += weight;
      sx += weight * x;
      sy += weight * y;
    }
  }
  if (!total) return { x: 0.5, y: 0.5 };
  const push = (c: number) => Math.min(1, Math.max(0, (c - 0.5) * 1.6 + 0.5));
  return { x: push(sx / total / (size - 1)), y: push(sy / total / (size - 1)) };
}

export function lenziTypeTones(key: string): { a: string; b: string } {
  const seed = lenziSeedOf(key);
  return { a: identityColor(seed % 997), b: identityColor((seed >> 7) % 991) };
}

/** The longest side of the small picture a frost blurs, px. */
const SMALL = 160;

/**
 * The Type cover drawn on a canvas, without its grain (a blur makes it even): the two gradients of its CSS, their
 * colours as the browser worked them out. Keep it as `.type` in cover-art.css.
 */
function drawType(context: CanvasRenderingContext2D, width: number, height: number, type: HTMLElement): void {
  const view = type.ownerDocument.defaultView!;
  const css = view.getComputedStyle(type).backgroundImage;
  const [glow, , from, to] = css.match(/(?:rgba?|color|oklch|oklab|lab|lch|hsla?)\([^()]*\)/g) ?? [];
  if (!glow || !from || !to) return;
  // 160deg: through the middle, as long as reaches the corners
  const angle = (160 * Math.PI) / 180;
  const half = (Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle))) / 2;
  const line = context.createLinearGradient(width / 2 - Math.sin(angle) * half, height / 2 + Math.cos(angle) * half, width / 2 + Math.sin(angle) * half, height / 2 - Math.cos(angle) * half);
  line.addColorStop(0, from);
  line.addColorStop(1, to);
  context.fillStyle = line;
  context.fillRect(0, 0, width, height);
  // a circle at 25% 20% as far as the farthest corner, gone at 60% of the way: the colour itself fades (CSS mixes with
  // its alpha, a canvas does not: so to the same colour, clear)
  const x = width * 0.25;
  const y = height * 0.2;
  const round = context.createRadialGradient(x, y, 0, x, y, Math.hypot(width - x, height - y) * 0.6);
  round.addColorStop(0, glow);
  round.addColorStop(1, `rgb(from ${glow} r g b / 0)`);
  context.fillStyle = round;
  context.fillRect(0, 0, width, height);
}

/**
 * A cover (lenzi, 2026-12-11, Spowk's home, chosen on the catalog's Spowk covers page: "C · Type cover"): the picture,
 * or, when there is none or it does not load, a grainy gradient of its own with its name set on it, as Spotify's
 * mixes. Its colours come from its id, so the same thing is the same colours everywhere.
 */
@Component({
  selector: 'lenzi-cover-art',
  templateUrl: './cover-art.html',
  styleUrl: './cover-art.css',
  host: {
    '[class.round]': 'round()',
    '[class.fill]': 'fill()',
    '[attr.data-fit]': 'fit()',
    '[style.--lenzi-cover-a]': 'tones().a',
    '[style.--lenzi-cover-b]': 'tones().b',
  },
})
export class LenziCoverArt {
  /** The picture's address; none (or one that does not load): the Type cover. */
  readonly src = input<string | null | undefined>(null);
  /** What it is the cover of: set on the Type cover. */
  readonly name = input.required<string>();
  /** Its id, for its colours; none: its name. */
  readonly id = input<string | null>(null);
  /** The name on the Type cover; false where the name is already beside it (a card's title). */
  readonly named = input(true, { transform: booleanAttribute });
  /** Round: a person. */
  readonly round = input(false, { transform: booleanAttribute });
  /** As large as what holds it, any shape, no corners of its own (the cover all over a card). */
  readonly fill = input(false, { transform: booleanAttribute });

  /**
   * How it fills a box not as square as itself (lenzi, 2026-12-15: "le foto si tagliano male"; proposals on the
   * catalog's Spowk covers in cells page): `center`, cut round its middle; `focus`, cut round where its detail is
   * (`lenziFocusOf`, read from the picture once it loads; its middle if the picture may not be read); `whole`, all of
   * it, over a blurred copy of itself that fills the rest.
   */
  readonly fit = input<LenziCoverFit>('center');

  /** Where its detail is, once read (focus only). */
  private readonly focus = signal<{ src: string; x: number; y: number } | null>(null);
  /** Ready to show: cut round its middle, or (focus) once it knows where its detail is. */
  protected readonly ready = computed(() => this.fit() !== 'focus' || this.focus()?.src === this.shown());
  protected readonly position = computed(() => {
    const focus = this.focus();
    return this.fit() === 'focus' && focus && focus.src === this.shown() ? `${Math.round(focus.x * 100)}% ${Math.round(focus.y * 100)}%` : null;
  });

  /**
   * Reads where the picture's detail is, on a copy of its own (a picture from elsewhere that may not be read: its
   * middle). Whatever its fit, as it loads: the fit may turn to focus after (a choice read later), and a focused cover
   * waits for it.
   */
  protected look(src: string): void {
    if (this.focus()?.src === src) return;
    const known = FOCUSES.get(src);
    if (known) {
      this.focus.set({ src, ...known });
      return;
    }
    const copy = new Image();
    copy.crossOrigin = 'anonymous';
    const middle = () => this.focus.set({ src, x: 0.5, y: 0.5 });
    const read = () => {
      try {
        const size = 40;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return middle();
        context.drawImage(copy, 0, 0, size, size);
        const focus = lenziFocusOf(context.getImageData(0, 0, size, size).data, size);
        FOCUSES.set(src, focus);
        if (FOCUSES.size > FOCUSES_SIZE) FOCUSES.delete(FOCUSES.keys().next().value!);
        this.focus.set({ src, ...focus });
      } catch {
        // a picture from a place that does not let it be read: cut round its middle
        middle();
      }
    };
    copy.onerror = middle;
    // decoded off the page's thread, then read at its turn: never many in one frame of a scroll
    copy.onload = () => void lenziDecoded(copy).then(() => lenziPictureTurn(read));
    copy.src = src;
  }

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly type = viewChild<ElementRef<HTMLElement>>('type');
  /** The picture loaded, small: what a frost over it blurs (160 px at most, more than a blur shows). */
  private readonly small = signal<{ src: string; canvas: HTMLCanvasElement } | null>(null);
  /**
   * What it shows, for a frost over it (`LenziFrost`'s `picture`) to blur once instead of live; null while its picture
   * loads, and with `whole` (a picture over another).
   */
  readonly picture = computed<LenziFrostPicture | null>(() => {
    const src = this.shown();
    if (!src) {
      const type = this.type()?.nativeElement;
      return type ? { element: this.host, draw: (context, width, height) => drawType(context, width, height, type) } : null;
    }
    const small = this.small();
    if (small?.src !== src || !this.ready() || this.fit() === 'whole') return null;
    const [x, y] = (this.position() ?? '50% 50%').split(' ').map((at) => parseFloat(at) / 100) as [number, number];
    return {
      element: this.host,
      draw: (context, width, height) => {
        // as object-fit: cover, at its object-position
        const { canvas } = small;
        const scale = Math.max(width / canvas.width, height / canvas.height);
        context.drawImage(canvas, (width - canvas.width * scale) * x, (height - canvas.height * scale) * y, canvas.width * scale, canvas.height * scale);
      },
    };
  });

  /** Its picture came: where its detail is, and a small one for a frost over it, at their turns. */
  protected loaded(src: string, image: HTMLImageElement): void {
    this.look(src);
    if (this.small()?.src === src) return;
    void lenziDecoded(image).then(() =>
      lenziPictureTurn(() => {
        const { naturalWidth: width, naturalHeight: height } = image;
        if (this.shown() !== src || !width || !height) return;
        const scale = Math.min(1, SMALL / Math.max(width, height));
        const canvas = image.ownerDocument.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return;
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        this.small.set({ src, canvas });
      }),
    );
  }

  /** The picture that did not load. */
  protected readonly failed = signal<string | null>(null);
  protected readonly shown = computed(() => {
    const src = this.src();
    return src && src !== this.failed() ? src : null;
  });
  protected readonly tones = computed(() => lenziTypeTones(this.id() ?? this.name()));
}
