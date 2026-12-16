// Spowk's home coloured from the Play pressed (lenzi, 2026-12-15: "una volta che usiamo il play tutto si colora da li
// partendo dal play. (MANTENENDO I COLORI SINGOLI DEL PLAY PER LE CARD) ... Fammi test"). A spec of its own, beside the
// page's: the covers are read by a fake reader (jsdom has no canvas), each cover a palette of its own.
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { LENZI_PALETTE_READER, LenziPalette } from '@lenzi/ui-kit/media';

import { COLOURINGS, SpowkHomeFullPage, sceneIn } from './spowk-home-full-page';
import { SPOWK_CYAN_SCENE } from './spowk-scene';

/** A palette for each cover: its primary says which cover it is. */
function fakePalette(cover: string): LenziPalette {
  const n = [...cover].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 4096, 7);
  const primary = `#${n.toString(16).padStart(3, '0')}abc`;
  return { source: primary, primary, onPrimary: '#101010', container: '#202020', onContainer: '#e0e0e0', tint: '#151515', contrast: 9, corrected: [], hue: n % 360 };
}

describe('Spowk home, coloured from the Play', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: LENZI_PALETTE_READER, useValue: (cover: string) => Promise.resolve(fakePalette(cover)) },
      ],
    });
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { only: true } } } });
  });

  const open = async () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const window = element.querySelector<HTMLElement>('.whole .window')!;
    /** Every card's colours: its cover and the primary on it. */
    const cardColours = () =>
      Array.from(element.querySelectorAll<HTMLElement>('.whole lenzi-media-card')).map((card) => ({
        cover: card.querySelector('lenzi-cover-art img')?.getAttribute('src') ?? '',
        primary: card.style.getPropertyValue('--lenzi-album-primary'),
      }));
    /** Presses a card's Play: the first card of the window with this cover. */
    const press = async (cover: string) => {
      const card = Array.from(element.querySelectorAll<HTMLElement>('.whole lenzi-media-card')).find(
        (candidate) => candidate.querySelector('lenzi-cover-art img')?.getAttribute('src') === cover,
      )!;
      card.querySelector<HTMLButtonElement>('button.play')!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, element, window, cardColours, press };
  };

  it('every card’s Play has its own album’s colours, even when nothing plays', async () => {
    const { cardColours } = await open();
    const cards = cardColours();
    expect(cards.length).toBeGreaterThan(16);
    for (const card of cards) {
      expect(card.primary).toBe(card.cover ? fakePalette(card.cover).primary : 'var(--mat-sys-tertiary)');
    }
  });

  it('the hero, a card too, has its own', async () => {
    const { element } = await open();
    const hero = element.querySelector<HTMLElement>('.hero')!;
    expect(hero.getAttribute('data-album-palette')).toBe('cover');
  });

  it('before any Play the window has the theme’s cyan: no palette of its own', async () => {
    const { window } = await open();
    expect(window.style.getPropertyValue('--mat-sys-primary')).toBe('');
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe('');
  });

  it('after a Play the window takes that album’s palette: the bar’s Play, the wave, the accents', async () => {
    const { window, cardColours, press } = await open();
    const cover = cardColours().find((card) => card.cover)!.cover;
    await press(cover);
    const palette = fakePalette(cover);
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(palette.primary);
    expect(window.style.getPropertyValue('--lenzi-album-on-primary')).toBe(palette.onPrimary);
    expect(window.style.getPropertyValue('--mat-sys-primary')).toBe(palette.primary);
  });

  it('the cards’ Plays keep their own colours after the window changes', async () => {
    const { cardColours, press } = await open();
    const before = cardColours();
    await press(before.find((card) => card.cover)!.cover);
    expect(cardColours()).toEqual(before);
  });

  it('paused, the colours stay; another album, its colours', async () => {
    const { window, cardColours, press } = await open();
    const [first, second] = cardColours()
      .map((card) => card.cover)
      .filter((cover, i, all) => cover && all.indexOf(cover) === i);
    await press(first!);
    await press(first!); // pause
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(fakePalette(first!).primary);
    await press(second!);
    expect(window.style.getPropertyValue('--lenzi-album-primary')).toBe(fakePalette(second!).primary);
  });

  it('two ways of how far it goes, each with its "Choose this" and its notes; B tints the window, A only the accents', async () => {
    const { fixture, element, window, cardColours, press } = await open();
    const colourings = Array.from(element.querySelectorAll('.colouring'));
    expect(colourings.map((c) => c.querySelector('.name')?.textContent)).toEqual(COLOURINGS.map((c) => c.name));
    for (const colouring of colourings) {
      expect(colouring.querySelector('app-choose-button')).not.toBeNull();
      expect(colouring.querySelector('app-mockup-comment')).not.toBeNull();
    }
    await press(cardColours().find((card) => card.cover)!.cover);
    expect(window.style.backgroundColor).toContain('color-mix');
    (fixture.componentInstance as unknown as { pickedColouring: { set(v: string): void } }).pickedColouring.set('accents');
    fixture.detectChanges();
    expect(window.style.backgroundColor).toBe('');
    expect(window.style.getPropertyValue('--mat-sys-primary')).not.toBe('');
  });

  it('B turns the scene’s lamps to the album’s hue; no palette, the scene as it is', () => {
    expect(sceneIn(SPOWK_CYAN_SCENE, null)).toBe(SPOWK_CYAN_SCENE);
    const recoloured = sceneIn(SPOWK_CYAN_SCENE, fakePalette('covers/a.jpg'));
    expect(recoloured.blobs.length).toBe(SPOWK_CYAN_SCENE.blobs.length);
    expect(JSON.stringify(recoloured.blobs)).not.toContain('#00a5b8');
  });
});
