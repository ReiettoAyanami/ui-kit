import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, booleanAttribute, computed, effect, inject, input, numberAttribute } from '@angular/core';

import type { BlobState } from '@lenzi/ui-kit/backgrounds';

import { Rgb, resolveColour } from '../liquid-speckle/liquid-speckle';

/** What draws blobs the liquid flows round: a scene (`<lenzi-scene>`), its blobs as drawn in its last picture. */
export interface FluidBlobSource {
  blobsDrawn(): readonly BlobState[];
}

/** The most blobs the liquid knows of. */
const MAX_BLOBS = 4;

/**
 * How the liquid behaves:
 * - `stir`: a column of ink that the pointer stirs; it slowly settles back into its column;
 * - `pour`: the pointer pours ink, its colour turning from one ink to the other; it fades slowly;
 * - `rise`: ink rises like smoke from the column's foot; the pointer blows it about and adds puffs.
 */
export type FluidMode = 'stir' | 'pour' | 'rise';

/** What each mode takes: how fast the motion and the ink fade (per second), how fast the column comes back, how
 *  strongly the ink rises, how often something stirs it on its own (seconds), and what the pointer pours. */
const MODES: Record<FluidMode, { motionFade: number; inkFade: number; settle: number; rise: number; every: number; pour: number }> = {
  stir: { motionFade: 0.8, inkFade: 0, settle: 0.35, rise: 0, every: 1.4, pour: 0 },
  pour: { motionFade: 0.5, inkFade: 0.3, settle: 0, rise: 0, every: 2.2, pour: 0.18 },
  rise: { motionFade: 0.5, inkFade: 0.45, settle: 0, rise: 70, every: 0.35, pour: 0.15 },
};

const VERTEX = `#version 300 es
in vec2 aPosition;
uniform vec2 uTexel;
out vec2 vUv;
out vec2 vL;
out vec2 vR;
out vec2 vT;
out vec2 vB;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  vL = vUv - vec2(uTexel.x, 0.0);
  vR = vUv + vec2(uTexel.x, 0.0);
  vT = vUv + vec2(0.0, uTexel.y);
  vB = vUv - vec2(0.0, uTexel.y);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 o;
// the blobs: where (0..1), how large (on the box's height), 0 or 1 for whether there is one; the box's width on its
// height
uniform vec4 uBlobs[${MAX_BLOBS}];
uniform float uBoxAspect;
// how far inside a blob a point is: 1 inside, 0 outside, soft over its edge
float inside(int i) {
  vec4 b = uBlobs[i];
  vec2 d = (vUv - b.xy) * vec2(uBoxAspect, 1.0);
  return b.w * (1.0 - smoothstep(0.82, 1.0, length(d) / max(b.z, 0.0001)));
}
`;

