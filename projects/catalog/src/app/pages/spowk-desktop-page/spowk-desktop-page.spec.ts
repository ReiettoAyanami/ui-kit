import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LENZI_MEDIA_STRIP_GRID_FROM, LENZI_PALETTE_READER, LenziPalette } from '@lenzi/ui-kit/media';

import { SpowkDesktopPage } from './spowk-desktop-page';
import { DESKTOPS } from './spowk-desktops';

const PALETTE: LenziPalette = { source: '#aa5500', primary: '#ffb380', onPrimary: '#301000', container: '#703000', onContainer: '#ffe0d0', tint: '#402010', contrast: 9, corrected: [], hue: 30 };

// lenzi, 2026-12-19: "non é che se l'interfaccia deve girare anche su mobile poi su web dev'essere una striscia
// orizzontale": the strip on a phone, three grids for a computer
describe('SpowkDesktopPage', () => {
  let wide = false;
  beforeEach(() => {
    wide = false;
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: wide && query.includes(`min-width: ${LENZI_MEDIA_STRIP_GRID_FROM}px`),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: LENZI_PALETTE_READER, useValue: () => Promise.resolve(PALETTE) }],
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const open = () => {
    const fixture = TestBed.createComponent(SpowkDesktopPage);
    fixture.detectChanges();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const stage = (key: string) => element.querySelector<HTMLElement>(`.stage[data-desktop="${key}"]`)!;
    return { fixture, element, stage };
  };

  it('Now and three ways, each with its "Choose this", its notes and Recently played with the section', () => {
    const { element } = open();
    expect(DESKTOPS.map((desktop) => desktop.key)).toEqual(['strip', 'down', 'beside', 'row']);
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(DESKTOPS.map((desktop) => desktop.name));
    for (const proposal of proposals) {
      expect(proposal.querySelector('app-choose-button')).not.toBeNull();
      expect(proposal.querySelector('app-mockup-comment')).not.toBeNull();
      expect(proposal.querySelector('.hero')).not.toBeNull();
      expect(proposal.querySelector('.artists-block')).not.toBeNull();
      expect(proposal.querySelector('.shelf lenzi-media-strip')).not.toBeNull();
    }
    expect(DESKTOPS.slice(1).every((desktop) => desktop.note.includes('1024 px'))).toBe(true);
  });

  it('below 1024 px of window every one is the strip, all its cards in pages of 8, no Show more', () => {
    const { element } = open();
    for (const strip of Array.from(element.querySelectorAll('lenzi-media-strip'))) {
      expect(strip.hasAttribute('data-grid')).toBe(false);
      expect(strip.querySelectorAll('.strip-page').length).toBe(2);
      expect(strip.querySelectorAll('lenzi-media-card').length).toBe(16);
    }
    expect(element.querySelector('.more')).toBeNull();
  });

  it('from 1024 px: A a block of 8 in A’s pattern, B six squares, C two full rows; Now still the strip', () => {
    wide = true;
    const { stage } = open();
    expect(stage('strip').querySelector('lenzi-media-strip')!.hasAttribute('data-grid')).toBe(false);
    expect(stage('down').querySelectorAll('.block-page').length).toBe(1);
    expect(stage('down').querySelectorAll('lenzi-media-card').length).toBe(8);
    expect(stage('beside').querySelectorAll('.square').length).toBe(6);
    expect(stage('row').querySelectorAll('.square').length).toBe(10);
    for (const key of ['down', 'beside', 'row']) {
      expect(stage(key).querySelector('lenzi-media-strip')!.hasAttribute('data-grid')).toBe(true);
      expect(stage(key).querySelector('.more')).not.toBeNull();
    }
  });

  it('Show more: A the next block, B a row of three, C two rows; gone once all show', () => {
    wide = true;
    const { fixture, stage } = open();
    const more = (key: string) => {
      stage(key).querySelector<HTMLButtonElement>('.more')!.click();
      fixture.detectChanges();
    };
    more('down');
    expect(stage('down').querySelectorAll('.block-page').length).toBe(2);
    expect(stage('down').querySelector('.more')).toBeNull();
    more('beside');
    expect(stage('beside').querySelectorAll('.square').length).toBe(9);
    more('row');
    expect(stage('row').querySelectorAll('.square').length).toBe(16);
    expect(stage('row').querySelector('.more')).toBeNull();
  });
});
