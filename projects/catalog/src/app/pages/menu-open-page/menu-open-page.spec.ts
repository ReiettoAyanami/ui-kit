import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MenuOpenPage, morphBox, smooth, springStep } from './menu-open-page';

describe('MenuOpenPage', () => {
  it('a spring comes to rest where it goes; with a bounce it passes it first, without one it does not', () => {
    const run = (damping: number) => {
      let state = { x: 0, v: 0, target: 1 };
      let most = 0;
      for (let i = 0; i < 120; i++) {
        state = springStep(state, 1 / 60, 0.5, damping);
        most = Math.max(most, state.x);
      }
      return { state, most };
    };
    expect(run(0.85).state).toEqual({ x: 1, v: 0, target: 1 });
    expect(run(0.85).most).toBeGreaterThan(1);
    expect(run(1).most).toBeLessThanOrEqual(1);
  });

  it('turns from where it is when it is pressed again on its way', () => {
    let state = { x: 0, v: 0, target: 1 };
    for (let i = 0; i < 6; i++) state = springStep(state, 1 / 60, 0.5, 0.85);
    const halfway = state.x;
    state = springStep({ ...state, target: 0 }, 1 / 60, 0.5, 0.85);
    expect(state.x).toBeGreaterThan(halfway - 0.2);
    expect(state.x).toBeGreaterThan(0);
  });

  it('goes from the button to the menu, its middle on a line between theirs', () => {
    const button = { x: 100, y: 300, width: 40, height: 40 };
    const menu = { x: 60, y: 60, width: 240, height: 192 };
    expect(morphBox(button, menu, 0)).toEqual(button);
    expect(morphBox(button, menu, 1)).toEqual(menu);
    const half = morphBox(button, menu, 0.5);
    expect(half.x + half.width / 2).toBe(150);
    expect(half.width).toBe(140);
    expect(smooth(0, 0.35, 0)).toBe(0);
    expect(smooth(0, 0.35, 1)).toBe(1);
  });

  it('opens one menu at a time, closes on Esc, and draws the slash when muted', async () => {
    const fixture: ComponentFixture<MenuOpenPage> = TestBed.createComponent(MenuOpenPage);
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const more = page.querySelector<HTMLButtonElement>('[aria-label="More"]')!;
    const volume = page.querySelector<HTMLButtonElement>('.side [aria-label="Volume"]')!;
    more.click();
    fixture.detectChanges();
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(more.classList).toContain('x');
    volume.click();
    fixture.detectChanges();
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(volume.getAttribute('aria-expanded')).toBe('true');
    expect(more.classList).not.toContain('x');
    expect(volume.classList).toContain('x');
    page.querySelector<HTMLButtonElement>('[aria-label="Mute"]')!.click();
    fixture.detectChanges();
    expect(volume.querySelector('svg.speaker')!.classList).toContain('muted');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(volume.getAttribute('aria-expanded')).toBe('false');
  });
});
