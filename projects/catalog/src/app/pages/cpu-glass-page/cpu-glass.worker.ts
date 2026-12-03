/// <reference lib="webworker" />

/*
 * MOCKUP (branch cpu-glass-mockup, throwaway): the kit's Liquid Glass drawn by the processor. One worker per glass.
 *
 * The same chain as the SVG filter of LenziLiquidSurface (liquid-surface.ts, `filterOf`), step by step, on what is
 * behind the glass (the scene's pixels and the page's photo), in px of the screen:
 *
 *   soft      = blur(behind, blur)                      frosted = blur(behind, frost)
 *   bent      = displace(soft, map, scale)              bent-frosted = displace(frosted, map, scale)
 *   refracted = tint over saturate(bent-frosted or bent)
 *   light     = what is behind round each point (blur reach), its colour halfway to white, its alpha its brightness
 *               (or how much brighter it is than round it: lightAround), eased (LIGHT_EASE)
 *   taper     = (core·glint + core·light − core)^softness;  lit-line = light in taper
 *   coloured  = saturate(around, specularSaturation) in lit-line, over refracted
 *   result    = lit-line × (2·specularOpacity·strength), screen over coloured
 *
 * As the SVG filter does: what is past the glass's box is transparent (its blurs gather only what is under the glass),
 * premultiplied colours for blurs, displacement and compositing, unpremultiplied for the colour matrices. Two differences,
 * on purpose: the displacement takes each point bilinearly (a mix of the four pixels round it), where Chromium takes the
 * nearest pixel and the kit averages taps (FLAT_TAPS, DOME_TAPS, FINE_TAPS) to smooth it; and the light's wide blurs
 * (12, 24 px) are made at a lower resolution (`wide`).
 */

/** The optics of one glass, in px of the screen (the page sends its px times the density). */
export interface CpuGlassParams {
  blur: number;
  frost: number;
  saturation: number;
  /** The tint drawn over the body, unpremultiplied 0 to 1, or null. */
  tint: [number, number, number, number] | null;
  lightReach: number;
  lightAround: number;
  lightBase: number;
  lightFloor: number;
  gain: number;
  core: number;
  softness: number;
  strength: number;
  specularOpacity: number;
  specularSaturation: number;
  reflection: number;
  reflectionSaturation: number;
  /** LIGHT_EASE, 0 to 1. */
  ease: number[];
}

export type CpuGlassMessage =
  | { type: 'setup'; canvas?: OffscreenCanvas; width: number; height: number; map: Uint8ClampedArray; params: CpuGlassParams }
  | { type: 'photo'; photo: ImageBitmap | null }
  | { type: 'frame'; scene: ImageBitmap | null; photoX: number; photoY: number; scale: number };

export interface CpuGlassReply {
  type: 'done';
  /** ms: putting what is behind together (the scene's crop, the photo) and reading its pixels. */
  gather: number;
  /** ms: the filter's chain. */
  filter: number;
  /** ms: drawing the result into the glass. */
  draw: number;
}

let canvas: OffscreenCanvas | null = null;
let context: OffscreenCanvasRenderingContext2D | null = null;
let scratch: OffscreenCanvas | null = null;
let scratchContext: OffscreenCanvasRenderingContext2D | null = null;
let width = 0;
let height = 0;
let map: Uint8ClampedArray = new Uint8ClampedArray(0);
let params: CpuGlassParams | null = null;
/** The page's photo, kept in a canvas of the processor's memory (drawing a bitmap at every frame read it from the GPU). */
let photo: OffscreenCanvas | null = null;
let output: ImageData | null = null;

