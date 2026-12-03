// Written by hand (no schematic makes a renderer): the grainy gradients of LenziGrainyBackground, panel 9 of
// lenzi's experiment (2026-12-03, ~/experiments/grainy-gradients): radial gradients of colour, a grain over them
// like CSS feTurbulence's but softened and never repeating, and dots of the colours on top, gathered in lumps where
// the colour is full and spread as dust where it ends. WebGL 1, no library.

/** How the colours mix where they meet, and fade into the base: OKLCH (the hue goes round), OKLab, or sRGB like CSS. */
export type LenziGrainyMix = 'oklch' | 'oklab' | 'srgb';
export const GRAINY_MIXES: readonly LenziGrainyMix[] = ['oklch', 'oklab', 'srgb'];

/** How the dots lie on the gradient: CSS's mix-blend-mode, the same maths. */
export const GRAINY_BLENDS = [
  'normal',
  'multiply',
  'darken',
  'color-burn',
  'overlay',
  'soft-light',
  'hard-light',
  'lighten',
  'screen',
  'color-dodge',
  'color',
  'luminosity',
  'difference',
] as const;
export type LenziGrainyBlend = (typeof GRAINY_BLENDS)[number];

/** At most this many colours. */
export const GRAINY_MAX_COLOURS = 3;

/**
 * The look, every number of it. The defaults are lenzi's (2026-12-03: "come valori di default i miei valori"): the
 * values he had in the experiment when he chose panel 9 ("tieni il 9 come implementazione definitiva").
 */
export const GRAINY = {
  base: '#ffffff',
  colors: ['#e3262f', '#2440d8', '#f2a900'] as readonly string[],
  /** Where the colours are, 0..1 of the width and of the height. */
  at: [
    [0.36, 0.34],
    [0.62, 0.5],
    [0.42, 0.7],
  ] as readonly (readonly [number, number])[],
  /** A colour's reach, a share of the shorter side. */
  radius: 0.39,
  /** Full up to this share of the reach. */
  inner: 0.19,
  /** How long the colour stays full before it falls (1: straight down from the middle, as a radial-gradient). */
  full: 2.4,
  mix: 'oklch' as LenziGrainyMix,
  /** The side of a dot, CSS px. */
  dot: 0.5,
  /** The biggest lumps (where the colour is full) and the smallest (where it ends), CSS px. */
  lumpMax: 3,
  lumpMin: 0.5,
  /** How much of the colour is gathered in lumps (the rest is dust), 0..1. */
  lumpy: 0.8,
  /** How broken the lumps' edges are, 0 (round) to 1 (frayed). */
  lumpEdge: 0.36,
  blend: 'multiply' as LenziGrainyBlend,
  /** How much of the dots lies on the gradient, 0..1. */
  blendOpacity: 0.5,
  /** The grain: how much of it (overlay), its contrast, its size (feTurbulence's baseFrequency), its octaves. */
  grain: 0.7,
  grainContrast: 3,
  grainFrequency: 0.65,
  grainOctaves: 3,
  /** The grain softened, as a CSS blur() of this radius, CSS px. */
  grainBlur: 0.5,
  /** How far the colours wander (1: as in the experiment), and how fast. */
  travel: 1,
  speed: 1,
  seed: 0,
} as const;

/** The look at one moment, every colour resolved (sRGB 0..1). */
export interface LenziGrainyLook {
  base: readonly [number, number, number];
  colours: readonly (readonly [number, number, number])[];
  spots: readonly (readonly [number, number])[];
  radius: number;
  inner: number;
  full: number;
  mix: LenziGrainyMix;
  dot: number;
  lumpMax: number;
  lumpMin: number;
  lumpy: number;
  lumpEdge: number;
  blend: LenziGrainyBlend;
  blendOpacity: number;
  grain: number;
  grainContrast: number;
  grainFrequency: number;
  grainOctaves: number;
  grainBlur: number;
  seed: number;
}

/**
 * Where the colours are at `phase` (seconds times the speed): each on a slow loop of its own around its place, as
 * far as `travel` says (the experiment's paths: 0.16 of the box for one colour, 0.12 for more).
 */
