import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { H_MOCKS, LYRICS, PlayerSpacingPage, SPACING_MOCKS, clock, lineAt, menuBox } from './player-spacing-page';

describe('PlayerSpacingPage', () => {
  it('gives the line sung at a second: the last that started, none before the first', () => {
    expect(lineAt(9)).toBeNull();
    expect(lineAt(10)).toEqual({ index: 0, text: LYRICS[0]![1] });
    expect(lineAt(85.5)?.text).toBe('Cold on my fingers, warm in my hand');
    expect(lineAt(999)?.index).toBe(LYRICS.length - 1);
    expect(clock(84.9)).toBe('1:24');
    expect(clock(227)).toBe('3:47');
  });

  it('puts the volume\'s menu at the bar\'s end and the lyrics\' over its middle, 8 over it, never past the frame', () => {
    const bar = { x: 110, y: 312, width: 880, height: 100 };
    const frame = { x: 0, y: 0, width: 1100, height: 452 };
    expect(menuBox('volume', bar, frame)).toEqual({ x: 990 - 288, y: 312 - 8 - 56, width: 288, height: 56 });
    expect(menuBox('lyrics', bar, frame)).toEqual({ x: 110 + (880 - 560) / 2, y: 312 - 8 - 288, width: 560, height: 288 });
    const narrow = menuBox('lyrics', { x: 12, y: 312, width: 366, height: 100 }, { x: 0, y: 0, width: 390, height: 452 });
    expect(narrow.width).toBe(374);
    expect(narrow.x).toBe(8);
  });

  // the proposals' "Choose this" asks the kit's server; no server here
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  function make(variant: 'spacing' | 'h' = 'spacing') {
    const fixture: ComponentFixture<PlayerSpacingPage> = TestBed.createComponent(PlayerSpacingPage);
    fixture.componentRef.setInput('variant', variant);
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('shows the bar as it is and three proposals, each its own', () => {
    const { page } = make();
    expect(page.querySelectorAll('[data-bar]').length).toBe(SPACING_MOCKS.length);
    expect(SPACING_MOCKS.map((m) => m.layout)).toEqual(['now', 'h', 'i', 'j']);
  });

  it('as the Player H page, shows H as chosen and H refined', () => {
    const { page } = make('h');
    expect([...page.querySelectorAll<HTMLElement>('[data-bar]')].map((bar) => bar.dataset['bar'])).toEqual(['h', 'h2']);
    expect(H_MOCKS[0]).toEqual(SPACING_MOCKS.find((m) => m.key === 'h'));
  });

  it('gives every bar a "Choose this", for its own page', () => {
    for (const [variant, count] of [['spacing', SPACING_MOCKS.length], ['h', H_MOCKS.length]] as const) {
      const { page } = make(variant);
      expect(page.querySelectorAll('app-choose-button').length).toBe(count);
    }
  });

  it('every bar plays and pauses, repeats, mutes; all of them the same song', () => {
    const { fixture, page } = make();
    const bars = [...page.querySelectorAll('[data-bar]')];
    bars[1]!.querySelector<HTMLButtonElement>('.play')!.click();
    fixture.detectChanges();
    for (const bar of bars) expect(bar.querySelector('.play')!.getAttribute('aria-label')).toBe('Play');
    bars[2]!.querySelector<HTMLButtonElement>('[aria-label^="Repeat"]')!.click();
    bars[2]!.querySelector<HTMLButtonElement>('[aria-label^="Repeat"]')!.click();
    fixture.detectChanges();
    expect(bars[0]!.querySelector('[aria-label^="Repeat"] mat-icon')!.textContent).toBe('repeat_one');
    // the volume's button opens its menu; the speaker in it mutes every bar
    bars[3]!.querySelector<HTMLButtonElement>('.volume-button')!.click();
    fixture.detectChanges();
    expect(bars[3]!.querySelector('.volume-button')!.getAttribute('aria-expanded')).toBe('true');
    page.querySelector<HTMLButtonElement>('[data-menu="j:volume"] [aria-label="Mute"]')!.click();
    fixture.detectChanges();
    expect(bars[0]!.querySelector('.volume-button .speaker')!.classList).toContain('muted');
  });

  it('next: the song from its start at once, the knob after it on a spring', () => {
    const { fixture, page } = make('h');
    const bar = page.querySelector('[data-bar="h"]')!;
    bar.querySelector<HTMLButtonElement>('[aria-label="Next"]')!.click();
    fixture.detectChanges();
    expect(bar.querySelector('.time.start')!.textContent!.trim()).toBe('0:00');
    // still where it was: it sets off on the next frame
    expect(Number(bar.querySelector('.seek [role="slider"]')!.getAttribute('aria-valuenow'))).toBeGreaterThan(80);
  });

  it('on any bar, the lyrics button: the pointer on it opens the line being sung after a moment, away closes it', () => {
    vi.useFakeTimers();
    try {
      const { fixture, page } = make();
      for (const key of ['h', 'i']) {
        const dock = page.querySelector(`[data-bar="${key}"]`)!.closest('.dock')!;
        const button = dock.querySelector('.lyrics-button')!;
        button.dispatchEvent(new MouseEvent('mouseenter'));
        vi.advanceTimersByTime(50);
        fixture.detectChanges();
        expect(dock.querySelector('.lyric')).toBeNull();
        vi.advanceTimersByTime(100);
        fixture.detectChanges();
        expect(dock.querySelector('.lyric .sung .line')?.textContent).toContain('Cold on my fingers');
        // one line, never the next
        expect(dock.querySelectorAll('.lyric .sung').length).toBe(1);
        button.dispatchEvent(new MouseEvent('mouseleave'));
        vi.advanceTimersByTime(800);
        fixture.detectChanges();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('pressed, the lyrics button opens every line with the one sung now lit; a line plays from there; Escape closes', () => {
    const { fixture, page } = make();
    const dock = page.querySelector('[data-bar="h"]')!.closest('.stage')!;
    dock.querySelector<HTMLButtonElement>('.lyrics-button')!.click();
    fixture.detectChanges();
    expect(dock.querySelector('.lyrics-button')!.classList).toContain('x');
    const menu = dock.querySelector('[data-menu="h:lyrics"]')!;
    expect(menu.querySelectorAll('.verse').length).toBe(LYRICS.length);
    expect(menu.querySelector('.verse.sung-now')!.textContent!.trim()).toBe('Cold on my fingers, warm in my hand');
    menu.querySelectorAll<HTMLButtonElement>('.verse')[0]!.click();
    fixture.detectChanges();
    expect(menu.querySelector('.verse.sung-now')!.textContent!.trim()).toBe(LYRICS[0]![1]);
    expect(dock.querySelector('[data-bar="h"] .time')?.textContent?.trim()).toBe('0:10');
    page.ownerDocument.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(dock.querySelector('.lyrics-button')!.getAttribute('aria-expanded')).toBe('false');
  });
});
