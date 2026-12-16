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
    FADES.forEach((fade, i) => {
      const cards = Array.from(proposals[i]!.querySelectorAll('lenzi-media-card'));
      expect(cards.length).toBeGreaterThan(0);
      expect(new Set(cards.map((card) => card.getAttribute('data-fade')))).toEqual(new Set([fade.key]));
    });
  });
});
