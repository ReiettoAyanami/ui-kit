import { Component, DOCUMENT, DestroyRef, ElementRef, afterNextRender, booleanAttribute, computed, effect, inject, input, numberAttribute } from '@angular/core';

import {
  type BlobShape,
  type BlobState,
  LIQUID_GLASS,
  type LenziLiquidBlobGlass,
  liquidProfile,
  superReach,
} from '@lenzi/ui-kit/backgrounds';

import { Rgb, resolveColour } from '../liquid-speckle/liquid-speckle';

/** What draws blobs the smoke flows round: a scene (`<lenzi-scene>`), its blobs as drawn in its last picture. */
export interface FluidBlobSource {
  blobsDrawn(): readonly BlobState[];
}

/** Where smoke comes from, on the box's foot: its middle (0..1 of the width), how wide (0..1), how much (1: plenty). */
export interface FluidSource {
  x: number;
  width: number;
  amount: number;
}

/** The grain's tiles, px: each pixel diffuses the error of its tile up to itself (Floyd–Steinberg). */
const DITHER_TILE = 8;

/** The most blobs the smoke knows of, and the most sources. */
const MAX_BLOBS = 4;
const MAX_SOURCES = 8;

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

/** Held in a blob, the smoke's grains: a square of this many a side (65 536). */
const PARTICLE_SIDE = 256;
const PARTICLES = PARTICLE_SIDE * PARTICLE_SIDE;

/** The grains drawn into the smoke's field: each a soft dot, added up. */
const POINTS_VERTEX = `#version 300 es
uniform sampler2D uParticles;
uniform float uSize;
void main() {
  vec4 s = texelFetch(uParticles, ivec2(gl_VertexID % ${PARTICLE_SIDE}, gl_VertexID / ${PARTICLE_SIDE}), 0);
  gl_Position = s.x < -1.0 ? vec4(9.0, 9.0, 0.0, 1.0) : vec4(s.xy * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = uSize;
}`;
const POINTS_FRAGMENT = `#version 300 es
precision highp float;
uniform float uWeight;
out vec4 o;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(d, d);
  if (r2 > 1.0) discard;
  o = vec4(0.0, 0.0, 0.0, uWeight * exp(-r2 * 3.0));
}`;

/** How many steps the kit's liquid glass profile has (its shifts, less one). */
const LIQUID_STEPS = liquidProfile(LIQUID_GLASS).shifts.length - 1;

/**
 * What every pass shares: the blobs, as solid as they are drawn. Their outline is the kit's (shapes.ts, the blobs'
 * shader): the superformula (rounded corners) times a scallop (lobes), turned, half way between two shapes.
 */
const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 o;
uniform vec2 uBox;                       // the box, CSS px
uniform vec4 uBlobs[${MAX_BLOBS}];       // where (0..1 from the bottom), its radius (px), 1 a solid one, 2 one it passes under, 0 none
uniform vec4 uTurn[${MAX_BLOBS}];        // its rotation, how far from one shape to the other
uniform vec4 uFromA[${MAX_BLOBS}];       // the shape it is leaving: m, n1, n2, its reach
uniform vec4 uFromB[${MAX_BLOBS}];       // and its lobes, depth, sharpness
uniform vec4 uToA[${MAX_BLOBS}];
uniform vec4 uToB[${MAX_BLOBS}];
uniform float uInside;                   // the blob the smoke is held in (its index), or -1: the box holds it
uniform vec4 uDomain;                    // where the smoke's fields lie in the box (0..1): their corner and size; held in a
                                         // blob, the square round it (moving with it), else the whole box
