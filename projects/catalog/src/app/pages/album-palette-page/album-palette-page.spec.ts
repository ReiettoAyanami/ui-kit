import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ALBUMS, AlbumPalettePage, PROPOSALS } from './album-palette-page';

describe('AlbumPalettePage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  const open = () => {
    const fixture = TestBed.createComponent(AlbumPalettePage);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  it('a row of palette per cover, each carrying the album variables', () => {
    const { element } = open();
    const rows = Array.from(element.querySelectorAll<HTMLElement>('.palettes .row'));
    expect(rows.length).toBe(ALBUMS.length);
    // jsdom reads no picture: every row has the theme's cyan, the variables always there
    for (const row of rows) expect(row.style.getPropertyValue('--lenzi-album-primary')).toBe('var(--mat-sys-tertiary)');
  });

  it('every proposal with its "Choose this", its notes, a card per cover and a bar', () => {
    const { element } = open();
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((p) => p.querySelector('.name')?.textContent)).toEqual(PROPOSALS.map((p) => p.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(PROPOSALS.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(PROPOSALS.length);
    for (const proposal of proposals) {
      expect(proposal.querySelectorAll('.card').length).toBe(ALBUMS.length);
      expect(proposal.querySelectorAll('.bar .play').length).toBe(1);
    }
  });

  it('a card’s Play puts its album on the bars, playing', () => {
    const { fixture, element } = open();
    const second = element.querySelectorAll<HTMLButtonElement>('.proposal .card .play')[1]!;
    second.click();
    fixture.detectChanges();
    expect(element.querySelector('.bar-title')?.textContent).toBe(ALBUMS[1]!.name);
    expect(element.querySelector('.bar .play mat-icon')?.textContent?.trim()).toBe('pause');
  });
});
