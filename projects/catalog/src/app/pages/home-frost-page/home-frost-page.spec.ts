import { TestBed } from '@angular/core/testing';

import { FROST_BLURS, FROST_SPOTS, HomeFrostPage, PLAIN_BAND, cssGrainySvg, frostLook, staticGrainImage } from './home-frost-page';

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

  it('the plain blur: no grain, a plain gradient over the band', () => {
    const fixture = TestBed.createComponent(HomeFrostPage);
    fixture.detectChanges();
    TestBed.tick();
    const page = fixture.nativeElement as HTMLElement;
    const plain = [...page.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent?.trim() === 'Plain blur');
    expect(plain).toBeDefined();
    plain!.click();
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    const frost = page.querySelector<HTMLElement>('.frost')!;
    expect(frost.style.getPropertyValue('--band')).toBe(PLAIN_BAND);
    expect(page.textContent).toContain('Plain blur: no grain');
  });

  it('the grain on the frost, a row of its own: none, the common static one, ours over the blur, alone, in the blur', () => {
    const fixture = TestBed.createComponent(HomeFrostPage);
    fixture.detectChanges();
    TestBed.tick();
    const page = fixture.nativeElement as HTMLElement;
    const labels = [...page.querySelectorAll<HTMLElement>('button')].map((b) => b.textContent?.trim());
    for (const label of ['No grain', 'Static grain', 'Grain over the blur', 'Grain alone', 'Grain in the blur']) expect(labels).toContain(label);
    [...page.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent?.trim() === 'Grain alone')!.click();
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    expect(page.textContent).toContain('Grain alone: no blur');
  });

  it('the common static grain: an opaque grey noise tile, laid over the frost on a layer of its own', () => {
    const svg = decodeURIComponent(staticGrainImage());
    expect(svg).toContain('feTurbulence');
    expect(svg).toContain('0 0 0 0 1"');
    const fixture = TestBed.createComponent(HomeFrostPage);
    fixture.detectChanges();
    TestBed.tick();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.static-grain')).toBeNull();
    [...page.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent?.trim() === 'Static grain')!.click();
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
    expect(page.querySelector('.static-grain')).not.toBeNull();
  });
});