addEventListener('message', ({ data }: MessageEvent<CpuGlassMessage>) => {
  if (data.type === 'setup') {
    if (data.canvas) {
      canvas = data.canvas;
      context = canvas.getContext('2d');
    }
    width = data.width;
    height = data.height;
    map = data.map;
    params = data.params;
    if (canvas) {
      canvas.width = width;
      canvas.height = height;
    }
    scratch = new OffscreenCanvas(width, height);
    scratchContext = scratch.getContext('2d', { willReadFrequently: true });
    output = new ImageData(width, height);
    return;
  }
  if (data.type === 'photo') {
    if (data.photo) {
      photo = new OffscreenCanvas(data.photo.width, data.photo.height);
      photo.getContext('2d', { willReadFrequently: true })!.drawImage(data.photo, 0, 0);
      data.photo.close();
    } else {
      photo = null;
    }
    return;
  }
  const started = performance.now();
  const behind = gather(data.scene, data.photoX, data.photoY);
  const gathered = performance.now();
  if (behind && params && output && context) {
    glass(behind, map, width, height, data.scale, params, output.data);
    const filtered = performance.now();
    context.putImageData(output, 0, 0);
    const drawn = performance.now();
    postMessage({ type: 'done', gather: gathered - started, filter: filtered - gathered, draw: drawn - filtered } satisfies CpuGlassReply);
    return;
  }
  postMessage({ type: 'done', gather: 0, filter: 0, draw: 0 } satisfies CpuGlassReply);
});

/** What is behind the glass: the scene's crop, the page's photo over it at its place; its pixels. */
function gather(scene: ImageBitmap | null, photoX: number, photoY: number): Uint8ClampedArray | null {
  if (!scratchContext || width === 0 || height === 0) {
    scene?.close();
    return null;
  }
  scratchContext.globalCompositeOperation = 'copy';
  if (scene) {
    scratchContext.drawImage(scene, 0, 0, width, height);
    scene.close();
  } else {
    scratchContext.fillStyle = '#000';
    scratchContext.fillRect(0, 0, width, height);
  }
  scratchContext.globalCompositeOperation = 'source-over';
  if (photo) scratchContext.drawImage(photo, -photoX, -photoY);
  return scratchContext.getImageData(0, 0, width, height).data;
}

/** A picture as premultiplied floats, 0 to 1. */
function premultiplied(pixels: Uint8ClampedArray): Float32Array {
  const out = new Float32Array(pixels.length);
  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3]! / 255;
    out[i] = (pixels[i]! / 255) * a;
    out[i + 1] = (pixels[i + 1]! / 255) * a;
    out[i + 2] = (pixels[i + 2]! / 255) * a;
    out[i + 3] = a;
  }
  return out;
}

/**
 * feGaussianBlur, transparent past the edges (edgeMode none): a kernel below 2 px, three box blurs from 2 px up, as the
 * Filter Effects spec allows (d = ⌊s · 3√(2π)/4 + ½⌋).
 */
function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  // below 0.25 px a neighbour weighs under 0.04% (0.2 px: 0.0004%): no pixel changes by a level of 255
  if (sigma < 0.25) return src;
  if (sigma < 2) {
    const radius = Math.ceil(sigma * 3);
    const kernel = new Float32Array(radius * 2 + 1);
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += kernel[k + radius] = Math.exp(-(k * k) / (2 * sigma * sigma));
    for (let k = 0; k < kernel.length; k++) kernel[k] = kernel[k]! / sum;
    return convolve(convolve(src, w, h, kernel, radius, true), w, h, kernel, radius, false);
  }
  const d = Math.floor(sigma * ((3 * Math.sqrt(2 * Math.PI)) / 4) + 0.5);
  let out = src;
  for (const horizontal of [true, false]) {
    if (d % 2 === 1) {
      const r = (d - 1) / 2;
      for (let pass = 0; pass < 3; pass++) out = box(out, w, h, r, r, horizontal);
    } else {
      // even: one box d wide a half px left, one a half px right, one d + 1 wide centred
      out = box(out, w, h, d / 2, d / 2 - 1, horizontal);
      out = box(out, w, h, d / 2 - 1, d / 2, horizontal);
      out = box(out, w, h, d / 2, d / 2, horizontal);
    }
  }
  return out;
}

