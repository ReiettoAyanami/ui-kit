import { DEFAULT_BLOBS, MAX_BLOBS, blobEdge, blobHome, blobsAt, blobsBump, specSettings } from './blob-field';
import { BLOB_SHAPES } from './shapes';

describe('the blobs’ edge, for the flock', () => {
  const circle = { rotation: 0, from: BLOB_SHAPES.circle, to: BLOB_SHAPES.circle, mix: 0 };

  it('is the distance from a round blob’s edge, below 0 inside', () => {
    const edge = blobEdge([{ ...circle, x: 0, y: 0, radius: 100 }], 1);
    expect(edge(150, 0)).toBeCloseTo(50, 0);
    expect(edge(0, 50)).toBeCloseTo(-50, 0);
  });

  it('follows the shape: a clover’s dip is outside where its lobe is inside', () => {
    const edge = blobEdge([{ ...circle, from: BLOB_SHAPES.clover4, to: BLOB_SHAPES.clover4, x: 0, y: 0, radius: 100 }], 1);
    // a lobe at angle 0, a dip at 45°: at 90 px out, inside the lobe, outside the dip
    expect(edge(90, 0)).toBeLessThan(0);
    expect(edge(90 * Math.SQRT1_2, 90 * Math.SQRT1_2)).toBeGreaterThan(0);
  });

  it('takes in the gap where two blobs melt into one', () => {
    const blobs = [
      { ...circle, x: 0, y: 0, radius: 100 },
      { ...circle, x: 210, y: 0, radius: 100 },
    ];
    // the point between them, 5 px from each: outside both alone, inside once they melt
    expect(blobEdge(blobs, 1)(105, 0)).toBeGreaterThan(0);
    expect(blobEdge(blobs, 30)(105, 0)).toBeLessThan(0);
  });
});

describe('blobs of their own sizes', () => {
  it('takes each blob’s size from the list, round again, and moves no blob for it', () => {
    const plain = blobsAt({ ...DEFAULT_BLOBS, count: 4 }, 3, 1000, 800);
    const sized = blobsAt({ ...DEFAULT_BLOBS, count: 4, sizes: [0.2, 0.05] }, 3, 1000, 800);
    // the same places
    expect(sized.map((blob) => [blob.x, blob.y])).toEqual(plain.map((blob) => [blob.x, blob.y]));
    // a large one, a small one, a large one, a small one (each breathing a little: within 5%)
    expect(sized[0]!.radius / (0.2 * 800)).toBeCloseTo(1, 1);
    expect(sized[1]!.radius / (0.05 * 800)).toBeCloseTo(1, 1);
    expect(sized[2]!.radius).toBeGreaterThan(sized[3]!.radius * 3);
  });
});

describe('where the blobs are', () => {
  it('the same moment is always the same picture; another moment, another', () => {
    const now = blobsAt(DEFAULT_BLOBS, 12.5, 1280, 720);
    expect(blobsAt(DEFAULT_BLOBS, 12.5, 1280, 720)).toEqual(now);
    expect(blobsAt(DEFAULT_BLOBS, 20, 1280, 720)).not.toEqual(now);
    expect(blobsAt({ ...DEFAULT_BLOBS, seed: 2 }, 12.5, 1280, 720)).not.toEqual(now);
  });

  it('as many as asked, never more than the shader holds, sized by the smaller side', () => {
    expect(blobsAt({ ...DEFAULT_BLOBS, count: 3 }, 0, 800, 600)).toHaveLength(3);
    expect(blobsAt({ ...DEFAULT_BLOBS, count: 99 }, 0, 800, 600)).toHaveLength(MAX_BLOBS);
    for (const blob of blobsAt({ ...DEFAULT_BLOBS, size: 0.2, sizeVariety: 0 }, 3, 1000, 500)) {
      // a fifth of 500, breathing by 5%
      expect(blob.radius).toBeGreaterThan(94);
      expect(blob.radius).toBeLessThan(106);
    }
  });

  it('a blob that hovers floats a little round its place, no farther; it moves, unlike a fixed one (2026-11-26)', () => {
    // lenzi, 2026-11-26: "I blob devono stare dietro, ma almeno hoverare non completamente statici"
    const specs = [
      { material: 'lamp' as const, size: 0.1, x: 0.3, y: 0.4, hover: 0.03 },
      { material: 'glass' as const, size: 0.1, x: 0.7, y: 0.6, fixed: true },
    ];
    const settings = { ...DEFAULT_BLOBS, ...specSettings(specs) };
    const places = [0, 7, 30, 300].map((time) => blobsAt(settings, time, 1000, 800));
    for (const [hovering, still] of places) {
      expect(Math.abs(hovering!.x - 300)).toBeLessThanOrEqual(30.5);
      expect(Math.abs(hovering!.y - 320)).toBeLessThanOrEqual(24.5);
      expect([still!.x, still!.y]).toEqual([700, 480]);
    }
    expect(new Set(places.map(([hovering]) => Math.round(hovering!.x))).size).toBeGreaterThan(1);
  });

  it('they stay around the space as they drift', () => {
    for (const time of [0, 30, 300, 3000]) {
      for (const blob of blobsAt(DEFAULT_BLOBS, time, 1000, 800)) {
        expect(blob.x).toBeGreaterThan(-300);
        expect(blob.x).toBeLessThan(1300);
        expect(blob.y).toBeGreaterThan(-300);
        expect(blob.y).toBeLessThan(1100);
      }
    }
  });

  it('with no morphing a blob keeps its shape; with it, the shapes change over time', () => {
    const still = { ...DEFAULT_BLOBS, morph: 0 };
    const shapesOf = (settings: typeof still, time: number) => blobsAt(settings, time, 800, 600).map((blob) => [blob.from, blob.to, blob.mix]);
    expect(shapesOf(still, 0)).toEqual(shapesOf(still, 500));
    for (const blob of blobsAt(still, 40, 800, 600)) expect(blob.mix).toBe(0);
    expect(shapesOf(DEFAULT_BLOBS, 0)).not.toEqual(shapesOf(DEFAULT_BLOBS, 500));
    const one = blobsAt({ ...DEFAULT_BLOBS, shapes: ['sunny'] }, 77, 800, 600);
    for (const blob of one) expect(blob.from).toBe(BLOB_SHAPES.sunny);
  });

  it('the pointer draws them when asked', () => {
    const pointer = { x: 900, y: 100 };
    const free = blobsAt(DEFAULT_BLOBS, 5, 1000, 800, pointer);
    const drawn = blobsAt({ ...DEFAULT_BLOBS, pull: 1 }, 5, 1000, 800, pointer);
    free.forEach((blob, i) => {
      expect(Math.hypot(drawn[i]!.x - 900, drawn[i]!.y - 100)).toBeLessThan(Math.hypot(blob.x - 900, blob.y - 100));
    });
  });
});

