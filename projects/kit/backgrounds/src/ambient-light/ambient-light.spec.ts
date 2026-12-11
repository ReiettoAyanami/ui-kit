// Written by hand: the service's own spec.
import { TestBed } from '@angular/core/testing';

import { LenziAmbientLight } from './ambient-light';

describe('LenziAmbientLight', () => {
  it('wants the light only while a surface is attached, and puts nothing inside it', () => {
    const ambient = TestBed.inject(LenziAmbientLight);
    expect(ambient.wanted).toBe(false);
    const surface = document.createElement('div');
    document.body.append(surface);
    const detach = ambient.attach(surface);
    expect(ambient.wanted).toBe(true);
    expect(surface.children.length).toBe(0);
    detach();
    expect(ambient.wanted).toBe(false);
    surface.remove();
  });

  it('where no canvas can encode the light, shining changes nothing and dimming an unknown source is harmless', () => {
    const ambient = TestBed.inject(LenziAmbientLight);
    const surface = document.createElement('div');
    document.body.append(surface);
    const detach = ambient.attach(surface);
    const source = {};
    ambient.shine(source, new Uint8Array(4 * 4 * 4), 4, 4, () => ({ left: 0, top: 0, width: 100, height: 100 }));
    expect(surface.style.getPropertyValue('--lenzi-ambient-veil')).toBe('');
    ambient.dim({});
    ambient.dim(source);
    detach();
    surface.remove();
  });

  it('a watcher wants the light and is given each picture with where it is on the screen, until it stops', () => {
    const ambient = TestBed.inject(LenziAmbientLight);
    const seen: { width: number; height: number; top: number; first: number }[] = [];
    const stop = ambient.watch((light) => seen.push({ width: light.width, height: light.height, top: light.area.top, first: light.pixels[0] }));
    expect(ambient.wanted).toBe(true);
    const pixels = new Uint8Array(2 * 2 * 4).fill(200);
    ambient.shine({}, pixels, 2, 2, () => ({ left: 0, top: 30, width: 100, height: 100 }));
    expect(seen).toEqual([{ width: 2, height: 2, top: 30, first: 200 }]);
    stop();
    expect(ambient.wanted).toBe(false);
    ambient.shine({}, pixels, 2, 2, () => ({ left: 0, top: 30, width: 100, height: 100 }));
    expect(seen.length).toBe(1);
  });
});
