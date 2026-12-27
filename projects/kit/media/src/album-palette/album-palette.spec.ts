import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziMediaCard } from '../media-card/media-card';
import {
  LENZI_PALETTE_MIN_CONTRAST,
  LENZI_PALETTE_READER,
  LenziAlbumPalette,
  LenziPalette,
  lenziContrast,
  lenziCoverFailed,
  lenziPaletteFrom,
  lenziPaletteOf,
  lenziPaletteOfColours,
  lenziPaletteStyle,
  lenziPaletteTone,
} from './album-palette';
import { lenziTypeTones } from '../cover-art/cover-art';

/** A cover of RGBA pixels: each colour given with how many of the 4096 pixels it fills. */
function cover(...parts: [number, number, number, number][]): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(64 * 64 * 4);
  let at = 0;
  for (const [r, g, b, count] of parts) {
    for (let i = 0; i < count; i++, at += 4) pixels.set([r, g, b, 255], at);
  }
  return pixels;
}

/** A hex colour's hue, in degrees (HSL's: enough to say red, green, blue). */
function hueOf(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const most = Math.max(r, g, b);
  const d = most - Math.min(r, g, b);
  const h = most === r ? ((g - b) / d + 6) % 6 : most === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
}

const hueDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe('lenziPaletteOf', () => {
  it('grows the palette from the cover’s colour: a red cover, a red Play', () => {
    const palette = lenziPaletteOf(cover([200, 30, 40, 4096]))!;
    expect(hueDistance(hueOf(palette.primary), hueOf('#c81e28'))).toBeLessThan(15);
    expect(palette.corrected).toEqual([]);
  });

  it('takes the colour that is common and colourful, not the grey that fills the most (Material’s Score)', () => {
    const palette = lenziPaletteOf(cover([120, 120, 120, 3000], [20, 120, 230, 1096]))!;
    expect(hueDistance(hueOf(palette.primary), hueOf('#1478e6'))).toBeLessThan(15);
  });

  it('Play’s icon reads on its fill at 4.5:1 or more, on every hue and every lightness of cover', () => {
    for (let hue = 0; hue < 360; hue += 15) {
      for (const lightness of [0.15, 0.4, 0.6, 0.85]) {
        const [r, g, b] = hsl(hue, 0.8, lightness);
        const palette = lenziPaletteOf(cover([r, g, b, 4096]))!;
        expect(palette.contrast).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
        expect(lenziContrast(palette.primary, palette.onPrimary)).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
        expect(lenziContrast(palette.container, palette.onContainer)).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
      }
    }
  });

  it('lifts a dark cover: a navy cover still gives a light, colourful Play', () => {
    const palette = lenziPaletteOf(cover([10, 20, 70, 4096]))!;
    expect(palette.corrected).toContain('dark');
    expect(lenziContrast(palette.primary, '#000000')).toBeGreaterThan(9);
  });

  it('makes a greyish cover colourful enough, keeping its hue', () => {
    const palette = lenziPaletteOf(cover([110, 118, 135, 4096]))!;
    expect(palette.corrected).toContain('grey');
    expect(hueDistance(hueOf(palette.primary), hueOf('#6e7687'))).toBeLessThan(25);
  });

  it('keeps every role neutral and readable for black, white, greys and monochrome photos', () => {
    for (const pixels of [
      cover([0, 0, 0, 4096]),
      cover([255, 255, 255, 4096]),
      cover([124, 124, 124, 4096]),
      cover([121, 120, 122, 4096]),
      cover([0, 0, 0, 2000], [255, 255, 255, 2096]),
    ]) {
      const palette = lenziPaletteOf(pixels)!;
      expect(palette.neutral).toBe(true);
      expect(palette.corrected).not.toContain('grey');
      for (const colour of [palette.source, ...Object.values(lenziPaletteStyle(palette)), lenziPaletteTone(palette, 0.64, 0.12)]) {
        expect(colour).toMatch(/^#([0-9a-f]{2})\1\1$/);
      }
      expect(lenziContrast(palette.primary, palette.onPrimary)).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
      expect(lenziContrast(palette.container, palette.onContainer)).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
    }
  });

  it('keeps the original source lightness and ignores transparent pixels', () => {
    expect(lenziPaletteOf([0, 0, 0, 255])!.source).toBe('#000000');
    expect(lenziPaletteOf([255, 255, 255, 255])!.source).toBe('#ffffff');
    expect(lenziPaletteOf([255, 0, 0, 0, 128, 128, 128, 255])!.source).toBe('#808080');
    expect(lenziPaletteOf([0, 0, 0, 255, 255, 255, 255, 255])!.source).toBe('#636363');
  });

  it('returns no palette for empty or transparent pixels', () => {
    expect(lenziPaletteOf([])).toBeNull();
    expect(lenziPaletteOf([255, 0, 0, 0, 0, 0, 0, 0])).toBeNull();
  });

  it('keeps the numeric hue API and the colours of a tinted cover', () => {
    const palette = lenziPaletteOf([110, 118, 135, 255])!;
    expect(palette.neutral).toBeFalsy();
    expect(lenziPaletteTone(palette, 0.64, 0.12)).toBe(lenziPaletteTone(palette.hue, 0.64, 0.12));
    expect(lenziPaletteTone(0, 0.64, 0.12)).not.toBe(lenziPaletteTone(0, 0.64, 0));
  });
});

describe('lenziPaletteStyle', () => {
  it('writes the five variables; without a palette, the theme’s cyan (its tertiary roles)', () => {
    const palette = lenziPaletteOf(cover([200, 30, 40, 4096]))!;
    expect(lenziPaletteStyle(palette)['--lenzi-album-primary']).toBe(palette.primary);
    const theme = lenziPaletteStyle(null);
    expect(Object.keys(theme)).toEqual([
      '--lenzi-album-primary',
      '--lenzi-album-on-primary',
      '--lenzi-album-container',
      '--lenzi-album-on-container',
      '--lenzi-album-tint',
    ]);
    expect(theme['--lenzi-album-primary']).toBe('var(--mat-sys-tertiary)');
  });
});

describe('lenziPaletteFrom', () => {
  it('no cover, or a picture with no address: null, at once', async () => {
    expect(await lenziPaletteFrom('', document)).toBeNull();
    expect(await lenziPaletteFrom(document.createElement('img'), document)).toBeNull();
  });

  it('falls back to the theme when the picture fails to load or the canvas cannot read it', async () => {
    class Image {
      onload!: () => void;
      onerror!: () => void;
      set src(url: string) {
        if (url === 'broken.jpg') this.onerror();
        else this.onload();
      }
    }
    const drawImage = vi.fn(() => {
      throw new DOMException('Cross-origin image', 'SecurityError');
    });
    const doc = { defaultView: { Image }, createElement: () => ({ getContext: () => ({ drawImage }) }) } as unknown as Document;
    expect(await lenziPaletteFrom('broken.jpg', doc)).toBeNull();
    expect(await lenziPaletteFrom('unreadable.jpg', doc)).toBeNull();
    expect(drawImage).toHaveBeenCalledOnce();
  });
});

@Component({
  imports: [LenziAlbumPalette],
  template: `<div [lenziAlbumPalette]="cover()" #p="lenziAlbumPalette"><button>Play</button></div>`,
})
class Host {
  readonly cover = signal<string | null>(null);
}

describe('LenziAlbumPalette', () => {
  it('without a cover, its element carries the theme’s cyan', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const element = (fixture.nativeElement as HTMLElement).querySelector('div')!;
    expect(element.getAttribute('data-album-palette')).toBe('theme');
    expect(element.style.getPropertyValue('--lenzi-album-primary')).toBe('var(--mat-sys-tertiary)');
    expect(element.style.getPropertyValue('--lenzi-album-on-primary')).toBe('var(--mat-sys-on-tertiary)');
  });
});