export function grainySpots(at: readonly (readonly [number, number])[], phase: number, travel: number): [number, number][] {
  const reach = (at.length === 1 ? 0.16 : 0.12) * Math.max(0, travel);
  return at.map(([x, y], i) => [
    x + reach * Math.sin(phase * (0.9 + 0.23 * i) + i * 2.1),
    y + reach * Math.sin(phase * (0.7 + 0.19 * i) + i * 1.3 + 0.7),
  ]);
}

/**
 * A 64 x 64 tile of blue noise (void and cluster: evenly spread, no clumps), ranks 0..255. Always the same tile.
 */
export function grainyBlueNoise(size = 64, sigma = 1.9): Uint8Array {
  const S = size * size;
  const kernel = new Float32Array(S);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = Math.min(x, size - x);
      const dy = Math.min(y, size - y);
      kernel[y * size + x] = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
    }
  const energy = new Float32Array(S);
  const on = new Uint8Array(S);
  const splat = (p: number, sign: number) => {
    const px = p % size;
    const py = (p / size) | 0;
    for (let y = 0; y < size; y++) {
      const ky = ((y - py + size) % size) * size;
      const row = y * size;
      for (let x = 0; x < size; x++) energy[row + x] += sign * kernel[ky + ((x - px + size) % size)];
    }
  };
  const tightest = () => {
    let best = -1;
    let value = -Infinity;
    for (let i = 0; i < S; i++) if (on[i] && energy[i] > value) [value, best] = [energy[i], i];
    return best;
  };
  const emptiest = () => {
    let best = -1;
    let value = Infinity;
    for (let i = 0; i < S; i++) if (!on[i] && energy[i] < value) [value, best] = [energy[i], i];
    return best;
  };
  let r = 0x9e3779b9;
  const random = () => {
    r ^= r << 13;
    r ^= r >>> 17;
    r ^= r << 5;
    return (r >>> 0) / 4294967296;
  };
  const ones = Math.round(S * 0.1);
  for (let n = 0; n < ones; ) {
    const p = (random() * S) | 0;
    if (!on[p]) {
      on[p] = 1;
      splat(p, 1);
      n++;
    }
  }
  for (let guard = 0; guard < S; guard++) {
    const a = tightest();
    on[a] = 0;
    splat(a, -1);
    const b = emptiest();
    if (a === b) {
      on[a] = 1;
      splat(a, 1);
      break;
    }
    on[b] = 1;
    splat(b, 1);
  }
  const startOn = on.slice();
  const startEnergy = energy.slice();
  const rank = new Uint32Array(S);
  for (let k = ones - 1; k >= 0; k--) {
    const a = tightest();
    on[a] = 0;
    splat(a, -1);
    rank[a] = k;
  }
  on.set(startOn);
  energy.set(startEnergy);
  for (let k = ones; k < S; k++) {
    const b = emptiest();
    on[b] = 1;
    splat(b, 1);
    rank[b] = k;
  }
  const out = new Uint8Array(S);
  for (let i = 0; i < S; i++) out[i] = Math.floor((rank[i] * 256) / S);
  return out;
}

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// The noises: fixed on the screen, so when the colours move the dots only turn on and off where they pass.
const NOISE = `
precision highp float;
uniform float uDot;
uniform float uLumpMin, uLumpMax, uLumpy, uLumpEdge;
uniform float uSeed;
uniform sampler2D uBlue;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float blueTile(vec2 q) { return texture2D(uBlue, (mod(floor(q), 64.0) + 0.5) / 64.0).r; }
// Blue noise without a period: three layers of the tile, each turned by its own random angle (lenzi, 2026-12-03:
// "usa + layer di noise girati di angoli randomici ... al momento si ripete"); their sum, mod 1, stays even.
float blue(vec2 cell, vec2 off) {
  float a1 = 6.2831853 * hash(vec2(3.7, 11.0) + uSeed), a2 = 6.2831853 * hash(vec2(19.3, 5.0) + uSeed);
  float v = blueTile(cell + off)
          + blueTile(turn(a1) * (cell + 0.5) + off.yx * 1.7 + 17.0)
          + blueTile(turn(a2) * (cell + 0.5) + off * 0.61 + 41.0);
  v = fract(v);
  return (floor(v * 255.0 + 0.5) + 0.5) / 256.0;
}
float vnoise(vec2 p, vec2 o) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i + o), b = hash(i + o + vec2(1.0, 0.0));
  float c = hash(i + o + vec2(0.0, 1.0)), d = hash(i + o + vec2(1.0, 1.0));
  float v = mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 2.0 - 1.0;
  vec2 k = (1.0 - u) * (1.0 - u) + u * u;
  return v / sqrt(k.x * k.y);
}
float field(vec2 x, float side, vec2 o) {
  const mat2 R = mat2(0.7986, 0.6018, -0.6018, 0.7986);
  return (vnoise(x / side, o) + vnoise((R * x) / side + 0.37, o + 71.0)) * 1.2247449;
}
float lumpField(vec2 x, float salt) {
  float big = max(uLumpMax, uLumpMin);
  float n = log2(big / min(uLumpMax, uLumpMin)) + 1.0;
  vec2 s = vec2(salt * 157.0, salt * 311.0) + uSeed * vec2(31.0, 17.0);
  float sum = 0.0, var = 0.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float w = clamp(n - fk, 0.0, 1.0) * exp2(-fk);
    if (w <= 0.0) break;
    sum += w * field(x, big * exp2(-fk), s + fk * vec2(13.0, 7.0));
    var += w * w;
  }
  return sum / sqrt(var);
}
float logistic(float z) { return 1.0 / (1.0 + exp(-1.702 * z)); }
float logit(float u) { u = clamp(u, 1e-4, 1.0 - 1e-4); return log(u / (1.0 - u)) / 1.702; }
float lumpShare(float amount) { return uLumpy * sqrt(amount) * amount; }
const float SMALL_UNTIL = 0.3;
float edgeNoise(vec2 cell, float salt, float k) {
  return blue(cell, vec2(17.0 + salt * 23.0 + k * 29.0 + uSeed * 37.0, 29.0 + salt * 41.0 + k * 13.0 + uSeed * 11.0));
}
`;

