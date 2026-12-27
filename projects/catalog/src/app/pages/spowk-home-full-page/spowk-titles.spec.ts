import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { LenziMarquee } from '@lenzi/ui-kit';
import { LenziMediaCard } from '@lenzi/ui-kit/media';

import { SpowkHomeFullPage } from './spowk-home-full-page';

/**
 * Spowk's titles on one line (lenzi, 2026-12-15: "la cosa di titoli troppo lunghi"): every card's (the strip, the
 * mosaics, the low cards, the small squares), the hero's and the artists' are a LenziMarquee, never cut with "…"; when
 * they slide is picked at the top of /spowk-app and kept as /marquee's choice, always until then.
 */
describe('Spowk home titles', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { only: true } } } });
  });

  const open = () => {
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  it('every title on the home is a marquee: the cards’, the hero’s, the artists’', () => {
    const { element } = open();
    const window = element.querySelector('.whole .window')!;
    const cards = Array.from(window.querySelectorAll('lenzi-media-card'));
    expect(cards.length).toBeGreaterThan(10);
    for (const card of cards) expect(card.querySelector('.title')?.localName).toBe('lenzi-marquee');
    expect(window.querySelector('.hero-title')?.localName).toBe('lenzi-marquee');
    const artists = Array.from(window.querySelectorAll('.artist .title'));
    expect(artists.length).toBeGreaterThan(0);
    for (const artist of artists) expect(artist.localName).toBe('lenzi-marquee');
  });

  it('a picker at the top says when they slide, always until one is chosen, with its "Choose this" for /marquee', () => {
    const { fixture, element } = open();
    const picker = element.querySelector('app-picker-field[label="Title motion"]')!;
    expect(picker.querySelector('lenzi-glass-segmented')?.getAttribute('label')).toBe('Title motion');
    expect(picker.querySelector('app-choose-button')).not.toBeNull();
    const motions = () => fixture.debugElement.queryAll(By.directive(LenziMediaCard)).map((card) => (card.componentInstance as LenziMediaCard).titleMotion());
    expect(new Set(motions())).toEqual(new Set(['always']));

    (fixture.componentInstance as unknown as { pickedTitleMotion: { set(value: string): void } }).pickedTitleMotion.set('playing');
    fixture.detectChanges();
    expect(new Set(motions())).toEqual(new Set(['playing']));
    // nothing plays: no title slides, the hero's and the artists' neither
    const running = fixture.debugElement.queryAll(By.directive(LenziMarquee)).map((marquee) => (marquee.componentInstance as LenziMarquee).running());
    expect(running.every((on) => !on)).toBe(true);
  });
});
