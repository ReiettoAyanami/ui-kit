import { TestBed } from '@angular/core/testing';

import { LenziBackgroundPresence } from '../background-presence/background-presence';
import { GRAINY, grainyBlueNoise, grainySpots } from '../engine/grainy';
import { LenziGrainyBackground } from './grainy-background';

describe('LenziGrainyBackground', () => {
  it('is decoration behind the page, which then knows it has a background', async () => {
    const fixture = TestBed.createComponent(LenziGrainyBackground);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('canvas')).not.toBeNull();
    expect(TestBed.inject(LenziBackgroundPresence).present()).toBe(true);
    fixture.destroy();
    expect(TestBed.inject(LenziBackgroundPresence).present()).toBe(false);
  });

  it('behind a box is not the page\'s background', async () => {
    const fixture = TestBed.createComponent(LenziGrainyBackground);
    fixture.componentRef.setInput('fill', 'box');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).classList.contains('lenzi-background-box')).toBe(true);
    expect(TestBed.inject(LenziBackgroundPresence).present()).toBe(false);
  });

  it("starts from lenzi's values of panel 9", () => {
    const fixture = TestBed.createComponent(LenziGrainyBackground);
    const background = fixture.componentInstance;
    expect(background.mix()).toBe('oklch');
    expect(background.colors()).toEqual(['#e3262f', '#2440d8', '#f2a900']);
    expect([background.radius(), background.inner(), background.full()]).toEqual([0.39, 0.19, 2.4]);
    expect([background.dot(), background.lumpMin(), background.lumpMax(), background.lumpEdge()]).toEqual([0.5, 0.5, 3, 0.36]);
    expect([background.blend(), background.blendOpacity(), background.grain(), background.grainBlur()]).toEqual(['multiply', 0.5, 0.7, 0.5]);
  });
});

describe('grainySpots', () => {
  it('keeps the colours in place without travel, and near it with', () => {
    expect(grainySpots(GRAINY.at, 12.3, 0)).toEqual(GRAINY.at.map(([x, y]) => [x, y]));
    for (let phase = 0; phase < 60; phase += 0.7) {
      grainySpots(GRAINY.at, phase, 1).forEach(([x, y], i) => {
        expect(Math.abs(x - GRAINY.at[i][0])).toBeLessThanOrEqual(0.12 + 1e-9);
        expect(Math.abs(y - GRAINY.at[i][1])).toBeLessThanOrEqual(0.12 + 1e-9);
      });
    }
    // one colour alone wanders a little farther
    const [[x]] = grainySpots([[0.5, 0.5]], Math.PI / 2 / 0.9, 1);
    expect(x).toBeCloseTo(0.66, 5);
  });
});

describe('grainyBlueNoise', () => {
  it('is a 64 x 64 tile with every rank equally often', () => {
    const tile = grainyBlueNoise();
    expect(tile.length).toBe(4096);
    const counts = new Array(256).fill(0);
    tile.forEach((value) => counts[value]++);
    expect(counts.every((count) => count === 16)).toBe(true);
  });
});