/** The passes of the simulation (Jos Stam's "stable fluids"): a pressure solve keeps the liquid from piling up. */
const PASSES = {
  // the blobs are solid: inside them the liquid moves as they do, so it flows round them and they push it as they go
  obstacles: `uniform sampler2D uVelocity; uniform vec2 uBlobVelocity[${MAX_BLOBS}];
    void main() {
      vec2 v = texture(uVelocity, vUv).xy;
      for (int i = 0; i < ${MAX_BLOBS}; i++) v = mix(v, uBlobVelocity[i], inside(i));
      o = vec4(v, 0.0, 1.0);
    }`,
  // and no ink stays inside them: what is carried or poured in fades there
  clear: `uniform sampler2D uDye; uniform float uRate;
    void main() {
      float solid = 0.0;
      for (int i = 0; i < ${MAX_BLOBS}; i++) solid = max(solid, inside(i));
      o = texture(uDye, vUv) * (1.0 - solid * clamp(uRate, 0.0, 1.0));
    }`,
  // a soft round dab added to a field: motion (xy) or ink (its colour times its amount, and the amount)
  splat: `uniform sampler2D uTarget; uniform float uAspect; uniform vec2 uPoint; uniform vec4 uValue; uniform float uRadius;
    void main() {
      vec2 d = vUv - uPoint;
      d.x *= uAspect;
      o = texture(uTarget, vUv) + uValue * exp(-dot(d, d) / uRadius);
    }`,
  // a field carried along by the motion, fading
  advect: `uniform sampler2D uVelocity; uniform sampler2D uSource; uniform vec2 uSimTexel; uniform float uDt; uniform float uFade;
    void main() {
      vec2 from = vUv - uDt * texture(uVelocity, vUv).xy * uSimTexel;
      o = texture(uSource, from) / (1.0 + uFade * uDt);
    }`,
  curl: `uniform sampler2D uVelocity;
    void main() {
      float L = texture(uVelocity, vL).y;
      float R = texture(uVelocity, vR).y;
      float T = texture(uVelocity, vT).x;
      float B = texture(uVelocity, vB).x;
      o = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
    }`,
  // the swirls kept alive (vorticity confinement): what makes it curl like ink rather than smear
  vorticity: `uniform sampler2D uVelocity; uniform sampler2D uCurl; uniform float uCurlStrength; uniform float uDt;
    void main() {
      float L = texture(uCurl, vL).x;
      float R = texture(uCurl, vR).x;
      float T = texture(uCurl, vT).x;
      float B = texture(uCurl, vB).x;
      float C = texture(uCurl, vUv).x;
      vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
      force /= length(force) + 0.0001;
      force *= uCurlStrength * C;
      force.y *= -1.0;
      vec2 v = texture(uVelocity, vUv).xy + force * uDt;
      o = vec4(clamp(v, -1000.0, 1000.0), 0.0, 1.0);
    }`,
  // the ink rises where there is more of it
  rise: `uniform sampler2D uVelocity; uniform sampler2D uDye; uniform float uRise; uniform float uDt;
    void main() {
      vec2 v = texture(uVelocity, vUv).xy;
      v.y += uRise * texture(uDye, vUv).a * uDt;
      o = vec4(v, 0.0, 1.0);
    }`,
  divergence: `uniform sampler2D uVelocity;
    void main() {
      float L = texture(uVelocity, vL).x;
      float R = texture(uVelocity, vR).x;
      float T = texture(uVelocity, vT).y;
      float B = texture(uVelocity, vB).y;
      vec2 C = texture(uVelocity, vUv).xy;
      // the edges are walls: what flows at them comes back
      if (vL.x < 0.0) L = -C.x;
      if (vR.x > 1.0) R = -C.x;
      if (vT.y > 1.0) T = -C.y;
      if (vB.y < 0.0) B = -C.y;
      o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
    }`,
  scale: `uniform sampler2D uTexture; uniform float uValue;
    void main() { o = uValue * texture(uTexture, vUv); }`,
  pressure: `uniform sampler2D uPressure; uniform sampler2D uDivergence;
    void main() {
      float L = texture(uPressure, vL).x;
      float R = texture(uPressure, vR).x;
      float T = texture(uPressure, vT).x;
      float B = texture(uPressure, vB).x;
      o = vec4((L + R + B + T - texture(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
    }`,
  gradient: `uniform sampler2D uPressure; uniform sampler2D uVelocity;
    void main() {
      float L = texture(uPressure, vL).x;
      float R = texture(uPressure, vR).x;
      float T = texture(uPressure, vT).x;
      float B = texture(uPressure, vB).x;
      o = vec4(texture(uVelocity, vUv).xy - vec2(R - L, T - B), 0.0, 1.0);
    }`,
  // Stir: the ink drawn slowly back to its column, which sways a little
  settle: `uniform sampler2D uDye; uniform vec3 uBand; uniform vec3 uInk; uniform float uRate; uniform float uTime;
    void main() {
      float bend = 0.05 * sin(vUv.y * 5.0 + uTime * 0.25) + 0.03 * sin(vUv.y * 13.0 - uTime * 0.4);
      float band = 1.0 - smoothstep(uBand.y, uBand.y + uBand.z, abs(vUv.x + bend - uBand.x));
      // the column round the blobs, never inside them
      for (int i = 0; i < ${MAX_BLOBS}; i++) band *= 1.0 - inside(i);
      o = mix(texture(uDye, vUv), vec4(uInk * band, band), clamp(uRate, 0.0, 1.0));
    }`,
  // the picture: the ink whole where it is thick, speckles where it thins, a still speckle over everything (as
  // LiquidSpeckle)
  display: `uniform sampler2D uDye; uniform float uDpr; uniform vec3 uBase; uniform vec2 uCut; uniform float uGrain; uniform float uEdge;
    uniform vec4 uLights[${MAX_BLOBS}];
    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    void main() {
      vec4 dye = texture(uDye, vUv);
      float amount = dye.a;
      vec3 ink = clamp(dye.rgb / max(amount, 0.0001), 0.0, 1.0);
      // a lamp lights the ink near it, in its colour, less and less further off
      for (int i = 0; i < ${MAX_BLOBS}; i++) {
        vec4 b = uBlobs[i];
        float off = length((vUv - b.xy) * vec2(uBoxAspect, 1.0)) / max(b.z, 0.0001) - 1.0;
        ink += uLights[i].rgb * uLights[i].a * b.w * exp(-max(off, 0.0) * 4.0);
      }
      ink = clamp(ink, 0.0, 1.0);
      float thick = smoothstep(uCut.x, uCut.y, amount);
      vec2 cell = floor(gl_FragCoord.xy / uDpr);
      float n1 = hash(cell * 0.731 + 3.1);
      float n2 = hash(cell * 1.317 + 7.7);
      float a = mix(thick, step(n1, thick), uEdge * smoothstep(0.95, 0.35, thick));
      o = vec4(mix(uBase, ink, a) + (n2 - 0.5) * uGrain, 1.0);
    }`,
} as const;