// For every dot, once: the amount of colour at which it turns on as a lump (r, g) and as dust (b, a), 16 bits each.
const PREP = NOISE + `
float dustShare(float a) { float A = lumpShare(a); return (a - A) / max(1e-4, 1.0 - A); }
float amountFor(float share) { return pow(share / uLumpy, 2.0 / 3.0); }
vec2 pack(float v) {
  float q = v > 1.0 ? 65535.0 : floor(v * 65534.0 + 0.5);
  float hi = floor(q / 256.0);
  return vec2(hi, q - hi * 256.0) / 255.0;
}
void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  float salt = 1.0;
  vec2 x = (cell + 0.5) * uDot;
  float c = mix(0.95, 0.5, uLumpEdge);
  float norm = sqrt(c * c + (1.0 - c) * (1.0 - c));
  vec2 o = vec2(salt * 157.0, salt * 311.0) + uSeed * vec2(31.0, 17.0);
  float gs = logistic((c * field(x, min(uLumpMin, uLumpMax), o + vec2(91.0, 53.0))
                       + (1.0 - c) * logit(edgeNoise(cell, salt, 0.0))) / norm);
  float gb = logistic((c * lumpField(x, salt) + (1.0 - c) * logit(edgeNoise(cell, salt, 1.0))) / norm);
  float sat = lumpShare(SMALL_UNTIL);
  float lump = 2.0;
  if (uLumpy > 0.0) {
    if (gs < sat) lump = amountFor(gs);
    float yb = 1.0 - (1.0 - gb) * (1.0 - sat);
    if (yb < uLumpy) lump = min(lump, amountFor(yb));
  }
  float ud = blue(cell, vec2(43.0 + uSeed * 23.0, 7.0 + uSeed * 41.0));
  float dust = 2.0;
  if (dustShare(1.0) > ud) {
    float lo = 0.0, hi = 1.0;
    for (int k = 0; k < 22; k++) {
      float m = 0.5 * (lo + hi);
      if (dustShare(m) > ud) hi = m; else lo = m;
    }
    dust = hi;
  }
  gl_FragColor = vec4(pack(lump), pack(dust));
}
`;

