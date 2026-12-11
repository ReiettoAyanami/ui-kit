import { TestBed } from '@angular/core/testing';

import { FROST_BLURS, FROST_RISE, FROST_SPOTS, HomeFrostPage, cssGrainySvg, frostLook, frostSpotsFrom } from './home-frost-page';

describe('HomeFrostPage', () => {
  it('the common grainy gradient: black to white, a fractal noise over it, its contrast tripled, at the size asked', () => {
    const svg = cssGrainySvg(800.4, 300);
    expect(svg).toContain('width="800" height="300"');
    expect(svg).toContain('feTurbulence');
    expect(svg).toContain('slope="3"');
    expect(svg).toMatch(/stop-color="#000".*stop-color="#fff"/);
  });

  it('our mask: white colours at the spots given, at rest under the band, clear at its top', () => {
    const rest = frostLook();
    expect(rest.base).toEqual([0, 0, 0]);
    expect(rest.colours.every((c) => c.every((v) => v === 1))).toBe(true);
    expect(rest.spots).toEqual(FROST_SPOTS.map(([x, y]) => [x, y]));
    expect(rest.spots.every(([, y]) => y > 1)).toBe(true);
    expect(frostLook([[0.3, 0.9], [0.5, 1], [0.7, 1.1]]).spots).toEqual([[0.3, 0.9], [0.5, 1], [0.7, 1.1]]);
  });

  it('dynamic follows what is behind: nothing standing out, the spots rest; a bright blob behind the left, its spot rises and goes to it', () => {
    const band = { left: 0, top: 100, width: 300, height: 100 };
    const area = { left: 0, top: 0, width: 300, height: 400 };
    const dark = new Uint8Array(30 * 40 * 4).fill(20);
    const surface = 0.007; // about rgb 20
    const still = frostSpotsFrom({ pixels: dark, width: 30, height: 40, area }, band, surface);
    still.forEach(([x, y], i) => {
      expect(x).toBeCloseTo(FROST_SPOTS[i][0], 5);
      expect(y).toBeCloseTo(FROST_SPOTS[i][1], 5);
    });
    // a white blob behind the band's left fifth, from its top down
    const lit = new Uint8Array(dark);
    for (let y = 10; y < 40; y++) for (let x = 0; x < 6; x++) lit.fill(255, (y * 30 + x) * 4, (y * 30 + x) * 4 + 3);
    const [left, middle, right] = frostSpotsFrom({ pixels: lit, width: 30, height: 40, area }, band, surface);
    expect(left[1]).toBeLessThan(FROST_SPOTS[0][1] - FROST_RISE * 0.3);
    expect(left[0]).toBeLessThan(FROST_SPOTS[0][0]);
    expect(middle[1]).toBeCloseTo(FROST_SPOTS[1][1], 5);
    expect(right[1]).toBeCloseTo(FROST_SPOTS[2][1], 5);
  });

  it('frosts from under the hero, with the mask chosen; without WebGL ours falls back to a plain gradient', () => {
    const fixture = TestBed.createComponent(HomeFrostPage);
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const frost = page.querySelector<HTMLElement>('.frost')!;
    expect(frost).not.toBeNull();
    expect(frost.style.getPropertyValue('--frost-blur')).toBe(`${FROST_BLURS.medium}px`);
    expect(frost.style.getPropertyValue('--band')).toContain('linear-gradient');
    expect(page.textContent).toContain('No WebGL here');
  });
});
