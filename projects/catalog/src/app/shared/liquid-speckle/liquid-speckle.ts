import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, booleanAttribute, computed, effect, inject, input, numberAttribute } from '@angular/core';

export type Rgb = readonly [number, number, number];

/** A CSS variable (`--mat-sys-primary`) as its `var()`, any other colour as it is. */
const cssColour = (colour: string) => (colour.trim().startsWith('--') ? `var(${colour.trim()})` : colour);

/** A CSS variable or colour as sRGB 0..1, resolved by the browser inside `host` (its variables); null where it cannot. */
export function resolveColour(document: Document, host: HTMLElement, css: string): Rgb | null {
  const view = document.defaultView;
  if (!view) return null;
  const probe = document.createElement('span');
  probe.style.display = 'none';
  probe.style.color = cssColour(css);
  host.appendChild(probe);
  const computed = view.getComputedStyle(probe).color;
  probe.remove();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!computed || !context) return null;
  context.fillStyle = '#000';
  context.fillStyle = computed;
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/**
 * The look: ink that flows (noise bent by noise, Inigo Quilez's domain warping), soft, dissolving into speckles at its
 * edges, and a still speckle over everything, one dot a CSS px (lenzi, 2026-12-07, a "liquid speckle effect" poster:
 * "Roba simile a questa come sfondo").
 */
const FRAGMENT = `
precision highp float;
uniform vec2 uSize;        // device px
uniform float uDpr;
uniform float uTime;
uniform vec3 uBase;
uniform vec3 uInk;
uniform vec3 uInk2;
uniform float uTwo;        // 0: one ink; 1: the second ink where the flow turns the other way
uniform vec3 uBand;        // the ink's column: its middle (0..1 of the width), its half width, its soft edge
uniform float uScale;      // how large the shapes (more: smaller)
uniform vec2 uCut;         // where the ink starts and is full, on the flow's value
uniform float uGrain;      // the speckle over everything
uniform float uEdge;       // how much the ink's edge dissolves into speckles
uniform float uWarp;       // how much the flow bends itself: more, more marbled
uniform float uSeed;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i + uSeed);
  float b = hash(i + vec2(1.0, 0.0) + uSeed);
  float c = hash(i + vec2(0.0, 1.0) + uSeed);
  float d = hash(i + vec2(1.0, 1.0) + uSeed);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 px = gl_FragCoord.xy;
  // the shapes are laid out on the box's shorter side, so they keep their size whatever its proportions
  vec2 p = px / min(uSize.x, uSize.y) * uScale;
  float t = uTime * 0.035;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + uWarp * q + vec2(1.7, 9.2) + 0.6 * t), fbm(p + uWarp * q + vec2(8.3, 2.8) - 0.5 * t));
  float f = fbm(p + uWarp * r);

  // the column, its edges bent by the flow, carries the ink; the flow only carves holes and frays the edges (its
  // value round ½, twice over). So there is as much ink whatever the flow does, as it moves too
  float x = px.x / uSize.x + (r.x - 0.5) * 0.8;
  float band = 1.0 - smoothstep(uBand.y, uBand.y + uBand.z, abs(x - uBand.x));
  float ink = smoothstep(uCut.x, uCut.y, band + (f - 0.5) * 2.0);

  // a still speckle, one dot a CSS px: two draws of it, one for the ink (where it thins, fewer dots of it: none where
  // there is none), one for everything
  vec2 cell = floor(px / uDpr);
  float n1 = hash(cell * 0.731 + 3.1);
  float n2 = hash(cell * 1.317 + 7.7);
  // whole where it is thick, speckles only where it thins (the poster: solid middles, dissolving edges)
  // strictly under: where there is no ink, no speckle (step(n1, 0) lit the cells whose draw came out at 0)
  float a = mix(ink, float(n1 < ink), uEdge * smoothstep(0.95, 0.35, ink));

  vec3 inkColour = mix(uInk, uInk2, uTwo * smoothstep(0.35, 0.75, r.x));
  vec3 colour = mix(uBase, inkColour, a);
  colour += (n2 - 0.5) * uGrain;
  gl_FragColor = vec4(colour, 1.0);
}
`;

