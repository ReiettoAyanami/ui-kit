import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ARROWS, SpowkArrowsPage } from './spowk-arrows-page';

describe('SpowkArrowsPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('Now and three places for the arrows, each with its "Choose this", its notes and the strip with its arrows there', () => {
    const fixture = TestBed.createComponent(SpowkArrowsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(ARROWS.map((arrows) => arrows.key)).toEqual(['over', 'title', 'edge', 'hover']);
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(ARROWS.map((arrows) => arrows.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(ARROWS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(ARROWS.length);
    ARROWS.forEach((arrows, i) => {
      const proposal = proposals[i]!;
      expect(proposal.querySelector('app-spowk-mosaic')!.getAttribute('data-mosaic')).toBe('strip');
      expect(proposal.querySelector('lenzi-media-strip')!.getAttribute('data-arrows')).toBe(arrows.key);
      // as chosen on the whole home: low cards L, edge E
      const cards = Array.from(proposal.querySelectorAll('lenzi-media-card'));
      expect(new Set(cards.map((card) => card.getAttribute('data-low')))).toEqual(new Set(['slim']));
      expect(new Set(cards.map((card) => card.getAttribute('data-edge')))).toEqual(new Set(['dots']));
    });
  });

  it('the playing card’s colours round each strip, its arrows reading them', async () => {
    const fixture = TestBed.createComponent(SpowkArrowsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const stage = element.querySelector<HTMLElement>('.stage')!;
    expect(stage.getAttribute('data-album-palette')).toBe('theme');
    // a card without a cover: its Type cover's colours at once (no pixel read)
    const typeCard = Array.from(element.querySelectorAll<HTMLElement>('lenzi-media-card')).find((card) => !card.querySelector('lenzi-cover-art img'))!;
    typeCard.querySelector<HTMLButtonElement>('button.play')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(stage.getAttribute('data-album-palette')).toBe('cover');
    expect(stage.style.getPropertyValue('--lenzi-album-primary')).toBe(typeCard.style.getPropertyValue('--lenzi-album-primary'));
  });
});

describe('Spowk home: the strip’s arrows', () => {
  it('over the row, as now, until lenzi chooses on /spowk-arrows', async () => {
    const { ActivatedRoute } = await import('@angular/router');
    const { SpowkHomeFullPage } = await import('../spowk-home-full-page/spowk-home-full-page');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { data: { only: true } } } });
    const fixture = TestBed.createComponent(SpowkHomeFullPage);
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.whole .strip-block lenzi-media-strip')!.getAttribute('data-arrows')).toBe('over');
  });
});
