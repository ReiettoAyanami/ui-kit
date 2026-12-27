import { TestBed } from '@angular/core/testing';

import { MY_PLAYLISTS, RECENTLY_PLAYED, recentCards } from '../../spowk-home-full-page/spowk-gateway-data';
import { SpowkPlayback } from '../../spowk-home-full-page/spowk-playback';
import { SpowkMosaic, SpowkMosaicLayout, spowkPlayingCells, spowkPlayingColumns, spowkPlayingRows } from './spowk-mosaic';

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

  // a window with no matchMedia (a test's jsdom, a server) and a view transition: Play still makes the card big, at once
  it('B: Play makes a card the big one, even where the window has no matchMedia', () => {
    const doc = document as unknown as { startViewTransition?: unknown };
    const view = window as unknown as { matchMedia?: unknown };
    const before = { transition: doc.startViewTransition, media: view.matchMedia };
    const transition = vi.fn((update: () => void) => update());
    doc.startViewTransition = transition;
    view.matchMedia = undefined;
    try {
      const element = open('playing');
      const third = sections[0]!.cards[2]!;
      const card = Array.from(element.querySelectorAll<HTMLElement>('lenzi-media-card')).find((c) => c.getAttribute('aria-label') === third.title)!;
      card.querySelector<HTMLButtonElement>('button.play')!.click();
      TestBed.tick();
      const first = element.querySelector<HTMLElement>('.mosaic.playing lenzi-media-card');
      expect(first?.getAttribute('aria-label')).toBe(third.title);
      expect(transition).not.toHaveBeenCalled();
    } finally {
      doc.startViewTransition = before.transition;
      view.matchMedia = before.media;
    }
  });
});

// lenzi, 2026-12-20: "Troppo grandi le schede": B's cells the size they have on a laptop at every width
describe('SpowkMosaic B: more columns, never larger cards', () => {
  const eight = Array.from({ length: 8 }, (_, i) => i);
  const width = (columns: number, mosaic: number) => (mosaic - (columns - 1) * 12) / columns;

  it('the columns nearest to cells of 262 px, 4 at the least: a laptop, 768 and a phone as before', () => {
    expect(spowkPlayingColumns(0, [8, 8])).toBe(4);
    expect(spowkPlayingColumns(608, [8, 8])).toBe(4);
    expect(spowkPlayingColumns(1091, [8, 8])).toBe(4);
    expect(spowkPlayingColumns(1712, [8, 8])).toBe(6);
    // every mosaic from a laptop's to a 2560 px screen's: cells 230 to 300 px wide
    for (let mosaic = 1091; mosaic <= 2352; mosaic += 37) {
      const columns = spowkPlayingColumns(mosaic, [8, 8]);
      expect(width(columns, mosaic)).toBeGreaterThan(230);
      expect(width(columns, mosaic)).toBeLessThan(300);
    }
  });

  it('every cell filled, rows exactly: the big one 2 by 2 first, one wide with cards enough, more wide ones with the catalog’s 8', () => {
    for (let columns = 4; columns <= 8; columns++) {
      const rows = spowkPlayingRows(columns);
      // a section with cards enough (Spotify's): columns × rows − 4 of them, one wide
      const many = spowkPlayingCells(Array.from({ length: 40 }, (_, i) => i), columns)!;
      expect(many.length).toBe(columns * rows - 4);
      expect(many.filter((cell) => cell.wide).length).toBe(1);
      expect(many[0]!.big).toBe(true);
      const area = (cells: { big: boolean; wide: boolean }[]) => cells.reduce((sum, cell) => sum + (cell.big ? 4 : cell.wide ? 2 : 1), 0);
      expect(area(many)).toBe(columns * rows);
    }
    // the catalog's 8: as before on a laptop (the 6th wide) and at 6 columns; 9 columns cannot be filled, 8 can
    expect(spowkPlayingCells(eight, 4)!.map((cell) => cell.wide)).toEqual([false, false, false, false, false, true, false, false]);
    expect(spowkPlayingCells(eight, 6)!.filter((cell) => cell.wide).length).toBe(1);
    expect(spowkPlayingCells(eight, 9)).toBeNull();
    expect(spowkPlayingCells(eight, 8)!.length).toBe(8);
    expect(spowkPlayingColumns(2352, [8, 8])).toBe(8);
  });

  it('drawn: as many columns as its width asks, its cells as the function says', () => {
    TestBed.configureTestingModule({ providers: [SpowkPlayback] });
    const fixture = TestBed.createComponent(SpowkMosaic);
    fixture.componentRef.setInput('layout', 'playing');
    fixture.componentRef.setInput('sections', [{ title: 'Jump back in', cards: recentCards(RECENTLY_PLAYED).slice(0, 8) }]);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    // jsdom has no ResizeObserver: a laptop's 4 columns, the 6th wide, as before
    expect(host.style.getPropertyValue('--spowk-playing-columns')).toBe('4');
    expect(Array.from(host.querySelectorAll('.playing .cell')).map((cell) => cell.classList.contains('wide'))).toEqual([false, false, false, false, false, true, false, false]);
    (fixture.componentInstance as unknown as { width: { set: (width: number) => void } }).width.set(2352);
    fixture.detectChanges();
    expect(host.style.getPropertyValue('--spowk-playing-columns')).toBe('8');
    expect(host.querySelectorAll('.playing .cell').length).toBe(8);
    expect(host.querySelectorAll('.playing .cell.wide').length).toBe(5);
  });
});
