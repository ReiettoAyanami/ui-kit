import { TestBed } from '@angular/core/testing';

import { LenziSoundWave, soundBars, soundCurve, soundReach, soundSwell } from './sound-wave';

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

  it('draws its curves out: the quiet parts lower, the loudest as tall as it was', () => {
    const curved = soundCurve([0.9, 0.45, 0.08]);
    expect(curved[0]).toBeCloseTo(0.9);
    expect(curved[1]).toBeLessThan(0.45);
    expect(curved[1]! / curved[0]!).toBeLessThan(0.45 / 0.9);
    expect(soundCurve([0, 0])).toEqual([0, 0]);
  });

  it('draws slim round bars, 3 px wide, 6 px apart (as many as before)', () => {
    const wave = TestBed.createComponent(LenziSoundWave).componentInstance;
    expect(wave.bar()).toBe(3);
    expect(wave.gap()).toBe(6);
  });

  it('is a canvas as large as itself, hidden from screen readers', () => {
    const fixture = TestBed.createComponent(LenziSoundWave);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('canvas')).not.toBeNull();
    expect(element.getAttribute('aria-hidden')).toBe('true');
  });

  // lenzi, 2026-12-19: "lagga tutto": every card's wave woke at each change of the page's level, and read its style
  // at every frame
  describe('its frames', () => {
    let frames: FrameRequestCallback[];
    let asked: number;
    let original: typeof window.requestAnimationFrame;
    beforeEach(() => {
      frames = [];
      asked = 0;
      clock = 1000;
      // the page's time and its timers go with the test's frames (the wave waits for the kit's clock)
      vi.useFakeTimers();
      vi.spyOn(performance, 'now').mockImplementation(() => clock);
      original = window.requestAnimationFrame;
      // the wave's own frames (Angular asks for frames of its own to run a change detection)
      window.requestAnimationFrame = (callback) => (callback.name === 'step' && asked++, frames.push(callback));
    });
    afterEach(() => {
      window.requestAnimationFrame = original;
      vi.restoreAllMocks();
      vi.useRealTimers();
    });
    let clock: number;
    const open = (playing: boolean) => {
      const fixture = TestBed.createComponent(LenziSoundWave);
      fixture.componentRef.setInput('peaks', [0.2, 0.8, 0.5]);
      fixture.componentRef.setInput('playing', playing);
      fixture.detectChanges();
      TestBed.tick();
      return fixture;
    };
    const run = (count: number) => {
      for (let i = 0; i < count; i++) {
        clock += 17;
        vi.advanceTimersByTime(17);
        for (const frame of frames.splice(0)) frame(clock);
      }
    };

    it('stopped, the sound’s level does not wake it (the page gives it to every card)', () => {
      const fixture = open(false);
      run(40);
      const before = asked;
      for (const level of [0.2, 0.7, 0.4, 0.9]) {
        fixture.componentRef.setInput('level', level);
        fixture.detectChanges();
        TestBed.tick();
      }
      run(5);
      expect(asked).toBe(before);
    });

    it('playing, it reads its colours a few times a second, not at every frame', () => {
      const reads = vi.spyOn(window, 'getComputedStyle');
      const fixture = open(true);
      reads.mockClear();
      run(60);
      // 60 frames of 17 ms, about a second: four reads at most, not sixty
      expect(reads.mock.calls.filter(([element]) => element === fixture.nativeElement).length).toBeLessThanOrEqual(5);
      // and it goes on
      expect(asked).toBeGreaterThanOrEqual(55);
      reads.mockRestore();
    });
  });
});
