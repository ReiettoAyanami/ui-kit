import { TestBed } from '@angular/core/testing';

import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../../spowk-home-full-page/spowk-gateway-data';
import { SpowkPlayback } from '../../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicLayout } from './spowk-mosaic';

describe('SpowkMosaic', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [SpowkPlayback] }));

  const sections = [
    { title: 'Jump back in', cards: recentCards(RECENTLY_PLAYED).slice(0, 8) },
    { title: 'Your playlists', cards: MY_PLAYLISTS.slice(0, 8) },
  ];

  const open = (layout: SpowkMosaicLayout, edge?: string) => {
    const fixture = TestBed.createComponent(SpowkMosaic);
    fixture.componentRef.setInput('layout', layout);
    fixture.componentRef.setInput('sections', sections);
    if (edge) fixture.componentRef.setInput('edge', edge);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('each layout: says which on its host, the sections’ titles, their cards filling their cells', () => {
    for (const layout of ['bento', 'playing', 'collage'] as const) {
      const element = open(layout);
      expect(element.getAttribute('data-mosaic')).toBe(layout);
      expect(Array.from(element.querySelectorAll('.section-title')).map((title) => title.textContent)).toEqual(['Jump back in', 'Your playlists']);
      expect(element.querySelectorAll(`.mosaic.${layout} lenzi-media-card.fill`).length).toBe(16);
    }
  });

  it('the cards on the edge given, A’s line until then', () => {
    const edges = (element: HTMLElement) => new Set(Array.from(element.querySelectorAll('lenzi-media-card')).map((card) => card.getAttribute('data-edge')));
    expect(edges(open('bento'))).toEqual(new Set(['progress']));
    expect(edges(open('bento', 'soft'))).toEqual(new Set(['soft']));
  });

  it('the strip: no arrow while it all shows; ">" while short of its end, "<" once moved on, none of ">" at the end', () => {
    const fixture = TestBed.createComponent(SpowkMosaic);
    fixture.componentRef.setInput('layout', 'strip');
    fixture.componentRef.setInput('sections', [{ title: 'Playlists and albums', cards: sections[0]!.cards }]);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const strip = element.querySelector<HTMLElement>('.strip')!;
    expect(element.querySelector('.arrow')).toBeNull();
    const at = (left: number) => {
      Object.defineProperty(strip, 'scrollWidth', { configurable: true, value: 1600 });
      Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 600 });
      Object.defineProperty(strip, 'scrollLeft', { configurable: true, value: left });
      strip.dispatchEvent(new Event('scroll'));
      fixture.detectChanges();
      return Array.from(element.querySelectorAll('.arrow')).map((arrow) => arrow.textContent?.trim());
    };
    expect(at(0)).toEqual(['chevron_right']);
    expect(at(400)).toEqual(['chevron_left', 'chevron_right']);
    expect(at(1000)).toEqual(['chevron_left']);
  });
});
