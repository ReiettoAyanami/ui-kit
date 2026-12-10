import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PLAYER_GLASSES, PlayerGlassPage } from './player-glass-page';

describe('PlayerGlassPage', () => {
  let fixture: ComponentFixture<PlayerGlassPage>;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PlayerGlassPage] }).compileComponents();
    fixture = TestBed.createComponent(PlayerGlassPage);
    await fixture.whenStable();
    page = fixture.nativeElement;
  });

  it('shows four bars of glass, each its own idea, with shuffle and repeat at the end', () => {
    expect(new Set(PLAYER_GLASSES.map((bar) => bar.name)).size).toBe(4);
    expect(page.querySelectorAll('[data-bar]').length).toBe(4);
    for (const bar of page.querySelectorAll('[data-bar]')) {
      expect(bar.querySelector('.glass.lenzi-liquid-glass')).not.toBeNull();
      expect(bar.querySelector('.side [aria-label="Shuffle"]')).not.toBeNull();
      expect(bar.querySelector('.side [aria-label="Repeat"]')).not.toBeNull();
      expect(bar.querySelector('.controls [aria-label="Shuffle"]')).toBeNull();
    }
  });

  it('opens the volume over its button, one bar at a time, and closes it again', async () => {
    expect(page.querySelectorAll('.pop').length).toBe(1);
    const buttons = page.querySelectorAll<HTMLButtonElement>('.side [aria-label="Volume"]');
    buttons[1].click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.pop').length).toBe(1);
    expect(buttons[1].getAttribute('aria-expanded')).toBe('true');
    expect(buttons[0].getAttribute('aria-expanded')).toBe('false');
    buttons[1].click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.pop').length).toBe(0);
  });
});
