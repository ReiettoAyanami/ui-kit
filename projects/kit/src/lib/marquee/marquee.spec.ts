import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziMarquee, lenziMarqueeDistance, lenziMarqueeDuration, lenziMarqueeFade } from './marquee';

@Component({
  imports: [LenziMarquee],
  template: `<lenzi-marquee [running]="running()" [asked]="asked()" [pause]="1000" [speed]="40">Songs for the long drive home</lenzi-marquee>`,
})
class Host {
  readonly running = signal(true);
  readonly asked = signal(false);
}

describe('LenziMarquee', () => {
  const view = window as unknown as Record<string, unknown>;
  /** The line's width and its box's, px, as the test says. */
  const widths = { line: 300, box: 200 };
  let observers: (() => void)[];
  let reduced: boolean;
  const kept = new Map<string, PropertyDescriptor | undefined>();

  function stub(target: object, name: string, descriptor: PropertyDescriptor) {
    const key = `${target === HTMLElement.prototype ? 'html' : 'view'}.${name}`;
    if (!kept.has(key)) kept.set(key, Object.getOwnPropertyDescriptor(target, name));
    Object.defineProperty(target, name, { configurable: true, ...descriptor });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    observers = [];
    reduced = false;
    widths.line = 300;
    widths.box = 200;
    stub(HTMLElement.prototype, 'offsetWidth', { get(this: HTMLElement) { return this.classList.contains('line') ? widths.line : 0; } });
    stub(HTMLElement.prototype, 'clientWidth', { get(this: HTMLElement) { return this.localName === 'lenzi-marquee' ? widths.box : 0; } });
    // a browser that moves things (jsdom has no Web Animations: there it stands still)
    stub(HTMLElement.prototype, 'animate', { writable: true, value: () => { throw new Error('moved by the browser, not by the clock'); } });
    stub(view, 'ResizeObserver', {
      writable: true,
      value: class {
        constructor(callback: () => void) {
          observers.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    });
    stub(view, 'matchMedia', {
      writable: true,
      value: (query: string) => ({ matches: reduced && query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    for (const [key, descriptor] of kept) {
      const [where, name] = key.split('.') as [string, string];
      const target = where === 'html' ? HTMLElement.prototype : view;
      if (descriptor) Object.defineProperty(target, name, descriptor);
      else delete (target as Record<string, unknown>)[name];
    }
    kept.clear();
  });

  async function marquee() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement.querySelector('lenzi-marquee') as HTMLElement;
    const line = element.querySelector<HTMLElement>('.line')!;
    /** How far it is moved to the left, px. */
    const x = () => 0 - parseFloat(line.style.translate || '0');
    const side = (name: string) => element.style.getPropertyValue(`--lenzi-marquee-${name}`);
    return { fixture, element, line, x, side, state: () => ({ overflow: element.hasAttribute('data-overflow'), at: element.getAttribute('data-at') }) };
  }

  it('measures how far a line must move, and how long that takes at one speed', () => {
    expect(lenziMarqueeDistance(180, 200)).toBe(0);
    expect(lenziMarqueeDistance(200.4, 200)).toBe(0);
    expect(lenziMarqueeDistance(260.2, 200)).toBe(61);
    expect(lenziMarqueeDuration(100, 40)).toBe(2500);
    expect(lenziMarqueeDuration(-100, 40)).toBe(2500);
    expect(lenziMarqueeDuration(100, 0)).toBe(0);
  });

  it('a line that fits stands still, with no fade', async () => {
    widths.line = 150;
    const { state, x } = await marquee();
    expect(state()).toEqual({ overflow: false, at: 'start' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(x()).toBe(0);
  });

  it('too long: rests at its start, slides to its end at its speed, rests, fades back to its start and again', async () => {
    const { fixture, line, state, x } = await marquee();
    expect(state()).toEqual({ overflow: true, at: 'start' });
    await vi.advanceTimersByTimeAsync(999);
    expect(x()).toBe(0);
    await vi.advanceTimersByTimeAsync(30);
    fixture.detectChanges();
    expect(state().at).toBe('moving');
    // 40 px a second
    await vi.advanceTimersByTimeAsync(1000);
    expect(Math.abs(x() - 40)).toBeLessThan(2.5);
    await vi.advanceTimersByTimeAsync(1000);
    expect(Math.abs(x() - 80)).toBeLessThan(2.5);
    await vi.advanceTimersByTimeAsync(560);
    fixture.detectChanges();
    expect([x(), state().at]).toEqual([100, 'end']);
    // never back through the middle (lenzi, 2026-12-19: "che questi scorrano di lato"): a fade out, its start, a fade in
    const seen: [number, number][] = [];
    for (let i = 0; i < 90; i++) {
      await vi.advanceTimersByTimeAsync(17);
      seen.push([x(), Number(line.style.opacity || 1)]);
    }
    expect(seen.every(([at]) => at === 100 || at === 0)).toBe(true);
    const back = seen.findIndex(([at]) => at === 0);
    expect(seen[back - 1]![1]).toBeLessThan(0.2);
    expect(seen.at(-1)).toEqual([0, 1]);
    fixture.detectChanges();
    expect(state().at).toBe('start');
    await vi.advanceTimersByTimeAsync(1500);
    expect(x()).toBeGreaterThan(5);
  });

  it('its fades change softly, then are the styles’ own again', async () => {
    const { side } = await marquee();
    await vi.advanceTimersByTimeAsync(1150);
    expect(Number(side('left'))).toBeGreaterThan(0.2);
    expect(Number(side('left'))).toBeLessThan(1);
    expect(Number(side('right'))).toBe(1);
    await vi.advanceTimersByTimeAsync(400);
    expect([side('left'), side('right')]).toEqual(['', '']);
    expect([lenziMarqueeFade(0, 12, false), lenziMarqueeFade(12, 12, false), lenziMarqueeFade(0, 12, true), lenziMarqueeFade(12, 12, true)]).toEqual([1, 0, 0, 1]);
  });

  // 2026-12-22: "a pagina ferma il kit chiede ancora un frame a ogni aggiornamento dello schermo"
  it('one frame for each of its places; at rest it asks for none', async () => {
    const asked = vi.spyOn(window, 'requestAnimationFrame');
    await marquee();
    asked.mockClear();
    await vi.advanceTimersByTimeAsync(990);
    expect(asked).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1010);
    expect(asked.mock.calls.length).toBeGreaterThan(50);
    expect(asked.mock.calls.length).toBeLessThanOrEqual(64); // 60, and a few of Angular’s
    await vi.advanceTimersByTimeAsync(1950);
    asked.mockClear();
    await vi.advanceTimersByTimeAsync(400);
    expect(asked).not.toHaveBeenCalled();
    asked.mockRestore();
  });

  it('measures again when its box changes: a box wide enough stops it', async () => {
    const { fixture, state, x } = await marquee();
    widths.box = 400;
    observers.forEach((measure) => measure());
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(5000);
    expect(state()).toEqual({ overflow: false, at: 'start' });
    expect(x()).toBe(0);
  });

  it('with reduced motion it never moves: its start, a fade on the right', async () => {
    reduced = true;
    const { state, x } = await marquee();
    await vi.advanceTimersByTimeAsync(5000);
    expect(x()).toBe(0);
    expect(state()).toEqual({ overflow: true, at: 'start' });
  });

  it('with reduced motion it slides while its card is pointed at or focused (asked), and back when it is not', async () => {
    reduced = true;
    const { fixture, x } = await marquee();
    fixture.componentInstance.asked.set(true);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(2000);
    expect(x()).toBeGreaterThan(30);
    fixture.componentInstance.asked.set(false);
    fixture.detectChanges();
    expect(x()).toBe(0);
  });

  it('measured again with the same overflow (a card that breathes, a font that arrives), its rest is not started over', async () => {
    const { x } = await marquee();
    await vi.advanceTimersByTimeAsync(600);
    widths.line = 301;
    observers.forEach((measure) => measure());
    // 1000 ms after it came to rest, as if nothing had changed: on to its new end
    await vi.advanceTimersByTimeAsync(600);
    expect(x()).toBeGreaterThan(2);
    await vi.advanceTimersByTimeAsync(2600);
    expect(x()).toBe(101);
  });

  it('slides only while its page says so (hovered, playing); stopped, it goes back to its start', async () => {
    const { fixture, state, x } = await marquee();
    fixture.componentInstance.running.set(false);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(5000);
    expect([x(), state().at]).toEqual([0, 'start']);

    fixture.componentInstance.running.set(true);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(2000);
    const at = x();
    expect(at).toBeGreaterThan(30);
    fixture.componentInstance.running.set(false);
    fixture.detectChanges();
    // from where it is, at its speed
    expect(x()).toBe(at);
    await vi.advanceTimersByTimeAsync(500);
    expect(x()).toBeLessThan(at);
    expect(x()).toBeGreaterThan(5);
    await vi.advanceTimersByTimeAsync(1500);
    expect(x()).toBe(0);
  });
});