const VERTEX = `
attribute vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`;

const UNIFORMS = ['uSize', 'uDpr', 'uTime', 'uBase', 'uInk', 'uInk2', 'uTwo', 'uBand', 'uScale', 'uCut', 'uGrain', 'uEdge', 'uWarp', 'uSeed'];

/**
 * A liquid speckle background, a mockup (lenzi, 2026-12-07, with a poster of liquid ink in speckles: "Roba simile a
 * questa come sfondo"): ink that flows slowly in a column, soft, dissolving into speckles at its edges, and a still
 * speckle over everything. Behind the box it is in (`.lenzi-backdrop`). WebGL 1; nothing where there is none. Stops
 * out of view and in a hidden tab; one still frame with reduced motion. Not in the kit: tried here first.
 */
@Component({
  selector: 'app-liquid-speckle',
  imports: [],
  templateUrl: './liquid-speckle.html',
  styleUrl: './liquid-speckle.css',
  host: { 'aria-hidden': 'true' },
})
export class LiquidSpeckle {
  /** The colour under the ink, and the ink's (CSS variables or colours); a second ink where the flow turns. */
  readonly base = input('--mat-sys-surface');
  readonly ink = input('--mat-sys-primary-container');
  readonly ink2 = input<string | null>(null);
  /** The ink's column: its middle, 0..1 of the width; its half width; how softly it ends. */
  readonly band = input<readonly [number, number, number]>([0.3, 0.22, 0.2]);
  /** How large the shapes are: more, smaller. */
  readonly scale = input(1.3, { transform: numberAttribute });
  /** Where the ink starts and where it is full (the column 1, its outside 0, the flow adding ±½): closer, sharper; higher, less ink and more holes. */
  readonly cut = input<readonly [number, number]>([0.45, 0.75]);
  /** The speckle over everything, and how much the ink's edge dissolves into it. */
  readonly grain = input(0.035, { transform: numberAttribute });
  readonly edge = input(0.7, { transform: numberAttribute });
  /** How much the flow bends itself: more, more marbled; less, broader strokes. */
  readonly warp = input(2.5, { transform: numberAttribute });
  /** How fast the ink flows (0 still). */
  readonly speed = input(1, { transform: numberAttribute });
  readonly seed = input(0, { transform: numberAttribute });
  readonly animate = input(true, { transform: booleanAttribute });

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private time = 0;
  private last: number | null = null;
  private frame: number | null = null;
  private visible = true;
  private reducedMotion = false;
  private colours: { key: string; base: Rgb; ink: Rgb; ink2: Rgb } | null = null;

  private readonly look = computed(() => ({
    base: this.base(),
    ink: this.ink(),
    ink2: this.ink2(),
    band: this.band(),
    scale: this.scale(),
    cut: this.cut(),
    grain: this.grain(),
    edge: this.edge(),
    warp: this.warp(),
    seed: this.seed(),
  }));

  constructor() {
    const destroyRef = inject(DestroyRef);
    // any input that changes draws again (and starts or stops the flow)
    effect(() => {
      this.look();
      this.animate();
      this.speed();
      this.loop(true);
    });
    afterNextRender(() => {
      const view = this.document.defaultView;
      const canvas = this.host.querySelector('canvas');
      if (!view || !canvas) return;
      this.setUp(canvas);
      if (!this.gl) return;
      const motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
      this.reducedMotion = motion?.matches ?? false;
      const onMotion = (event: MediaQueryListEvent) => {
        this.reducedMotion = event.matches;
        this.loop();
      };
      motion?.addEventListener?.('change', onMotion);
      const resized = new ResizeObserver(() => this.loop(true));
      resized.observe(this.host);
      const seen = new IntersectionObserver((entries) => {
        this.visible = entries.some((entry) => entry.isIntersecting);
        this.loop();
      });
      seen.observe(this.host);
      const onVisibility = () => this.loop();
      this.document.addEventListener('visibilitychange', onVisibility);
      this.loop(true);
      destroyRef.onDestroy(() => {
        if (this.frame !== null) view.cancelAnimationFrame(this.frame);
        motion?.removeEventListener?.('change', onMotion);
        resized.disconnect();
        seen.disconnect();
        this.document.removeEventListener('visibilitychange', onVisibility);
        this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
        this.gl = null;
      });
    });
  }