// The picture, and the two passes that make the grain (uPass 1: the grain; 2: its blur, one direction).
const FRAG = NOISE + `
uniform int   uPass;
uniform vec2  uSize;
uniform float uDpr;
uniform vec3  uBg;
uniform vec3  uCol[3];
uniform vec2  uCtr[3];
uniform int   uCount;
uniform float uR, uInner, uFull;
uniform int   uSpace;
uniform float uOpacity, uNoiseContrast;
uniform int   uBlendMode;
uniform float uBlendOpacity;
uniform sampler2D uThr;
uniform vec2  uCells;
uniform float uFreq;
uniform int   uOct;
uniform float uGrainBlur;
uniform sampler2D uGrain;
uniform sampler2D uGrainSrc;
uniform vec2  uBlurDir;
uniform vec2  uPix;

// Where colours overlap a dot takes one of them, by its odds a/(1-a), softened so that a full colour does not take
// every dot (lenzi, 2026-12-03: "cosa sono questi cerchi?").
float weight(float a) { return a / (1.0 - a + 0.25); }
int pickColor(float amt[3], float u) {
  float sum = 0.0;
  for (int i = 0; i < 3; i++) if (i < uCount) sum += weight(amt[i]);
  if (sum <= 0.0) return -1;
  float acc = 0.0;
  int last = -1;
  for (int i = 0; i < 3; i++) {
    if (i >= uCount) break;
    if (amt[i] <= 0.0) continue;
    last = i;
    acc += weight(amt[i]) / sum;
    if (u < acc) return i;
  }
  return last;
}
float unpack(vec2 t) {
  float q = floor(t.x * 255.0 + 0.5) * 256.0 + floor(t.y * 255.0 + 0.5);
  return q > 65534.5 ? 2.0 : q / 65534.0;
}
bool dotAt(float amount, vec2 cell) {
  vec4 t = texture2D(uThr, (cell + 0.5) / uCells);
  return amount > unpack(t.rg) || amount > unpack(t.ba);
}

vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 toOklab(vec3 c) {
  vec3 l = toLinear(c);
  vec3 lms = pow(max(vec3(
    dot(l, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
    dot(l, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(l, vec3(0.0883024619, 0.2817188376, 0.6299787005))), 0.0), vec3(1.0 / 3.0));
  return vec3(
    dot(lms, vec3(0.2104542553, 0.7936177850, -0.0040720468)),
    dot(lms, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
    dot(lms, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 fromOklab(vec3 lab) {
  vec3 lms = vec3(
    dot(lab, vec3(1.0, 0.3963377774, 0.2158037573)),
    dot(lab, vec3(1.0, -0.1055613458, -0.0638541728)),
    dot(lab, vec3(1.0, -0.0894841775, -1.2914855480)));
  lms = lms * lms * lms;
  return toSrgb(vec3(
    dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
    dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
    dot(lms, vec3(-0.0041960863, -0.7034186147, 1.7076147010))));
}
vec3 mixColor(vec3 c1, vec3 c2, float t) {
  if (uSpace == 0) return mix(c1, c2, t);
  vec3 a = toOklab(c1), b = toOklab(c2);
  if (uSpace == 1) return fromOklab(mix(a, b, t));
  float C1 = length(a.yz), C2 = length(b.yz);
  float h1 = atan(a.z, a.y), h2 = atan(b.z, b.y);
  if (C1 < 0.02) h1 = h2;
  if (C2 < 0.02) h2 = h1;
  float dh = h2 - h1;
  dh -= 6.2831853 * floor((dh + 3.1415927) / 6.2831853);
  float h = h1 + dh * t, C = mix(C1, C2, t);
  return fromOklab(vec3(mix(a.x, b.x, t), C * cos(h), C * sin(h)));
}
float amountAt(float d) {
  float c = 1.0 - clamp((d - uInner) / (1.0 - uInner), 0.0, 1.0);
  return 1.0 - pow(1.0 - c, uFull);
}
vec3 mixOf(float a[3]) {
  vec3 M = uCol[0];
  float acc = a[0];
  for (int i = 1; i < 3; i++) {
    if (i >= uCount) break;
    if (a[i] > 0.0) { M = mixColor(M, uCol[i], a[i] / (acc + a[i])); acc += a[i]; }
  }
  return M;
}

// The grain: feTurbulence's fractalNoise (Perlin noise, octaves at double frequency and half strength, three
// channels averaged), its lattice from a hash and every layer turned by its own angle, so it never repeats.
float gnoise(vec2 p, vec2 o) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i + o) * 6.2831853, b = hash(i + o + vec2(1.0, 0.0)) * 6.2831853;
  float c = hash(i + o + vec2(0.0, 1.0)) * 6.2831853, d = hash(i + o + vec2(1.0, 1.0)) * 6.2831853;
  float va = dot(vec2(cos(a), sin(a)), f), vb = dot(vec2(cos(b), sin(b)), f - vec2(1.0, 0.0));
  float vc = dot(vec2(cos(c), sin(c)), f - vec2(0.0, 1.0)), vd = dot(vec2(cos(d), sin(d)), f - 1.0);
  return mix(mix(va, vb, u.x), mix(vc, vd, u.x), u.y);
}
float turbulence(vec2 x) {
  float g = 0.0;
  for (int ch = 0; ch < 3; ch++) {
    float sum = 0.0, amp = 1.0;
    vec2 p = x * uFreq;
    for (int k = 0; k < 8; k++) {
      if (k >= uOct) break;
      vec2 o = vec2(float(ch) * 517.0 + float(k) * 131.0 + uSeed * 37.0, float(ch) * 293.0 + 11.0);
      sum += amp * gnoise(turn(6.2831853 * hash(o * 0.37 + 5.0)) * p, o);
      p *= 2.0;
      amp *= 0.5;
    }
    g += (sum + 1.0) * 0.5;
  }
  return 0.33 * g;
}
// CSS's overlay of a grey grain, with its contrast() and opacity.
vec3 applyGrain(vec3 b, float v) {
  float s = clamp((v - 0.5) * uNoiseContrast + 0.5, 0.0, 1.0);
  vec3 o = mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, b));
  return mix(b, o, uOpacity);
}
// CSS mix-blend-mode, in the order of GRAINY_BLENDS.
float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
vec3 clipColor(vec3 c) {
  float l = lum(c), n = min(min(c.r, c.g), c.b), x = max(max(c.r, c.g), c.b);
  if (n < 0.0) c = l + (c - l) * l / (l - n);
  if (x > 1.0) c = l + (c - l) * (1.0 - l) / (x - l);
  return c;
}
vec3 setLum(vec3 c, float l) { return clipColor(c + (l - lum(c))); }
vec3 blendMode(vec3 b, vec3 s) {
  int m = uBlendMode;
  if (m == 1) return b * s;
  if (m == 2) return min(b, s);
  if (m == 3) {
    vec3 r = 1.0 - min(vec3(1.0), (1.0 - b) / max(s, vec3(1e-5)));
    r = mix(r, vec3(0.0), step(s, vec3(0.0)));
    return mix(r, vec3(1.0), step(vec3(1.0), b));
  }
  if (m == 4) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, b));
  if (m == 5) {
    vec3 d = mix(sqrt(b), ((16.0 * b - 12.0) * b + 4.0) * b, step(b, vec3(0.25)));
    return mix(b - (1.0 - 2.0 * s) * b * (1.0 - b), b + (2.0 * s - 1.0) * (d - b), step(0.5, s));
  }
  if (m == 6) return mix(b * 2.0 * s, b + (2.0 * s - 1.0) - b * (2.0 * s - 1.0), step(0.5, s));
  if (m == 7) return max(b, s);
  if (m == 8) return b + s - b * s;
  if (m == 9) {
    vec3 r = min(vec3(1.0), b / max(1.0 - s, vec3(1e-5)));
    r = mix(r, vec3(1.0), step(vec3(1.0), s));
    return mix(r, vec3(0.0), step(b, vec3(0.0)));
  }
  if (m == 10) return setLum(s, lum(b));
  if (m == 11) return setLum(b, lum(s));
  if (m == 12) return abs(b - s);
  return s;
}

void main() {
  if (uPass == 1) {
    vec2 c = gl_FragCoord.xy / uDpr;
    c.y = uSize.y - c.y;
    gl_FragColor = vec4(vec3(turbulence(c)), 1.0);
    return;
  }
  if (uPass == 2) {
    float sig = uGrainBlur * uDpr, r = ceil(3.0 * sig);
    float acc = 0.0, wsum = 0.0;
    for (int k = -24; k <= 24; k++) {
      float fk = float(k);
      if (abs(fk) > r) continue;
      float w = exp(-fk * fk / (2.0 * sig * sig));
      acc += w * texture2D(uGrainSrc, (gl_FragCoord.xy + fk * uBlurDir) / uPix).r;
      wsum += w;
    }
    gl_FragColor = vec4(vec3(acc / wsum), 1.0);
    return;
  }
  vec2 css = gl_FragCoord.xy / uDpr;
  css.y = uSize.y - css.y;
  float radius = uR * min(uSize.x, uSize.y);
  vec2 cell = floor(css / uDot);
  vec2 xc = (cell + 0.5) * uDot;
  float amt[3], amp[3];
  float none = 1.0, noneP = 1.0;
  for (int i = 0; i < 3; i++) {
    amt[i] = 0.0;
    amp[i] = 0.0;
    if (i < uCount) {
      amt[i] = amountAt(length(xc - uCtr[i] * uSize) / radius);
      amp[i] = amountAt(length(css - uCtr[i] * uSize) / radius);
      none *= 1.0 - amt[i];
      noneP *= 1.0 - amp[i];
    }
  }
  vec3 g = mixColor(uBg, mixOf(amp), 1.0 - noneP);
  vec3 base = applyGrain(g, texture2D(uGrain, gl_FragCoord.xy / uPix).r);
  if (!dotAt(1.0 - none, cell)) { gl_FragColor = vec4(base, 1.0); return; }
  vec3 D = uCol[0];
  int k = pickColor(amt, blue(cell, vec2(5.0 + uSeed * 13.0, 61.0 + uSeed * 29.0)));
  for (int i = 0; i < 3; i++) if (i == k) D = uCol[i];
  gl_FragColor = vec4(mix(base, clamp(blendMode(base, D), 0.0, 1.0), uBlendOpacity), 1.0);
}
`;