/** A palette of its own for each cover, as a reader gives it: its primary says which cover it is. */
export function fakePalette(cover: string): LenziPalette {
  const n = [...cover].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 4096, 7);
  const primary = `#${n.toString(16).padStart(3, '0')}abc`;
  return { source: primary, primary, onPrimary: '#101010', container: '#202020', onContainer: '#e0e0e0', tint: '#151515', contrast: 9, corrected: [], hue: n % 360 };
}

describe('LenziAlbumPalette, read when near the screen', () => {
  const observers: { callback: IntersectionObserverCallback; disconnected: boolean }[] = [];
  class FakeObserver {
    readonly entry = { callback: null as unknown as IntersectionObserverCallback, disconnected: false };
    constructor(callback: IntersectionObserverCallback) {
      this.entry.callback = callback;
      observers.push(this.entry);
    }
    observe(): void {}
    disconnect(): void {
      this.entry.disconnected = true;
    }
  }

  it('reads the cover only once it comes near the screen, then writes its colours', async () => {
    const real = window.IntersectionObserver;
    (window as { IntersectionObserver: unknown }).IntersectionObserver = FakeObserver;
    const read: string[] = [];
    try {
      TestBed.configureTestingModule({
        providers: [{ provide: LENZI_PALETTE_READER, useValue: (cover: string) => (read.push(cover), Promise.resolve(fakePalette(cover))) }],
      });
      const fixture = TestBed.createComponent(Host);
      fixture.componentInstance.cover.set('covers/a.jpg');
      fixture.detectChanges();
      await fixture.whenStable();
      expect(read).toEqual([]);
      const element = (fixture.nativeElement as HTMLElement).querySelector('div')!;
      expect(element.style.getPropertyValue('--lenzi-album-primary')).toBe('var(--mat-sys-tertiary)');

      const observer = observers.at(-1)!;
      observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(read).toEqual(['covers/a.jpg']);
      expect(observer.disconnected).toBe(true);
      expect(element.style.getPropertyValue('--lenzi-album-primary')).toBe(fakePalette('covers/a.jpg').primary);
    } finally {
      (window as { IntersectionObserver: unknown }).IntersectionObserver = real;
    }
  });
});