  private setUp(canvas: HTMLCanvasElement): void {
    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false });
    } catch {
      gl = null;
    }
    if (!gl) return;
    const context = gl;
    const shader = (type: number, source: string) => {
      const made = context.createShader(type)!;
      context.shaderSource(made, source);
      context.compileShader(made);
      if (!context.getShaderParameter(made, context.COMPILE_STATUS)) console.error('liquid speckle:', context.getShaderInfoLog(made));
      return made;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('liquid speckle:', gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    for (const name of UNIFORMS) this.uniforms.set(name, gl.getUniformLocation(program, name));
    this.gl = gl;
    this.program = program;
  }

  /** Flowing while it is seen, its tab shown and motion allowed; otherwise one frame now (`force`: even then). */
  private loop(force = false): void {
    const view = this.document.defaultView;
    if (!view || !this.gl) return;
    const moving = this.animate() && !this.reducedMotion && this.speed() > 0;
    const shown = this.visible && this.document.visibilityState !== 'hidden';
    if (moving && shown) {
      if (this.frame === null) this.frame = view.requestAnimationFrame((now) => this.tick(now));
      return;
    }
    if (this.frame !== null) {
      view.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
    this.last = null;
    if (shown || force) this.draw();
  }

  private tick(now: number): void {
    this.frame = null;
    if (this.last !== null) this.time += (Math.min(100, now - this.last) / 1000) * this.speed();
    this.last = now;
    this.draw();
    this.loop();
  }

  private draw(): void {
    const view = this.document.defaultView;
    const gl = this.gl;
    if (!view || !gl || !this.program) return;
    const dpr = view.devicePixelRatio || 1;
    const width = Math.round(this.host.clientWidth * dpr);
    const height = Math.round(this.host.clientHeight * dpr);
    if (!width || !height) return;
    const canvas = gl.canvas as HTMLCanvasElement;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const look = this.look();
    // the colours resolved once per look, not at every frame
    const key = [look.base, look.ink, look.ink2].join('|');
    if (this.colours?.key !== key) {
      const ink = resolveColour(this.document, this.host, look.ink) ?? ([0.37, 0, 0.75] as const);
      this.colours = {
        key,
        base: resolveColour(this.document, this.host, look.base) ?? [0.12, 0.12, 0.13],
        ink,
        ink2: look.ink2 ? (resolveColour(this.document, this.host, look.ink2) ?? ink) : ink,
      };
    }
    const { base, ink, ink2 } = this.colours;
    const u = (name: string) => this.uniforms.get(name) ?? null;
    gl.uniform2f(u('uSize'), width, height);
    gl.uniform1f(u('uDpr'), dpr);
    // a little way into the flow, so the first frame is already a shape
    gl.uniform1f(u('uTime'), this.time + 40);
    gl.uniform3f(u('uBase'), base[0], base[1], base[2]);
    gl.uniform3f(u('uInk'), ink[0], ink[1], ink[2]);
    gl.uniform3f(u('uInk2'), ink2[0], ink2[1], ink2[2]);
    gl.uniform1f(u('uTwo'), look.ink2 ? 1 : 0);
    gl.uniform3f(u('uBand'), look.band[0], look.band[1], look.band[2]);
    gl.uniform1f(u('uScale'), look.scale);
    gl.uniform2f(u('uCut'), look.cut[0], look.cut[1]);
    gl.uniform1f(u('uGrain'), look.grain);
    gl.uniform1f(u('uEdge'), look.edge);
    gl.uniform1f(u('uWarp'), look.warp);
    gl.uniform1f(u('uSeed'), look.seed * 17.13);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