type PassName = keyof typeof PASSES;
/** A uniform's value: a number, a vector, a texture, or an array of vectors (`vec2s` or `vec4s`). */
type Value = number | readonly number[] | Target | { vec2s: Float32Array } | { vec4s: Float32Array };
interface Pass {
  program: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation>;
}
interface Target {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
}
interface Double {
  read: Target;
  write: Target;
}
interface Splat {
  x: number;
  y: number;
  dx: number;
  dy: number;
  ink: number;
}

/** How hard the pointer pushes: its move across the box's shorter side, per second, in cells. */
const PUSH = 3000;

/** The simulation's motion on the box's shorter side, in cells; the ink's, finer. */
const MOTION_CELLS = 128;
const INK_CELLS = 512;

/**
 * An interactive liquid, grainy (lenzi, 2026-12-07, of the liquid speckle: "sarebbe carino averlo interagibile,
 * riusciamo a farlo tipo simulazione di liquido? sempre grainy"): a fluid simulation on the GPU (stable fluids, its
 * swirls kept alive), drawn as LiquidSpeckle draws its ink. The pointer moving over the box (over what lies on it
 * too) pushes the liquid; in `pour` and `rise` it adds ink. Something stirs it on its own now and then, so it never
 * lies dead. Behind the box it is in (`.lenzi-backdrop`). WebGL 2 with colour buffers of half floats; nothing where
 * there is none. Stops out of view and in a hidden tab; with reduced motion nothing moves it but the pointer. A mockup,
 * not in the kit.
 */
