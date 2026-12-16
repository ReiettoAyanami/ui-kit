import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { STRIPS, SpowkStripPage } from './spowk-strip-page';

describe('SpowkStripPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('the strip once per proposal, each with its "Choose this" and notes; mosaic A in both, only T fitted', () => {
    const fixture = TestBed.createComponent(SpowkStripPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(STRIPS.map((strip) => strip.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(STRIPS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(STRIPS.length);
    STRIPS.forEach((strip, i) => {
      const pages = Array.from(proposals[i]!.querySelectorAll('.strip-page.bento'));
      expect(pages.length).toBeGreaterThan(0);
      expect(pages.every((page) => page.classList.contains('fit') === (strip.key === 'fit'))).toBe(true);
    });
  });
});