const SPACES: Record<LenziGrainyMix, number> = { srgb: 0, oklab: 1, oklch: 2 };

interface Program {
  program: WebGLProgram;
  at(name: string): WebGLUniformLocation | null;
}

/**
 * Draws the grainy gradients on one canvas. The dots' thresholds and the grain do not depend on the colours: they
 * are made again only when what they depend on changes (the size, the dots, the grain), and every frame only reads
 * them, so the grain stays still while the colours move.
 */
export class GrainyRenderer {
  private thresholdsKey = '';
  private thresholdsSize = '';
  private grainKey = '';
  private grainSize = '';

  private constructor(
    private readonly gl: WebGLRenderingContext,
    private readonly main: Program,
    private readonly prep: Program,
    private readonly textures: { thresholds: WebGLTexture; grain: WebGLTexture; across: WebGLTexture },
    private readonly framebuffer: WebGLFramebuffer,
  ) {}

  /** A renderer on this canvas; null where there is no WebGL or the GPU does not take the shaders. */
  static create(canvas: HTMLCanvasElement): GrainyRenderer | null {
    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
    } catch {
      gl = null;
    }
    if (!gl) return null;
    const context = gl;
    const shader = (type: number, source: string) => {
      const made = context.createShader(type);
      if (!made) return null;
      context.shaderSource(made, source);
      context.compileShader(made);
      return context.getShaderParameter(made, context.COMPILE_STATUS) ? made : null;
    };
    const program = (source: string): Program | null => {
      const vertex = shader(context.VERTEX_SHADER, VERT);
      const fragment = shader(context.FRAGMENT_SHADER, source);
      const made = context.createProgram();
      if (!vertex || !fragment || !made) return null;
      context.attachShader(made, vertex);
      context.attachShader(made, fragment);
      context.bindAttribLocation(made, 0, 'aPos');
      context.linkProgram(made);
      if (!context.getProgramParameter(made, context.LINK_STATUS)) return null;
      const places = new Map<string, WebGLUniformLocation | null>();
      return {
        program: made,
        at: (name) => {
          if (!places.has(name)) places.set(name, context.getUniformLocation(made, name));
          return places.get(name) ?? null;
        },
      };
    };
    const main = program(FRAG);
    const prep = program(PREP);
    if (!main || !prep) return null;

