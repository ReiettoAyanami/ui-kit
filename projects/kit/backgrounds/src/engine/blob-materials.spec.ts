import { describe, expect, it } from 'vitest';

import { glassBlurOf, partsOf, seenThroughFrost, shadowCasts, type MaterialObject } from './blob-materials';
import { GLASS_BLUR } from './glow-engine';
import { BLOB_SHAPES } from './shapes';

describe('shadowCasts', () => {
  it('shades a level with solid things on it, and every level under it', () => {
    expect(shadowCasts([true, false])).toEqual([1, 0, 0, 0]);
    expect(shadowCasts([false, true])).toEqual([1, 1, 0, 0]);
    expect(shadowCasts([false, false, true, false])).toEqual([1, 1, 1, 0]);
  });

  it('never shades a level above every solid thing: glass over a solid thing is not in its shadow', () => {
    // lamps and solid things on 0, glass on 1 (the levels of their materials)
    expect(shadowCasts([true, false])[1]).toBe(0);
  });

  it('shades nothing without solid things (and the blur of each glass is below)', () => {
    expect(shadowCasts([])).toEqual([0, 0, 0, 0]);
    expect(shadowCasts([false, false, false, false])).toEqual([0, 0, 0, 0]);
  });
});

describe('glassBlurOf (lenzi, 2026-11-21: "tre proprietà indipendenti per ogni vetro")', () => {
  it("is its own blur, within sharp and the page glass's", () => {
    expect(glassBlurOf({ blur: 6 }, true)).toBe(6);
    expect(glassBlurOf({ blur: 6 }, false)).toBe(6);
    expect(glassBlurOf({ blur: 99 }, false)).toBe(GLASS_BLUR);
    expect(glassBlurOf({ blur: -3 }, true)).toBe(0);
  });

  it("not said, is its glass's: frosted the page glass's, liquid sharp", () => {
    expect(glassBlurOf({}, false)).toBe(GLASS_BLUR);
    expect(glassBlurOf({}, true)).toBe(0);
    expect(GLASS_BLUR).toBe(24);
  });
});

describe('seenThroughFrost (lenzi, 2026-12-22: fewer blobs under a frost over the whole window)', () => {
  const one = (material: MaterialObject['material'], more: Partial<MaterialObject> = {}) => ({ material, ...more }) as MaterialObject;

  it('leaves out clear glass; what shines, what is solid and glass of a strong colour stay, in their order', () => {
    const lamp = one('lamp');
    const solid = one('solid');
    const shining = one('glass', { emit: true });
    const coloured = one('glass', { colour: [1, 0, 0] });
    expect(seenThroughFrost([lamp, one('glass'), solid, one('glass', { tintAmount: 0.12 }), shining, coloured])).toEqual([lamp, solid, shining, coloured]);
  });

  it('never leaves nothing: a scene of clear glass alone keeps it', () => {
    const glass = [one('glass'), one('glass')];
    expect(seenThroughFrost(glass)).toEqual(glass);
  });
});

describe('partsOf: where a pass draws', () => {
  const blob = (x: number, y: number, more: Partial<MaterialObject> = {}): MaterialObject => ({
    x, y, radius: 50, merge: 20, rotation: 0, from: BLOB_SHAPES.circle, to: BLOB_SHAPES.circle, mix: 0, material: 'glass', tint: [1, 1, 1], ...more,
  });

  it('nothing for no object, or for one off the screen', () => {
    expect(partsOf([], 1000, 800, 1)).toEqual([]);
    expect(partsOf([blob(-500, 400)], 1000, 800, 1)).toEqual([]);
  });

  it('round one object, wider than its edge, cut at the screen', () => {
    const [part] = partsOf([blob(40, 400)], 1000, 800, 1);
    expect(part!.left).toBe(0);
    expect(part!.right).toBeGreaterThan(90);
    expect(part!.right).toBeLessThan(150);
  });

  it('wider where others can push its edge out; two far apart are two parts, two close one', () => {
    const alone = partsOf([blob(500, 400)], 1000, 800, 1)[0]!;
    const two = partsOf([blob(500, 400), blob(520, 400)], 1000, 800, 1);
    expect(two.length).toBe(1);
    expect(two[0]!.left).toBeLessThan(alone.left);
    expect(partsOf([blob(150, 150), blob(800, 600)], 1000, 800, 1).length).toBe(2);
  });

  it('a flock is one part, holding them all', () => {
    const flock = Array.from({ length: 60 }, (_, i) => blob(100 + (i % 10) * 80, 100 + Math.floor(i / 10) * 100, { radius: 4, merge: 1 }));
    const parts = partsOf(flock, 1000, 800, 1);
    expect(parts.length).toBe(1);
    for (const one of flock) expect(parts[0]!.left <= one.x - 4 && parts[0]!.right >= one.x + 4 && parts[0]!.top <= one.y - 4 && parts[0]!.bottom >= one.y + 4).toBe(true);
  });
});
