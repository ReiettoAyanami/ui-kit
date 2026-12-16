// Spowk's home without the server of the choices (lenzi, 2026-12-15: "default mosaico B"; "senza server la pagina deve
// somigliare a quella con le scelte, non a Now"): the page's own defaults are lenzi's choices. In a test no choice
// arrives (HttpClientTesting answers nothing), as with the server off.
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';

import { SPOWK_CHOSEN, SpowkHomeFullPage } from './spowk-home-full-page';

describe('Spowk home without the choices: lenzi’s, not Now', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { only: true } } } });
  });

  it('the choices kept in .kit/choices.json on 2026-12-15', () => {
    expect(SPOWK_CHOSEN).toEqual({ edge: 'dots', lower: 'playing', low: 'slim', crop: 'focus', colouring: 'background' });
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
});
