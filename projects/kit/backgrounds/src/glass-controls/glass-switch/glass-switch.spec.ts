import { TestBed } from '@angular/core/testing';

import { LenziGlassSwitch, OVERSHOOT, SWITCH_GLASS } from './glass-switch';

describe('LenziGlassSwitch', () => {
  function make(checked = false) {
    const fixture = TestBed.createComponent(LenziGlassSwitch);
    fixture.componentRef.setInput('label', 'Notifications');
    fixture.componentRef.setInput('checked', checked);
    fixture.detectChanges();
    const track = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.track')!;
    const press = (type: string, x = 0) => track.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientX: x }));
    return { fixture, track, press };
  }

  it('is a switch with its name and state', () => {
    const { track } = make(true);
    expect(track.getAttribute('role')).toBe('switch');
    expect(track.getAttribute('aria-label')).toBe('Notifications');
    expect(track.getAttribute('aria-checked')).toBe('true');
    expect(track.classList.contains('on')).toBe(true);
  });

  it('a tap switches it; held, the thumb is glass', () => {
    const { fixture, track, press } = make();
    press('pointerdown');
    fixture.detectChanges();
    expect(track.classList.contains('active')).toBe(true);
    press('pointerup');
    fixture.detectChanges();
    expect(fixture.componentInstance.checked()).toBe(true);
    expect(track.getAttribute('aria-checked')).toBe('true');
  });

  it('a drag puts it where it is let go', () => {
    const { fixture, press } = make(true);
    press('pointerdown', 100);
    press('pointermove', 60);
    press('pointerup', 60);
    fixture.detectChanges();
    expect(fixture.componentInstance.checked()).toBe(false);
  });

  it('dragged far past an end, the thumb goes at most a little over half of itself past it', () => {
    const { fixture, track, press } = make(true);
    // the test's window lays nothing out: a track 64 by 28
    Object.defineProperty(track, 'clientWidth', { configurable: true, value: 64 });
    Object.defineProperty(track, 'clientHeight', { configurable: true, value: 28 });
    const travel = 64 - 28 * ((146 / 67) * 0.65 + (2 * 3.6) / 67);
    const most = 28 * (146 / 67) * 0.65 * OVERSHOOT;
    const at = () => Number((track.style.getPropertyValue('--lenzi-switch-at') || '0').trim());
    press('pointerdown', 0);
    press('pointermove', 40);
    fixture.detectChanges();
    const near = (at() - 1) * travel;
    press('pointermove', 4000);
    fixture.detectChanges();
    const far = (at() - 1) * travel;
    expect(near).toBeGreaterThan(0);
    expect(far).toBeGreaterThan(near);
    expect(far).toBeLessThanOrEqual(most + 0.001);
    press('pointerup', 4000);
    fixture.detectChanges();
    expect(fixture.componentInstance.checked()).toBe(true);
    expect(at()).toBe(1);
  });

  it('a click (Space, Enter, a screen reader) switches it; the click after a tap is that tap; disabled, nothing does', () => {
    const { fixture, track, press } = make();
    track.click();
    expect(fixture.componentInstance.checked()).toBe(true);
    press('pointerdown');
    press('pointerup');
    track.click();
    expect(fixture.componentInstance.checked()).toBe(false);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    track.click();
    expect(fixture.componentInstance.checked()).toBe(false);
  });
});

describe('the switch\'s glass, kube.io\'s (lenzi, 2026-12-01: "Io dall\'inizio ti avevo detto di implementarlo come questo")', () => {
  it('a lip bezel a quarter of its height round a flat middle, its rim showing what it bends, fine while held', () => {
    expect(SWITCH_GLASS.surface).toBe('lip');
    expect(SWITCH_GLASS.dome).toBe(false);
    expect(SWITCH_GLASS.bezel / 38).toBeCloseTo(0.26, 1);
    expect(SWITCH_GLASS.refraction).toBe(1);
    expect(SWITCH_GLASS.reflection).toBe(1);
    expect(SWITCH_GLASS.fine).toBe('held');
  });
});
