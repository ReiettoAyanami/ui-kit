import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { MOSAICS, SpowkMosaicPage } from './spowk-mosaic-page';

describe('SpowkMosaicPage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  const open = () => {
    const fixture = TestBed.createComponent(SpowkMosaicPage);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  it('three mosaics, each with its "Choose this" and its notes, both sections in each, the cards filling their cells', () => {
    const { element } = open();
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(MOSAICS.map((mosaic) => mosaic.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(3);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(3);
    for (const proposal of proposals) {
      expect(proposal.querySelectorAll('.section-title').length).toBe(2);
      expect(proposal.querySelectorAll('.mosaic lenzi-media-card.fill').length).toBe(16);
    }
    expect(element.querySelectorAll('.dock lenzi-player-bar').length).toBe(1);
  });

  it('A lays its cards on its pattern', () => {
    const { element } = open();
    const cells = Array.from(element.querySelectorAll<HTMLElement>('.bento .cell')).slice(0, 8);
    expect(cells.map((cell) => cell.style.gridArea.split(' ')[0])).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  });

  it('B: the card played grows into its section’s big one', () => {
    const { fixture, element } = open();
    const section = () => element.querySelector('.playing')!;
    expect(section().querySelector('.cell.big lenzi-media-card')?.getAttribute('aria-label')).toBe('Violet');
    const third = section().querySelectorAll('.cell')[2]!;
    const title = third.querySelector('lenzi-media-card')!.getAttribute('aria-label');
    (third.querySelector('.play') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(section().querySelector('.cell.big lenzi-media-card')?.getAttribute('aria-label')).toBe(title);
  });

  it('C tilts each item the same way every time, within 4 degrees', () => {
    const { element } = open();
    const tilts = Array.from(element.querySelectorAll<HTMLElement>('.collage .cell')).map((cell) => parseFloat(cell.style.getPropertyValue('--tilt')));
    expect(tilts.every((tilt) => Math.abs(tilt) <= 4)).toBe(true);
    expect(open().element.querySelector<HTMLElement>('.collage .cell')!.style.getPropertyValue('--tilt')).toBe(
      element.querySelector<HTMLElement>('.collage .cell')!.style.getPropertyValue('--tilt'),
    );
  });
});