describe('a blob put somewhere, of a shape of its own (a scene)', () => {
  const still = { ...DEFAULT_BLOBS, count: 3, travel: 0, morph: 1 };

  it('sits on its own place; the others keep theirs, and their shapes', () => {
    const plain = blobsAt(still, 7, 1000, 800);
    const put = blobsAt({ ...still, homes: [null, { x: 0.25, y: 0.75 }] }, 7, 1000, 800);
    expect([put[1]!.x, put[1]!.y]).toEqual([250, 600]);
    for (const i of [0, 2]) expect(put[i]).toEqual(plain[i]);
    expect(blobHome(0, still.seed)).toEqual({ x: plain[0]!.x / 1000, y: plain[0]!.y / 800 });
  });

  it('keeps its own shape, never changing; the others change as before', () => {
    const plain = blobsAt(still, 7, 1000, 800);
    const kept = blobsAt({ ...still, ownShapes: ['burst', null] }, 7, 1000, 800);
    expect([kept[0]!.from, kept[0]!.to, kept[0]!.mix]).toEqual([BLOB_SHAPES.burst, BLOB_SHAPES.burst, 0]);
    expect(kept[1]).toEqual(plain[1]);
    expect(kept[2]).toEqual(plain[2]);
  });

  it('changes among its own shapes only (2026-12-05: "tra triangle e una forma di cookie"); the others as before', () => {
    const plain = blobsAt(still, 7, 1000, 800);
    const own = { ...still, ownShapeLists: [['triangle', 'cookie9'] as const, null] };
    const seen = new Set<unknown>();
    for (let time = 0; time < 120; time += 1.5) {
      const blob = blobsAt(own, time, 1000, 800)[0]!;
      seen.add(blob.from);
      seen.add(blob.to);
    }
    expect(seen).toEqual(new Set([BLOB_SHAPES.triangle, BLOB_SHAPES.cookie9]));
    const at7 = blobsAt(own, 7, 1000, 800);
    expect(at7[1]).toEqual(plain[1]);
    expect(at7[2]).toEqual(plain[2]);
    expect([at7[0]!.x, at7[0]!.y, at7[0]!.rotation]).toEqual([plain[0]!.x, plain[0]!.y, plain[0]!.rotation]);
  });

  it('turns as fast as its own spin says, and not at all with 0 (2026-12-05: "fallo rotare lentamente")', () => {
    const turning = (spin: number) => {
      const settings = { ...still, spins: [spin] };
      return blobsAt(settings, 60, 1000, 800)[0]!.rotation - blobsAt(settings, 0, 1000, 800)[0]!.rotation;
    };
    expect(turning(0)).toBe(0);
    expect(Math.abs(turning(0.5))).toBeCloseTo(Math.PI, 6);
    expect(blobsAt({ ...still, spins: [null, 2] }, 7, 1000, 800)[0]).toEqual(blobsAt(still, 7, 1000, 800)[0]);
  });
});
describe('blobs that bounce off each other', () => {
  it('one of them an obstacle, on one level, of two materials; one material melts, the flocks have their own rules', () => {
    const lamp = { material: 'lamp' as const, size: 0.1 };
    const solid = { material: 'solid' as const, size: 0.1 };
    const wall = { material: 'solid' as const, size: 0.1, obstacle: true };
    // nothing said: they pass, as before
    expect(blobsBump(lamp, solid, 0, 0)).toBe(false);
    // either one an obstacle
    expect(blobsBump(lamp, wall, 0, 0)).toBe(true);
    expect(blobsBump(wall, lamp, 0, 0)).toBe(true);
    // another level: it passes over or under
    expect(blobsBump(lamp, wall, 0, 1)).toBe(false);
    // its own material melts into it
    expect(blobsBump(solid, wall, 0, 0)).toBe(false);
    expect(blobsBump({ material: 'glass', size: 0.1, emitting: true }, { material: 'glass', size: 0.1, obstacle: true }, 1, 1)).toBe(false);
    expect(blobsBump(undefined, wall, 0, 0)).toBe(false);
  });
});
