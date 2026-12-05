import { bezelShift, largestShift, liquidGlassMaps } from './liquid-glass-maps';
import {
  ABBE_AT_FULL,
  DOME_TAPS,
  FINE_TAPS,
  FLAT_TAPS,
  GLASS_LINE,
  GLASS_LINE_VARIABLES,
  LIGHT_BASE,
  LIGHT_FLOOR,
  LIGHT_GAIN,
  SLICE_AREA,
  SQUIRCLE_CONCENTRIC,
  TAPER,
  bendLimit,
  colourBend,
  colourShares,
  concentric,
  cornerOf,
  domeBend,
  glassCuts,
  glassPlace,
  lightMatrix,
  lightOf,
  lineKey,
  lineOf,
  lineWidth,
  tapMatrix,
  inColourMatrix,
  rgbOf,
} from './liquid-surface';

const OPTICS = { bezel: 14, thickness: 28, ior: 1.5, surface: 'squircle' as const };

describe('the line on the edge, from the kit\'s variables (lenzi, 2026-12-01: "fammi una pagina che facciamo il fine tuning di questi highlight")', () => {
  const styleOf = (values: Record<string, string>) => ({ getPropertyValue: (name: string) => values[name] ?? '' });

  it('without its variables it is the line of 2026-11-27: kube.io\'s, wider at density 1, TAPER, a square, LIGHT_GAIN', () => {
    expect(lineOf(null)).toEqual({ width: 1, widthLow: 1.6, core: TAPER, softness: 2, strength: 1, gain: LIGHT_GAIN });
    expect(lineOf(styleOf({}))).toEqual(GLASS_LINE);
    // as LINE_DENSITY made it: 1.6 px of the page at density 1, 1 from density 2
    expect(lineWidth(GLASS_LINE, 1)).toBeCloseTo(1.6, 6);
    expect(lineWidth(GLASS_LINE, 2)).toBeCloseTo(1, 6);
    expect(lineWidth(GLASS_LINE, 3)).toBeCloseTo(1, 6);
  });

  it('reads its variables as the kit writes them (px, numbers, percent), and keeps its own for what is not a number', () => {
    const line = lineOf(
      styleOf({
        [GLASS_LINE_VARIABLES.width]: ' 0.6px',
        [GLASS_LINE_VARIABLES.widthLow]: '0.9px',
        [GLASS_LINE_VARIABLES.core]: '1.2',
        [GLASS_LINE_VARIABLES.softness]: '3',
        [GLASS_LINE_VARIABLES.strength]: '150%',
        [GLASS_LINE_VARIABLES.gain]: 'bright',
      }),
    );
    expect(line).toEqual({ width: 0.6, widthLow: 0.9, core: 1.2, softness: 3, strength: 1.5, gain: LIGHT_GAIN });
    expect(lineKey(line)).not.toBe(lineKey(GLASS_LINE));
  });

  it('between densities 1 and 2 its width goes from the one to the other, never thinner than a quarter of a px', () => {
    const line = { ...GLASS_LINE, width: 0.6, widthLow: 1 };
    expect(lineWidth(line, 1.5)).toBeCloseTo(0.8, 6);
    expect(lineWidth({ ...GLASS_LINE, width: 0, widthLow: 0 }, 1)).toBe(0.25);
  });

  it('a finer line lies nearer the edge: its light ends sooner going in', () => {
    // the line's light along a row into the glass from its left edge, mid-height (the map's blue)
    const blue = (line: number) => {
      const maps = liquidGlassMaps({ width: 80, height: 60, radius: 12, ...OPTICS, line });
      return Array.from({ length: 6 }, (_, x) => maps.displacement[(30 * 80 + x) * 4 + 2]!);
    };
    const kube = blue(1);
    const fine = blue(0.5);
    // kube.io's: still lit in the second px; the finer one: dark there already, and bright in the first, on the edge
    expect(kube[1]).toBeGreaterThan(200);
    // (a whole px of sixteen points: the finer line only grazes the second)
    expect(fine[1]).toBeLessThan(40);
    expect(fine[0]).toBeGreaterThan(200);
    expect(kube[3]).toBe(0);
  });
});

