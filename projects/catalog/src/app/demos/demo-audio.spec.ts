import { TestBed } from '@angular/core/testing';

import { DEMO_AUDIO_EVERY, DemoAudio, levelOf, peaksOf } from './demo-audio';

describe('DemoAudio', () => {
  it('starts silent, with nothing loaded', () => {
    const audio = TestBed.inject(DemoAudio);
    expect(audio.playing()).toBe(false);
    expect(audio.level()).toBe(0);
    expect(audio.peaks()).toEqual([]);
  });

  it('a track\'s loudness along it: the loudest of each part, the loudest 1', () => {
    const samples = new Float32Array([0.1, -0.5, 0.2, 0.25, 0, 0, -0.05, 0.1]);
    peaksOf(samples, 4).forEach((peak, i) => expect(peak).toBeCloseTo([1, 0.5, 0, 0.2][i]!, 5));
    expect(peaksOf(new Float32Array())).toEqual([]);
  });

  it('how loud a moment is: silent 0, loud up to 1', () => {
    expect(levelOf(new Float32Array(64))).toBe(0);
    expect(levelOf(new Float32Array(64).fill(1))).toBe(1);
    expect(levelOf(new Float32Array(64).fill(0.1))).toBeGreaterThan(0);
  });

  // lenzi, 2026-12-19: "lagga tutto": a new level and a new position at every frame, the whole page checked for them
  it('playing, it tells its level and where it is ten times a second, not at every frame', async () => {
    vi.useFakeTimers();
    class FakeAudio extends EventTarget {
      currentTime = 0;
      paused = true;
      duration = 60;
      constructor(readonly src: string) {
        super();
      }
      async play() {
        this.paused = false;
        this.dispatchEvent(new Event('play'));
      }
      pause() {
        this.paused = true;
        this.dispatchEvent(new Event('pause'));
      }
    }
    class FakeContext {
      destination = {};
      createAnalyser() {
        return { fftSize: 0, connect() {}, disconnect() {}, getFloatTimeDomainData: (samples: Float32Array) => samples.fill(0.3) };
      }
      createMediaElementSource() {
        return { connect() {} };
      }
      async resume() {}
      async close() {}
    }
    vi.stubGlobal('AudioContext', FakeContext);
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    try {
      const audio = TestBed.inject(DemoAudio);
      const levels = vi.spyOn(audio.level, 'set');
      const positions = vi.spyOn(audio.position, 'set');
      await audio.play('demo.wav');
      levels.mockClear();
      positions.mockClear();
      await vi.advanceTimersByTimeAsync(1000);
      expect(audio.level()).toBeGreaterThan(0);
      expect(levels.mock.calls.length).toBeLessThanOrEqual(1000 / DEMO_AUDIO_EVERY + 1);
      expect(levels.mock.calls.length).toBeGreaterThanOrEqual(1000 / DEMO_AUDIO_EVERY - 1);
      expect(positions.mock.calls.length).toBeLessThanOrEqual(1000 / DEMO_AUDIO_EVERY + 1);
      // paused: silent, and its clock stops
      audio.pause();
      await vi.advanceTimersByTimeAsync(200);
      expect(audio.level()).toBe(0);
      levels.mockClear();
      await vi.advanceTimersByTimeAsync(1000);
      expect(levels).not.toHaveBeenCalled();
      audio.stop();
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
