// Spowk's home without the server of the choices (lenzi, 2026-12-15: "default mosaico B"; "senza server la pagina deve
// somigliare a quella con le scelte, non a Now"): the page's own defaults are lenzi's choices. In a test no choice
// arrives (HttpClientTesting answers nothing), as with the server off.
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';

import { SPOWK_FROST_LAYERS } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';
import { SPOWK_BEST_FADE, SPOWK_CHOSEN, SpowkHomeFullPage } from './spowk-home-full-page';

describe('Spowk home without the choices: lenzi’s, not Now', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { only: true } } } });
  });

  it('the choices kept in .kit/choices.json on 2026-12-15', () => {
    expect(SPOWK_CHOSEN).toEqual({ edge: 'dots', lower: 'playing', low: 'slim', crop: 'focus', colouring: 'background' });
  });

  // lenzi, 2026-12-20, on /spowk-frost-cost: "get the least costing one" (B)
  it('every card’s frost with one blur, B, and not the six of before', () => {
    expect(SPOWK_FROST_LAYERS).toBe(1);
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    const frosts = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.whole lenzi-media-card lenzi-frost.frost-top'));
    expect(frosts.length).toBeGreaterThan(16);
    expect(new Set(frosts.map((frost) => frost.querySelectorAll('.layer').length))).toEqual(new Set([SPOWK_FROST_LAYERS]));
  });

  it('mosaic A beside Recently played A, mosaic B under it, never the table', () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.whole .hero')).not.toBeNull();
    expect(element.querySelector('.whole .strip-block app-spowk-mosaic')?.getAttribute('data-mosaic')).toBe('strip');
    expect(element.querySelector('.whole app-spowk-mosaic.lower')?.getAttribute('data-mosaic')).toBe('playing');
    expect(element.querySelector('.whole .content > .grid')).toBeNull();
  });

  it('the cards on edge E, low cards L, the covers on their subject; the album’s colour on the accents and the background', () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const cards = Array.from(element.querySelectorAll('.whole lenzi-media-card'));
    expect(cards.length).toBeGreaterThan(16);
    expect(new Set(cards.map((card) => card.getAttribute('data-edge')))).toEqual(new Set(['dots']));
    expect(new Set(cards.map((card) => card.getAttribute('data-low')))).toEqual(new Set(['slim']));
    const page = fixture.componentInstance as unknown as { coverFit(): string; colouring(): string };
    expect(page.coverFit()).toBe('focus');
    expect(page.colouring()).toBe('background');
  });

  it('the fade, still open: S (two thirds, medium), not Now’s wall (lenzi, 2026-12-15: "i blur sono ancora dei muri")', () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    expect(SPOWK_BEST_FADE).toBe('two-thirds');
    const cards = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.whole lenzi-media-card'));
    expect(new Set(cards.map((card) => card.getAttribute('data-fade')))).toEqual(new Set(['two-thirds']));
  });
});

// the small titles on a phone (2026-12-17): open until lenzi chooses on /spowk-small-title, so the home keeps Now
describe('Spowk home: the small titles', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { only: true } } } });
  });

  it('Now (beside Play) until one is chosen; the picker Now / A / B / C; the pick reaches every card of both mosaics', () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const smalls = () => new Set(Array.from(element.querySelectorAll('.whole app-spowk-mosaic lenzi-media-card')).map((card) => card.getAttribute('data-small')));
    expect(smalls()).toEqual(new Set(['beside']));
    const page = fixture.componentInstance as unknown as { smalls: { value: string; label: string }[]; pickedSmall: { set(v: string): void } };
    expect(page.smalls.map((option) => option.label)).toEqual(['Now', 'A', 'B', 'C']);
    expect(element.querySelector('lenzi-glass-segmented[label="Small titles"]')).not.toBeNull();
    for (const small of ['corner', 'stacked', 'cramped']) {
      page.pickedSmall.set(small);
      fixture.detectChanges();
      expect(smalls()).toEqual(new Set([small]));
    }
  });

  it('the strip’s arrows over the row until chosen; the picker Now / A / B / C moves them', () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const arrows = () => element.querySelector('.whole .strip-block lenzi-media-strip')?.getAttribute('data-arrows');
    expect(arrows()).toBe('over');
    const page = fixture.componentInstance as unknown as { arrowOptions: { label: string }[]; pickedArrows: { set(v: string): void } };
    expect(page.arrowOptions.map((option) => option.label)).toEqual(['Now', 'A', 'B', 'C']);
    expect(element.querySelector('lenzi-glass-segmented[label="Strip arrows"]')).not.toBeNull();
    for (const place of ['title', 'edge', 'hover']) {
      page.pickedArrows.set(place);
      fixture.detectChanges();
      expect(arrows()).toBe(place);
    }
  });
});