describe('glassCuts (a large glass in nine pieces, 2026-11-25)', () => {
  it('a tiny glass is one picture, any other nine pieces that cover all of it (2026-11-26: small glass too)', () => {
    expect(glassCuts(60, 40, 24, 14)).toBeNull();
    expect(SLICE_AREA).toBeGreaterThan(60 * 40);
    expect(glassCuts(258, 144, 11, 24)).not.toBeNull();
    const cuts = glassCuts(900, 2400, 24, 14)!;
    expect(cuts.pieces.length).toBe(9);
    // every px of the glass lies under a piece
    const covered = (x: number, y: number) => cuts.pieces.some(([, , , , px, py, w, h]) => x >= px && x < px + w && y >= py && y < py + h);
    for (const [x, y] of [[0, 0], [899, 0], [0, 2399], [899, 2399], [450, 0], [450, 2399], [0, 1200], [899, 1200], [450, 1200], [26, 26], [27, 27], [873, 2373]] as const) {
      expect(covered(x, y)).toBe(true);
    }
  });

  it('the pieces make the same maps as one picture of the whole glass, px by px, with no seam', () => {
    const width = 420;
    const height = 380;
    const radius = 24;
    const cuts = glassCuts(width, height, radius, OPTICS.bezel)!;
    expect(cuts).not.toBeNull();
    const whole = liquidGlassMaps({ width, height, radius, ...OPTICS });
    const small = liquidGlassMaps({ width: cuts.side, height: cuts.side, radius, ...OPTICS });
    expect(small.scale).toBeCloseTo(whole.scale, 6);
    let worst = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // the last piece over this px is what the filter shows (the corners over the sides over the middle)
        const piece = [...cuts.pieces].reverse().find(([, , , , px, py, w, h]) => x >= px && x < px + w && y >= py && y < py + h)!;
        const [fx, fy, fw, fh, px, py, w, h] = piece;
        const sx = fx + Math.floor(((x - px) * fw) / w);
        const sy = fy + Math.floor(((y - py) * fh) / h);
        const from = (sy * cuts.side + sx) * 4;
        const to = (y * width + x) * 4;
        // the one map: the bending and, in its blue, the line on the edge
        for (let k = 0; k < 4; k++) worst = Math.max(worst, Math.abs(small.displacement[from + k]! - whole.displacement[to + k]!));
      }
    }
    expect(worst).toBeLessThanOrEqual(1);
  });
});

describe('the light under the glass (lenzi, 2026-11-26: "la direzione della luce deve cambiare rispetto a quello che sta sotto")', () => {
  // the filter's colour matrix on one colour (0 to 1): its colour and how much light it is
  const lit = (r: number, g: number, b: number) => {
    const m = lightMatrix().split(' ').map(Number);
    const row = (k: number) => Math.min(1, Math.max(0, m[k * 5]! * r + m[k * 5 + 1]! * g + m[k * 5 + 2]! * b + m[k * 5 + 4]!));
    return { r: row(0), g: row(1), b: row(2), a: row(3) };
  };

  it("the page's dark colour lights nothing (highlights or a border, never a line all round); a bright thing is all of it", () => {
    expect(lit(LIGHT_FLOOR, LIGHT_FLOOR, LIGHT_FLOOR).a).toBeCloseTo(LIGHT_BASE, 5);
    expect(lit(0.12, 0.12, 0.13).a).toBeLessThan(0.15);
    expect(lit(0, 0, 0).a).toBe(0);
    expect(lit(0.85, 0.7, 0.95).a).toBe(1);
    // brighter, more light
    expect(lit(0.4, 0.4, 0.4).a).toBeGreaterThan(lit(0.3, 0.3, 0.3).a);
  });

  it("a panel's light is what is under it; a control's, what under it is brighter than round it (2026-11-27)", () => {
    // a panel's: one matrix, as before
    expect(lightOf('around', 0, 0)).toBe(`<feColorMatrix in="around" type="matrix" values="${lightMatrix()}" result="light"/>`);
    // a control's: the surroundings gathered wider, taken away
    const control = lightOf('around', 12, 0);
    expect(control).toContain('stdDeviation="12" result="far"');
    expect(control).toContain('in="near-light" in2="far-light" operator="arithmetic" k2="1" k3="-1"');
    expect(control).toContain('result="light"');
  });

  it('its colour is what is under it, paler', () => {
    const violet = lit(0.8, 0.2, 1);
    expect(violet.b).toBeGreaterThan(violet.g);
    expect(violet.g).toBeGreaterThanOrEqual(0.5);
  });
});

