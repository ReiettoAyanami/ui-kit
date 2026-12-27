import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FADES, SpowkFadePage } from './spowk-fade-page';

describe('SpowkFadePage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('the strip once per fade, each with its "Choose this" and its notes, its cards on that fade', () => {
    const fixture = TestBed.createComponent(SpowkFadePage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(FADES.map((fade) => fade.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(FADES.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(FADES.length);
    // side by side: the same card once per fade, as the home's (low cards L), another cover picked for all
    const compared = () => Array.from(element.querySelectorAll('.compare lenzi-media-card'));
    expect(compared().map((card) => card.getAttribute('data-fade'))).toEqual(FADES.map((fade) => fade.key));
    expect(new Set(Array.from(element.querySelectorAll('lenzi-media-card'), (card) => card.getAttribute('data-low')))).toEqual(new Set(['slim']));
    expect(new Set(compared().map((card) => card.getAttribute('aria-label')))).toEqual(new Set(['Low Tide']));
    fixture.componentInstance['sampleId'].set('al-violet');
    fixture.detectChanges();
    expect(new Set(compared().map((card) => card.getAttribute('aria-label')))).toEqual(new Set(['Violet']));
    FADES.forEach((fade, i) => {
      const cards = Array.from(proposals[i]!.querySelectorAll('lenzi-media-card'));
      expect(cards.length).toBeGreaterThan(0);
      expect(new Set(cards.map((card) => card.getAttribute('data-fade')))).toEqual(new Set([fade.key]));
    });
  });
});