const float TAU = 6.2831853;
// a place of the fields in the box, and a place of the box in the fields
vec2 place(vec2 uv) { return uDomain.xy + uv * uDomain.zw; }
vec2 local(vec2 uv) { return (uv - uDomain.xy) / uDomain.zw; }
float shapeRadius(vec4 a, vec4 b, float angle) {
  float radius = 1.0;
  if (a.x > 0.0) {
    float t = a.x * angle / 4.0;
    float sum = pow(abs(cos(t)), a.z) + pow(abs(sin(t)), a.z);
    radius = pow(max(sum, 1e-6), -1.0 / a.y) / a.w;
  }
  if (b.x > 0.0 && b.y > 0.0) radius *= 1.0 - b.y * pow(0.5 - 0.5 * cos(b.x * angle), b.z);
  return radius;
}
// how far inside blob i a point is, whatever the blob: 1 inside, 0 outside, over \`soft\` px at its edge
float insideOf(int i, vec2 uv, float soft) {
  vec4 blob = uBlobs[i];
  if (blob.w < 0.5) return 0.0;
  // in px, y down, as the scene measures its angles
  vec2 d = vec2((uv.x - blob.x) * uBox.x, (blob.y - uv.y) * uBox.y);
  float far = length(d);
  if (far > blob.z * 1.05 + soft) return 0.0;
  float angle = atan(d.y, d.x) + uTurn[i].x;
  float reach = mix(shapeRadius(uFromA[i], uFromB[i], angle), shapeRadius(uToA[i], uToB[i], angle), uTurn[i].y) * blob.z;
  return 1.0 - smoothstep(reach - soft, reach, far);
}
// how far outside blob i a point is, px (negative inside): the distance from the centre less the edge's there
float outside(int i, vec2 uv) {
  vec4 blob = uBlobs[i];
  vec2 d = vec2((uv.x - blob.x) * uBox.x, (blob.y - uv.y) * uBox.y);
  float angle = atan(d.y, d.x) + uTurn[i].x;
  return length(d) - mix(shapeRadius(uFromA[i], uFromB[i], angle), shapeRadius(uToA[i], uToB[i], angle), uTurn[i].y) * blob.z;
}
// how far inside blob i a point is, px, and the way out of it there (its edge's normal, y up as the box's uv)
vec3 wallOf(int i, vec2 uv) {
  vec2 px = 1.0 / uBox;
  float f = outside(i, uv);
  vec2 slope = 0.5 * vec2(outside(i, uv + vec2(px.x, 0.0)) - outside(i, uv - vec2(px.x, 0.0)),
                          outside(i, uv - vec2(0.0, px.y)) - outside(i, uv + vec2(0.0, px.y)));
  float rate = max(length(slope), 1e-4);
  return vec3(-f / rate, slope / rate * vec2(1.0, -1.0));
}
// a solid blob (a lamp): the smoke flows round it; one it passes under (the glass) is not solid
float solidOf(int i, vec2 uv, float soft) {
  return uBlobs[i].w > 0.5 && uBlobs[i].w < 1.5 ? insideOf(i, uv, soft) : 0.0;
}
float solid(vec2 uv, float soft) {
  // held in a blob: all but its inside is wall
  if (uInside > -0.5) return 1.0 - insideOf(int(uInside + 0.5), uv, soft);
  float s = 0.0;
  for (int i = 0; i < ${MAX_BLOBS}; i++) s = max(s, solidOf(i, uv, soft));
  return s;
}
`;

/**
 * The passes (Jos Stam's "stable fluids", with solid obstacles and an open top): the blobs are walls the smoke
 * cannot enter, the pressure keeps it from piling against them, so it parts and flows round.
 */
const PASSES = {
  // the blobs at the motion's cells: solid or not, and how fast the one there moves
  mask: `uniform vec2 uBlobVelocity[${MAX_BLOBS}]; uniform float uCell;
    void main() {
      if (uInside > -0.5) {
        int k = int(uInside + 0.5);
        o = vec4(step(0.5, 1.0 - insideOf(k, place(vUv), uCell)), uBlobVelocity[k], 0.0);
        return;
      }
      float best = 0.0;
      vec2 v = vec2(0.0);
      for (int i = 0; i < ${MAX_BLOBS}; i++) {
        float s = solidOf(i, place(vUv), uCell);
        if (s > best) { best = s; v = uBlobVelocity[i]; }
      }
      o = vec4(step(0.5, best), v, 0.0);
    }`,
  // smoke breathed in at the foot: a little more of it, and a push upward with a sway
  emit: `uniform sampler2D uTarget; uniform vec4 uSources[${MAX_SOURCES}]; uniform float uMotion; uniform float uDt;
    void main() {
      vec4 here = texture(uTarget, vUv);
      for (int i = 0; i < ${MAX_SOURCES}; i++) {
        vec4 s = uSources[i];   // x, width, how much now, its sway
        if (s.z <= 0.0) continue;
        float g = exp(-pow((vUv.x - s.x) / s.y, 2.0)) * exp(-pow((vUv.y - 0.02) / 0.035, 2.0));
        if (uMotion > 0.5) here.xy = mix(here.xy, vec2(s.w, 55.0 * s.z), clamp(g, 0.0, 1.0));
        else here.a = min(here.a + s.z * 7.0 * uDt * g, 1.6);
      }
      o = here;
    }`,
  // smoke rises, the thicker the faster
  rise: `uniform sampler2D uVelocity; uniform sampler2D uDye; uniform float uRise; uniform float uDt;
    void main() {
      vec2 v = texture(uVelocity, vUv).xy;
      v.y += uRise * texture(uDye, vUv).a * uDt;
      o = vec4(v, 0.0, 1.0);
    }`,
  // a dab of motion: the pointer blowing
  splat: `uniform sampler2D uTarget; uniform vec2 uPoint; uniform vec4 uValue; uniform float uRadius;
    void main() {
      vec2 d = (vUv - uPoint) * vec2(uBox.x / uBox.y, 1.0);
      o = texture(uTarget, vUv) + uValue * exp(-dot(d, d) / uRadius);
    }`,
  // carried along by the motion, fading; nothing comes out of a blob
  // (the smoke also loses a little of itself each second, uDrain, so what is left of it goes to nothing instead of
  // lingering everywhere as a trace that lit a speckle here and there)
  advect: `uniform sampler2D uVelocity; uniform sampler2D uSource; uniform sampler2D uMask; uniform vec2 uSimTexel; uniform float uDt; uniform float uFade; uniform float uDrain;
    void main() {
      vec2 from = vUv - uDt * texture(uVelocity, vUv).xy * uSimTexel;
      // a wall or not, never a share (read between cells the mask is a share, and each step took that much of the smoke
      // near the walls away)
      vec4 carried = texture(uSource, from) / (1.0 + uFade * uDt) * (1.0 - step(0.5, texture(uMask, vUv).x));
      carried.a = max(carried.a - uDrain * uDt, 0.0);
      o = carried;
    }`,
  // held in a blob, the smoke is a swarm (lenzi, 2026-12-07: "deve proprio essere uno spazio chiuso dove viaggia il fumo
  // non una cosa dove è una mask", "Fai che il mouse aggiunge e non lo fa sparire, inoltre non rimbalza ancora nulla"):
  // each grain of smoke a particle, where it is in the fields (0..1) and how fast (box px a second, y up), one a texel of
  // \`uParticles\` (x under -1: none yet). Each second it drifts with a swirling flow (the curl of a slow noise: no
  // place where they pile or part), rises a little, is carried by the pointer passing by, and bounces off the glass at
  // its exact outline, \`uBounce\` of its speed kept, never through it and never lost. Each also wanders a little on
  // its own, \`uWander\` (a random kick to its speed every step, smooth since the drag evens it out): without it the
  // swirl and the walls gathered them, in a few seconds, into thin ribbons and then a few bright dots, the ball empty
  particles: `uniform sampler2D uParticles; uniform float uDt; uniform float uTime; uniform vec4 uPointer; uniform float uPointerOn;
    uniform float uFlow; uniform float uRise; uniform float uDrag; uniform float uBounce; uniform float uMargin; uniform float uWander; uniform float uSeed;
    uniform float uBand; uniform sampler2D uDye; uniform float uCohesion; uniform float uRest; uniform float uFilaments;
    uvec3 pcg(uvec3 v) {
      v = v * 1664525u + 1013904223u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      v ^= v >> 16u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      return v;
    }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float potential(vec2 p) {
      return noise(p * 0.012 + vec2(uTime * 0.07, 0.0)) + 0.5 * noise(p * 0.027 - vec2(0.0, uTime * 0.11));
    }
    vec2 swirl(vec2 p) {
      return vec2(potential(p + vec2(0.0, 1.0)) - potential(p - vec2(0.0, 1.0)), potential(p - vec2(1.0, 0.0)) - potential(p + vec2(1.0, 0.0))) * 0.5;
    }
    // a filament's path from \`a\` to \`b\` (px), at \`t\` along it: bowed and kinked by a slow noise, most in its middle,
    // its ends where they are
    vec2 along(vec2 a, vec2 b, float t, float seed) {
      vec2 d = b - a;
      vec2 side = vec2(-d.y, d.x);
      // a gentle bow and a jagged, lightning's kink: never a loop
      float kink = (noise(vec2(t * 2.4 + seed * 7.1, uTime * 0.3 + seed)) - 0.5) * 0.22
        + (noise(vec2(t * 16.0 + seed * 3.3, uTime * 0.7 - seed)) - 0.5) * 0.07;
      return mix(a, b, t) + side * kink * sin(3.14159 * t);
    }
    void main() {
      vec4 s = texelFetch(uParticles, ivec2(gl_FragCoord.xy), 0);
      if (s.x < -1.0 || uInside < -0.5) { o = s; return; }
      int k = int(uInside + 0.5);
      vec2 at = place(s.xy) * uBox;
      vec2 v = s.zw;
      // drawn back, \`uBand\` a second, to a band across the blob's middle: pushed away, the smoke comes home to it. One
      // grain in six, always the same ones, is drawn back less and hardly wanders: the swirl alone carries those out of
      // the band and back, together, in thin branches (lenzi, 2026-12-10: "il flusso più stretto e che si dirama
      // leggermente")
      bool branch = float(pcg(uvec3(uvec2(gl_FragCoord.xy), 7u)).x) / 4294967295.0 < 0.17;
      // with filaments (lenzi, 2026-12-10: "devono essere tipo ... quello che fa la tesla tower, si deve tipo attaccare ai
      // bordi, serve che sembri più tipo un ramo come forma"): a branch's grain is a point of one of \`uFilaments\` thin,
      // kinked filaments from the band's middle out to the glass, as in a plasma ball, some forking half way into a
      // second one to the glass; where each meets the glass drifts slowly along it, and there it spreads a little, as
      // stuck to it. The grain follows its point; the walls and the pointer still have their say
      if (branch && uFilaments > 0.5) {
        vec3 q = vec3(pcg(uvec3(uvec2(gl_FragCoord.xy), 23u))) / 4294967295.0;
        float count = floor(uFilaments + 0.5);
        float id = floor(q.x * count);
        float seed = id * 1.618;
        vec2 middle = uBlobs[k].xy * uBox;
        float radius = uBlobs[k].z;
        float angle = TAU * (id + 0.5) / count + 0.55 * sin(uTime * 0.09 + id * 2.3) + 0.25 * sin(uTime * 0.23 + id);
        vec2 from = middle + vec2(cos(angle) * radius * 0.28, 0.0);
        vec2 to = middle + vec2(cos(angle), sin(angle)) * radius * 0.98;
        float t = q.z;
        vec2 target;
        float fork = fract(q.y * 3.0);
        if (q.y < 0.4) {
          // a fork: from half way along its filament, to the glass a little to one side
          float split = 0.38 + 0.25 * fract(seed);
          vec2 base = along(from, to, split, seed);
          float side = fract(seed * 3.7) < 0.5 ? -1.0 : 1.0;
          float turn = side * (0.38 + 0.2 * fork);
          vec2 end = middle + vec2(cos(angle + turn), sin(angle + turn)) * radius * 0.98;
          target = along(base, end, t, seed + 5.0);
        } else {
          target = along(from, to, t, seed);
        }
        // thin, a little thicker near the glass where it spreads along it
        vec2 way = normalize(to - from);
        vec2 across = vec2(-way.y, way.x);
        float spread = mix(1.2, 4.0, smoothstep(0.85, 1.0, t)) * (fract(q.x * 91.7) - 0.5) * 2.0;
        target += across * spread;
        v += ((target - at) * 5.0 - v) * min(1.0, 10.0 * uDt);
      } else {
      float loose = branch ? 0.3 : 1.0;
      vec2 home = vec2(0.0, -uBand * loose * (at.y - uBlobs[k].y * uBox.y));
      // held together as a liquid, not spread as smoke (lenzi, 2026-12-10: "deve sembrare un liquido a livello di
      // consistenza, non si separa abbastanza dall'aria"): each grain moved, up to \`uCohesion\` px a second, towards
      // where there is more of it round it (a ring of the smoke's field, as drawn the step before, 10 px out) while
      // there is less of it where it is than a liquid's own, \`uRest\`, and away from there while more: at the edge it
      // is held in, as by a surface's tension, a stray grain in the air goes back to the body, and the body never
      // shrinks into a drop (a liquid does not squeeze)
      vec2 fieldPx = 1.0 / (uDomain.zw * uBox);
      vec2 towards = vec2(0.0);
      for (int i = 0; i < 8; i++) {
        float angle = float(i) * TAU / 8.0;
        vec2 way = vec2(cos(angle), sin(angle));
        towards += way * texture(uDye, s.xy + way * 10.0 * fieldPx).a;
      }
      float more = length(towards);
      float here = texture(uDye, s.xy).a;
      // a branch's grains at home in a thin stream (a third of the liquid's own), held together more loosely and carried
      // harder by the swirl: they leave the band as fingers of the liquid, not drawn back into it as thin liquid is
      // (lenzi, 2026-12-10: "e poi non si dirama")
      float rest = branch ? uRest * 0.35 : uRest;
      float lack = clamp((rest - here) / rest * 2.0, -1.0, 1.0);
      vec2 pull = more > 1e-4 ? towards / more * min(1.0, more / 0.4) * lack * uCohesion * (branch ? 0.6 : 1.0) : vec2(0.0);
      v += (swirl(at) * uFlow * (branch ? 1.6 : 1.0) + home + pull - v) * min(1.0, uDrag * uDt);
      v.y += uRise * uDt;
      // its own wander: a normal kick (Box-Muller), its size growing as the square root of the step
      vec3 r = vec3(pcg(uvec3(uvec2(gl_FragCoord.xy), uint(uSeed)))) / 4294967295.0;
      // (with a band, wider across than up: drawn to the band it lies along it, wall to wall, not in a heap in the middle)
      vec2 wander = uWander * (uBand > 0.0 ? vec2(2.5, 0.7) * (branch ? 0.25 : 1.0) : vec2(1.0));
      v += sqrt(-2.0 * log(max(r.x, 1e-7))) * vec2(cos(TAU * r.y), sin(TAU * r.y)) * wander * sqrt(uDt);
      }
      if (uPointerOn > 0.0) {
        vec2 d = at - uPointer.xy * uBox;
        float w = exp(-dot(d, d) / (30.0 * 30.0)) * uPointerOn;
        v = mix(v, uPointer.zw, clamp(w * 30.0 * uDt, 0.0, 1.0));
      }
      vec2 next = at + v * uDt;
      vec3 wall = wallOf(k, next / uBox);
      if (wall.x < uMargin) {
        next -= wall.yz * (uMargin - wall.x);
        float into = dot(v, wall.yz);
        if (into > 0.0) v -= (1.0 + uBounce) * into * wall.yz;
      }
      o = vec4(local(next / uBox), v);
    }`,
  // grains of smoke added: \`uCount\` of them from \`uFrom\` on (round again), round \`uAt\` (box 0..1) within \`uSpread\`
  // px, moving as \`uAt\`'s zw (px a second) give or take a little
  spawn: `uniform sampler2D uParticles; uniform float uFrom; uniform float uCount; uniform float uTotal; uniform vec4 uAt; uniform float uSpread; uniform float uSeed;
    uvec3 pcg(uvec3 v) {
      v = v * 1664525u + 1013904223u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      v ^= v >> 16u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      return v;
    }
    void main() {
      ivec2 c = ivec2(gl_FragCoord.xy);
      vec4 s = texelFetch(uParticles, c, 0);
      float index = float(c.y * ${PARTICLE_SIDE} + c.x);
      if (mod(index - uFrom + uTotal, uTotal) < uCount) {
        vec3 r = vec3(pcg(uvec3(uvec2(c), uint(uSeed)))) / 4294967295.0;
        float angle = r.x * TAU;
        vec2 at = uAt.xy * uBox + vec2(cos(angle), sin(angle)) * sqrt(r.y) * uSpread;
        vec2 v = uAt.zw + vec2(cos(r.z * TAU), sin(r.z * TAU)) * 12.0;
        s = vec4(local(at / uBox), v);
      }
      o = s;
    }`,
  curl: `uniform sampler2D uVelocity;
    void main() {
      float L = texture(uVelocity, vL).y;
      float R = texture(uVelocity, vR).y;
      float T = texture(uVelocity, vT).x;
      float B = texture(uVelocity, vB).x;
      o = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
    }`,
  // the swirls kept alive (vorticity confinement): wisps rather than a smear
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
  // how much flows out of a cell: a blob next to it gives its own motion, the sides and the foot are walls, the top is
  // open (what reaches it leaves)
  divergence: `uniform sampler2D uVelocity; uniform sampler2D uMask;
    vec2 at(vec2 uv) {
      vec4 m = texture(uMask, uv);
      return m.x > 0.5 ? m.yz : texture(uVelocity, uv).xy;
    }
    void main() {
      vec2 C = texture(uVelocity, vUv).xy;
      float L = at(vL).x;
      float R = at(vR).x;
      float T = at(vT).y;
      float B = at(vB).y;
      if (vL.x < 0.0) L = -C.x;
      if (vR.x > 1.0) R = -C.x;
      if (vB.y < 0.0) B = -C.y;
      if (vT.y > 1.0) T = C.y;
      o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
    }`,
  scale: `uniform sampler2D uTexture; uniform float uValue;
    void main() { o = uValue * texture(uTexture, vUv); }`,
  // a blob's or a wall's pressure is the cell's own (nothing pushes through it); the open top's is none
  pressure: `uniform sampler2D uPressure; uniform sampler2D uDivergence; uniform sampler2D uMask;
    float at(vec2 uv, float c) { return texture(uMask, uv).x > 0.5 ? c : texture(uPressure, uv).x; }
    void main() {
      float C = texture(uPressure, vUv).x;
      float L = at(vL, C);
      float R = at(vR, C);
      float T = vT.y > 1.0 ? 0.0 : at(vT, C);
      float B = at(vB, C);
      o = vec4((L + R + B + T - texture(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
    }`,
  gradient: `uniform sampler2D uPressure; uniform sampler2D uVelocity; uniform sampler2D uMask;
    float at(vec2 uv, float c) { return texture(uMask, uv).x > 0.5 ? c : texture(uPressure, uv).x; }
    void main() {
      vec4 m = texture(uMask, vUv);
      float C = texture(uPressure, vUv).x;
      float L = at(vL, C);
      float R = at(vR, C);
      float T = vT.y > 1.0 ? 0.0 : at(vT, C);
      float B = at(vB, C);
      vec2 v = texture(uVelocity, vUv).xy - 0.5 * vec2(R - L, T - B);
      // inside a blob the smoke moves as the blob does
      o = vec4(m.x > 0.5 ? m.yz : v, 0.0, 1.0);
    }`,
  // the smoke's picture, smooth: as thick as it is, a soft cloud round it, its colour turning as it rises, a lamp
  // lighting it near it, none on a blob (at its own edge, to the px), bent under the glass. Its grain is made after,
  // from the whole frame (\`dither\`)
  display: `uniform sampler2D uDye; uniform sampler2D uGlow; uniform vec2 uGlowTexel; uniform vec3 uBase; uniform vec3 uInk; uniform vec3 uInk2;
    uniform vec2 uCut; uniform float uHaze; uniform vec4 uLights[${MAX_BLOBS}];
    uniform float uDensity; uniform float uOpacity; uniform float uIris; uniform float uTime;
    // the glass's bending, the scene's own liquid glass (the kit's blob-materials, "bendAt"): its bezel and largest
    // shift (CSS px), the shift over the bezel from the edge in, how saturated what is seen through it is
    uniform float uBezel; uniform float uLift; uniform float uProfile[${LIQUID_STEPS + 1}]; uniform float uSaturation;
    float bendAt(float inside) {
      if (inside <= 0.0 || inside >= uBezel) return 0.0;
      float at = inside / uBezel * ${LIQUID_STEPS.toFixed(1)};
      int i = min(int(at), ${LIQUID_STEPS - 1});
      return mix(uProfile[i], uProfile[i + 1], at - float(i)) * uLift;
    }
    vec3 saturated(vec3 c, float amount) {
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 away = c - l;
      float most = amount;
      for (int i = 0; i < 3; i++) {
        if (away[i] > 1e-5) most = min(most, (1.0 - l) / away[i]);
        else if (away[i] < -1e-5) most = min(most, l / -away[i]);
      }
      return l + away * max(1.0, most);
    }
    void main() {
      // under the glass the smoke is seen as the glass sees what is behind it (lenzi, 2026-12-07: "Il vetro ignora il
      // fumo"): bent near its edge by its curved bezel, from inwards, the middle flat; a little more saturated
      vec2 at = vUv;
      float under = 0.0;
      // held in the glass: how far in from its inner wall (px); the smoke keeps off the last few, the glass's own
      // thickness, so it lies in the glass rather than cut by its outline
      float heldIn = 1e4;
      for (int i = 0; i < ${MAX_BLOBS}; i++) {
        if (uBlobs[i].w < 1.5) continue;
        if (outside(i, vUv) > 1.0) continue;
        // the edge's normal (outwards) and the distance from it (px)
        vec3 wall = wallOf(i, vUv);
        float inside = wall.x;
        vec2 out_ = wall.yz;
        at -= out_ * bendAt(inside) / uBox;
        if (float(i) == uInside) heldIn = inside;
        under = max(under, clamp(inside + 0.5, 0.0, 1.0));
      }
      vec2 field = local(at);
      float within = step(0.0, field.x) * step(field.x, 1.0) * step(0.0, field.y) * step(field.y, 1.0);
      float amount = texture(uDye, field).a * within * (1.0 - solid(vUv, 1.0)) * uDensity * smoothstep(2.0, 9.0, heldIn);
      vec3 ink = mix(uInk, uInk2, smoothstep(0.1, 0.9, vUv.y));
      for (int i = 0; i < ${MAX_BLOBS}; i++) {
        vec4 b = uBlobs[i];
        vec2 d = vec2((vUv.x - b.x) * uBox.x, (vUv.y - b.y) * uBox.y);
        float off = length(d) / max(b.z, 1.0) - 1.0;
        ink += uLights[i].rgb * uLights[i].a * min(b.w, 1.0) * exp(-max(off, 0.0) * 4.0);
      }
      ink = clamp(ink, 0.0, 1.0);
      // its tint turning, the whole of it at once, slowly through a thin film's pale hues: violet, cyan, pink, gold
      // (lenzi, 2026-12-10: "fallo tipo iridescente", then "Non così iridescente, solo la tinta deve cambiare tra
      // quelle tonalità"); about half a minute round
      if (uIris > 0.0) {
        float phase = uTime * 0.03;
        vec3 film = vec3(0.78, 0.74, 0.88) + vec3(0.22, 0.24, 0.16) * cos(TAU * (phase + vec3(0.0, 0.33, 0.67)));
        ink = mix(ink, clamp(film, 0.0, 1.0), uIris);
      }
      ink = mix(ink, saturated(ink, uSaturation), under);
      float thick = smoothstep(uCut.x, uCut.y, amount);
      // the haze: the smoke blurred wide (its copy at the motion's cells, nine taps), a soft cloud round the speckles
      float glow = 0.0;
      for (int gx = -1; gx <= 1; gx++) {
        for (int gy = -1; gy <= 1; gy++) glow += texture(uGlow, field + vec2(gx, gy) * uGlowTexel * 1.5).a;
      }
      glow = glow / 9.0 * within * (1.0 - solid(vUv, 1.0)) * uDensity;
      // rising quickly from nothing, so thin smoke has its veil too
      float haze = uHaze * pow(clamp(glow / (uCut.y * 0.7), 0.0, 1.0), 0.6);
      // at its thickest no more than \`uOpacity\` of it: what is behind shows through
      float a = clamp(max(thick, haze), 0.0, 1.0) * uOpacity;
      o = vec4(mix(uBase, ink, a), a);
    }`,
  // the frame: the smoke, and the scene's picture under it when given (each pixel the lighter of the two, as the
  // layers were blended)
  // (or the smoke over it, \`uOver\`: in its own colour, as much as there is of it; held in a glass, it is seen
  // whatever is behind the glass). Its alpha: how much smoke there is
  compose: `uniform sampler2D uPicture; uniform sampler2D uScene; uniform float uWithScene; uniform float uOver; uniform vec3 uBase;
    void main() {
      vec4 p = texture(uPicture, vUv);
      vec3 c = p.rgb;
      if (uWithScene > 0.5) {
        vec3 scene = texture(uScene, vUv).rgb;
        vec3 ink = clamp(uBase + (p.rgb - uBase) / max(p.a, 1e-3), 0.0, 1.0);
        // over: lightening what is behind (screen), never darkening it: the glass's rim and its light still show
        c = uOver > 0.5 ? mix(scene, 1.0 - (1.0 - scene) * (1.0 - ink), p.a) : max(p.rgb, scene);
      }
      o = vec4(c, p.a);
    }`,
  // the frame's light and contrast map: how far each pixel is above the page's colour (0..1), and that against the
  // light round it (the frame's mipmap: its mean over \`uLod\`), so its edges and folds stand out; turned to how many dots
  // a pixel has (rising fast: a blob's middle whole, its falloff thinning into fewer and fewer)
  // (the grain on the smoke only, \`uSmokeOnly\`: from how much smoke there is, the frame's alpha)
  density: `uniform sampler2D uFrame; uniform vec3 uBase; uniform float uLod; uniform float uContrast; uniform float uSmokeOnly;
    uniform float uOpacity; uniform float uFringe;
    float lightOf(vec3 c) {
      vec3 d = max(c - uBase, 0.0);
      return max(max(d.r, d.g), d.b) / max(1.0 - min(min(uBase.r, uBase.g), uBase.b), 1e-3);
    }
    void main() {
      // the smoke alone: as much as there is of it, whole where it is whole however see-through it is drawn (\`uOpacity\`)
      float light = uSmokeOnly > 0.5 ? texture(uFrame, vUv).a / uOpacity : lightOf(texture(uFrame, vUv).rgb);
      float round_ = uSmokeOnly > 0.5 ? textureLod(uFrame, vUv, uLod).a / uOpacity : lightOf(textureLod(uFrame, vUv, uLod).rgb);
      // a liquid with a clear edge (\`uFringe\`): its dots also in a fringe round it, fewer and fewer out into the air,
      // as the smoke's were (lenzi, 2026-12-10: "Il grain adesso si vede al contrario ... lo vedo solo dove sta più
      // pieno"); its edge never thinned by the contrast
      if (uFringe > 0.0) light = max(light, round_ * uFringe);
      // whole where it is bright (a lamp's middle, thick smoke), fewer and fewer dots as it falls off, few far out
      float v = pow(smoothstep(0.0, 0.72, light), 1.35);
      v = clamp(v + uContrast * (uFringe > 0.0 ? max(light - round_, 0.0) : light - round_), 0.0, 1.0);
      o = vec4(v, 0.0, 0.0, 1.0);
    }`,
  // the grain, made from the frame at every frame (lenzi, 2026-12-07: "La texture è sempre fissa, dovremmo implementare
  // un modo per generare il grain dalla mappa di contrasto generata dal frame"): the density map's error diffused
  // (Floyd–Steinberg) across tiles of \`T\` px, each pixel walking its tile up to itself; so the dots are the frame's own,
  // they follow what moves, and no texture lies fixed on the screen; the threshold stirred by the frame's value. A tile's first row and each row's start take a
  // little random error (its tile's), so no seam shows where tiles meet. A dot the frame's colour, as bright as it
  // takes for the dots to keep the frame's light; \`uKeep\` of the smooth frame kept under them
  dither: `uniform sampler2D uDensity; uniform sampler2D uFrame; uniform vec3 uBase; uniform float uKeep;
    uniform sampler2D uPicture; uniform sampler2D uScene; uniform float uWithScene; uniform float uSmokeOnly;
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
          // the threshold stirred by the frame's own value there (no texture: it changes as the frame does), so the
          // dots never settle into chequers and worms
          float stir = float(pcg(uvec3(uvec2(tile + ivec2(x, y)), uint(d * 1023.0))).x) / 4294967295.0 - 0.5;
          // whole is whole, nothing is nothing: no hole in a lamp's middle, no stray dot in the dark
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
      if (uSmokeOnly > 0.5) {
        // the smoke's dots, in its colour, over what is under it (the scene, or the page's colour)
        vec4 s = texelFetch(uPicture, p, 0);
        vec3 ink = clamp(uBase + (s.rgb - uBase) / max(s.a, 1e-3), 0.0, 1.0);
        vec3 under_ = uWithScene > 0.5 ? texture(uScene, (vec2(p) + 0.5) / vec2(size)).rgb : uBase;
        // over the scene, a lightening (screen), as the frame is composed
        if (uWithScene > 0.5) ink = 1.0 - (1.0 - under_) * (1.0 - ink);
        o = vec4(mix(mix(under_, ink, dot_), mix(under_, ink, s.a), uKeep), 1.0);
        return;
      }
      vec3 c = texelFetch(uFrame, p, 0).rgb;
      float v = texelFetch(uDensity, p, 0).r;
      vec3 lit = clamp(uBase + max(c - uBase, 0.0) / max(v, 0.3), 0.0, 1.0);
      o = vec4(mix(mix(uBase, lit, dot_), c, uKeep), 1.0);
    }`,
} as const;

type PassName = keyof typeof PASSES;
/** A uniform's value: a number, a vector, a texture, or an array of vectors (`vec2s` or `vec4s`). */
type Value = number | readonly number[] | Target | { vec2s: Float32Array } | { vec4s: Float32Array } | { floats: Float32Array };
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
interface Push {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/** How hard the pointer blows: its move across the box's shorter side, per second, in cells. */
const PUSH = 2400;
/** The motion on the box's shorter side, in cells; the smoke's, finer. */
const MOTION_CELLS = 128;
const SMOKE_CELLS = 512;
/** Seconds of smoke run at once when it starts, so it is already rising when first seen. */
const WARM_UP = 4;

/** A shape as the passes take it: (m, n1, n2, its reach) and (lobes, depth, sharpness, 0). */
const shapeA = (shape: BlobShape) => [shape.m, shape.n1, shape.n2, superReach(shape)];
const shapeB = (shape: BlobShape) => [shape.lobes, shape.depth, shape.sharp, 0];

/**
 * Grainy smoke to play with (lenzi, 2026-12-07: "una simulazione più per far sembrare che sia tipo fumo ... meno e
 * meno popolato, poi voglio che si veda che va dal basso verso l'alto"): smoke breathed in at the box's foot, rising,
 * curling, thinning into fewer and fewer speckles until it leaves at the top. A fluid simulation on the GPU (stable
 * fluids, swirls kept alive). The blobs of a scene (`blobs`) are solid to it at their exact outline, as the scene
 * draws them ("le collisioni sono tutte fottute": a circle round each was not enough): it parts and flows round them,
 * and they push it as they move. The pointer moving over the box (over what lies on it too) blows it. Behind the box it
 * is in (`.lenzi-backdrop`). WebGL 2 with colour buffers of half floats; nothing where there is none. Stops out of view
 * and in a hidden tab; with reduced motion, still smoke (as it is after a few seconds). A mockup, not in the kit.
 */
@Component({
  selector: 'app-fluid-speckle',
  imports: [],
  templateUrl: './fluid-speckle.html',
  styleUrl: './fluid-speckle.css',
  host: { 'aria-hidden': 'true' },
})
export class FluidSpeckle {
  /** Where the smoke comes from, on the foot. */
  readonly sources = input<readonly FluidSource[]>([{ x: 0.3, width: 0.04, amount: 1 }]);
  /** The colour under the smoke, the smoke's at the foot, and at the top. */
  readonly base = input('--mat-sys-surface');
  readonly ink = input('#7a3cf0');
  readonly ink2 = input<string | null>(null);
  /** How fast it rises (the thicker the faster), how fast it thins (a second), how strongly it curls. */
  readonly rise = input(50, { transform: numberAttribute });
  readonly fade = input(0.3, { transform: numberAttribute });
  readonly curl = input(25, { transform: numberAttribute });
  /** Where it starts to show and where it is whole, on its amount. */
  readonly cut = input<readonly [number, number]>([0.02, 1]);
  /**
   * The scene's picture to make grainy with the smoke (the element its canvas is in; lenzi, 2026-12-07, the grain "su
   * entrambi" and made from the frame): the frame is the two of them, the lighter of the two at each pixel. Null: the
   * smoke alone.
   */
  readonly scenePicture = input<HTMLElement | null>(null);
  /** How much the frame's local contrast adds to its dots (its edges and folds), and how much of it is kept smooth under them. */
  readonly contrast = input(1, { transform: numberAttribute });
  readonly keep = input(0.6, { transform: numberAttribute });
  /** The grain from the whole frame (the scene's picture too), or from the smoke alone, over the scene as it is. */
  readonly grainScene = input(true, { transform: booleanAttribute });
  /** The smoke over the scene's picture (its own colour, as much as there is) rather than each pixel the lighter. */
  readonly over = input(false, { transform: booleanAttribute });
  /**
   * The blob the smoke is held in, its index in the scene's blobs (lenzi, 2026-12-07: "fai in modo che il fumo sia solo
   * dentro il coso di vetro ... tipo una palla con fumo dentro"): all but its inside is wall, the smoke breathed in at its
   * foot and moving with it. -1: the box holds it, breathed in at the box's foot.
   */
  readonly inside = input(-1, { transform: numberAttribute });
  /** Held in a blob, how fast the flow swirling its grains goes (about px a second). */
  readonly stir = input(0, { transform: numberAttribute });
  /**
   * Held in a blob, how fast its grains go back to a band across its middle (lenzi, 2026-12-10: "fai in modo che torni
   * naturalmente in una specie di striscia in mezzo"), a share of how far they are from it each second; 0, no band.
   */
  readonly band = input(0, { transform: numberAttribute });
  /** The motion's cells on the box's shorter side (finer for smoke held in a small blob). */
  readonly cells = input(MOTION_CELLS, { transform: numberAttribute });
  /** How much of the smoke is a soft haze under its speckles (0: speckles alone). */
  readonly haze = input(0.5, { transform: numberAttribute });
  /** The blobs it flows round: a scene behind or over it, of the same box. */
  readonly blobs = input<FluidBlobSource | null>(null);
  /**
   * Which blobs the smoke passes under, in the order of the scene's blobs (lenzi, 2026-12-07: "Fai che passi sotto il
   * blob di vetro"): not solid to it; under them it is drawn as through a lens. The others it flows round.
   */
  readonly under = input<readonly boolean[]>([]);
  /** The glass it passes under, the scene's liquid glass (liquidLookOf): its bending is drawn on the smoke. */
  readonly glass = input<LenziLiquidBlobGlass | null>(null);
  /** How dense the smoke shows, its amount times this (lenzi, 2026-12-07: "fallo più denso"); its motion the same. */
  readonly density = input(1.8, { transform: numberAttribute });
  /** How opaque the smoke is at its thickest, 0 to 1 (lenzi, 2026-12-10: "abbassa opacità liquido bianco"). */
  readonly opacity = input(1, { transform: numberAttribute });
  /** Held in a blob, how hard its grains hold together (px a second): a liquid, apart from the air; 0, smoke. */
  readonly cohesion = input(0, { transform: numberAttribute });
  /** Held in a blob, thin filaments from its middle out to the glass, as in a plasma ball (how many); 0, none. */
  readonly filaments = input(0, { transform: numberAttribute });
  /** Its tint turning slowly, the whole of it at once, through a thin film's pale hues: violet, cyan, pink, gold. */
  readonly iridescent = input(false, { transform: booleanAttribute });
  private readonly bending = computed(() => {
    const glass = this.glass();
    return glass ? liquidProfile(glass) : { shifts: new Float32Array(LIQUID_STEPS + 1), largest: 0 };
  });
  /** Each blob's light, in the order of the scene's blobs: a colour lights the smoke near it (a lamp), null none. */
  readonly lights = input<readonly (string | null)[]>([]);
  readonly animate = input(true, { transform: booleanAttribute });
  /** How fast it all goes: 1 as built, 0.5 half as fast (lenzi, 2026-12-07: "più lento"). The same smoke, slower. */
  readonly speed = input(0.5, { transform: numberAttribute });

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private gl: WebGL2RenderingContext | null = null;
  private passes: Record<PassName, Pass> | null = null;
  private velocity: Double | null = null;
  private dye: Double | null = null;
  private pressure: Double | null = null;
  private divergence: Target | null = null;
  private curlField: Target | null = null;
  private mask: Target | null = null;
  private glow: Target | null = null;
  /** The smoke's smooth picture, the frame (with its mipmap: the light round each pixel), its density of dots. */
  private picture: Target | null = null;
  private picture2: Target | null = null;
  private densityMap: Target | null = null;
  private sceneTexture: WebGLTexture | null = null;
  /** Held in a blob: its grains (where, how fast), the program that draws them, the next to be added, whether filled. */
  private particles: Double | null = null;
  private points: Pass | null = null;
  private nextGrain = 0;
  private filled = false;
  /** Held in a blob: the steps its grains have taken (each step's wander drawn afresh). */
  private grainSteps = 0;
  /** Held in a blob: how many grains there are. */
  private liveGrains = 0;
  /** The pointer in the held blob: where (box 0..1), how fast (px a second), how much it still pushes; grains to add. */
  private hand = { x: 0, y: 0, vx: 0, vy: 0, on: 0 };
  private grains: { x: number; y: number; vx: number; vy: number; count: number; spread: number }[] = [];
  private size = { width: 0, height: 0, dpr: 1 };
  private cellsNow = 0;
  /** Where the fields lie in the box (0..1): corner and size. Held in a blob, the square round it. */
  private domain: [number, number, number, number] = [0, 0, 1, 1];
  /** Whether the fields were made for smoke held in a blob (square) or for the box. */
  private heldFields = false;
  private time = 0;
  private last: number | null = null;
  private frame: number | null = null;
  private visible = true;
  private reducedMotion = false;
  private fresh = true;
  private pushes: Push[] = [];
  private pointer: { x: number; y: number; at: number } | null = null;
  private colours: { key: string; base: Rgb; ink: Rgb; ink2: Rgb; lights: (Rgb | null)[] } | null = null;
  /** The blobs as the passes take them, and where they were the frame before (to know how they move). */
  private readonly blobPlaces = new Float32Array(MAX_BLOBS * 4);
  private readonly blobTurns = new Float32Array(MAX_BLOBS * 4);
  private readonly fromA = new Float32Array(MAX_BLOBS * 4);
  private readonly fromB = new Float32Array(MAX_BLOBS * 4);
  private readonly toA = new Float32Array(MAX_BLOBS * 4);
  private readonly toB = new Float32Array(MAX_BLOBS * 4);
  private readonly blobVelocities = new Float32Array(MAX_BLOBS * 2);
  private readonly blobLights = new Float32Array(MAX_BLOBS * 4);
  private readonly sourcesNow = new Float32Array(MAX_SOURCES * 4);
  private blobsBefore: readonly { x: number; y: number }[] = [];

  private readonly look = computed(() => ({
    sources: this.sources(),
    base: this.base(),
    ink: this.ink(),
    ink2: this.ink2(),
    rise: this.rise(),
    fade: this.fade(),
    curl: this.curl(),
    cut: this.cut(),
    lights: this.lights(),
    inside: this.inside(),
    stir: this.stir(),
  }));

  constructor() {
    const destroyRef = inject(DestroyRef);
    // another look starts the smoke again
    effect(() => {
      this.look();
      this.blobs();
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
      // on the window: the page lies over the smoke, and the pointer moves over the page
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

  /** The pointer over the box: it blows the smoke along its way. */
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
    // held in a blob: the pointer carries the grains it passes, and adds some where it is in the blob
    if (this.particles && this.held() >= 0) {
      const seconds = Math.max(0.008, (now - before.at) / 1000);
      const vx = (dx * box.width) / seconds;
      const vy = (dy * box.height) / seconds;
      this.hand = { x, y, vx, vy, on: 1 };
      const hold = this.hold();
      const off = Math.hypot((x - hold[0]!) / hold[2]!, (y - hold[1]!) / hold[3]!);
      // as many as the way it went (a grain and a half a px), never more than there is room for: none is taken away
      const way = Math.hypot(dx * box.width, dy * box.height);
      if (off < 0.85) this.grains.push({ x, y, vx: vx * 0.6, vy: vy * 0.6, count: Math.min(60, Math.round(way * 1.5)), spread: 10 });
      this.loop();
      return;
    }
    // as strong across a wide box as up a tall one: the move measured on the shorter side
    const aspect = box.width / box.height;
    // as strong a blow however slow the smoke goes
    const push = PUSH / Math.max(0.1, this.speed());
    this.pushes.push({ x, y, dx: dx * push * Math.max(1, aspect), dy: dy * push * Math.max(1, 1 / aspect) });
    this.loop();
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
    // the grains' dots: their own vertex shader (a vertex a grain, read from its texel)
    {
      const program = gl.createProgram()!;
      gl.attachShader(program, shader(gl.VERTEX_SHADER, POINTS_VERTEX));
      gl.attachShader(program, shader(gl.FRAGMENT_SHADER, POINTS_FRAGMENT));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('fluid speckle: points', gl.getProgramInfoLog(program));
        return;
      }
      const uniforms = new Map<string, WebGLUniformLocation>();
      for (const name of ['uParticles', 'uSize', 'uWeight']) uniforms.set(name, gl.getUniformLocation(program, name)!);
      this.points = { program, uniforms };
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.gl = gl;
    this.passes = passes;
  }

  /** A field, empty: half floats; or bytes (a picture), with a mipmap when \`mipmap\`. */
  private target(width: number, height: number, bytes = false, mipmap = false): Target {
    const gl = this.gl!;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (bytes) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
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

  /** The fields at the box's proportions; when the box changes its size, the smoke as it was, stretched to it. */
  private allocate(width: number, height: number): void {
    const aspect = width / height;
    const cells = (count: number): [number, number] =>
      aspect >= 1 ? [Math.round(count * aspect), count] : [count, Math.round(count / aspect)];
    this.cellsNow = Math.max(32, Math.round(this.cells()));
    this.heldFields = this.inside() >= 0;
    // held in a blob: square fields round it, the smoke's twice as fine as the motion
    const [mw, mh] = this.heldFields ? [this.cellsNow, this.cellsNow] : cells(this.cellsNow);
    const [sw, sh] = this.heldFields
      ? [Math.min(SMOKE_CELLS, this.cellsNow * 2), Math.min(SMOKE_CELLS, this.cellsNow * 2)]
      : cells(Math.min(SMOKE_CELLS, Math.min(width, height)));
    const before = { velocity: this.velocity, dye: this.dye };
    const velocity = this.double(mw, mh);
    const dye = this.double(sw, sh);
    if (before.velocity && before.dye) {
      this.run('scale', velocity.read, { uTexture: before.velocity.read, uValue: 1 });
      this.run('scale', dye.read, { uTexture: before.dye.read, uValue: 1 });
    } else {
      this.fresh = true;
    }
    this.drop([before.velocity?.read, before.velocity?.write, before.dye?.read, before.dye?.write]);
    this.drop([this.pressure?.read, this.pressure?.write, this.divergence, this.curlField, this.mask, this.glow]);
    this.drop([this.picture, this.picture2, this.densityMap]);
    // held in a blob, its grains kept as they are (where they lie is a share of the square round the blob, whatever the
    // box's size): a box resized, the smoke goes on instead of starting again at the blob's foot
    if (!this.heldFields || !this.particles) {
      this.drop([this.particles?.read, this.particles?.write]);
      this.particles = this.heldFields ? { read: this.grainField(), write: this.grainField() } : null;
      this.filled = false;
      this.nextGrain = 0;
      this.liveGrains = 0;
    }
    this.picture = this.target(width, height, true);
    this.picture2 = this.target(width, height, true, true);
    this.densityMap = this.target(width, height, true);
    this.velocity = velocity;
    this.dye = dye;
    this.pressure = this.double(mw, mh);
    this.divergence = this.target(mw, mh);
    this.curlField = this.target(mw, mh);
    this.mask = this.target(mw, mh);
    this.glow = this.target(mw, mh);
  }

  /** One pass drawn into `into` (the screen when null), its uniforms and textures given by name; `uTexel` is the cell
   *  of `into`. The blobs and the box go to every pass. */
  private run(name: PassName, into: Target | null, values: Record<string, Value>): void {
    const gl = this.gl!;
    const pass = this.passes![name];
    gl.useProgram(pass.program);
    const texelAt = pass.uniforms.get('uTexel');
    if (texelAt && into) gl.uniform2f(texelAt, 1 / into.width, 1 / into.height);
    const all: Record<string, Value> = {
      uBox: [this.size.width / this.size.dpr, this.size.height / this.size.dpr],
      uBlobs: { vec4s: this.blobPlaces },
      uTurn: { vec4s: this.blobTurns },
      uFromA: { vec4s: this.fromA },
      uFromB: { vec4s: this.fromB },
      uToA: { vec4s: this.toA },
      uToB: { vec4s: this.toB },
      uInside: this.held(),
      uDomain: this.domain,
      ...values,
    };
    let unit = 0;
    for (const [key, value] of Object.entries(all)) {
      // an array's uniform is named after its first item
      const location = pass.uniforms.get(key) ?? pass.uniforms.get(`${key}[0]`);
      if (!location) continue;
      if (typeof value === 'number') gl.uniform1f(location, value);
      else if ('vec2s' in value) gl.uniform2fv(location, value.vec2s);
      else if ('floats' in value) gl.uniform1fv(location, value.floats);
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
  private flip(field: Double, name: PassName, values: Record<string, Value>): void {
    this.run(name, field.write, values);
    [field.read, field.write] = [field.write, field.read];
  }

  /** Rising while it is seen, its tab shown and motion allowed; otherwise one picture now (`force`: even then). */
  private loop(force = false): void {
    const view = this.document.defaultView;
    if (!view || !this.gl) return;
    const shown = this.visible && this.document.visibilityState !== 'hidden';
    const moving = this.animate() && !this.reducedMotion;
    if (shown && (moving || this.fresh || force)) {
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
    this.frameAt(dt);
    this.loop();
  }

  /** One frame: the box measured, the blobs read, the smoke moved on (warmed up first when new), drawn. */
  private frameAt(dt: number): void {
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
    const resized = width !== this.size.width || height !== this.size.height;
    this.size = { width, height, dpr };
    if (!this.velocity || resized || Math.round(this.cells()) !== this.cellsNow || (this.inside() >= 0) !== this.heldFields) this.allocate(width, height);
    const look = this.look();
    // the colours resolved once per look, not at every frame
    const key = [look.base, look.ink, look.ink2, ...look.lights].join('|');
    if (this.colours?.key !== key) {
      const ink = resolveColour(this.document, this.host, look.ink) ?? ([0.48, 0.24, 0.94] as const);
      this.colours = {
        key,
        base: resolveColour(this.document, this.host, look.base) ?? [0.12, 0.12, 0.13],
        ink,
        ink2: look.ink2 ? (resolveColour(this.document, this.host, look.ink2) ?? ink) : ink,
        lights: look.lights.map((light) => (light ? resolveColour(this.document, this.host, light) : null)),
      };
    }
    const blobs = this.blobs();
    const drawn = blobs?.blobsDrawn() ?? [];
    // its blobs not drawn yet: wait for them, so the smoke never starts inside one
    if (blobs && !drawn.length) return;
    this.readBlobs(drawn, dt);
    this.domain = this.domainNow();
    const moving = this.animate() && !this.reducedMotion;
    if (this.fresh) {
      this.fresh = false;
      this.clear();
      this.time = 0;
      for (let i = 0; i < WARM_UP * 60; i++) this.step(1 / 60);
    } else if (moving) {
      this.step(dt * this.speed());
    }
    const { base, ink, ink2 } = this.colours;
    // the smoke at the motion's cells: the haze's blur
    this.run('scale', this.glow, { uTexture: this.dye!.read, uValue: 1 });
    this.run('display', this.picture, {
      uDye: this.dye!.read,
      uGlow: this.glow!,
      uGlowTexel: [1 / this.glow!.width, 1 / this.glow!.height],
      uHaze: this.haze(),
      uBase: base,
      uInk: ink,
      uInk2: ink2,
      uCut: look.cut,
      uLights: { vec4s: this.blobLights },
      uDensity: Math.max(0, this.density()),
      uOpacity: Math.min(1, Math.max(0, this.opacity())),
      uBezel: Math.max(1, this.glass()?.bezel ?? 1),
      uLift: this.bending().largest,
      uProfile: { floats: this.bending().shifts },
      uSaturation: this.glass()?.saturation ?? 1,
      uIris: this.iridescent() ? 0.85 : 0,
      uTime: this.time,
    });
    // the frame: the smoke and the scene's picture; its light and contrast; its grain made from them
    const scene = this.readScene();
    const withScene = scene ? 1 : 0;
    const smokeOnly = this.grainScene() && scene ? 0 : 1;
    this.run('compose', this.picture2, { uPicture: this.picture!, uScene: scene ?? this.picture!, uWithScene: withScene, uOver: this.over() ? 1 : 0, uBase: base });
    gl.bindTexture(gl.TEXTURE_2D, this.picture2!.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.run('density', this.densityMap, {
      uFrame: this.picture2!,
      uBase: base,
      uLod: 4,
      uContrast: this.contrast(),
      uSmokeOnly: smokeOnly,
      uOpacity: Math.min(1, Math.max(0.05, this.opacity())),
      uFringe: this.cohesion() > 0 ? 0.8 : 0,
    });
    this.run('dither', null, {
      uDensity: this.densityMap!,
      uFrame: this.picture2!,
      uPicture: this.picture!,
      uScene: scene ?? this.picture!,
      uWithScene: withScene,
      uSmokeOnly: smokeOnly,
      uBase: base,
      uKeep: Math.max(0, this.keep()),
    });
  }

  /** Where the fields lie: held in a blob, the square round it (a little larger than it), else the whole box. */
  private domainNow(): [number, number, number, number] {
    const i = this.held();
    if (i < 0 || !this.heldFields) return [0, 0, 1, 1];
    const half = this.blobPlaces[i * 4 + 2]! * 1.15;
    const w = (2 * half) / Math.max(1, this.host.clientWidth);
    const h = (2 * half) / Math.max(1, this.host.clientHeight);
    return [this.blobPlaces[i * 4]! - w / 2, this.blobPlaces[i * 4 + 1]! - h / 2, w, h];
  }

  /** The blob the smoke is held in, as the passes take it: its index, or -1 (none, or not drawn). */
  private held(): number {
    const i = Math.round(this.inside());
    return i >= 0 && i < MAX_BLOBS && this.blobPlaces[i * 4 + 3]! > 0 ? i : -1;
  }

  /** The blob holding the smoke: its middle and half its size, 0..1 of the box; none, zeros. */
  private hold(): number[] {
    const i = this.held();
    if (i < 0) return [0, 0, 0, 0];
    const radius = this.blobPlaces[i * 4 + 2]!;
    return [this.blobPlaces[i * 4]!, this.blobPlaces[i * 4 + 1]!, radius / Math.max(1, this.host.clientWidth), radius / Math.max(1, this.host.clientHeight)];
  }

  /** The scene's picture now, as a texture (its canvas copied, y up), or none when there is no scene or no canvas. */
  private readScene(): Target | null {
    const gl = this.gl!;
    const canvas = this.scenePicture()?.querySelector('canvas');
    if (!canvas || !canvas.width || !canvas.height) return null;
    if (!this.sceneTexture) this.sceneTexture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    return { texture: this.sceneTexture, framebuffer: null as unknown as WebGLFramebuffer, width: canvas.width, height: canvas.height };
  }

  private clear(): void {
    const gl = this.gl!;
    for (const field of [this.velocity!, this.pressure!, this.dye!]) {
      for (const target of [field.read, field.write]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    }
    this.pushes = [];
    this.grains = [];
    this.filled = false;
    this.nextGrain = 0;
    this.liveGrains = 0;
    // no grains yet
    for (const target of this.particles ? [this.particles.read, this.particles.write] : []) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
      gl.clearColor(-9, -9, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  /** The grains' field: full floats (a grain moves less than a half float's step in a frame), read texel by texel. */
  private grainField(): Target {
    const gl = this.gl!;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PARTICLE_SIDE, PARTICLE_SIDE, 0, gl.RGBA, gl.FLOAT, null);
    const framebuffer = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(-9, -9, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, framebuffer, width: PARTICLE_SIDE, height: PARTICLE_SIDE };
  }

  /**
   * Held in a blob, the smoke moved on by \`dt\`: filled at first (grains at the blob's foot), grains added where the
   * pointer passes, all of them moved (swirled, risen, carried, bounced off the glass), drawn into the smoke's field.
   */
  private stepGrains(dt: number): void {
    const gl = this.gl!;
    const particles = this.particles!;
    const hold = this.hold();
    const look = this.look();
    const box = [this.host.clientWidth, this.host.clientHeight];
    if (!this.filled) {
      this.filled = true;
      const amount = look.sources.reduce((sum, source) => sum + source.amount, 0);
      const radius = hold[2]! * box[0]!;
      this.grains.push({ x: hold[0]!, y: hold[1]! - hold[3]! * 0.35, vx: 0, vy: 0, count: Math.round(PARTICLES * Math.min(0.9, amount * 1.6)), spread: radius * 0.55 });
    }
    for (const grain of this.grains.splice(0)) {
      // the room left: the grains are never replaced, so the smoke already there never goes
      const count = Math.min(grain.count, PARTICLES - this.liveGrains);
      if (count <= 0) continue;
      this.liveGrains += count;
      this.flip(particles, 'spawn', {
        uParticles: particles.read,
        uFrom: this.nextGrain,
        uCount: count,
        uTotal: PARTICLES,
        uAt: [grain.x, grain.y, grain.vx, grain.vy],
        uSpread: grain.spread,
        uSeed: Math.floor(this.time * 1000) + this.nextGrain,
      });
      this.nextGrain = (this.nextGrain + count) % PARTICLES;
    }
    this.hand.on = Math.max(0, this.hand.on - dt / 0.15);
    this.flip(particles, 'particles', {
      uParticles: particles.read,
      uDt: dt,
      uTime: this.time,
      uPointer: [this.hand.x, this.hand.y, this.hand.vx, this.hand.vy],
      uPointerOn: this.hand.on,
      uFlow: this.stir() * 60,
      uRise: look.rise,
      uDrag: 1.2,
      uBounce: 0.7,
      uMargin: 6,
      uWander: 20 * (this.cohesion() > 0 ? 0.5 : 1),
      uDye: this.dye!.read,
      uCohesion: this.cohesion(),
      uRest: 2.6,
      uFilaments: this.filaments(),
      uBand: this.band(),
      uSeed: this.grainSteps++,
    });
    // drawn: each grain a soft dot added into the smoke's field (its texels a little finer than the box's px)
    const dye = this.dye!.read;
    const texelsPerPx = dye.width / Math.max(1, this.domain[2] * box[0]!);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dye.framebuffer);
    gl.viewport(0, 0, dye.width, dye.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const points = this.points!;
    gl.useProgram(points.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, particles.read.texture);
    gl.uniform1i(points.uniforms.get('uParticles')!, 0);
    gl.uniform1f(points.uniforms.get('uSize')!, 11 * texelsPerPx);
    gl.uniform1f(points.uniforms.get('uWeight')!, 0.025);
    gl.disableVertexAttribArray(0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, PARTICLES);
    gl.disable(gl.BLEND);
    gl.enableVertexAttribArray(0);
  }

  /** The smoke moved on by `dt`: breathed in, blown, risen, curled, kept from the blobs, carried. */
  private step(dt: number): void {
    const look = this.look();
    const velocity = this.velocity!;
    const dye = this.dye!;
    const pressure = this.pressure!;
    this.time += dt;
    if (this.particles && this.held() >= 0) {
      this.stepGrains(dt);
      return;
    }
    const cell = Math.max((this.size.width * this.domain[2]) / velocity.read.width, (this.size.height * this.domain[3]) / velocity.read.height) / this.size.dpr;
    this.run('mask', this.mask, { uBlobVelocity: { vec2s: this.blobVelocities }, uCell: cell });

    // each source breathes unevenly, and sways
    this.sourcesNow.fill(0);
    look.sources.slice(0, MAX_SOURCES).forEach((source, i) => {
      const t = this.time;
      const puff = 0.55 + 0.25 * Math.sin(t * 1.7 + i * 2.3) + 0.2 * Math.sin(t * 4.1 + i * 5.1);
      const sway = 14 * Math.sin(t * 0.6 + i * 1.9) + 6 * Math.sin(t * 2.3 + i);
      this.sourcesNow.set([source.x, source.width, source.amount * Math.max(0, puff), sway], i * 4);
    });
    this.flip(velocity, 'emit', { uTarget: velocity.read, uSources: { vec4s: this.sourcesNow }, uMotion: 1, uDt: dt });
    this.flip(dye, 'emit', { uTarget: dye.read, uSources: { vec4s: this.sourcesNow }, uMotion: 0, uDt: dt });
    for (const push of this.pushes.splice(0)) {
      this.flip(velocity, 'splat', { uTarget: velocity.read, uPoint: [push.x, push.y], uValue: [push.dx, push.dy, 0, 0], uRadius: 0.003 });
    }
    this.flip(velocity, 'rise', { uVelocity: velocity.read, uDye: dye.read, uRise: look.rise, uDt: dt });
    this.run('curl', this.curlField, { uVelocity: velocity.read });
    this.flip(velocity, 'vorticity', { uVelocity: velocity.read, uCurl: this.curlField!, uCurlStrength: look.curl, uDt: dt });
    this.run('divergence', this.divergence, { uVelocity: velocity.read, uMask: this.mask! });
    this.flip(pressure, 'scale', { uTexture: pressure.read, uValue: 0.8 });
    for (let i = 0; i < 24; i++) this.flip(pressure, 'pressure', { uPressure: pressure.read, uDivergence: this.divergence!, uMask: this.mask! });
    this.flip(velocity, 'gradient', { uPressure: pressure.read, uVelocity: velocity.read, uMask: this.mask! });
    const simTexel = [1 / velocity.read.width, 1 / velocity.read.height] as const;
    this.flip(velocity, 'advect', { uVelocity: velocity.read, uSource: velocity.read, uMask: this.mask!, uSimTexel: simTexel, uDt: dt, uFade: 0.2, uDrain: 0 });
    this.flip(dye, 'advect', { uVelocity: velocity.read, uSource: dye.read, uMask: this.mask!, uSimTexel: simTexel, uDt: dt, uFade: look.fade, uDrain: 0.03 });
  }

  /** The blobs as their scene drew them last: where (0..1 from the bottom), how large (px), turned, of which shapes,
   *  how fast they move (in the motion's cells a second), and the light of each. */
  private readBlobs(drawn: readonly BlobState[], dt: number): void {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    const cells = this.velocity ? [this.velocity.read.width, this.velocity.read.height] : [0, 0];
    for (const field of [this.blobPlaces, this.blobTurns, this.blobVelocities, this.blobLights]) field.fill(0);
    const blobs = drawn.slice(0, MAX_BLOBS);
    const now = blobs.map((blob) => ({ x: blob.x / width, y: 1 - blob.y / height }));
    blobs.forEach((blob, i) => {
      const at = now[i]!;
      this.blobPlaces.set([at.x, at.y, blob.radius, this.under()[i] ? 2 : 1], i * 4);
      this.blobTurns.set([blob.rotation, blob.mix, 0, 0], i * 4);
      this.fromA.set(shapeA(blob.from), i * 4);
      this.fromB.set(shapeB(blob.from), i * 4);
      this.toA.set(shapeA(blob.to), i * 4);
      this.toB.set(shapeB(blob.to), i * 4);
      const before = this.blobsBefore[i];
      // the blob that holds the smoke: its fields move with it, so to them it is still
      if (before && dt > 0 && i !== Math.round(this.inside())) {
        // a jump (another scene, a resize) is not a motion
        const vx = ((at.x - before.x) * cells[0]!) / dt;
        const vy = ((at.y - before.y) * cells[1]!) / dt;
        if (Math.hypot(vx, vy) < 300) this.blobVelocities.set([vx, vy], i * 2);
      }
      const light = this.colours?.lights[i];
      if (light) this.blobLights.set([light[0], light[1], light[2], 0.3], i * 4);
    });
    this.blobsBefore = now;
  }
}
