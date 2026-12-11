import { TestBed } from '@angular/core/testing';

import { FROST_BLURS, HomeFrostPage, cssGrainySvg, frostLook } from './home-frost-page';

describe('HomeFrostPage', () => {
  it('the common grainy gradient: black to white, a fractal noise over it, its contrast tripled, at the size asked', () => {
    const svg = cssGrainySvg(800.4, 300);
    expect(svg).toContain('width="800" height="300"');
    expect(svg).toContain('feTurbulence');
    expect(svg).toContain('slope="3"');
    expect(svg).toMatch(/stop-color="#000".*stop-color="#fff"/);
  });

  it('our mask: white colours under the band, clear at its top; still when static, drifting when dynamic', () => {
    const still = frostLook(5, 0);
    expect(still.base).toEqual([0, 0, 0]);
    expect(still.colours.every((c) => c.every((v) => v === 1))).toBe(true);
    expect(still.spots.every(([, y]) => y > 1)).toBe(true);
    expect(frostLook(0, 0).spots).toEqual(still.spots);
    expect(frostLook(5, 1).spots).not.toEqual(frostLook(0, 1).spots);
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