/** One pass of a kernel, along rows or columns. */
function convolve(src: Float32Array, w: number, h: number, kernel: Float32Array, radius: number, horizontal: boolean): Float32Array {
  const out = new Float32Array(src.length);
  const lines = horizontal ? h : w;
  const length = horizontal ? w : h;
  for (let line = 0; line < lines; line++) {
    for (let i = 0; i < length; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let k = -radius; k <= radius; k++) {
        const j = i + k;
        if (j < 0 || j >= length) continue;
        const at = (horizontal ? line * w + j : j * w + line) * 4;
        const weight = kernel[k + radius]!;
        r += src[at]! * weight;
        g += src[at + 1]! * weight;
        b += src[at + 2]! * weight;
        a += src[at + 3]! * weight;
      }
      const to = (horizontal ? line * w + i : i * w + line) * 4;
      out[to] = r;
      out[to + 1] = g;
      out[to + 2] = b;
      out[to + 3] = a;
    }
  }
  return out;
}

/** A box blur along rows or columns: `left` px before each pixel and `right` after, a running sum. */
function box(src: Float32Array, w: number, h: number, left: number, right: number, horizontal: boolean): Float32Array {
  const out = new Float32Array(src.length);
  const lines = horizontal ? h : w;
  const length = horizontal ? w : h;
  // the distance between two pixels along the line, and between two lines' first pixels
  const step = horizontal ? 4 : w * 4;
  const next = horizontal ? w * 4 : 4;
  const inverse = 1 / (left + right + 1);
  const first = Math.min(right, length - 1);
  for (let line = 0; line < lines; line++) {
    const base = line * next;
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    for (let j = 0, at = base; j <= first; j++, at += step) {
      r += src[at]!;
      g += src[at + 1]!;
      b += src[at + 2]!;
      a += src[at + 3]!;
    }
    for (let i = 0, to = base; i < length; i++, to += step) {
      out[to] = r * inverse;
      out[to + 1] = g * inverse;
      out[to + 2] = b * inverse;
      out[to + 3] = a * inverse;
      const enter = i + right + 1;
      if (enter < length) {
        const at = base + enter * step;
        r += src[at]!;
        g += src[at + 1]!;
        b += src[at + 2]!;
        a += src[at + 3]!;
      }
      const leave = i - left;
      if (leave >= 0) {
        const at = base + leave * step;
        r -= src[at]!;
        g -= src[at + 1]!;
        b -= src[at + 2]!;
        a -= src[at + 3]!;
      }
    }
  }
  return out;
}

/**
 * A wide blur (the light gathered round each point: 12, 24 px) at a lower resolution: each f × f block averaged, blurred
 * by what is left of sigma, enlarged again bilinearly. Seen whole, the same picture; a GPU takes the same shortcut. Below
 * 6 px, the blur itself.
 */