describe('LenziMediaCard, Play in its own album’s colours', () => {
  it('every card carries its own cover’s palette, the one its Play reads', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: LENZI_PALETTE_READER, useValue: (cover: string) => Promise.resolve(fakePalette(cover)) }] });
    const cards = ['covers/a.jpg', 'covers/b.jpg'].map((cover) => {
      const fixture = TestBed.createComponent(LenziMediaCard);
      fixture.componentRef.setInput('title', 'A');
      fixture.componentRef.setInput('cover', cover);
      fixture.detectChanges();
      return { fixture, cover };
    });
    for (const { fixture, cover } of cards) {
      await fixture.whenStable();
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      expect(host.style.getPropertyValue('--lenzi-album-primary')).toBe(fakePalette(cover).primary);
      expect(host.style.getPropertyValue('--lenzi-album-on-primary')).toBe('#101010');
      expect(host.getAttribute('data-album-palette')).toBe('cover');
    }
  });
});

/** An HSL colour (degrees, 0-1, 0-1) as 0-255 channels. */
function hsl(h: number, s: number, l: number): [number, number, number] {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    t = (t + 1) % 1;
    const v = t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    return Math.round(v * 255);
  };
  return [channel(h / 360 + 1 / 3), channel(h / 360), channel(h / 360 - 1 / 3)];
}

// lenzi, 2026-12-15: "ogni card deve usare i suoi colori per il play": a card without a cover too, from its Type cover
describe('lenziPaletteOfColours: a Type cover’s palette from its tones, no pixel read', () => {
  it('from the most colourful of its colours (oklch or hex), the same roles, Play’s icon at 4.5:1', () => {
    const palette = lenziPaletteOfColours('oklch(0.7 0.02 30)', 'oklch(0.6 0.18 250)')!;
    expect(palette.hue).toBeCloseTo(250, 0);
    expect(palette.contrast).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
    expect(lenziContrast(palette.primary, palette.onPrimary)).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
    expect(lenziPaletteOfColours('#e03030')!.hue).toBeLessThan(40);
    expect(lenziPaletteOfColours('oklch(60% 0.15 140)')!.hue).toBeCloseTo(140, 0);
  });

  it('no colour in them (grey), or not a colour: none', () => {
    expect(lenziPaletteOfColours('oklch(0.5 0 0)', '#808080')).toBeNull();
    expect(lenziPaletteOfColours('nothing')).toBeNull();
  });

  it('every Type cover’s tones make a readable palette', () => {
    for (const key of ['Treno', 'Songs for the rain that never stops', 'pl-treno', 'pl-rain', 'a', '37i9dQ']) {
      const { a, b } = lenziTypeTones(key);
      const palette = lenziPaletteOfColours(a, b)!;
      expect(palette).not.toBeNull();
      expect(palette.contrast).toBeGreaterThanOrEqual(LENZI_PALETTE_MIN_CONTRAST);
    }
  });
});

