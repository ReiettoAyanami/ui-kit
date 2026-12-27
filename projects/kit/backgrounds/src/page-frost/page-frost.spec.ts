import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LenziBackgroundPresence, LenziPageCover } from '../background-presence/background-presence';
import { HOME_FROST, LenziMirrorBlur, lenziScreenRadius } from '../frost/frost';
import { LENZI_PAGE_FROST_FADE, LENZI_PAGE_FROST_REST, LENZI_PAGE_FROST_SHADE, LenziPageFrost } from './page-frost';

@Component({
  imports: [LenziPageFrost],
  template: `<main style="position: relative">
    <lenzi-page-frost [under]="under() ? first : null" [top]="300" [shade]="shade()" (covered)="covered.push($event)" />
    <section #first></section>
  </main>`,
})
class Page {
  readonly under = signal(true);
  readonly shade = signal(LENZI_PAGE_FROST_SHADE);
  readonly covered: boolean[] = [];
}

/** The page's observers, by their margin: `say(margin, bottom)` puts the frost's edge there. */
let observers: { margin: string; callback: IntersectionObserverCallback; gone: boolean }[];
function say(margin: number, bottom: number): void {
  for (const one of observers.filter((observer) => observer.margin.startsWith(`${margin}px`) && !observer.gone)) {
    one.callback([{ isIntersecting: bottom > -margin, boundingClientRect: { width: 800, bottom } } as IntersectionObserverEntry], null!);
  }
}

