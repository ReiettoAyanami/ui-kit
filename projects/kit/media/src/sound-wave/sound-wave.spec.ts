import { TestBed } from '@angular/core/testing';

import { LenziSoundWave, soundWaveAt } from './sound-wave';

describe('LenziSoundWave', () => {
  it('a straight line at no height; at a height, never past it, and not the same height all along (alive)', () => {
    for (let x = 0; x < 300; x += 7) expect(soundWaveAt(x, 1.3, 0.4, 0, 22)).toBeCloseTo(0);
    const ys = Array.from({ length: 600 }, (_, x) => soundWaveAt(x, 2, 0, 5, 22));
    expect(Math.max(...ys.map(Math.abs))).toBeLessThanOrEqual(5);
    // its crests differ along it: the swell
    const crests = Array.from({ length: 24 }, (_, i) => Math.max(...ys.slice(i * 22, i * 22 + 22)));
    expect(Math.max(...crests) - Math.min(...crests)).toBeGreaterThan(1);
  });

  it('is a canvas as large as itself, hidden from screen readers', () => {
    const fixture = TestBed.createComponent(LenziSoundWave);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('canvas')).not.toBeNull();
    expect(element.getAttribute('aria-hidden')).toBe('true');
  });
});
