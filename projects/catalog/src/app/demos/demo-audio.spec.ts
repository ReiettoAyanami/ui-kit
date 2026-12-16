import { TestBed } from '@angular/core/testing';

import { DemoAudio, levelOf, peaksOf } from './demo-audio';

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
});
