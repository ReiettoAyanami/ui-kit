import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziMarquee, lenziMarqueeDistance, lenziMarqueeDuration } from './marquee';

/** A slide the test ends when it wants (jsdom has no Web Animations). */
class FakeSlide {
  cancelled = false;
  readonly finished: Promise<void>;
  private end!: () => void;
  private abort!: (error: unknown) => void;
  constructor(
    readonly keyframes: Keyframe[],
    readonly options: KeyframeAnimationOptions,
  ) {
    this.finished = new Promise((resolve, reject) => {
      this.end = resolve;
      this.abort = reject;
    });
    this.finished.catch(() => undefined);
  }
  finish(): void {
    this.end();
  }
  cancel(): void {
    this.cancelled = true;
    this.abort(new DOMException('cancelled', 'AbortError'));
  }
  /** Where it goes from and to, px to the left. */
  get path(): [number, number] {
    return this.keyframes.map((frame) => 0 - parseFloat(String(frame['translate']))) as [number, number];
  }
}

@Component({
  imports: [LenziMarquee],
  template: `<lenzi-marquee [running]="running()" [pause]="1000" [speed]="40">Songs for the long drive home</lenzi-marquee>`,
})
class Host {
  readonly running = signal(true);
}

describe('LenziMarquee', () => {
  const view = window as unknown as Record<string, unknown>;
  /** The line's width and its box's, px, as the test says. */
  const widths = { line: 300, box: 200 };
  let slides: FakeSlide[];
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
    slides = [];
    observers = [];
    reduced = false;
    widths.line = 300;
    widths.box = 200;
    stub(HTMLElement.prototype, 'offsetWidth', { get(this: HTMLElement) { return this.classList.contains('line') ? widths.line : 0; } });
    stub(HTMLElement.prototype, 'clientWidth', { get(this: HTMLElement) { return this.localName === 'lenzi-marquee' ? widths.box : 0; } });
    stub(HTMLElement.prototype, 'animate', {
      writable: true,
      value(keyframes: Keyframe[], options: KeyframeAnimationOptions) {
        const slide = new FakeSlide(keyframes, options);
        slides.push(slide);
        return slide;
      },
    });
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
    return { fixture, element, state: () => ({ overflow: element.hasAttribute('data-overflow'), at: element.getAttribute('data-at') }) };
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
    const { state } = await marquee();
    expect(state()).toEqual({ overflow: false, at: 'start' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(slides).toEqual([]);
  });

  it('too long: rests at its start, slides to its end at its speed, rests, slides back', async () => {
    const { fixture, state } = await marquee();
    expect(state()).toEqual({ overflow: true, at: 'start' });
    await vi.advanceTimersByTimeAsync(999);
    expect(slides).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    fixture.detectChanges();
    expect(state().at).toBe('moving');
    expect(slides[0]!.path).toEqual([0, 100]);
    expect(slides[0]!.options).toEqual(expect.objectContaining({ duration: 2500, easing: 'linear' }));
    slides[0]!.finish();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(state().at).toBe('end');
    await vi.advanceTimersByTimeAsync(1000);
    expect(slides[1]!.path).toEqual([100, 0]);
    slides[1]!.finish();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    expect(state().at).toBe('start');
  });

  it('measures again when its box changes: a box wide enough stops it', async () => {
    const { fixture, state } = await marquee();
    widths.box = 400;
    observers.forEach((measure) => measure());
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(5000);
    expect(state()).toEqual({ overflow: false, at: 'start' });
    expect(slides).toEqual([]);
  });

  it('with reduced motion it never moves: its start, a fade on the right', async () => {
    reduced = true;
    const { state } = await marquee();
    await vi.advanceTimersByTimeAsync(5000);
    expect(slides).toEqual([]);
    expect(state()).toEqual({ overflow: true, at: 'start' });
  });

  it('slides only while its page says so (hovered, playing); stopped, it goes back to its start', async () => {
    const { fixture, state } = await marquee();
    fixture.componentInstance.running.set(false);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(5000);
    expect(slides).toEqual([]);
    expect(state().at).toBe('start');

    fixture.componentInstance.running.set(true);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(1000);
    expect(slides.length).toBe(1);
    fixture.componentInstance.running.set(false);
    fixture.detectChanges();
    expect(slides[0]!.cancelled).toBe(true);
  });
});
