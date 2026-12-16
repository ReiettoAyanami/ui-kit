import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CARDS, MarqueePage, PROPOSALS } from './marquee-page';

describe('MarqueePage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  function page() {
    const fixture = TestBed.createComponent(MarqueePage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const running = (card: string) => {
      const marquee = element.querySelector(`[data-card="${card}"] lenzi-marquee`)!;
      return fixture.debugElement.query((node) => node.nativeElement === marquee).componentInstance.running() as boolean;
    };
    return { fixture, element, running };
  }

  it('the cards once per proposal, each proposal with its "Choose this" and its notes, every title a marquee', () => {
    const { element } = page();
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(PROPOSALS.map((proposal) => proposal.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(PROPOSALS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(PROPOSALS.length);
    for (const proposal of proposals) {
      expect(Array.from(proposal.querySelectorAll('lenzi-marquee')).map((title) => title.textContent?.trim())).toEqual(CARDS.map((card) => card.title));
    }
  });

  it('A slides always; B only the card pointed at; C only the card that plays', () => {
    const { fixture, element, running } = page();
    expect(running('always/0')).toBe(true);
    expect(running('hover/0')).toBe(false);
    expect(running('playing/0')).toBe(false);

    element.querySelector('[data-card="hover/1"]')!.dispatchEvent(new Event('pointerenter'));
    (element.querySelector('[data-card="playing/2"] .play') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(running('hover/1')).toBe(true);
    expect(running('hover/0')).toBe(false);
    expect(running('playing/2')).toBe(true);
    expect(running('playing/1')).toBe(false);

    element.querySelector('[data-card="hover/1"]')!.dispatchEvent(new Event('pointerleave'));
    fixture.detectChanges();
    expect(running('hover/1')).toBe(false);
  });
});
