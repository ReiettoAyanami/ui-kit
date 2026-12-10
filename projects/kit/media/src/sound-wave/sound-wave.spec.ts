import { TestBed } from '@angular/core/testing';

import { LenziSoundWave, soundBars, soundSwell } from './sound-wave';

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

  it('is a canvas as large as itself, hidden from screen readers', () => {
    const fixture = TestBed.createComponent(LenziSoundWave);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('canvas')).not.toBeNull();
    expect(element.getAttribute('aria-hidden')).toBe('true');
  });
});
