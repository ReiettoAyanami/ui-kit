import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SMALLS, SpowkSmallTitlePage } from './spowk-small-title-page';

describe('SpowkSmallTitlePage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('Now and three proposals, each with its "Choose this", its notes, the phone cells and the strip, every card on its `small`', () => {
    const fixture = TestBed.createComponent(SpowkSmallTitlePage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(SMALLS.map((small) => small.key)).toEqual(['beside', 'corner', 'stacked', 'cramped']);
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(SMALLS.map((small) => small.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(SMALLS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(SMALLS.length);
    SMALLS.forEach((small, i) => {
      const proposal = proposals[i]!;
      // the phone's cells at their own sizes
      const boxes = Array.from(proposal.querySelectorAll<HTMLElement>('.cells .box'));
      expect(boxes.map((box) => `${box.style.width}x${box.style.height}`)).toEqual(['105pxx112px', '105pxx112px', '165pxx150px', '220pxx112px']);
      expect(proposal.querySelector('app-spowk-mosaic')!.getAttribute('data-mosaic')).toBe('strip');
      const cards = Array.from(proposal.querySelectorAll('lenzi-media-card'));
      expect(cards.length).toBeGreaterThan(4);
      expect(new Set(cards.map((card) => card.getAttribute('data-small')))).toEqual(new Set([small.key]));
      // as chosen on the whole home: low cards L, edge E
      expect(new Set(cards.map((card) => card.getAttribute('data-low')))).toEqual(new Set(['slim']));
      expect(new Set(cards.map((card) => card.getAttribute('data-edge')))).toEqual(new Set(['dots']));
    });
  });
});