    const triangle = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const texture = (unit: number, wrap: number) => {
      const made = context.createTexture()!;
      context.activeTexture(context.TEXTURE0 + unit);
      context.bindTexture(context.TEXTURE_2D, made);
      context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.NEAREST);
      context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.NEAREST);
      context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, wrap);
      context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, wrap);
      return made;
    };
    // unit 0 the blue noise, 1 the dots' thresholds, 2 the grain, 3 the grain blurred across
    texture(0, gl.REPEAT);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 64, 64, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, grainyBlueNoise());
    const textures = { thresholds: texture(1, gl.CLAMP_TO_EDGE), grain: texture(2, gl.CLAMP_TO_EDGE), across: texture(3, gl.CLAMP_TO_EDGE) };
    for (const [unit, made] of [
      [1, textures.thresholds],
      [2, textures.grain],
      [3, textures.across],
    ] as const) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, made);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    const framebuffer = gl.createFramebuffer();
    if (!framebuffer) return null;
    return new GrainyRenderer(gl, main, prep, textures, framebuffer);
  }

  /** One frame: `width` x `height` CSS px at `dpr` device pixels each (the canvas is sized here). */
  draw(look: LenziGrainyLook, width: number, height: number, dpr: number): void {
    const gl = this.gl;
    const canvas = gl.canvas as HTMLCanvasElement;
    const bw = Math.max(1, Math.round(width * dpr));
    const bh = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    // a dot never smaller than the GPU's largest texture allows for this width
    const most = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const dot = Math.max(look.dot, width / most, height / most, 0.05);
    const cw = Math.ceil(width / dot);
    const ch = Math.ceil(height / dot);
    const lumpMin = Math.max(0.05, look.lumpMin);
    const lumpMax = Math.max(0.05, look.lumpMax);

    const common = (p: Program) => {
      gl.uniform1i(p.at('uBlue'), 0);
      gl.uniform1f(p.at('uDot'), dot);
      gl.uniform1f(p.at('uLumpMin'), lumpMin);
      gl.uniform1f(p.at('uLumpMax'), lumpMax);
      gl.uniform1f(p.at('uLumpy'), Math.min(1, Math.max(0, look.lumpy)));
      gl.uniform1f(p.at('uLumpEdge'), Math.min(1, Math.max(0, look.lumpEdge)));
      gl.uniform1f(p.at('uSeed'), look.seed % 61);
    };

    // the dots' thresholds
    const thresholds = [cw, ch, dot, lumpMin, lumpMax, look.lumpy, look.lumpEdge, look.seed].join();
    if (thresholds !== this.thresholdsKey) {
      this.thresholdsKey = thresholds;
      gl.useProgram(this.prep.program);
      common(this.prep);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.thresholds);
      if (this.thresholdsSize !== `${cw}x${ch}`) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        this.thresholdsSize = `${cw}x${ch}`;
      }
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.textures.thresholds, 0);
      gl.viewport(0, 0, cw, ch);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    const main = this.main;
    gl.useProgram(main.program);
    common(main);
    const count = Math.min(GRAINY_MAX_COLOURS, look.colours.length, look.spots.length);
    const colours = look.colours.slice(0, count).flatMap((c) => [...c]);
    const spots = look.spots.slice(0, count).flatMap((s) => [...s]);
    gl.uniform2f(main.at('uSize'), width, height);
    gl.uniform1f(main.at('uDpr'), dpr);
    gl.uniform3fv(main.at('uBg'), [...look.base]);
    gl.uniform3fv(main.at('uCol'), [...colours, ...Array(9).fill(0)].slice(0, 9));
    gl.uniform2fv(main.at('uCtr'), [...spots, ...Array(6).fill(0)].slice(0, 6));
    gl.uniform1i(main.at('uCount'), count);
    gl.uniform1f(main.at('uR'), Math.max(0.01, look.radius));
    gl.uniform1f(main.at('uInner'), Math.min(0.99, Math.max(0, look.inner)));
    gl.uniform1f(main.at('uFull'), Math.max(0.1, look.full));
    gl.uniform1i(main.at('uSpace'), SPACES[look.mix] ?? 2);
    gl.uniform1f(main.at('uOpacity'), Math.min(1, Math.max(0, look.grain)));
    gl.uniform1f(main.at('uNoiseContrast'), Math.max(0, look.grainContrast));
    gl.uniform1i(main.at('uBlendMode'), Math.max(0, GRAINY_BLENDS.indexOf(look.blend)));
    gl.uniform1f(main.at('uBlendOpacity'), Math.min(1, Math.max(0, look.blendOpacity)));
    gl.uniform1i(main.at('uThr'), 1);
    gl.uniform2f(main.at('uCells'), cw, ch);
    gl.uniform1f(main.at('uFreq'), Math.max(0.001, look.grainFrequency));
    gl.uniform1i(main.at('uOct'), Math.min(8, Math.max(1, Math.round(look.grainOctaves))));
    // at most 8 px of blur: the blur's loop reaches 24 device px
    const blur = Math.min(8 / dpr, Math.max(0, look.grainBlur));
    gl.uniform1f(main.at('uGrainBlur'), blur);
    gl.uniform2f(main.at('uPix'), bw, bh);

    // the grain, and its blur, once per size and look of the grain
    const grain = [bw, bh, dpr, look.grainFrequency, look.grainOctaves, look.seed, blur].join();
    if (grain !== this.grainKey) {
      this.grainKey = grain;
      for (const [unit, made] of [
        [2, this.textures.grain],
        [3, this.textures.across],
      ] as const) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, made);
        if (this.grainSize !== `${bw}x${bh}`) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
      this.grainSize = `${bw}x${bh}`;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
      gl.viewport(0, 0, bw, bh);
      // no sampler on the texture being drawn
      gl.uniform1i(main.at('uGrain'), 0);
      const pass = (target: WebGLTexture, which: number, source: number, dx: number, dy: number) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
        gl.uniform1i(main.at('uPass'), which);
        gl.uniform1i(main.at('uGrainSrc'), source);
        gl.uniform2f(main.at('uBlurDir'), dx, dy);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      pass(this.textures.grain, 1, 0, 0, 0);
      if (blur > 0) {
        pass(this.textures.across, 2, 2, 1, 0);
        pass(this.textures.grain, 2, 3, 0, 1);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.uniform1i(main.at('uPass'), 0);
    gl.uniform1i(main.at('uGrainSrc'), 0);
    gl.uniform1i(main.at('uGrain'), 2);
    gl.viewport(0, 0, bw, bh);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose(): void {
    const gl = this.gl;
    gl.deleteTexture(this.textures.thresholds);
    gl.deleteTexture(this.textures.grain);
    gl.deleteTexture(this.textures.across);
    gl.deleteFramebuffer(this.framebuffer);
    gl.deleteProgram(this.main.program);
    gl.deleteProgram(this.prep.program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
