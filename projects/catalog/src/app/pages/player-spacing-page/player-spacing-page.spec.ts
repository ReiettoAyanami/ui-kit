import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LYRICS, PlayerSpacingPage, SPACING_MOCKS, clock, lineAt } from './player-spacing-page';

describe('PlayerSpacingPage', () => {
  it('gives the line sung at a second: the last that started, none before the first', () => {
    expect(lineAt(59)).toBeNull();
    expect(lineAt(60)).toEqual({ index: 0, text: LYRICS[0]![1] });
    expect(lineAt(85.5)?.text).toBe('Hold it up, hold it up to the light');
    expect(lineAt(999)?.index).toBe(LYRICS.length - 1);
    expect(clock(84.9)).toBe('1:24');
    expect(clock(227)).toBe('3:47');
  });

  it('shows the bar as it is, three proposals each its own, and the two lyrics windows', async () => {
    const fixture: ComponentFixture<PlayerSpacingPage> = TestBed.createComponent(PlayerSpacingPage);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelectorAll('[data-bar]').length).toBe(SPACING_MOCKS.length);
    expect(new Set(SPACING_MOCKS.filter((m) => !m.lyric && m.layout !== 'now').map((m) => m.layout)).size).toBe(3);
    expect(SPACING_MOCKS.filter((m) => m.lyric).map((m) => m.lyric)).toEqual(['playing', 'wave']);
  });

  it('opens the lyrics over what plays after a moment, with the line sung now, and closes it away', async () => {
    vi.useFakeTimers();
    try {
      const fixture: ComponentFixture<PlayerSpacingPage> = TestBed.createComponent(PlayerSpacingPage);
      fixture.detectChanges();
      const page: HTMLElement = fixture.nativeElement;
      const who = page.querySelector('[data-bar="l1"] .who')!;
      who.dispatchEvent(new MouseEvent('mouseenter'));
      vi.advanceTimersByTime(50);
      fixture.detectChanges();
      expect(page.querySelector('.lyric')).toBeNull();
      vi.advanceTimersByTime(100);
      fixture.detectChanges();
      expect(page.querySelector('.lyric .sung .line')?.textContent).toContain('Hold it up');
      who.dispatchEvent(new MouseEvent('mouseleave'));
      vi.advanceTimersByTime(400);
      fixture.detectChanges();
      await fixture.whenStable();
      vi.advanceTimersByTime(400);
      fixture.detectChanges();
      expect(page.querySelector('[data-bar="l1"]')!.closest('.dock')!.querySelector('.lyric:not(.pop-out)')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
