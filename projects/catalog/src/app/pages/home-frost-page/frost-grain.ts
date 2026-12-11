/**
 * The frost's dynamic mask: its grain made from the frame behind it, at every frame (lenzi, 2026-12-07, on the Home
 * grainy page: "La texture è sempre fissa, dovremmo implementare un modo per generare il grain dalla mappa di contrasto
 * generata dal frame"; 2026-12-11, of this mask: "in base agli oggetti dietro e al contrasto", "non muovere la maschera
 * a caso"). The same grain as the smoke's of Home grainy (`shared/fluid-speckle`, its density and dither passes):
 *
 * 1. the scene's picture behind the band (its canvas, copied);
 * 2. its light and contrast map: how far each pixel is above the page's colour, and that against the light round it
 *    (the picture's mipmap), so the blobs' edges and folds stand out;
 * 3. the band's ramp over it: nothing at the band's top, whole at its foot; between, the dots as many as the frame
 *    says (the frost forms first where something stands out behind it);
 * 4. that map's error diffused (Floyd–Steinberg) over tiles of 8 px, the threshold stirred by the frame's own value:
 *    the dots are the frame's, they change only when the frame does, and no texture lies on the screen.
 *
 * 5. the frost itself where the dots are, drawn here in the same frame as the scene (lenzi, 2026-12-11: "Lagga sto
 *    blur, non si aggiorna ad ogni frame": made a picture for CSS's mask, it came in at most 15 times a second and a few
 *    frames late): what is behind blurred as the CSS frost blurs it (a Gaussian of the same radius, the frost's edges
 *    mirrored as Chrome's backdrop-filter mirrors them), saturate, brightness and the dark tint of `.frost`; under the
 *    band it gives way to the CSS frost over `fade` px, the two the same picture.
 *
 * 6. a grain on the frost itself (lenzi, 2026-12-11: "Il nostro deve essere un po' granato deve essere più 'frosted'",
 *    "un blur grainy dinamico come quello delle proposte per la home … magari metterlo sopra il blur o da solo o un
 *    mischio … fai tre proposte"): the same light and contrast map, over the whole frost and without the band's ramp,
 *    diffused into dots; then `over`: specks of light over the blur; `alone`: no blur, the frame behind shown only
 *    through the dots; `mix`: the blur itself grained, lighter on the dots and darker between them. With a grain the
 *    canvas draws the whole frost, the band and all under it (the CSS frost hidden); with the CSS masks (`masked`) the
 *    band's cut is CSS's, laid on the canvas.
 */

/** The grain on the frost: none, specks of light over the blur, the grain alone (no blur), the blur grained. */
export type FrostGrainLook = 'none' | 'over' | 'alone' | 'mix';

/** How many of the frame's dots each grain keeps (1: as many as its light says). */
const GRAIN_GAIN: Readonly<Record<FrostGrainLook, number>> = { none: 0, over: 0.5, alone: 1, mix: 0.5 };

/** The grain's tiles, px: each pixel diffuses the error of its tile up to itself. */
const DITHER_TILE = 8;

/**
 * The frost's look, for the CSS frost (home-frost-page.css, `.frost`, through the page's variables) and the band drawn
 * here alike: `saturate(1.5)`, then a dark tint over it (lenzi, 2026-12-11: "Fai in modo che il blur / sfondo così sia
 * più forte e che abbia una leggera tinta scura"; it was `brightness(1.08)` and a white of 4%).
 */
export const FROST_SATURATE = 1.5;
export const FROST_BRIGHTNESS = 1;
/** The tint, sRGB 0..255, and how much of it lies over the frost. */
export const FROST_TINT: readonly [number, number, number] = [8, 8, 14];
export const FROST_TINT_ALPHA = 0.2;

/**
 * The blur is worked out on a grid this many times coarser than the screen's px, a power of two, so that its radius
 * there stays about this many px: the same Gaussian (the mipmap's box and the bilinear read taken out of its radius),
 * a few dozen taps instead of hundreds.
 */
const BLUR_GRID_SIGMA = 8;

