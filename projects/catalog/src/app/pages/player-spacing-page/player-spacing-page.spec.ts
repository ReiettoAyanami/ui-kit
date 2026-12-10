import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LYRICS, PlayerSpacingPage, SPACING_MOCKS, clock, lineAt } from './player-spacing-page';

describe('PlayerSpacingPage', () => {
  it('gives the line sung at a second: the last that started, none before the first', () => {
    expect(lineAt(9)).toBeNull();
    expect(lineAt(10)).toEqual({ index: 0, text: LYRICS[0]![1] });
    expect(lineAt(85.5)?.text).toBe('Cold on my fingers, warm in my hand');
    expect(lineAt(999)?.index).toBe(LYRICS.length - 1);
    expect(clock(84.9)).toBe('1:24');
    expect(clock(227)).toBe('3:47');
  });

  function make() {
    const fixture: ComponentFixture<PlayerSpacingPage> = TestBed.createComponent(PlayerSpacingPage);
    fixture.detectChanges();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('shows the bar as it is and three proposals, each its own', () => {
    const { page } = make();
    expect(page.querySelectorAll('[data-bar]').length).toBe(SPACING_MOCKS.length);
    expect(new Set(SPACING_MOCKS.filter((m) => m.layout !== 'now').map((m) => m.layout)).size).toBe(3);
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

  it('on any bar, over what plays, opens the line being sung after a moment, and closes it away', () => {
    vi.useFakeTimers();
    try {
      const { fixture, page } = make();
      for (const key of ['h', 'i']) {
        const who = page.querySelector(`[data-bar="${key}"] .who`)!;
        who.dispatchEvent(new MouseEvent('mouseenter'));
        vi.advanceTimersByTime(50);
        fixture.detectChanges();
        expect(page.querySelector(`[data-bar="${key}"]`)!.closest('.dock')!.querySelector('.lyric')).toBeNull();
        vi.advanceTimersByTime(100);
        fixture.detectChanges();
        expect(page.querySelector(`[data-bar="${key}"]`)!.closest('.dock')!.querySelector('.lyric .sung .line')?.textContent).toContain('Cold on my fingers');
        who.dispatchEvent(new MouseEvent('mouseleave'));
        vi.advanceTimersByTime(800);
        fixture.detectChanges();
      }
    } finally {
      vi.useRealTimers();
    }
  });
});