describe('a dome takes each pixel at two points (lenzi, 2026-11-27: "è normale che il vetro sotto sta pixelato?")', () => {
  it('two bendings, each from the map moved by its tap, averaged into the bent picture', () => {
    const markup = domeBend('4.75', 1);
    expect(markup.match(/<feDisplacementMap /g)?.length).toBe(2);
    expect(markup.match(/class="lenzi-liquid-glass-bend"/g)?.length).toBe(2);
    expect(markup).toContain('<feComposite in="bent-0" in2="bent-1" operator="arithmetic" k2="0.5" k3="0.5" result="bent"/>');
    expect(markup).not.toContain('feGaussianBlur');
    // a tap moves the map its px over the bending (feDisplacementMap: scale × (the channel − ½))
    const values = tapMatrix(0.25, -0.25, 4.75).split(' ').map(Number);
    expect(values[4] * 4.75).toBeCloseTo(0.25, 3);
    expect(values[9] * 4.75).toBeCloseTo(-0.25, 3);
  });

  it('round the point half a px past it (Chromium takes the px whose corner is at or before a point), within half a px, apart across and down', () => {
    const mean = DOME_TAPS.reduce((sum, [x, y]) => [sum[0] + x / DOME_TAPS.length, sum[1] + y / DOME_TAPS.length], [0, 0]);
    expect(mean[0]).toBeCloseTo(0.5, 6);
    expect(mean[1]).toBeCloseTo(0.5, 6);
    expect(FLAT_TAPS).toEqual([[0.5, 0.5]]);
    for (const [x, y] of DOME_TAPS) expect(Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5))).toBeLessThan(0.5);
    expect(new Set(DOME_TAPS.map(([x]) => x)).size).toBe(DOME_TAPS.length);
    expect(new Set(DOME_TAPS.map(([, y]) => y)).size).toBe(DOME_TAPS.length);
  });

  it('in px of the screen: half as far apart at density 2; no bending, the map as it is', () => {
    const at = (markup: string) => [...markup.matchAll(/data-x="([^"]+)"/g)].map((m) => Number(m[1]));
    expect(at(domeBend('4', 2))).toEqual(at(domeBend('4', 1)).map((x) => x / 2));
    expect(tapMatrix(0.25, 0.25, 0)).toBe('1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0');
  });
});

describe('a dome seen whole takes each pixel at sixteen points (lenzi, 2026-12-01: "Prediligi solo la qualità adesso")', () => {
  it('spread evenly over a whole pixel past the point (its middle half a px down and right), four across and four down', () => {
    expect(FINE_TAPS.length).toBe(16);
    const xs = [...new Set(FINE_TAPS.map(([x]) => x))].sort((a, b) => a - b);
    const ys = [...new Set(FINE_TAPS.map(([, y]) => y))].sort((a, b) => a - b);
    expect(xs).toEqual([0.125, 0.375, 0.625, 0.875]);
    expect(ys).toEqual(xs);
    // each a quarter of the pixel: between two pixels, a mix of them by how near each is, in sixteenths
    expect(xs[1]! - xs[0]!).toBeCloseTo(0.25, 6);
    expect(xs[3]! - xs[0]! + 0.25).toBeCloseTo(1, 6);
  });

  it('sixteen bendings, averaged two by two into the bent picture, each the same share', () => {
    const markup = domeBend('6', 1, FINE_TAPS);
    expect(markup.match(/<feDisplacementMap /g)?.length).toBe(16);
    expect(markup.match(/class="lenzi-liquid-glass-tap"/g)?.length).toBe(16);
    expect(markup.match(/<feComposite /g)?.length).toBe(15);
    expect(markup.match(/k2="0.5" k3="0.5"/g)?.length).toBe(15);
    expect(markup.match(/result="bent"/g)?.length).toBe(1);
    // every bending is taken once into the means
    for (let k = 0; k < 16; k++) expect(markup.match(new RegExp(`in2?="bent-${k}"`, 'g'))?.length).toBe(1);
    // the two of rest, as they were
    expect(domeBend('6', 1)).toBe(domeBend('6', 1, DOME_TAPS));
    // one point: its bending is the bent picture itself, from the map moved half a px
    const one = domeBend('6', 1, FLAT_TAPS);
    expect(one.match(/<feDisplacementMap /g)?.length).toBe(1);
    expect(one).toContain('result="bent"');
    expect(one).not.toContain('feComposite');
  });
});