/** One frame of the band: where it lies, its size (device px), the frost's blur. */
export interface FrostFrame {
  /** The band over the scene's picture. */
  over: FrostOver;
  /** The page's colour, 0..1 sRGB. */
  base: readonly [number, number, number];
  /** The band's width and height, device px. */
  width: number;
  band: number;
  /**
   * Under the band, px over which the drawn frost gives way to the CSS frost under it; with a grain, the px of the frost
   * under the band, all drawn whole.
   */
  fade: number;
  /** The grain on the frost. */
  grain: FrostGrainLook;
  /** The band's cut is a CSS mask on the canvas (the frost drawn whole there), not the dots drawn here. */
  masked: boolean;
  /** The common static grain laid on the frost as on the CSS frost (`setNoise`), so the two meet without a seam. */
  noise: boolean;
  /** The blur's radius (CSS's: its standard deviation), device px. */
  blur: number;
  /** The frost, or the mask (white where it frosts). */
  view: 'frost' | 'mask';
}

/** Where the band lies over the scene's picture: its edges as fractions of the picture (0, 0 its top left). */
export interface FrostOver {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 o;
`;

/** The light and contrast map, with the band's ramp: how many dots each pixel of the mask has. */
const DENSITY = `${HEAD}
uniform sampler2D uScene;
uniform vec3 uBase;
uniform vec4 uOver; // left, top, right, bottom of the band over the picture, its top 0
uniform float uLod;
uniform float uContrast;
uniform float uGain; // above 0: the frost's grain, as many dots as this share of the light, no ramp
float lightOf(vec3 c) {
  vec3 d = max(c - uBase, 0.0);
  return max(max(d.r, d.g), d.b) / max(1.0 - min(min(uBase.r, uBase.g), uBase.b), 1e-3);
}
void main() {
  // the mask's top row is the band's top
  float down = 1.0 - vUv.y;
  vec2 at = vec2(mix(uOver.x, uOver.z, vUv.x), 1.0 - mix(uOver.y, uOver.w, down));
  float light = lightOf(texture(uScene, at).rgb);
  float round_ = lightOf(textureLod(uScene, at, uLod).rgb);
  // whole where it is bright, fewer and fewer dots as it falls off; its edges and folds added (Home grainy's density)
  float v = pow(smoothstep(0.0, 0.72, light), 1.35);
  v = clamp(v + uContrast * (light - round_), 0.0, 1.0);
  if (uGain > 0.0) {
    o = vec4(v * uGain, 0.0, 0.0, 1.0);
    return;
  }
  // the band: nothing at its top, whole at its foot; between, as many dots as the frame says, more and more of them
  float ramp = smoothstep(0.08, 0.95, down);
  o = vec4(ramp * mix(v, 1.0, ramp), 0.0, 0.0, 1.0);
}`;

/** The density map's error diffused across tiles (Home grainy's dither): a dot white, nothing black. */
const DITHER = `${HEAD}
uniform sampler2D uDensity;
const int T = ${DITHER_TILE};
uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
float chance(ivec2 tile, int i) {
  return float(pcg(uvec3(uvec2(tile), uint(i))).x) / 4294967295.0 - 0.5;
}
void main() {
  ivec2 size = textureSize(uDensity, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 tile = p / T * T;
  ivec2 here = p - tile;
  float above[T + 2];
  float next[T + 2];
  for (int i = 0; i < T + 2; i++) above[i] = chance(tile, i) * 0.8;
  float dot_ = 0.0;
  for (int y = 0; y <= here.y; y++) {
    for (int i = 0; i < T + 2; i++) next[i] = 0.0;
    float carry = chance(tile, 64 + y) * 0.8;
    for (int x = 0; x < T; x++) {
      if (y == here.y && x > here.x) break;
      float d = texelFetch(uDensity, min(tile + ivec2(x, y), size - 1), 0).r;
      float v = d + above[x + 1] + carry;
      // the threshold stirred by the frame's own value there (no texture: it changes as the frame does)
      float stir = float(pcg(uvec3(uvec2(tile + ivec2(x, y)), uint(d * 1023.0))).x) / 4294967295.0 - 0.5;
      // whole is whole, nothing is nothing
      float on = d > 0.97 ? 1.0 : d < 0.004 ? 0.0 : v > 0.5 + stir * 0.6 ? 1.0 : 0.0;
      float e = v - on;
      carry = e * 0.4375;
      next[x] += e * 0.1875;
      next[x + 1] += e * 0.3125;
      next[x + 2] += e * 0.0625;
      dot_ = on;
    }
    for (int i = 0; i < T + 2; i++) above[i] = next[i];
  }
  o = vec4(vec3(dot_), 1.0);
}`;

/** Across: the scene's picture blurred along x, on the blur's grid (its rows from the band's first seen row down). */
const BLUR_ACROSS = `${HEAD}
uniform sampler2D uScene;
uniform vec4 uOver;
uniform vec3 uOut; // the band's width and height, px; the grid's first row, px from the band's top
uniform float uGrid; // px of the band per px of the grid
uniform float uSigma; // px of the grid
uniform int uRadius;
uniform float uLod;
vec3 sceneAt(float x, float y) {
  vec2 at = vec2(mix(uOver.x, uOver.z, x / uOut.x), 1.0 - (uOver.y + y / uOut.y * (uOver.w - uOver.y)));
  return textureLod(uScene, at, uLod).rgb;
}
void main() {
  float y = uOut.z + gl_FragCoord.y * uGrid;
  float x0 = gl_FragCoord.x * uGrid;
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int k = -uRadius; k <= uRadius; k++) {
    float g = exp(-0.5 * float(k * k) / (uSigma * uSigma));
    // the frost's edges mirrored, as Chrome's backdrop-filter does
    float x = x0 + float(k) * uGrid;
    x = x < 0.0 ? -x : x > uOut.x ? 2.0 * uOut.x - x : x;
    sum += g * sceneAt(clamp(x, 0.0, uOut.x), y);
    total += g;
  }
  o = vec4(sum / total, 1.0);
}`;

/** Down: the same along y; the frost's top (or the screen's, when it is higher) and the screen's foot mirrored. */
const BLUR_DOWN = `${HEAD}
uniform sampler2D uRows;
uniform vec2 uSpan; // the first and last row seen, px from the band's top
uniform float uFirst; // the grid's first row, px from the band's top
uniform float uGrid;
uniform float uSigma;
uniform int uRadius;
void main() {
  vec2 size = vec2(textureSize(uRows, 0));
  float y0 = uFirst + gl_FragCoord.y * uGrid;
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int k = -uRadius; k <= uRadius; k++) {
    float g = exp(-0.5 * float(k * k) / (uSigma * uSigma));
    float y = y0 + float(k) * uGrid;
    y = y < uSpan.x ? 2.0 * uSpan.x - y : y > uSpan.y ? 2.0 * uSpan.y - y : y;
    float row = (clamp(y, uSpan.x, uSpan.y) - uFirst) / uGrid;
    sum += g * texture(uRows, vec2(gl_FragCoord.x / size.x, row / size.y)).rgb;
    total += g;
  }
  o = vec4(sum / total, 1.0);
}`;

/** The static grain's share over the frost (home-frost-page.css, `.frost.noisy::after`, its opacity). */
export const STATIC_GRAIN_OPACITY = 0.45;

/** The band: the frost where the dots are (and the CSS mask's ramp under them), giving way under it. */
const FROST = `${HEAD}
const float STATIC_GRAIN_OPACITY = ${STATIC_GRAIN_OPACITY.toFixed(3)};
uniform sampler2D uBlur;
uniform sampler2D uDots;
uniform sampler2D uGrain; // the frost's grain, at the canvas's size
uniform sampler2D uScene;
uniform vec4 uOver;
uniform float uSceneLod;
uniform vec3 uBase;
uniform sampler2D uNoise; // the static grain's tile, its top row first
uniform float uNoiseTile; // its size, px
uniform int uNoiseOn;
uniform ivec3 uMode; // the grain (0 none, 1 over, 2 alone, 3 mix); the band cut by CSS (1); the frost under it whole (1)
uniform vec3 uSize; // width, band, fade px
uniform float uFirst;
uniform float uGrid;
uniform vec3 uLook; // saturate, brightness, the tint's share
uniform vec3 uTint; // the tint, 0..1 sRGB
uniform int uMask;
void main() {
  float y = uSize.y + uSize.z - gl_FragCoord.y; // px from the band's top
  float alpha;
  if (y < uSize.y && uMode.y == 1) {
    alpha = 1.0;
  } else if (y < uSize.y) {
    float dot_ = texelFetch(uDots, ivec2(int(gl_FragCoord.x), int(uSize.y - y)), 0).r;
    // .frost's second mask: linear-gradient(#000 65% of the band, #fff at its foot), added to the dots
    float ramp = clamp((y - 0.65 * uSize.y) / (0.35 * uSize.y), 0.0, 1.0);
    alpha = dot_ + ramp * (1.0 - dot_);
  } else {
    alpha = uMode.z == 1 ? 1.0 : 1.0 - clamp((y - uSize.y) / max(uSize.z, 1.0), 0.0, 1.0);
  }
  if (uMask == 1) {
    o = vec4(vec3(alpha), alpha);
    return;
  }
  float g = uMode.x == 0 ? 0.0 : texelFetch(uGrain, ivec2(gl_FragCoord.xy), 0).r;
  vec3 c;
  if (uMode.x == 2) {
    // the grain alone: the frame behind where the dots are, the page between them
    vec2 at = vec2(mix(uOver.x, uOver.z, gl_FragCoord.x / uSize.x), 1.0 - (uOver.y + y / uSize.y * (uOver.w - uOver.y)));
    c = mix(uBase, textureLod(uScene, at, uSceneLod).rgb, g);
  } else {
    vec2 size = vec2(textureSize(uBlur, 0));
    c = texture(uBlur, vec2(gl_FragCoord.x / uGrid / size.x, (y - uFirst) / uGrid / size.y)).rgb;
  }
  float s = uLook.x;
  mat3 saturate_ = mat3(
    0.213 + 0.787 * s, 0.213 - 0.213 * s, 0.213 - 0.213 * s,
    0.715 - 0.715 * s, 0.715 + 0.285 * s, 0.715 - 0.715 * s,
    0.072 - 0.072 * s, 0.072 - 0.072 * s, 0.072 + 0.928 * s);
  c = clamp(saturate_ * c, 0.0, 1.0);
  c = clamp(c * uLook.y, 0.0, 1.0);
  c = mix(c, uTint, uLook.z);
  // specks of light over the blur; or the blur grained, lighter on the dots, darker between them
  if (uMode.x == 1) c = mix(c, vec3(1.0), 0.14 * g);
  else if (uMode.x == 3) c = clamp(c * mix(0.84, 1.22, g), 0.0, 1.0);
  // the static grain, as .frost.noisy::after lays it: its tile blended over the frost (overlay) at 45%
  if (uNoiseOn == 1) {
    vec3 n = texture(uNoise, vec2(gl_FragCoord.x, y) / uNoiseTile).rgb;
    vec3 ov = mix(2.0 * c * n, 1.0 - 2.0 * (1.0 - c) * (1.0 - n), step(0.5, c));
    c = mix(c, ov, STATIC_GRAIN_OPACITY);
  }
  o = vec4(c * alpha, alpha);
}`;

interface Program {
  program: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation | null>;
}

interface Target {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
}

/** Draws the band of the frost from the scene's picture, on its canvas, at every frame (WebGL 2); null where there is none. */
export class FrostGrain {
  private density: Target | null = null;
  private dots: Target | null = null;
  private grainDensity: Target | null = null;
  private grainDots: Target | null = null;
  private across: Target | null = null;
  private down: Target | null = null;
  private readonly scene: WebGLTexture;
  /** The static grain's tile and its size, device px (null until it is given). */
  private noiseTile: { texture: WebGLTexture; size: number } | null = null;

  private constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly gl: WebGL2RenderingContext,
    private readonly passes: Record<'density' | 'dither' | 'across' | 'down' | 'frost', Program>,
    /** The blur's grid in half floats where the GPU can draw them (no banding in the frost's gentle ramps). */
    private readonly fine: boolean,
  ) {
    this.scene = gl.createTexture()!;
  }

  static create(canvas: HTMLCanvasElement): FrostGrain | null {
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
    } catch {
      gl = null;
    }
    if (!gl) return null;
    const compile = (fragment: string, names: string[]): Program | null => {
      const shader = (type: number, source: string) => {
        const made = gl!.createShader(type)!;
        gl!.shaderSource(made, source);
        gl!.compileShader(made);
        if (!gl!.getShaderParameter(made, gl!.COMPILE_STATUS)) console.error('frost grain:', gl!.getShaderInfoLog(made));
        return made;
      };
      const program = gl!.createProgram()!;
      gl!.attachShader(program, shader(gl!.VERTEX_SHADER, VERTEX));
      gl!.attachShader(program, shader(gl!.FRAGMENT_SHADER, fragment));
      gl!.bindAttribLocation(program, 0, 'aPosition');
      gl!.linkProgram(program);
      if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) {
        console.error('frost grain:', gl!.getProgramInfoLog(program));
        return null;
      }
      return { program, uniforms: new Map(names.map((name) => [name, gl!.getUniformLocation(program, name)])) };
    };
    const density = compile(DENSITY, ['uScene', 'uBase', 'uOver', 'uLod', 'uContrast', 'uGain']);
    const dither = compile(DITHER, ['uDensity']);
    const across = compile(BLUR_ACROSS, ['uScene', 'uOver', 'uOut', 'uGrid', 'uSigma', 'uRadius', 'uLod']);
    const down = compile(BLUR_DOWN, ['uRows', 'uSpan', 'uFirst', 'uGrid', 'uSigma', 'uRadius']);
    const frost = compile(FROST, ['uBlur', 'uDots', 'uGrain', 'uScene', 'uOver', 'uSceneLod', 'uBase', 'uMode', 'uNoise', 'uNoiseTile', 'uNoiseOn', 'uSize', 'uFirst', 'uGrid', 'uLook', 'uTint', 'uMask']);
    if (!density || !dither || !across || !down || !frost) return null;
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const fine = !!gl.getExtension('EXT_color_buffer_float');
    return new FrostGrain(canvas, gl, { density, dither, across, down, frost }, fine);
  }

  /** A texture to draw into, kept while its size holds. */
  private target(old: Target | null, width: number, height: number, filter: number, fine: boolean): Target {
    if (old && old.width === width && old.height === height) return old;
    const gl = this.gl;
    if (old) {
      gl.deleteTexture(old.texture);
      gl.deleteFramebuffer(old.framebuffer);
    }
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (fine) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const framebuffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, framebuffer, width, height };
  }

  /** Draws into `target` (null: the canvas) with `pass`, its uniforms set by `set`. */
  private run(target: Target | null, pass: Program, set: (u: (name: string) => WebGLUniformLocation | null) => void): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.framebuffer ?? null);
    gl.viewport(0, 0, target?.width ?? this.canvas.width, target?.height ?? this.canvas.height);
    gl.useProgram(pass.program);
    set((name) => pass.uniforms.get(name) ?? null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** The static grain's tile (`size` device px square), to lay on the frost when a frame asks for it. */
  setNoise(tile: HTMLCanvasElement, size: number): void {
    const gl = this.gl;
    const texture = this.noiseTile?.texture ?? gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    this.noiseTile = { texture, size };
  }

  private bind(unit: number, texture: WebGLTexture): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  /** One frame of the band, from `picture` (the scene's canvas). False when the picture cannot be read (no size yet). */
  draw(picture: HTMLCanvasElement, frame: FrostFrame, contrast = 1): boolean {
    const gl = this.gl;
    const { over, base, width, band, fade, blur, view, grain, masked, noise } = frame;
    if (!picture.width || !picture.height || width < 1 || band < 1) return false;
    const height = band + fade;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    // the rows of the band on the screen (the frost's top, or the screen's when it is higher; the screen's foot)
    const perRow = (over.bottom - over.top) / band;
    const first = Math.max(0, -over.top / perRow);
    const last = (1 - over.top) / perRow;
    if (last <= 0 || first >= height) return true;

    // the scene's picture, top row first as the canvas has it (the shaders turn it), with its mipmap
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.scene);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);

    // the dots, at the band's size
    this.density = this.target(this.density, width, band, gl.NEAREST, false);
    this.run(this.density, this.passes.density, (u) => {
      gl.uniform1i(u('uScene'), 0);
      gl.uniform3f(u('uBase'), base[0], base[1], base[2]);
      gl.uniform4f(u('uOver'), over.left, over.top, over.right, over.bottom);
      gl.uniform1f(u('uLod'), 4);
      gl.uniform1f(u('uContrast'), contrast);
      gl.uniform1f(u('uGain'), 0);
    });
    this.dots = this.target(this.dots, width, band, gl.NEAREST, false);
    this.bind(0, this.density.texture);
    this.run(this.dots, this.passes.dither, (u) => gl.uniform1i(u('uDensity'), 0));

    // the frost's grain, over the whole canvas: the same map, no ramp, its rows from the band's top to the canvas's foot
    const deep = over.top + perRow * height;
    if (grain !== 'none') {
      this.grainDensity = this.target(this.grainDensity, width, height, gl.NEAREST, false);
      this.bind(0, this.scene);
      this.run(this.grainDensity, this.passes.density, (u) => {
        gl.uniform1i(u('uScene'), 0);
        gl.uniform3f(u('uBase'), base[0], base[1], base[2]);
        gl.uniform4f(u('uOver'), over.left, over.top, over.right, deep);
        gl.uniform1f(u('uLod'), 4);
        gl.uniform1f(u('uContrast'), contrast);
        gl.uniform1f(u('uGain'), GRAIN_GAIN[grain]);
      });
      this.grainDots = this.target(this.grainDots, width, height, gl.NEAREST, false);
      this.bind(0, this.grainDensity.texture);
      this.run(this.grainDots, this.passes.dither, (u) => gl.uniform1i(u('uDensity'), 0));
    }

    // the blur, on a coarser grid as wide as the band, its rows from the first seen to the last a frost px needs
    const grid = 2 ** Math.max(0, Math.min(4, Math.floor(Math.log2(Math.max(1, blur / BLUR_GRID_SIGMA)))));
    const sigma = Math.sqrt(Math.max(0.25, (blur * blur) / (grid * grid) - 0.25));
    const radius = Math.ceil(3 * sigma);
    const reach = Math.min(last, height + radius * grid);
    const columns = Math.ceil(width / grid);
    const rows = Math.max(1, Math.ceil((reach - first) / grid) + 2);
    const texels = (picture.width * (over.right - over.left)) / width;
    this.across = this.target(this.across, columns, rows, gl.LINEAR, this.fine);
    this.bind(0, this.scene);
    this.run(this.across, this.passes.across, (u) => {
      gl.uniform1i(u('uScene'), 0);
      gl.uniform4f(u('uOver'), over.left, over.top, over.right, over.bottom);
      gl.uniform3f(u('uOut'), width, band, first);
      gl.uniform1f(u('uGrid'), grid);
      gl.uniform1f(u('uSigma'), sigma);
      gl.uniform1i(u('uRadius'), radius);
      gl.uniform1f(u('uLod'), Math.log2(Math.max(1, grid * texels)));
    });
    this.down = this.target(this.down, columns, rows, gl.LINEAR, this.fine);
    this.bind(0, this.across.texture);
    this.run(this.down, this.passes.down, (u) => {
      gl.uniform1i(u('uRows'), 0);
      gl.uniform2f(u('uSpan'), first, last);
      gl.uniform1f(u('uFirst'), first);
      gl.uniform1f(u('uGrid'), grid);
      gl.uniform1f(u('uSigma'), sigma);
      gl.uniform1i(u('uRadius'), radius);
    });

    // the band on the canvas
    this.bind(0, this.down.texture);
    this.bind(1, this.dots.texture);
    this.bind(2, (grain !== 'none' ? this.grainDots : this.dots)!.texture);
    this.bind(3, this.scene);
    const noiseOn = noise && !!this.noiseTile;
    this.bind(4, this.noiseTile?.texture ?? this.scene);
    gl.disable(gl.BLEND);
    this.run(null, this.passes.frost, (u) => {
      gl.uniform1i(u('uBlur'), 0);
      gl.uniform1i(u('uDots'), 1);
      gl.uniform1i(u('uGrain'), 2);
      gl.uniform1i(u('uScene'), 3);
      gl.uniform1i(u('uNoise'), 4);
      gl.uniform1f(u('uNoiseTile'), this.noiseTile?.size ?? 1);
      gl.uniform1i(u('uNoiseOn'), noiseOn ? 1 : 0);
      gl.uniform4f(u('uOver'), over.left, over.top, over.right, over.bottom);
      gl.uniform1f(u('uSceneLod'), Math.log2(Math.max(1, texels)));
      gl.uniform3f(u('uBase'), base[0], base[1], base[2]);
      gl.uniform3i(u('uMode'), ['none', 'over', 'alone', 'mix'].indexOf(grain), masked ? 1 : 0, grain !== 'none' ? 1 : 0);
      gl.uniform3f(u('uSize'), width, band, fade);
      gl.uniform1f(u('uFirst'), first);
      gl.uniform1f(u('uGrid'), grid);
      gl.uniform3f(u('uLook'), FROST_SATURATE, FROST_BRIGHTNESS, FROST_TINT_ALPHA);
      gl.uniform3f(u('uTint'), FROST_TINT[0] / 255, FROST_TINT[1] / 255, FROST_TINT[2] / 255);
      gl.uniform1i(u('uMask'), view === 'mask' ? 1 : 0);
    });
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