@Component({
  selector: 'app-fluid-speckle',
  imports: [],
  templateUrl: './fluid-speckle.html',
  styleUrl: './fluid-speckle.css',
  host: { 'aria-hidden': 'true' },
})
export class FluidSpeckle {
  readonly mode = input<FluidMode>('stir');
  /** The colour under the ink, the ink's, and a second ink (`pour` turns from one to the other). */
  readonly base = input('--mat-sys-surface');
  readonly ink = input('#6a1fd6');
  readonly ink2 = input<string | null>(null);
  /** The ink's column: its middle (0..1 of the width), its half width, how softly it ends. */
  readonly band = input<readonly [number, number, number]>([0.26, 0.16, 0.12]);
  /** Where the ink starts to show and where it is whole, on its amount. */
  readonly cut = input<readonly [number, number]>([0.08, 0.6]);
  /** The speckle over everything, and how much the ink's edge dissolves into it. */
  readonly grain = input(0.035, { transform: numberAttribute });
  readonly edge = input(0.75, { transform: numberAttribute });
  /** How strongly it curls. */
  readonly curl = input(20, { transform: numberAttribute });
  /**
   * The blobs it flows round (lenzi, 2026-12-07: "Falla interagire con i blob"): a scene behind or over it, of the
   * same box. Inside them the liquid moves as they do, so it parts round them and they push it as they wander (or
   * follow the pointer); no ink stays inside them.
   */
  readonly blobs = input<FluidBlobSource | null>(null);
  /** Each blob's light, in the order of the scene's blobs: a colour lights the ink near it (a lamp), null none. */
  readonly lights = input<readonly (string | null)[]>([]);
  readonly animate = input(true, { transform: booleanAttribute });

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private gl: WebGL2RenderingContext | null = null;
  private passes: Record<PassName, Pass> | null = null;
  private velocity: Double | null = null;
  private dye: Double | null = null;
  private pressure: Double | null = null;
  private divergence: Target | null = null;
  private curlField: Target | null = null;
  private size = { width: 0, height: 0 };
  private time = 0;
  private sinceStir = 0;
  private last: number | null = null;
  private frame: number | null = null;
  private visible = true;
  private reducedMotion = false;
  private fresh = true;
  private splats: Splat[] = [];
  private pointer: { x: number; y: number; at: number } | null = null;
  private colours: { key: string; base: Rgb; ink: Rgb; ink2: Rgb; lights: (Rgb | null)[] } | null = null;
  /** The blobs as the passes take them, and where they were in the frame before (to know how they move). */
  private readonly blobPlaces = new Float32Array(MAX_BLOBS * 4);
  private readonly blobVelocities = new Float32Array(MAX_BLOBS * 2);
  private readonly blobLights = new Float32Array(MAX_BLOBS * 4);
  private blobsBefore: readonly { x: number; y: number }[] = [];

  private readonly look = computed(() => ({
    mode: this.mode(),
    base: this.base(),
    ink: this.ink(),
    ink2: this.ink2(),
    band: this.band(),
    cut: this.cut(),
    grain: this.grain(),
    edge: this.edge(),
    curl: this.curl(),
    lights: this.lights(),
  }));

  constructor() {
    const destroyRef = inject(DestroyRef);
    // another look starts the liquid again, from its first state
    effect(() => {
      this.look();
      this.fresh = true;
      this.loop();
    });
    afterNextRender(() => {
      const view = this.document.defaultView;
      const canvas = this.host.querySelector('canvas');
      if (!view || !canvas) return;
      this.setUp(canvas);
      if (!this.gl) return;
      const motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
      this.reducedMotion = motion?.matches ?? false;
      const onMotion = (event: MediaQueryListEvent) => (this.reducedMotion = event.matches);
      motion?.addEventListener?.('change', onMotion);
      const resized = new ResizeObserver(() => this.loop());
      resized.observe(this.host);
      const seen = new IntersectionObserver((entries) => {
        this.visible = entries.some((entry) => entry.isIntersecting);
        this.loop();
      });
      seen.observe(this.host);
      const onVisibility = () => this.loop();
      this.document.addEventListener('visibilitychange', onVisibility);
      // on the window: the page lies over the liquid, and the pointer moves over the page
      const onMove = (event: PointerEvent) => this.move(event);
      view.addEventListener('pointermove', onMove, { passive: true });
      this.loop();
      destroyRef.onDestroy(() => {
        if (this.frame !== null) view.cancelAnimationFrame(this.frame);
        motion?.removeEventListener?.('change', onMotion);
        resized.disconnect();
        seen.disconnect();
        this.document.removeEventListener('visibilitychange', onVisibility);
        view.removeEventListener('pointermove', onMove);
        this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
        this.gl = null;
      });
    });
  }