describe('chromatic aberration as glass disperses light (lenzi, 2026-12-01: "l\'aberrazione non funziona così. è da rifare l\'aberrazione")', () => {
  // the side bar's glass (BAR_GLASS): its bezel moves what is under it 65 px at most
  const BAR = { bezel: 24, thickness: 72, ior: 1.5, surface: 'squircle' as const };

  it('none where it does not disperse, nor in glass that does not bend', () => {
    expect(colourShares(BAR, 0)).toBeNull();
    expect(colourShares({ ...BAR, ior: 1 }, 1)).toBeNull();
    expect(colourShares({ ...BAR, thickness: 0 }, 1)).toBeNull();
  });

  it('blue bends more than the glass\'s own and red less, a little: never red more (the fringes of 2026-11-26: red 1.5 times, blue half)', () => {
    const half = colourShares(BAR, 0.5)!;
    expect(half.blue).toBeGreaterThan(1);
    expect(half.red).toBeLessThan(1);
    // Abbe number 20 in 1.5 glass: the indices 0.025 apart, about 1.5% each way (≈ 1 / (2 n V))
    expect(half.blue - 1).toBeCloseTo(1 / (2 * 1.5 * 20), 2);
    expect(1 - half.red).toBeCloseTo(1 / (2 * 1.5 * 20), 2);
    // twice as dispersive, twice as far apart
    const full = colourShares(BAR, 1)!;
    expect(full.blue - full.red).toBeGreaterThan(1.9 * (half.blue - half.red));
    expect(ABBE_AT_FULL).toBe(10);
  });

  it('the one map at each colour\'s scale is its own refraction, all across the bezel, within less than a step of the map', () => {
    const full = colourShares(BAR, 1)!;
    const spread = (BAR.ior - 1) / ABBE_AT_FULL;
    const step = largestShift(BAR) / 127;
    for (let d = 0.25; d < BAR.bezel; d += 0.25) {
      const green = bezelShift(BAR, d);
      expect(Math.abs(bezelShift({ ...BAR, ior: BAR.ior - spread / 2 }, d) - full.red * green)).toBeLessThan(step / 4);
      expect(Math.abs(bezelShift({ ...BAR, ior: BAR.ior + spread / 2 }, d) - full.blue * green)).toBeLessThan(step / 4);
    }
  });

  it('the largest shift is the maps\' scale', () => {
    const maps = liquidGlassMaps({ width: 120, height: 120, radius: 30, ...BAR });
    expect(Math.abs(largestShift(BAR) - maps.scale) / maps.scale).toBeLessThan(0.02);
  });

  it('a colour is bent at the glass\'s own taps, by its share of the bending, averaged as the glass is', () => {
    const one = colourBend('40', 1, FLAT_TAPS, 'blue', 1.03);
    expect(one.match(/<feDisplacementMap /g)?.length).toBe(1);
    expect(one).toContain('in2="map-blue-0"');
    expect(one).toContain('scale="41.20"');
    expect(one).toContain('data-k="1.03000"');
    expect(one).toContain('class="lenzi-liquid-glass-bend"');
    expect(one).toContain('result="bent-blue"');
    expect(one).not.toContain('feComposite');
    const sixteen = colourBend('40', 1, FINE_TAPS, 'red', 0.97);
    expect(sixteen.match(/<feDisplacementMap /g)?.length).toBe(16);
    for (let k = 0; k < 16; k++) expect(sixteen).toContain(`in2="map-red-${k}"`);
    expect(sixteen.match(/<feComposite /g)?.length).toBe(15);
    expect(sixteen.match(/result="bent-red"/g)?.length).toBe(1);
    // its steps never named as the glass's own
    expect(sixteen).not.toMatch(/result="bent"|result="mean-\d|result="map-\d/);
  });

  it('each colour takes from the same px past the point as the green, at its own bending (2026-12-01: the green\'s moved map at red\'s bending took red from a row up)', () => {
    const own = domeBend('40', 1, FLAT_TAPS);
    const red = colourBend('40', 1, FLAT_TAPS, 'red', 0.8);
    const shift = (markup: string) => {
      const values = markup.match(/class="lenzi-liquid-glass-tap"[^>]*values="([^"]+)"/)![1]!.split(' ').map(Number);
      const scale = Number(markup.match(/<feDisplacementMap [^>]*scale="([^"]+)"/)![1]);
      return [values[4]! * scale, values[9]! * scale];
    };
    const [ox, oy] = shift(own);
    const [rx, ry] = shift(red);
    expect(rx).toBeCloseTo(ox, 2);
    expect(ry).toBeCloseTo(oy, 2);
    expect(ox).toBeCloseTo(0.5, 2);
  });
});

