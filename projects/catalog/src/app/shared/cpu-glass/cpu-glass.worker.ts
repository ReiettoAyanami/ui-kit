/// <reference lib="webworker" />

// MOCKUP (branch cpu-glass-mockup, throwaway): a worker that draws Liquid Glass on the processor, for several glasses of
// the page (each its own canvas, given to it). Its maps are made here (the kit's own functions), so the page never waits
// for them. A slower processor is simulated by working longer (`slow`).

import { LenziLiquidGlassMaps, liquidGlassMaps, liquidGlassOutlineMaps } from '../../../../../kit/backgrounds/src/liquid-glass/liquid-glass-maps';
import { CpuGlassParams, glass as bendGlass } from './glass-filter';

/** A glass's maps and optics, in px of the screen. */
export interface GlassSetup {
  width: number;
  height: number;
  corner: { rx: number; ry: number; shape: 'round' | 'squircle' };
  optics: { bezel: number; thickness: number; ior: number; surface: 'squircle' | 'circle' | 'lip'; line: number };
  path: string | null;
  viewBox: string;
  params: CpuGlassParams;
  refraction: number;
  /** The most it may bend, px of the screen. */
  limit: number;
}

export type GlassWorkerMessage =
  | { type: 'slow'; factor: number }
  | { type: 'calibrate' }
  | { type: 'add'; id: number; canvas: OffscreenCanvas }
  | { type: 'setup'; id: number; setup: GlassSetup }
  /** What is behind it, bottom first, each where it lies on it (px of its canvas); the page's colour under them all. */
  | { type: 'frame'; id: number; layers: GlassLayer[]; base: string; share: number; over: [number, number, number, number] | null }
  | { type: 'remove'; id: number };

/** A piece of what is behind a glass, already its size there. */
export interface GlassLayer {
  bitmap: ImageBitmap;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type GlassWorkerReply =
  | { type: 'done'; id: number; gather: number; filter: number; draw: number; wait: number }
  | { type: 'calibrated'; ms: number }
  | { type: 'ready'; id: number; maps: number };

interface Glass {
  canvas: OffscreenCanvas;
  context: OffscreenCanvasRenderingContext2D | null;
  scratch: OffscreenCanvas | null;
  scratchContext: OffscreenCanvasRenderingContext2D | null;
  setup: GlassSetup | null;
  maps: LenziLiquidGlassMaps | null;
  output: ImageData | null;
}

const glasses = new Map<number, Glass>();
const MAPS = new Map<string, LenziLiquidGlassMaps>();
let factor = 1;

addEventListener('message', ({ data }: MessageEvent<GlassWorkerMessage>) => {
  switch (data.type) {
    case 'slow':
      factor = Math.max(1, data.factor);
      return;
    case 'calibrate':
      postMessage({ type: 'calibrated', ms: calibrate() } satisfies GlassWorkerReply);
      return;
    case 'add':
      glasses.set(data.id, { canvas: data.canvas, context: data.canvas.getContext('2d'), scratch: null, scratchContext: null, setup: null, maps: null, output: null });
      return;
    case 'remove':
      glasses.delete(data.id);
      return;
    case 'setup': {
      const glass = glasses.get(data.id);
      if (!glass) return;
      const started = performance.now();
      const { width, height } = data.setup;
      glass.setup = data.setup;
      glass.maps = mapsOf(data.setup);
      if (glass.canvas.width !== width || glass.canvas.height !== height) {
        glass.canvas.width = width;
        glass.canvas.height = height;
      }
      glass.scratch = new OffscreenCanvas(width, height);
      glass.scratchContext = glass.scratch.getContext('2d', { willReadFrequently: true });
      glass.output = new ImageData(width, height);
      postMessage({ type: 'ready', id: data.id, maps: performance.now() - started } satisfies GlassWorkerReply);
      return;
    }
    case 'frame':
      frame(data);
      return;
  }
});

function frame(data: Extract<GlassWorkerMessage, { type: 'frame' }>): void {
  const glass = glasses.get(data.id);
  const started = performance.now();
  if (!glass?.setup || !glass.maps || !glass.scratchContext || !glass.output || !glass.context) {
    for (const layer of data.layers) layer.bitmap.close();
    postMessage({ type: 'done', id: data.id, gather: 0, filter: 0, draw: 0, wait: 0 } satisfies GlassWorkerReply);
    return;
  }
  const { width, height, params, refraction, limit } = glass.setup;
  const g = glass.scratchContext;
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = data.base;
  g.fillRect(0, 0, width, height);
  for (const layer of data.layers) {
    g.drawImage(layer.bitmap, layer.x, layer.y, layer.w, layer.h);
    layer.bitmap.close();
  }
  const behind = g.getImageData(0, 0, width, height).data;
  const gathered = performance.now();
  const scale = Math.min(glass.maps.scale * Math.max(0, refraction) * Math.max(0, data.share), limit);
  bendGlass(behind, glass.maps.displacement, width, height, scale, params, glass.output.data, data.over);
  const filtered = performance.now();
  glass.context.putImageData(glass.output, 0, 0);
  const drawn = performance.now();
  // a slower processor: the same work, longer (this thread is busy all that time, as that one would be)
  const wait = (drawn - started) * (factor - 1);
  const until = drawn + wait;
  while (performance.now() < until) {
    /* busy, as a slower core */
  }
  postMessage({ type: 'done', id: data.id, gather: gathered - started, filter: filtered - gathered, draw: drawn - filtered, wait } satisfies GlassWorkerReply);
}

/** The kit's maps for a glass of this size, corners and optics (its shape's, when it has a path). */
function mapsOf(setup: GlassSetup): LenziLiquidGlassMaps {
  const { width, height, corner, optics, path, viewBox } = setup;
  const key = `${width}x${height}|${corner.rx}|${corner.ry}|${corner.shape}|${optics.bezel}|${optics.thickness}|${optics.ior}|${optics.surface}|${optics.line}|${path ?? ''}|${viewBox}`;
  const known = MAPS.get(key);
  if (known) return known;
  let maps: LenziLiquidGlassMaps;
  const inside = path ? outline(path, viewBox, width, height) : corner.shape === 'round' && Math.abs(corner.rx - corner.ry) < 0.5 ? null : boxInside(width, height, corner);
  if (inside) maps = liquidGlassOutlineMaps({ width, height, inside, ...optics });
  else maps = liquidGlassMaps({ width, height, radius: Math.min(corner.rx, corner.ry), ...optics });
  if (MAPS.size > 24) MAPS.delete(MAPS.keys().next().value!);
  MAPS.set(key, maps);
  return maps;
}

/** What a box with these corners covers, one alpha a pixel (the kit's `boxInside`, in a worker's canvas). */
function boxInside(width: number, height: number, corner: GlassSetup['corner']): Uint8ClampedArray | null {
  const context = new OffscreenCanvas(width, height).getContext('2d');
  if (!context) return null;
  const { rx, ry } = corner;
  const curve = (cx: number, cy: number, a: number) => {
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t = a + ((Math.PI / 2) * i) / steps;
      const c = Math.cos(t);
      const n = Math.sin(t);
      const x = corner.shape === 'squircle' ? Math.sign(c) * Math.sqrt(Math.abs(c)) : c;
      const y = corner.shape === 'squircle' ? Math.sign(n) * Math.sqrt(Math.abs(n)) : n;
      context.lineTo(cx + x * rx, cy + y * ry);
    }
  };
  context.beginPath();
  curve(width - rx, ry, -Math.PI / 2);
  curve(width - rx, height - ry, 0);
  curve(rx, height - ry, Math.PI / 2);
  curve(rx, ry, Math.PI);
  context.closePath();
  context.fill();
  return alphaOf(context, width, height);
}