function wide(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  if (sigma < 6) return blur(src, w, h, sigma);
  const f = Math.min(8, Math.floor(sigma / 3));
  const lw = Math.ceil(w / f);
  const lh = Math.ceil(h / f);
  const low = new Float32Array(lw * lh * 4);
  const share = 1 / (f * f);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / f) * lw;
    for (let x = 0; x < w; x++) {
      const from = (y * w + x) * 4;
      const to = (row + Math.floor(x / f)) * 4;
      low[to] += src[from]! * share;
      low[to + 1] += src[from + 1]! * share;
      low[to + 2] += src[from + 2]! * share;
      low[to + 3] += src[from + 3]! * share;
    }
  }
  // the block's average is a box f wide already: its variance, (f² − 1) / 12, taken from sigma's
  const rest = Math.sqrt(Math.max(0.0625, sigma * sigma - (f * f - 1) / 12)) / f;
  const soft = blur(low, lw, lh, rest);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(lh - 1, Math.max(0, (y + 0.5) / f - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(lh - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(lw - 1, Math.max(0, (x + 0.5) / f - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(lw - 1, x0 + 1);
      const tx = fx - x0;
      const a = (y0 * lw + x0) * 4;
      const b = (y0 * lw + x1) * 4;
      const c = (y1 * lw + x0) * 4;
      const d = (y1 * lw + x1) * 4;
      const to = (y * w + x) * 4;
      for (let k = 0; k < 4; k++) {
        const top = soft[a + k]! + (soft[b + k]! - soft[a + k]!) * tx;
        const bottom = soft[c + k]! + (soft[d + k]! - soft[c + k]!) * tx;
        out[to + k] = top + (bottom - top) * ty;
      }
    }
  }
  return out;
}

/** A point of a picture (pixel middles at i + ½), mixed from the four pixels round it; transparent past the edges. */
function bilinear(src: Float32Array, w: number, h: number, x: number, y: number, into: Float32Array): void {
  const fx = x - 0.5;
  const fy = y - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  into[0] = into[1] = into[2] = into[3] = 0;
  for (let k = 0; k < 4; k++) {
    const px = x0 + (k & 1);
    const py = y0 + (k >> 1);
    if (px < 0 || py < 0 || px >= w || py >= h) continue;
    const weight = (k & 1 ? tx : 1 - tx) * (k >> 1 ? ty : 1 - ty);
    const at = (py * w + px) * 4;
    into[0] += src[at]! * weight;
    into[1] += src[at + 1]! * weight;
    into[2] += src[at + 2]! * weight;
    into[3] += src[at + 3]! * weight;
  }
}

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** feColorMatrix saturate, on an unpremultiplied colour, clamped. */
function saturate(r: number, g: number, b: number, s: number, into: Float32Array): void {
  into[0] = clamp((0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b);
  into[1] = clamp((0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b);
  into[2] = clamp((0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b);
}

/** feFuncA type table. */
function table(values: number[], c: number): number {
  const n = values.length - 1;
  if (n < 1) return c;
  const k = Math.min(n - 1, Math.floor(c * n));
  return values[k]! + (c * n - k) * (values[k + 1]! - values[k]!);
}

const bent = new Float32Array(4);
const bentFrosted = new Float32Array(4);
const colour = new Float32Array(4);
const vivid = new Float32Array(4);

/** The glass: the SVG filter's chain over what is behind, into `out` (RGBA bytes, what is behind under where it is clear). */
function glass(
  behindBytes: Uint8ClampedArray,
  map: Uint8ClampedArray,
  w: number,
  h: number,
  scale: number,
  p: CpuGlassParams,
  out: Uint8ClampedArray,
): void {
  const behind = premultiplied(behindBytes);
  const frosted = p.frost > 0 ? blur(behind, w, h, p.frost) : null;
  // the unfrosted bending: the body of a clear glass, and the reflection; a frosted glass without one never shows it
  const needsBent = !frosted || p.reflection > 0;
  const soft = needsBent ? blur(behind, w, h, p.blur) : behind;
  const fromFrost = !!frosted && p.frost >= p.lightReach;
  const around = fromFrost ? frosted! : wide(behind, w, h, p.lightReach);
  const far = p.lightAround > 0 ? wide(behind, w, h, p.lightAround) : null;
  const slope = Math.min(4, p.specularOpacity * 2 * p.strength);
  const [tr, tg, tb, ta] = p.tint ?? [0, 0, 0, 0];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      // the map: where this pixel takes from (feDisplacementMap), and the line on the edge (its blue)
      const dx = scale * (map[i]! / 255 - 0.5);
      const dy = scale * (map[i + 1]! / 255 - 0.5);
      const glint = map[i + 2]! / 255;
      if (needsBent) bilinear(soft, w, h, x + 0.5 + dx, y + 0.5 + dy, bent);
      if (frosted) bilinear(frosted, w, h, x + 0.5 + dx, y + 0.5 + dy, bentFrosted);

      // the body: what is behind, bent, saturated, the tint over it
      const body = frosted ? bentFrosted : bent;
      let ra = body[3]!;
      let rr = 0;
      let rg = 0;
      let rb = 0;
      if (ra > 0) {
        saturate(body[0]! / ra, body[1]! / ra, body[2]! / ra, p.saturation, colour);
        rr = colour[0]! * ra;
        rg = colour[1]! * ra;
        rb = colour[2]! * ra;
      }
      if (p.tint) {
        rr = tr * ta + rr * (1 - ta);
        rg = tg * ta + rg * (1 - ta);
        rb = tb * ta + rb * (1 - ta);
        ra = ta + ra * (1 - ta);
      }

      // the light under the edge: what is round this point (not bent)
      const na = around[i + 3]!;
      const nr = na > 0 ? around[i]! / na : 0;
      const ng = na > 0 ? around[i + 1]! / na : 0;
      const nb = na > 0 ? around[i + 2]! / na : 0;
      const nearLight = clamp(p.gain * luminance(nr, ng, nb));
      let lightA: number;
      if (far) {
        const fa = far[i + 3]!;
        const farLight = fa > 0 ? clamp(p.gain * luminance(far[i]! / fa, far[i + 1]! / fa, far[i + 2]! / fa)) : 0;
        lightA = clamp(nearLight - farLight + p.lightBase) * na;
      } else {
        lightA = clamp(p.gain * luminance(nr, ng, nb) + p.lightBase - p.lightFloor * p.gain);
      }

      // kube.io's reflection: what it bends, a little saturated, on its line, where brighter than what lies under it
      if (needsBent && p.reflection > 0 && bent[3]! > 0) {
        const ba = bent[3]!;
        const br = bent[0]! / ba;
        const bg = bent[1]! / ba;
        const bb = bent[2]! / ba;
        let shown = clamp(p.gain * luminance(br, bg, bb) - (far ? 0 : p.lightFloor * p.gain));
        if (far) shown = clamp(shown - nearLight);
        const fa = Math.min(1, ba * glint * shown * p.reflection);
        if (fa > 0) {
          saturate(br, bg, bb, p.reflectionSaturation, colour);
          rr = colour[0]! * fa + rr * (1 - fa);
          rg = colour[1]! * fa + rg * (1 - fa);
          rb = colour[2]! * fa + rb * (1 - fa);
          ra = fa + ra * (1 - fa);
        }
      }

      const eased = table(p.ease, lightA);
      const taper = Math.pow(clamp(p.core * glint + p.core * eased - p.core), p.softness);
      const lit = eased * taper;
      // the light's colour: what is behind halfway to white
      const lr = 0.5 * nr + 0.5;
      const lg = 0.5 * ng + 0.5;
      const lb = 0.5 * nb + 0.5;

      // the edge: a much more saturated copy of what is round it, on the lit line, over the body
      saturate(nr, ng, nb, p.specularSaturation, vivid);
      const ea = lit * na;
      let cr = vivid[0]! * ea + rr * (1 - ea);
      let cg = vivid[1]! * ea + rg * (1 - ea);
      let cb = vivid[2]! * ea + rb * (1 - ea);
      let ca = ea + ra * (1 - ea);

      // the highlight: the lit line in the light's colour, screen over it
      const ha = Math.min(1, lit * slope);
      const hr = lr * ha;
      const hg = lg * ha;
      const hb = lb * ha;
      cr = hr + cr - hr * cr;
      cg = hg + cg - hg * cg;
      cb = hb + cb - hb * cb;
      ca = ha + ca - ha * ca;

      // the result over what is behind, where it is not whole
      const keep = 1 - ca;
      out[i] = (cr + behind[i]! * keep) * 255;
      out[i + 1] = (cg + behind[i + 1]! * keep) * 255;
      out[i + 2] = (cb + behind[i + 2]! * keep) * 255;
      out[i + 3] = 255;
    }
  }
}