describe('LenziAlbumPalette without a cover, with a Type cover', () => {
  @Component({
    imports: [LenziAlbumPalette],
    template: `<div [lenziAlbumPalette]="null" [lenziAlbumPaletteName]="name()" [lenziAlbumPaletteId]="id()"></div>`,
  })
  class TypeHost {
    readonly name = signal<string | null>('Treno');
    readonly id = signal<string | null>(null);
  }

  it('its tones’ palette at once, from its id, else its name (as the cover art draws it); neither, the theme’s cyan', () => {
    const fixture = TestBed.createComponent(TypeHost);
    fixture.detectChanges();
    const element = (fixture.nativeElement as HTMLElement).querySelector('div')!;
    const of = (key: string) => lenziPaletteOfColours(lenziTypeTones(key).a, lenziTypeTones(key).b)!;
    expect(element.getAttribute('data-album-palette')).toBe('cover');
    expect(element.style.getPropertyValue('--lenzi-album-primary')).toBe(of('Treno').primary);
    fixture.componentInstance.id.set('pl-treno');
    fixture.detectChanges();
    expect(element.style.getPropertyValue('--lenzi-album-primary')).toBe(of('pl-treno').primary);
    fixture.componentInstance.id.set(null);
    fixture.componentInstance.name.set(null);
    fixture.detectChanges();
    expect(element.getAttribute('data-album-palette')).toBe('theme');
  });

  it('a media card without a cover: its Play in its Type cover’s colours, the ones its cover art is drawn in', () => {
    const fixture = TestBed.createComponent(LenziMediaCard);
    fixture.componentRef.setInput('title', 'Treno');
    fixture.componentRef.setInput('id', 'pl-treno');
    fixture.detectChanges();
    const card = fixture.nativeElement as HTMLElement;
    const art = card.querySelector<HTMLElement>('lenzi-cover-art')!;
    const palette = lenziPaletteOfColours(art.style.getPropertyValue('--lenzi-cover-a'), art.style.getPropertyValue('--lenzi-cover-b'))!;
    expect(card.style.getPropertyValue('--lenzi-album-primary')).toBe(palette.primary);
    expect(card.style.getPropertyValue('--lenzi-album-primary')).not.toBe('var(--mat-sys-tertiary)');
  });

  // a cover whose address does not load: the cover art draws its Type cover, so Play takes the Type cover's colours
  it('a cover that does not load: its Type cover’s palette; one that loads but cannot be read: the theme’s cyan', async () => {
    class Image {
      onload!: () => void;
      onerror!: () => void;
      set src(url: string) {
        if (url === 'gone.jpg') this.onerror();
        else this.onload();
      }
    }
    const doc = { defaultView: { Image }, createElement: () => ({ getContext: () => null }) } as unknown as Document;
    TestBed.configureTestingModule({ providers: [{ provide: LENZI_PALETTE_READER, useValue: (cover: string) => lenziPaletteFrom(cover, doc) }] });
    const open = async (cover: string) => {
      const fixture = TestBed.createComponent(LenziMediaCard);
      fixture.componentRef.setInput('title', 'Treno');
      fixture.componentRef.setInput('id', 'pl-treno');
      fixture.componentRef.setInput('cover', cover);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };
    const type = lenziPaletteOfColours(lenziTypeTones('pl-treno').a, lenziTypeTones('pl-treno').b)!;
    expect(lenziCoverFailed('gone.jpg')).toBe(false);
    const gone = await open('gone.jpg');
    expect(lenziCoverFailed('gone.jpg')).toBe(true);
    expect(gone.getAttribute('data-album-palette')).toBe('cover');
    expect(gone.style.getPropertyValue('--lenzi-album-primary')).toBe(type.primary);
    const unreadable = await open('no-cors.jpg');
    expect(lenziCoverFailed('no-cors.jpg')).toBe(false);
    expect(unreadable.getAttribute('data-album-palette')).toBe('theme');
    expect(unreadable.style.getPropertyValue('--lenzi-album-primary')).toBe('var(--mat-sys-tertiary)');
  });
});
