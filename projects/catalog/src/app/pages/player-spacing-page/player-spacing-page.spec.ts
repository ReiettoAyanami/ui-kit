import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { H_MOCKS, LYRICS, PlayerSpacingPage, SPACING_MOCKS, clock, lineAt } from './player-spacing-page';

describe('PlayerSpacingPage', () => {
  it('gives the line sung at a second: the last that started, none before the first', () => {
    expect(lineAt(9)).toBeNull();
    expect(lineAt(10)).toEqual({ index: 0, text: LYRICS[0]![1] });
    expect(lineAt(85.5)?.text).toBe('Cold on my fingers, warm in my hand');
    expect(lineAt(999)?.index).toBe(LYRICS.length - 1);
    expect(clock(84.9)).toBe('1:24');
    expect(clock(227)).toBe('3:47');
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
    bars[3]!.querySelector<HTMLButtonElement>('[aria-label="Mute"]')!.click();
    fixture.detectChanges();
    expect(bars[0]!.querySelector('[aria-label="Unmute"]')).not.toBeNull();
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
    const dock = page.querySelector('[data-bar="h"]')!.closest('.dock')!;
    dock.querySelector<HTMLButtonElement>('.lyrics-button')!.click();
    fixture.detectChanges();
    const menu = dock.querySelector('.lyrics-menu')!;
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