/** What a path covers, stretched over the glass as its view box says (the kit's `outline`). */
function outline(path: string, viewBox: string, width: number, height: number): Uint8ClampedArray | null {
  const [minX = 0, minY = 0, boxWidth = 100, boxHeight = 100] = viewBox.trim().split(/[\s,]+/).map(Number);
  const context = new OffscreenCanvas(width, height).getContext('2d');
  if (!context || !(boxWidth > 0) || !(boxHeight > 0)) return null;
  const sx = width / boxWidth;
  const sy = height / boxHeight;
  context.setTransform(sx, 0, 0, sy, -minX * sx, -minY * sy);
  context.fill(new Path2D(path), 'evenodd');
  return alphaOf(context, width, height);
}

function alphaOf(context: OffscreenCanvasRenderingContext2D, width: number, height: number): Uint8ClampedArray {
  const pixels = context.getImageData(0, 0, width, height).data;
  const inside = new Uint8ClampedArray(width * height);
  for (let i = 0; i < inside.length; i++) inside[i] = pixels[i * 4 + 3]!;
  return inside;
}

/**
 * How long this processor takes for the same glass on the same picture, ms (the fastest of twenty, after five to warm up):
 * against the reference computer's, how fast it is.
 */
function calibrate(): number {
  const size = 256;
  const behind = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      behind[i] = (x * 7 + y * 3) & 255;
      behind[i + 1] = (x * y) & 255;
      behind[i + 2] = (255 - x) & 255;
      behind[i + 3] = 255;
    }
  }
  const maps = liquidGlassMaps({ width: size, height: size, radius: 36, bezel: 24, thickness: 48, ior: 1.5, surface: 'squircle', line: 1 });
  const params: CpuGlassParams = {
    blur: 0.2,
    frost: 3,
    saturation: 1,
    tint: [0.08, 0.07, 0.1, 0.5],
    lightReach: 24,
    lightAround: 0,
    lightBase: 0,
    lightFloor: 0.12,
    gain: 2,
    core: 0.85,
    softness: 2.8,
    strength: 1,
    specularOpacity: 0.5,
    specularSaturation: 6,
    reflection: 0,
    reflectionSaturation: 1.5,
    ease: [0, 0.028, 0.104, 0.216, 0.352, 0.5, 0.648, 0.784, 0.896, 0.972, 1],
  };
  const out = new Uint8ClampedArray(size * size * 4);
  const times: number[] = [];
  for (let run = 0; run < 25; run++) {
    const started = performance.now();
    bendGlass(behind, maps.displacement, size, size, maps.scale, params, out);
    if (run >= 5) times.push(performance.now() - started);
  }
  // the fastest: the least disturbed by whatever else the computer is doing
  return Math.min(...times);
}