describe('bendLimit (lenzi, 2026-11-26, the word under a capsule mirrored: "cosí é buggato")', () => {
  it("never lets the bezel take what lies past the glass's middle", () => {
    // a capsule 70 by 33 with an 11 px bezel: at most half of 33, less half the bezel
    expect(bendLimit(70, 33, 11)).toBeCloseTo(11, 5);
    // a large panel bends as it likes
    expect(bendLimit(900, 600, 24)).toBe(288);
    // never nothing
    expect(bendLimit(4, 4, 12)).toBe(1);
  });
});

describe('glassPlace (lenzi, 2026-11-26: "non funziona con altri layer di liquidglass ... solo con quello che gli sta sotto direttamente")', () => {
  // a computed style, as the browser gives it
  const style = (props: Partial<Record<string, string>>) => {
    const all: Record<string, string> = {
      overflowX: 'visible',
      overflowY: 'visible',
      clipPath: 'none',
      filter: 'none',
      mixBlendMode: 'normal',
      borderTopWidth: '1px',
      borderRightWidth: '1px',
      borderBottomWidth: '1px',
      borderLeftWidth: '1px',
      borderTopColor: 'rgba(0, 0, 0, 0)',
      'mask-image': 'none',
      ...props,
    };
    return { ...all, getPropertyValue: (name: string) => all[name] ?? '' } as unknown as CSSStyleDeclaration;
  };

  const round = { rx: 24, ry: 24, shape: 'round' as const };

  it('a glass that may hold glass bends on a layer behind what it holds, over its clear border', () => {
    expect(glassPlace(style({}), 300, 200, round, true)).toEqual({ layer: true, edge: 1, width: 300, height: 200, corner: round });
    // cut at the border's outer edge: still over it
    expect(glassPlace(style({ overflowX: 'clip', overflowY: 'clip', 'overflow-clip-margin': 'border-box' }), 300, 200, round, true).edge).toBe(1);
  });

  it('a border that shows, or one cut at, keeps the layer inside it: the inside, its corners concentric', () => {
    const inside = { layer: true, edge: 0, width: 298, height: 198, corner: { rx: 23, ry: 23, shape: 'round' } };
    expect(glassPlace(style({ borderTopColor: 'rgb(73, 69, 79)' }), 300, 200, round, true)).toEqual(inside);
    expect(glassPlace(style({ overflowX: 'hidden', overflowY: 'hidden' }), 300, 200, round, true)).toEqual(inside);
    // a squircle shrinks 1.84 times the border
    const squircle = glassPlace(style({ borderTopColor: 'rgb(73, 69, 79)' }), 300, 200, { rx: 24, ry: 24, shape: 'squircle' }, true);
    expect(squircle.corner.rx).toBeCloseTo(24 - SQUIRCLE_CONCENTRIC, 5);
  });

  it('on the glass itself where a layer cannot be: it scrolls, it is a root anyway (a mask), or a thumb', () => {
    const self = { layer: false, edge: 0, width: 300, height: 200, corner: round };
    expect(glassPlace(style({ overflowY: 'auto' }), 300, 200, round, true)).toEqual(self);
    expect(glassPlace(style({ 'mask-image': 'url("cat.svg")' }), 300, 200, round, true)).toEqual(self);
    expect(glassPlace(style({ filter: 'blur(2px)' }), 300, 200, round, true)).toEqual(self);
    expect(glassPlace(style({}), 300, 200, round, false)).toEqual(self);
  });
});