describe('LenziPageFrost', () => {
  let fixture: ComponentFixture<Page>;
  let frost: HTMLElement;
  let presence: LenziBackgroundPresence;
  const original = globalThis.IntersectionObserver;

  beforeEach(async () => {
    observers = [];
    globalThis.IntersectionObserver = class {
      private readonly one: (typeof observers)[number];
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        observers.push((this.one = { margin: options?.rootMargin ?? '', callback, gone: false }));
      }
      observe() {}
      unobserve() {}
      disconnect() {
        this.one.gone = true;
      }
    } as unknown as typeof IntersectionObserver;
    await TestBed.configureTestingModule({ imports: [Page] }).compileComponents();
    fixture = TestBed.createComponent(Page);
    presence = TestBed.inject(LenziBackgroundPresence);
    await fixture.whenStable();
    frost = (fixture.nativeElement as HTMLElement).querySelector('lenzi-page-frost')!;
  });
  afterEach(() => (globalThis.IntersectionObserver = original));

  it('has the home’s look: its band, its blur, its grain, hidden from who does not see it', () => {
    expect(frost.getAttribute('aria-hidden')).toBe('true');
    expect(frost.style.getPropertyValue('--lenzi-page-frost-band')).toBe(`${HOME_FROST.band}px`);
    expect(frost.style.getPropertyValue('--lenzi-page-frost-blur')).toBe(`${HOME_FROST.blur}px`);
    expect(frost.style.getPropertyValue('--lenzi-page-frost-grain')).toContain('feTurbulence');
  });

  // lenzi, 2026-12-22: "tinta scura leggermente"
  it('is lightly dark by itself, as dark as said, never past black', async () => {
    const dark = () => frost.style.getPropertyValue('--lenzi-page-frost-shade');
    expect(LENZI_PAGE_FROST_SHADE).toBeGreaterThanOrEqual(0.1);
    expect(LENZI_PAGE_FROST_SHADE).toBeLessThanOrEqual(0.2);
    expect(dark()).toBe(`rgb(0 0 0 / ${LENZI_PAGE_FROST_SHADE})`);
    fixture.componentInstance.shade.set(0);
    await fixture.whenStable();
    expect(dark()).toBe('rgb(0 0 0 / 0)');
    fixture.componentInstance.shade.set(4);
    await fixture.whenStable();
    expect(dark()).toBe('rgb(0 0 0 / 1)');
  });

  it('starts where said, without an element to start under', async () => {
    fixture.componentInstance.under.set(false);
    await fixture.whenStable();
    expect(frost.style.top).toBe('300px');
  });

  it('says when it covers the window and when it no longer does, once each', () => {
    say(0, 400);
    say(0, -1);
    say(0, -500);
    say(0, 20);
    expect(fixture.componentInstance.covered).toEqual([true, false]);
  });

  it('an edge under the window (the page not there yet) is not past it', () => {
    for (const { callback } of observers) callback([{ isIntersecting: false, boundingClientRect: { width: 800, bottom: 5000 } } as IntersectionObserverEntry], null!);
    expect(fixture.componentInstance.covered).toEqual([]);
    expect(presence.cover()).toBeNull();
  });

  // lenzi, 2026-12-21: "Il blur ci permette inoltre di ottimizzare ... quando copre lo schermo interamente"
  it('a little further it lets the scene rest, and takes it back as it comes in again or leaves', () => {
    say(LENZI_PAGE_FROST_REST, -LENZI_PAGE_FROST_REST - 1);
    expect(presence.cover()).not.toBeNull();
    say(LENZI_PAGE_FROST_REST, -10);
    expect(presence.cover()).toBeNull();
    say(LENZI_PAGE_FROST_REST, -400);
    fixture.destroy();
    expect(presence.cover()).toBeNull();
  });

  it('cleared, its live blur is back', () => {
    say(LENZI_PAGE_FROST_REST, -400);
    frost.setAttribute('data-resting', '');
    presence.cover()!.clear();
    expect(frost.hasAttribute('data-resting')).toBe(false);
  });

  it('softly: the live blur is back at once, the still picture leaves over it, then is gone', () => {
    const canvas = frost.querySelector<HTMLCanvasElement>('.rest')!;
    const fades: { frames: Keyframe[]; ms: unknown; onfinish?: () => void; cancel(): void }[] = [];
    canvas.animate = ((frames: Keyframe[], options: KeyframeAnimationOptions) => {
      const fade = { frames, ms: options.duration, cancel: () => undefined };
      fades.push(fade);
      return fade;
    }) as unknown as typeof canvas.animate;
    say(LENZI_PAGE_FROST_REST, -400);
    frost.setAttribute('data-resting', 'whole');
    presence.cover()!.clear();
    expect(frost.getAttribute('data-resting')).toBe('out');
    expect([fades[0]!.frames.map((frame) => frame['opacity']), fades[0]!.ms]).toEqual([[1, 0], LENZI_PAGE_FROST_FADE]);
    fades[0]!.onfinish!();
    expect(frost.hasAttribute('data-resting')).toBe(false);
  });

  // lenzi, 2026-12-22: no jerk at the change (the clear glass was gone in one frame, up to 30 levels of 255)
  describe('the scene is drawn with less only where it is not seen', () => {
    interface Fade { canvas: HTMLCanvasElement; opacities: unknown[]; gone: boolean; onfinish?: () => void }
    const view = globalThis as unknown as Record<string, unknown>;
    const context = view['CanvasRenderingContext2D'];
    let fades: Fade[];
    let rest: HTMLCanvasElement;
    let last: HTMLCanvasElement;
    let cover: LenziPageCover;
    const picture = document.createElement('canvas');
    const paint = () => cover.paint(picture, 800, 600, cover.detail());
    /** The fade on a canvas now, ended. */
    const end = (canvas: HTMLCanvasElement) => fades.filter((fade) => fade.canvas === canvas && !fade.gone).at(-1)!.onfinish!();
    const running = (canvas: HTMLCanvasElement) => fades.filter((fade) => fade.canvas === canvas && !fade.gone).map((fade) => fade.opacities);

    const start = async (blurs = true) => {
      view['CanvasRenderingContext2D'] = blurs ? class { get filter() { return 'none'; } } : class {};
      vi.spyOn(LenziMirrorBlur.prototype, 'draw').mockReturnValue(true);
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
      // a page of this browser
      fixture.destroy();
      observers = [];
      fixture = TestBed.createComponent(Page);
      await fixture.whenStable();
      frost = (fixture.nativeElement as HTMLElement).querySelector('lenzi-page-frost')!;
      fades = [];
      [rest, last] = Array.from(frost.querySelectorAll<HTMLCanvasElement>('canvas')) as [HTMLCanvasElement, HTMLCanvasElement];
      for (const canvas of [rest, last]) {
        canvas.animate = ((frames: Keyframe[]) => {
          const fade: Fade & { cancel(): void } = { canvas, opacities: frames.map((frame) => frame['opacity']), gone: false, cancel: () => (fade.gone = true) };
          fades.push(fade);
          return fade;
        }) as unknown as typeof canvas.animate;
      }
      say(LENZI_PAGE_FROST_REST, -400);
      cover = presence.cover()!;
    };
    afterEach(() => {
      view['CanvasRenderingContext2D'] = context;
      vi.restoreAllMocks();
    });

    it('whole while its picture comes over the live blur; then less, under its last whole picture, let go at the first with less', async () => {
      await start();
      paint();
      expect([cover.detail(), frost.getAttribute('data-resting'), last.hidden, running(rest)]).toEqual(['whole', 'in', true, [[0, 1]]]);
      paint();
      expect(cover.detail()).toBe('whole');
      end(rest);
      expect([cover.detail(), frost.getAttribute('data-resting'), last.hidden, running(last)]).toEqual(['least', 'whole', false, []]);
      // a whole picture still on its way changes nothing
      cover.paint(picture, 800, 600, 'whole');
      expect([last.hidden, running(last)]).toEqual([false, []]);
      paint();
      expect(running(last)).toEqual([[1, 0]]);
      end(last);
      expect([last.hidden, running(last)]).toEqual([true, []]);
      paint();
      expect([last.hidden, running(last)]).toEqual([true, []]);
    });

    it('seen again before it had less: whole all along; seen again after: whole at once, its picture leaving over it', async () => {
      await start();
      paint();
      cover.clear();
      expect([cover.detail(), frost.getAttribute('data-resting')]).toEqual(['whole', 'out']);
      end(rest);
      expect(frost.hasAttribute('data-resting')).toBe(false);
      paint();
      end(rest);
      paint();
      cover.clear();
      expect([cover.detail(), frost.getAttribute('data-resting'), last.hidden]).toEqual(['whole', 'out', true]);
    });

    it('covered again while its picture leaves: that one goes on leaving over the new ones, no jump', async () => {
      await start();
      paint();
      end(rest);
      paint();
      end(last);
      cover.clear();
      rest.style.opacity = '0.4'; // where the fade is now
      paint();
      expect([frost.getAttribute('data-resting'), last.hidden, running(last), running(rest)]).toEqual(['in', false, [[0.4, 0]], [[0, 1]]]);
    });

    it('where a canvas does not blur (Safari) the live blur stays: fewer px alone, its glass never gone', async () => {
      await start(false);
      paint();
      expect([cover.detail(), frost.hasAttribute('data-resting'), last.hidden]).toEqual(['half', false, true]);
      cover.clear();
      expect(cover.detail()).toBe('half');
    });
  });

  it('its still blur is as wide as the live one on each density', () => {
    expect([1, 1.25, 1.5, 2].map((density) => lenziScreenRadius(56, density))).toEqual([1, 0.9, 1, 1]);
  });
});
