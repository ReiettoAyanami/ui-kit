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
 * White: frosted; black: clear (the mask's luminance).
 */

/** The grain's tiles, px: each pixel diffuses the error of its tile up to itself. */
const DITHER_TILE = 8;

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

interface Program {
  program: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation | null>;
}

/** Draws the frost's mask from the scene's picture on a canvas of its own (WebGL 2); null where there is none. */
export class FrostGrain {
  private density: { texture: WebGLTexture; framebuffer: WebGLFramebuffer; width: number; height: number } | null = null;
  private readonly scene: WebGLTexture;

  private constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly gl: WebGL2RenderingContext,
    private readonly densityPass: Program,
    private readonly ditherPass: Program,
  ) {
    this.scene = gl.createTexture()!;
  }

  static create(canvas: HTMLCanvasElement): FrostGrain | null {
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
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
    const density = compile(DENSITY, ['uScene', 'uBase', 'uOver', 'uLod', 'uContrast']);
    const dither = compile(DITHER, ['uDensity']);
    if (!density || !dither) return null;
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return new FrostGrain(canvas, gl, density, dither);
  }

  /**
   * One mask, `width` × `height` device px: from `picture` (the scene's canvas), the band lying `over` it, the page's
   * colour `base` (0..1 sRGB). False when the picture cannot be read (no size yet).
   */
  draw(picture: HTMLCanvasElement, over: FrostOver, base: readonly [number, number, number], width: number, height: number, contrast = 1): boolean {
    const gl = this.gl;
    if (!picture.width || !picture.height || width < 1 || height < 1) return false;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    // the scene's picture, top row first as the canvas has it (the shader turns it), with its mipmap (the light round)
    gl.bindTexture(gl.TEXTURE_2D, this.scene);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);

    // the density map, at the mask's size
    if (!this.density || this.density.width !== width || this.density.height !== height) {
      if (this.density) {
        gl.deleteTexture(this.density.texture);
        gl.deleteFramebuffer(this.density.framebuffer);
      }
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const framebuffer = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      this.density = { texture, framebuffer, width, height };
    }
    gl.viewport(0, 0, width, height);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.density.framebuffer);
    gl.useProgram(this.densityPass.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.scene);
    const u = this.densityPass.uniforms;
    gl.uniform1i(u.get('uScene')!, 0);
    gl.uniform3f(u.get('uBase')!, base[0], base[1], base[2]);
    gl.uniform4f(u.get('uOver')!, over.left, over.top, over.right, over.bottom);
    gl.uniform1f(u.get('uLod')!, 4);
    gl.uniform1f(u.get('uContrast')!, contrast);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.ditherPass.program);
    gl.bindTexture(gl.TEXTURE_2D, this.density.texture);
    gl.uniform1i(this.ditherPass.uniforms.get('uDensity')!, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