describe('the corners (lenzi, 2026-11-26: "Usa la formula giusta per ogni tipo arrotondazione differente")', () => {
  const style = (radius: string, shape = 'round') =>
    ({ borderTopLeftRadius: radius, getPropertyValue: (name: string) => (name === 'corner-shape' ? shape : '') }) as unknown as CSSStyleDeclaration;

  it("reads an ellipse's radii, a percentage, and the shape", () => {
    expect(cornerOf(style('12px 8px'), 200, 100)).toEqual({ rx: 12, ry: 8, shape: 'round' });
    expect(cornerOf(style('50%'), 56, 56)).toEqual({ rx: 28, ry: 28, shape: 'round' });
    expect(cornerOf(style('20px', 'squircle'), 200, 100).shape).toBe('squircle');
    // radii too large scaled down together, as CSS does: a pill, never an ellipse (lenzi, 2026-12-05: "diventa un
    // ovale non una pillola"); an ellipse said as one stays one
    expect(cornerOf(style('999px'), 120, 40)).toEqual({ rx: 20, ry: 20, shape: 'round' });
    expect(cornerOf(style('50%'), 120, 40)).toEqual({ rx: 60, ry: 20, shape: 'round' });
    expect(cornerOf(style('100px 10px'), 120, 40)).toEqual({ rx: 60, ry: 6, shape: 'round' });
  });

  it('concentric: a round corner d px inside shrinks by d, a squircle by 1.84 d (the gap the same across the corner)', () => {
    expect(concentric('round')).toBe(1);
    expect(SQUIRCLE_CONCENTRIC).toBeCloseTo(1.841, 3);
    // the squircle's corner point (45°) of the outer and of the inner, d apart along the diagonal
    const R = 40;
    const d = 8;
    const r = R - concentric('squircle') * d;
    const at45 = (radius: number, inset: number) => inset + radius * (1 - 2 ** -0.25);
    expect(Math.SQRT2 * (at45(r, d) - at45(R, 0))).toBeCloseTo(d, 5);
  });
});

describe('glass that shows what is under it in a colour (lenzi, 2026-12-05: "Fallo come la barra del play store")', () => {
  const apply = (matrix: string, pixel: [number, number, number]) => {
    const m = matrix.split(' ').map(Number);
    return [0, 1, 2].map((row) => Math.min(1, m[row * 5]! * pixel[0] + m[row * 5 + 1]! * pixel[1] + m[row * 5 + 2]! * pixel[2]));
  };

  it('reads a computed colour as sRGB, nothing else', () => {
    expect(rgbOf('rgb(255, 0, 51)')).toEqual([1, 0, 0.2]);
    expect(rgbOf('rgba(0, 255, 0, 0.5)')).toEqual([0, 1, 0]);
    expect(rgbOf('oklch(0.7 0.1 300)')).toBeNull();
  });

  it('keeps black black and white white; a pixel as light as the colour is the colour', () => {
    const lilac: [number, number, number] = [213 / 255, 186 / 255, 255 / 255];
    const matrix = inColourMatrix(lilac);
    expect(apply(matrix, [0, 0, 0])).toEqual([0, 0, 0]);
    for (const channel of apply(matrix, [1, 1, 1])) expect(channel).toBeGreaterThan(0.9);
    const luma = 0.2126 * lilac[0] + 0.7152 * lilac[1] + 0.0722 * lilac[2];
    apply(matrix, [luma, luma, luma]).forEach((channel, i) => expect(channel).toBeCloseTo(lilac[i]!, 3));
    expect(matrix.split(' ').slice(15)).toEqual(['0', '0', '0', '1', '0']);
  });
});
