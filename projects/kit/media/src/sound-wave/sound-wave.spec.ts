import { TestBed } from '@angular/core/testing';

import { LenziSoundWave, soundBars, soundReach, soundSwell } from './sound-wave';

describe('LenziSoundWave', () => {
  it("fits a track's loudness to its bars: each the loudest of its part, a silent part still a dot", () => {
    expect(soundBars([0.2, 0.9, 0.1, 0.4], 2)).toEqual([0.9, 0.4]);
    expect(soundBars([0, 0, 0], 3)).toEqual([0.08, 0.08, 0.08]);
    expect(soundBars([0.5, 1], 4).length).toBe(4);
    expect(soundBars([], 3)).toEqual([0.5, 0.5, 0.5]);
  });

  it('alive with the sound: where it is the bars swell with the level, the played ones breathe; silent, as the track is', () => {
    expect(soundSwell(10, 10, 1, true)).toBeGreaterThan(soundSwell(30, 10, 1, true));
    expect(soundSwell(10, 10, 1, true)).toBeGreaterThan(soundSwell(10, 10, 0.3, true));
    expect(soundSwell(30, 10, 0, false)).toBe(1);
  });

  it('stopped, every bar is a dot; playing, the dots grow into the track’s bars', () => {
    expect(soundReach(0.9, 1.2, 0)).toBe(0);
    expect(soundReach(0.9, 1.2, 1)).toBeCloseTo(0.9 * 1.2 * 0.8);
    expect(soundReach(0.9, 1.2, 0.5)).toBeCloseTo(0.9 * 1.2 * 0.8 * 0.5);
  });

  it('draws round bars 4 px wide, 5 px apart: fewer than before', () => {
    const wave = TestBed.createComponent(LenziSoundWave).componentInstance;
    expect(wave.bar()).toBe(4);
    expect(wave.gap()).toBe(5);
  });

  it('is a canvas as large as itself, hidden from screen readers', () => {
    const fixture = TestBed.createComponent(LenziSoundWave);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('canvas')).not.toBeNull();
    expect(element.getAttribute('aria-hidden')).toBe('true');
  });
});
