import { TestBed } from '@angular/core/testing';

import { LenziMediaCard } from './media-card';

describe('LenziMediaCard', () => {
  const open = (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(LenziMediaCard);
    fixture.componentRef.setInput('title', 'Violet');
    fixture.componentRef.setInput('by', 'Album, Lowk');
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  it('as lenzi drew it: the cover sharp all over it, the home’s frost under the edge with the title, the one line and Play', () => {
    const { element } = open({ cover: 'covers/violet.jpg' });
    expect(element.querySelector('lenzi-cover-art img')?.getAttribute('src')).toBe('covers/violet.jpg');
    expect(element.querySelector('.foot lenzi-frost')).not.toBeNull();
    expect(element.querySelector('.foot .title')?.textContent).toBe('Violet');
    expect(element.querySelector('.by')?.textContent).toBe('Album, Lowk');
    expect(element.querySelector('.play')?.getAttribute('aria-label')).toBe('Play Violet');
  });

  it('without a cover, the Type cover without its name (the title is under it)', () => {
    const { element } = open({ cover: '' });
    expect(element.querySelector('lenzi-cover-art .type')).not.toBeNull();
    expect(element.querySelector('lenzi-cover-art .name')).toBeNull();
  });

  it('the frost fades in over 40 px as the home’s, whatever lies on its edge', () => {
    for (const edge of ['progress', 'wave', 'soft']) {
      expect(open({ edge }).element.querySelector('lenzi-frost.frost-top')?.getAttribute('style')).toContain('--lenzi-frost-band: 40px');
    }
  });

  it('on the edge, stopped: a line lit as far as it got, the wave still, or nothing', () => {
    const progress = open({ edge: 'progress', progress: 0.25 }).element;
    expect((progress.querySelector('.edge-line i') as HTMLElement).style.width).toBe('25%');
    expect(progress.querySelector('lenzi-sound-wave')).toBeNull();
    const wave = open({ edge: 'wave' }).element;
    expect(wave.querySelector('.edge-wave')).not.toBeNull();
    expect(wave.querySelector('.edge-line')).toBeNull();
    const soft = open({ edge: 'soft' }).element;
    expect(soft.querySelector('.edge-line, .edge-wave')).toBeNull();
  });

  it('outline: the card’s outline lit as far as it got, no wave, playing or not', () => {
    for (const playing of [false, true]) {
      const { element } = open({ edge: 'outline', progress: 0.4, playing });
      expect((element.querySelector('.outline .done') as SVGElement).style.strokeDasharray.replace(',', '')).toBe('0.4 1');
      expect(element.querySelector('lenzi-sound-wave, .edge-line')).toBeNull();
    }
  });

  it('dots: the wave at the foot, after the words, dots stopped and bars playing; dots-top: the wave on the edge', () => {
    for (const playing of [false, true]) {
      const dots = open({ edge: 'dots', playing }).element;
      expect(dots.querySelector('.foot > .words + .foot-wave')).not.toBeNull();
      expect(dots.querySelector('.edge-wave, .edge-line')).toBeNull();
      const top = open({ edge: 'dots-top', playing }).element;
      expect(top.querySelector('.edge-wave')).not.toBeNull();
      expect(top.querySelector('.foot-wave')).toBeNull();
    }
  });

  it('playing: Pause, and the wave alive on the edge, on the first three edges', () => {
    for (const edge of ['progress', 'wave', 'soft']) {
      const { element } = open({ edge, playing: true });
      expect(element.classList.contains('on')).toBe(true);
      expect(element.querySelector('.play')?.getAttribute('aria-label')).toBe('Pause Violet');
      expect(element.querySelector('.edge-wave')).not.toBeNull();
      expect(element.querySelector('.edge-line')).toBeNull();
    }
  });

  it('Play says toggled, not opened; a tap elsewhere opens it', () => {
    const { fixture, element } = open();
    let toggled = 0;
    let opened = 0;
    fixture.componentInstance.toggled.subscribe(() => toggled++);
    fixture.componentInstance.opened.subscribe(() => opened++);
    (element.querySelector('.play') as HTMLButtonElement).click();
    expect(toggled).toBe(1);
    expect(opened).toBe(0);
    element.click();
    expect(opened).toBe(1);
  });

  it('low: says how on itself; side keeps a second frost, coming in from the right (shown only when it is low)', () => {
    const side = open({ low: 'side' }).element;
    expect(side.getAttribute('data-low')).toBe('side');
    expect(side.querySelector('lenzi-frost.frost-side')?.getAttribute('data-from')).toBe('right');
    for (const low of ['frost', 'float', 'slim']) {
      const element = open({ low }).element;
      expect(element.getAttribute('data-low')).toBe(low);
      expect(element.querySelectorAll('.foot lenzi-frost').length).toBe(1);
    }
  });

  it('fade: soft and progressive as high as now (40 px), on their curve, round Play too; eased and hero higher', () => {
    const fades = [['short', 40, 'home'], ['soft', 40, 'eased'], ['progressive', 40, 'progressive'], ['eased', 80, 'eased'], ['hero', 100, 'home']] as const;
    for (const [fade, band, curve] of fades) {
      const element = open({ fade }).element;
      const frost = element.querySelector('lenzi-frost.frost-top')!;
      expect(frost.getAttribute('style')).toContain(`--lenzi-frost-band: ${band}px`);
      expect(frost.getAttribute('data-curve')).toBe(curve);
      expect(element.querySelector('lenzi-frost.frost-play')!.getAttribute('data-curve')).toBe(curve);
      expect(element.style.getPropertyValue('--lenzi-card-fade-above')).toBe(`${band - 40}px`);
    }
  });

  // lenzi, 2026-12-15: "i blur sono ancora dei muri"; "abbassa i blur per permetter che si veda l'immagine", "non esagerato troppo"
  it('the deep fades: as high as now, the blur whole at half or two thirds of the frost, lighter, round Play too; a soft shadow on the words', () => {
    const fades = [
      ['half', 0.5, 0, 38, 0.75],
      ['two-thirds', 0.67, 0, 38, 0.75],
      ['two-thirds-light', 0.67, 0, 32, 0.65],
      ['late-tint', 0.67, 0.25, 38, 0.75],
    ] as const;
    for (const [fade, reach, tintFrom, blur, veil] of fades) {
      const { element, fixture } = open({ fade });
      expect(element.getAttribute('data-frost')).toBe('deep');
      expect(element.style.getPropertyValue('--lenzi-card-fade-above')).toBe('0px');
      for (const frost of Array.from(element.querySelectorAll<HTMLElement>('lenzi-frost.frost-top, lenzi-frost.frost-play'))) {
        expect(frost.getAttribute('data-curve')).toBe('deep');
        expect(frost.style.getPropertyValue('--lenzi-frost-blur')).toBe(`${blur}px`);
        expect(frost.style.getPropertyValue('--lenzi-frost-veil')).toBe(`${veil}`);
        expect(frost.querySelectorAll('.layer').length).toBe(1);
      }
      const deep = (fixture.componentInstance as unknown as { deep(): { reach: number; tintFrom: number } }).deep();
      expect(deep.reach).toBe(reach);
      expect(deep.tintFrom).toBe(tintFrom);
    }
    expect(open({ fade: 'short' }).element.getAttribute('data-frost')).toBe('home');
  });

  // lenzi, 2026-12-19: "lagga tutto": its frost with fewer blurs, or the whole one only while it plays
  it('frostLayers: its frosts with that many blurs, one when not said (lenzi’s choice); restLayers while it does not play', () => {
    const layers = (host: HTMLElement) => Array.from(host.querySelectorAll('lenzi-frost.frost-top, lenzi-frost.frost-play')).map((frost) => frost.querySelectorAll('.layer').length);
    expect(layers(open({ fade: 'two-thirds' }).element)).toEqual([1, 1]);
    expect(layers(open({ fade: 'two-thirds', frostLayers: 3 }).element)).toEqual([3, 3]);
    expect(layers(open({ fade: 'two-thirds', frostLayers: 6, restLayers: 1 }).element)).toEqual([1, 1]);
    expect(layers(open({ fade: 'two-thirds', frostLayers: 6, restLayers: 1, playing: true }).element)).toEqual([6, 6]);
  });

  it('a frost round from Play is there for a small square (its CSS shows it)', () => {
    expect(open().element.querySelector(':scope > lenzi-frost.frost-play')?.getAttribute('data-from')).toBe('play');
  });

  // lenzi, 2026-12-21, of the long titles: "ti ho detto di fare questi a scorrimento orizzontale"
  describe('with prefers-reduced-motion: reduce', () => {
    /** How far a card's title is moved, px. */
    const moved = (card: HTMLElement) => Math.abs(parseFloat(card.querySelector<HTMLElement>('.title .line')!.style.translate || '0'));
    const kept = new Map<string, PropertyDescriptor | undefined>();
    const stub = (target: object, name: string, descriptor: PropertyDescriptor) => {
      kept.set(name, Object.getOwnPropertyDescriptor(target, name));
      Object.defineProperty(target, name, { configurable: true, ...descriptor });
    };
    beforeEach(() => {
      vi.useFakeTimers();
      stub(HTMLElement.prototype, 'offsetWidth', { get(this: HTMLElement) { return this.classList.contains('line') ? 300 : 0; } });
      stub(HTMLElement.prototype, 'clientWidth', { get(this: HTMLElement) { return this.localName === 'lenzi-marquee' ? 200 : 0; } });
      // a browser that moves things (jsdom has no Web Animations: there a title stands still)
      stub(HTMLElement.prototype, 'animate', { writable: true, value: () => undefined });
      stub(window, 'matchMedia', {
        writable: true,
        value: (query: string) => ({ matches: query.includes('reduce'), addEventListener: () => undefined, removeEventListener: () => undefined }),
      });
    });
    afterEach(() => {
      vi.useRealTimers();
      for (const [name, descriptor] of kept) {
        const target = name === 'matchMedia' ? window : HTMLElement.prototype;
        if (descriptor) Object.defineProperty(target, name, descriptor);
        else delete (target as unknown as Record<string, unknown>)[name];
      }
      kept.clear();
    });

    it('a title too long slides by itself with titleMotion always, and only when asked with hover', async () => {
      const always = open({ titleMotion: 'always' });
      await vi.advanceTimersByTimeAsync(0);
      always.fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(2000);
      expect(moved(always.element)).toBeGreaterThan(5);
      const hover = open({ titleMotion: 'hover' });
      await vi.advanceTimersByTimeAsync(0);
      hover.fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(2000);
      expect(moved(hover.element)).toBe(0);
      hover.element.dispatchEvent(new Event('pointerenter'));
      hover.fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(2000);
      expect(moved(hover.element)).toBeGreaterThan(5);
    });
  });
});
