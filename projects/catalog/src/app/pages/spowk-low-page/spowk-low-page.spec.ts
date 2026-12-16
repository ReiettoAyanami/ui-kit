import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LOWS, SpowkLowPage } from './spowk-low-page';

describe('SpowkLowPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('the strip once per proposal, each with its "Choose this" and its notes, its cards low as it says', () => {
    const fixture = TestBed.createComponent(SpowkLowPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(LOWS.map((low) => low.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(LOWS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(LOWS.length);
    LOWS.forEach((low, i) => {
      const mosaic = proposals[i]!.querySelector('app-spowk-mosaic')!;
      expect(mosaic.getAttribute('data-mosaic')).toBe(low.layout);
      const cards = Array.from(mosaic.querySelectorAll('lenzi-media-card'));
      expect(new Set(cards.map((card) => card.getAttribute('data-low')))).toEqual(new Set([low.low]));
    });
    // M: 7 a page, no low cell
    const tall = proposals[LOWS.findIndex((low) => low.layout === 'strip-tall')]!;
    expect(tall.querySelector('.strip-page.tall')!.querySelectorAll('lenzi-media-card').length).toBe(7);
  });
});