  /** The pointer over the box: a push along its way, and ink where the mode pours it. */
  private move(event: PointerEvent): void {
    const box = this.host.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = 1 - (event.clientY - box.top) / box.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) {
      this.pointer = null;
      return;
    }
    const now = event.timeStamp;
    const before = this.pointer;
    this.pointer = { x, y, at: now };
    if (!before || now - before.at > 120) return;
    const dx = x - before.x;
    const dy = y - before.y;
    if (!dx && !dy) return;
    // as strong a push across a wide box as up a tall one: the move measured on the shorter side
    const aspect = box.width / box.height;
    this.splats.push({
      x,
      y,
      dx: dx * PUSH * Math.max(1, aspect),
      dy: dy * PUSH * Math.max(1, 1 / aspect),
      ink: MODES[this.mode()].pour,
    });
  }

  private setUp(canvas: HTMLCanvasElement): void {
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false });
    } catch {
      gl = null;
    }
    // drawing into half floats: what the simulation needs
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return;
    const context = gl;
    const shader = (type: number, source: string) => {
      const made = context.createShader(type)!;
      context.shaderSource(made, source);
      context.compileShader(made);
      if (!context.getShaderParameter(made, context.COMPILE_STATUS)) console.error('fluid speckle:', context.getShaderInfoLog(made));
      return made;
    };
    const vertex = shader(gl.VERTEX_SHADER, VERTEX);
    const passes = {} as Record<PassName, Pass>;
    for (const name of Object.keys(PASSES) as PassName[]) {
      const program = gl.createProgram()!;
      gl.attachShader(program, vertex);
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, HEAD + PASSES[name]));
      gl.bindAttribLocation(program, 0, 'aPosition');
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('fluid speckle:', name, gl.getProgramInfoLog(program));
        return;
      }
      const uniforms = new Map<string, WebGLUniformLocation>();
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < count; i++) {
        const uniform = gl.getActiveUniform(program, i);
        const location = uniform && gl.getUniformLocation(program, uniform.name);
        if (uniform && location) uniforms.set(uniform.name, location);
      }
      passes[name] = { program, uniforms };
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.gl = gl;
    this.passes = passes;
  }

  /** A field, empty. */
  private target(width: number, height: number): Target {
    const gl = this.gl!;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const framebuffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, framebuffer, width, height };
  }

  private double(width: number, height: number): Double {
    return { read: this.target(width, height), write: this.target(width, height) };
  }

  private drop(targets: (Target | null | undefined)[]): void {
    for (const target of targets) {
      if (!target) continue;
      this.gl?.deleteTexture(target.texture);
      this.gl?.deleteFramebuffer(target.framebuffer);
    }
  }

  /** The fields at the box's proportions; when the box changes its size, the liquid as it was, stretched to it. */
  private allocate(width: number, height: number): void {
    const aspect = width / height;
    const cells = (count: number): [number, number] =>
      aspect >= 1 ? [Math.round(count * aspect), count] : [count, Math.round(count / aspect)];
    const [mw, mh] = cells(MOTION_CELLS);
    const [iw, ih] = cells(Math.min(INK_CELLS, Math.min(width, height)));
    const before = { velocity: this.velocity, dye: this.dye };
    const velocity = this.double(mw, mh);
    const dye = this.double(iw, ih);
    if (before.velocity && before.dye) {
      this.run('scale', velocity.read, { uTexture: before.velocity.read, uValue: 1 });
      this.run('scale', dye.read, { uTexture: before.dye.read, uValue: 1 });
    } else {
      this.fresh = true;
    }
    this.drop([before.velocity?.read, before.velocity?.write, before.dye?.read, before.dye?.write]);
    this.drop([this.pressure?.read, this.pressure?.write, this.divergence, this.curlField]);
    this.velocity = velocity;
    this.dye = dye;
    this.pressure = this.double(mw, mh);
    this.divergence = this.target(mw, mh);
    this.curlField = this.target(mw, mh);
    this.size = { width, height };
  }

  /** One pass drawn into `into` (the screen when null), its uniforms and textures given by name; `uTexel` is the
   *  cell of `texel` (of `into` when not given). */
  private run(name: PassName, into: Target | null, values: Record<string, Value>, texel?: Target): void {
    const gl = this.gl!;
    const pass = this.passes![name];
    gl.useProgram(pass.program);
    const size = texel ?? into;
    const texelAt = pass.uniforms.get('uTexel');
    if (texelAt && size) gl.uniform2f(texelAt, 1 / size.width, 1 / size.height);
    let unit = 0;
    for (const [key, value] of Object.entries(values)) {
      // an array's uniform is named after its first item
      const location = pass.uniforms.get(key) ?? pass.uniforms.get(`${key}[0]`);
      if (!location) continue;
      if (typeof value === 'number') gl.uniform1f(location, value);
      else if ('vec2s' in value) gl.uniform2fv(location, value.vec2s);
      else if ('vec4s' in value) gl.uniform4fv(location, value.vec4s);
      else if (Array.isArray(value)) {
        const v = value as readonly number[];
        if (v.length === 2) gl.uniform2f(location, v[0]!, v[1]!);
        else if (v.length === 3) gl.uniform3f(location, v[0]!, v[1]!, v[2]!);
        else gl.uniform4f(location, v[0]!, v[1]!, v[2]!, v[3]!);
      } else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, (value as Target).texture);
        gl.uniform1i(location, unit++);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, into ? into.framebuffer : null);
    gl.viewport(0, 0, into ? into.width : gl.drawingBufferWidth, into ? into.height : gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Into the write side, which then becomes the read side. */
  private flip(field: Double, name: PassName, values: Record<string, Value>, texel?: Target): void {
    this.run(name, field.write, values, texel);
    [field.read, field.write] = [field.write, field.read];
  }

  /** Flowing while it is seen and its tab shown. */
  private loop(): void {
    const view = this.document.defaultView;
    if (!view || !this.gl) return;
    const shown = this.visible && this.document.visibilityState !== 'hidden';
    if (shown) {
      if (this.frame === null) this.frame = view.requestAnimationFrame((now) => this.tick(now));
      return;
    }
    if (this.frame !== null) view.cancelAnimationFrame(this.frame);
    this.frame = null;
    this.last = null;
  }

  private tick(now: number): void {
    this.frame = null;
    const dt = this.last === null ? 1 / 60 : Math.min(1 / 30, (now - this.last) / 1000);
    this.last = now;
    this.step(dt);
    this.loop();
  }

  private step(dt: number): void {
    const view = this.document.defaultView;
    const gl = this.gl;
    if (!view || !gl) return;
    const dpr = view.devicePixelRatio || 1;
    const width = Math.round(this.host.clientWidth * dpr);
    const height = Math.round(this.host.clientHeight * dpr);
    if (!width || !height) return;
    const canvas = gl.canvas as HTMLCanvasElement;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if (!this.velocity || width !== this.size.width || height !== this.size.height) this.allocate(width, height);
    const look = this.look();
    const mode = MODES[look.mode];
    // the colours resolved once per look, not at every frame
    const key = [look.base, look.ink, look.ink2, ...look.lights].join('|');
    if (this.colours?.key !== key) {
      const ink = resolveColour(this.document, this.host, look.ink) ?? ([0.42, 0.12, 0.84] as const);
      this.colours = {
        key,
        base: resolveColour(this.document, this.host, look.base) ?? [0.12, 0.12, 0.13],
        ink,
        ink2: look.ink2 ? (resolveColour(this.document, this.host, look.ink2) ?? ink) : ink,
        lights: look.lights.map((light) => (light ? resolveColour(this.document, this.host, light) : null)),
      };
    }
    this.readBlobs(dt);
    const moving = this.animate() && !this.reducedMotion;
    if (this.fresh) this.begin(look.mode, look.band, moving);
    this.time += dt;

    // something stirs it on its own now and then, so it never lies dead
    this.sinceStir += dt;
    if (moving && this.sinceStir > mode.every) {
      this.sinceStir = 0;
      this.stirOnItsOwn(look.mode, look.band);
    }

    const velocity = this.velocity!;
    const dye = this.dye!;
    const pressure = this.pressure!;
    const aspect = width / height;
    for (const splat of this.splats.splice(0)) this.splat(splat, aspect);

    const blobs = { uBlobs: { vec4s: this.blobPlaces }, uBoxAspect: aspect };
    // slowly: ink poured over a blob is drunk by it, not gone at once
    this.flip(dye, 'clear', { ...blobs, uDye: dye.read, uRate: 2.5 * dt });
    if (look.mode === 'stir') {
      this.flip(dye, 'settle', { ...blobs, uDye: dye.read, uBand: look.band, uInk: this.colours.ink, uRate: mode.settle * dt, uTime: this.time });
    }
    this.run('curl', this.curlField, { uVelocity: velocity.read });
    this.flip(velocity, 'vorticity', { uVelocity: velocity.read, uCurl: this.curlField!, uCurlStrength: look.curl, uDt: dt });
    if (mode.rise && moving) this.flip(velocity, 'rise', { uVelocity: velocity.read, uDye: dye.read, uRise: mode.rise, uDt: dt });
    this.flip(velocity, 'obstacles', { ...blobs, uVelocity: velocity.read, uBlobVelocity: { vec2s: this.blobVelocities } });
    this.run('divergence', this.divergence, { uVelocity: velocity.read });
    this.flip(pressure, 'scale', { uTexture: pressure.read, uValue: 0.8 });
    for (let i = 0; i < 20; i++) this.flip(pressure, 'pressure', { uPressure: pressure.read, uDivergence: this.divergence! });
    this.flip(velocity, 'gradient', { uPressure: pressure.read, uVelocity: velocity.read });
    this.flip(velocity, 'obstacles', { ...blobs, uVelocity: velocity.read, uBlobVelocity: { vec2s: this.blobVelocities } });
    const simTexel = [1 / velocity.read.width, 1 / velocity.read.height] as const;
    this.flip(velocity, 'advect', { uVelocity: velocity.read, uSource: velocity.read, uSimTexel: simTexel, uDt: dt, uFade: mode.motionFade });
    this.flip(dye, 'advect', { uVelocity: velocity.read, uSource: dye.read, uSimTexel: simTexel, uDt: dt, uFade: mode.inkFade });

    this.run('display', null, { ...blobs, uLights: { vec4s: this.blobLights }, uDye: dye.read, uDpr: dpr, uBase: this.colours.base, uCut: look.cut, uGrain: look.grain, uEdge: look.edge });
  }

  /** The blobs as their scene drew them last, in the box's 0..1 (from the bottom, as the passes count), how fast they
   *  move (in the motion's cells a second), and the light of each. */
  private readBlobs(dt: number): void {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    const drawn = (this.blobs()?.blobsDrawn() ?? []).slice(0, MAX_BLOBS);
    const cells = this.velocity ? [this.velocity.read.width, this.velocity.read.height] : [0, 0];
    this.blobPlaces.fill(0);
    this.blobVelocities.fill(0);
    this.blobLights.fill(0);
    const now = drawn.map((blob) => ({ x: blob.x / width, y: 1 - blob.y / height }));
    drawn.forEach((blob, i) => {
      const at = now[i]!;
      this.blobPlaces.set([at.x, at.y, blob.radius / height, 1], i * 4);
      const before = this.blobsBefore[i];
      if (before && dt > 0) {
        // a jump (another scene, a resize) is not a motion
        const vx = ((at.x - before.x) * cells[0]!) / dt;
        const vy = ((at.y - before.y) * cells[1]!) / dt;
        if (Math.hypot(vx, vy) < 400) this.blobVelocities.set([vx, vy], i * 2);
      }
      const light = this.colours?.lights[i];
      if (light) this.blobLights.set([light[0], light[1], light[2], 0.35], i * 4);
    });
    this.blobsBefore = now;
  }

  /** A dab of motion, and of ink when it carries some, in the ink of the moment. */
  private splat(splat: Splat, aspect: number): void {
    const velocity = this.velocity!;
    const dye = this.dye!;
    this.flip(velocity, 'splat', { uTarget: velocity.read, uAspect: aspect, uPoint: [splat.x, splat.y], uValue: [splat.dx, splat.dy, 0, 0], uRadius: 0.0025 });
    if (splat.ink <= 0) return;
    const { ink, ink2 } = this.colours!;
    // from the first ink to the second and back, slowly
    const turn = 0.5 - 0.5 * Math.cos(this.time * 0.5);
    const colour = [0, 1, 2].map((i) => (ink[i]! * (1 - turn) + ink2[i]! * turn) * splat.ink);
    this.flip(dye, 'splat', { uTarget: dye.read, uAspect: aspect, uPoint: [splat.x, splat.y], uValue: [...colour, splat.ink], uRadius: splat.ink < 0.5 ? 0.0015 : 0.003 });
  }

  /** Its first state: Stir, the column whole; Pour, a few dabs down the column; Rise, puffs at its foot. */
  private begin(mode: FluidMode, band: readonly [number, number, number], moving: boolean): void {
    const gl = this.gl!;
    this.fresh = false;
    this.time = 0;
    this.sinceStir = 0;
    this.splats = [];
    for (const field of [this.velocity!, this.pressure!, this.dye!]) {
      for (const target of [field.read, field.write]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    }
    const [middle, half] = band;
    if (mode === 'stir') {
      this.flip(this.dye!, 'settle', {
        uBlobs: { vec4s: this.blobPlaces },
        uBoxAspect: this.size.width / this.size.height,
        uDye: this.dye!.read,
        uBand: band,
        uInk: this.colours!.ink,
        uRate: 1,
        uTime: 0,
      });
      return;
    }
    const count = mode === 'pour' ? 7 : 4;
    for (let i = 0; i < count; i++) {
      const y = mode === 'pour' ? 0.12 + (0.76 * i) / (count - 1) : 0.06 + 0.04 * i;
      const angle = Math.random() * Math.PI * 2;
      const push = moving ? 220 : 0;
      this.splats.push({ x: middle + (Math.random() - 0.5) * half * 1.4, y, dx: Math.cos(angle) * push, dy: Math.sin(angle) * push, ink: 1.2 });
    }
  }

  /** A push somewhere in the column, now and then; in Pour and Rise with ink. */
  private stirOnItsOwn(mode: FluidMode, band: readonly [number, number, number]): void {
    const [middle, half] = band;
    const x = middle + (Math.random() - 0.5) * half * 1.6;
    if (mode === 'rise') {
      this.splats.push({ x, y: 0.04, dx: (Math.random() - 0.5) * 160, dy: 120, ink: 0.7 });
      return;
    }
    const angle = Math.random() * Math.PI * 2;
    const push = mode === 'stir' ? 380 : 260;
    this.splats.push({
      x,
      y: 0.15 + Math.random() * 0.7,
      dx: Math.cos(angle) * push,
      dy: Math.sin(angle) * push,
      ink: mode === 'pour' ? 0.8 : 0,
    });
  }
}
