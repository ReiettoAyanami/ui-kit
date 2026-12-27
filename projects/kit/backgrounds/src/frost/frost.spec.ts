import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DEEP_FROST_STEPS, FROST_TINT_ALPHA, FROST_TINT_CSS, HOME_FROST, LENZI_FROST_LOOKS, LENZI_FROST_NEAR, LENZI_FROST_NEAR_SCROLLER, LENZI_FROST_UNDER_IN, LenziFrost, LenziFrostLook, LenziFrostLookKey, PLAY_FROST_REACH, lenziFrostLookLayers, lenziDeepFrost, lenziDissolveMask, lenziEvenFrost, lenziFrostMask, lenziFrostSteps, lenziSmootherstep, staticGrainImage } from './frost';

/** A mask's stops: alpha and position, %. */
const stopsOf = (mask: string) =>
  Array.from(mask.matchAll(/rgb\(0 0 0 \/ ([\d.]+)\) ([\d.]+)%/g)).map((m) => ({ alpha: Number(m[1]), at: Number(m[2]) }));

describe('LenziFrost', () => {
  const open = (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(LenziFrost);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('the home’s frost: blurred Strong, its light dark tint, the static grain, a sharp edge', () => {
    const element = open();
    expect(element.querySelector('.frost')).not.toBeNull();
    expect(element.querySelector('.grain')).not.toBeNull();
    expect(element.style.getPropertyValue('--lenzi-frost-blur')).toBe(`${HOME_FROST.blur}px`);
    expect(element.style.getPropertyValue('--lenzi-frost-band')).toBe('0px');
    expect(element.style.getPropertyValue('--lenzi-frost-tint')).toBe(FROST_TINT_CSS);
    expect(element.getAttribute('aria-hidden')).toBe('true');
  });

  it('comes in over its band, blurred as asked, in a colour when given one', () => {
    const element = open({ band: 100, blur: 24, tint: '#00bcd4' });
    expect(element.style.getPropertyValue('--lenzi-frost-band')).toBe('100px');
    expect(element.style.getPropertyValue('--lenzi-frost-blur')).toBe('24px');
    expect(element.style.getPropertyValue('--lenzi-frost-tint')).toContain('#00bcd4');
  });

  it('the grain is the same tile wherever it lies', () => {
    expect(staticGrainImage()).toBe(staticGrainImage());
    expect(staticGrainImage()).toMatch(/^url\("data:image\/svg\+xml,/);
  });

  it('says where it comes in from and how, for its mask', () => {
    const fixture = TestBed.createComponent(LenziFrost);
    fixture.componentRef.setInput('from', 'play');
    fixture.componentRef.setInput('curve', 'eased');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.getAttribute('data-from')).toBe('play');
    expect(host.getAttribute('data-curve')).toBe('eased');
  });

  it('progressive: three lighter blurs before the whole one, and the tint on a layer of its own', () => {
    const fixture = TestBed.createComponent(LenziFrost);
    fixture.componentRef.setInput('curve', 'progressive');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(Array.from(host.children).map((child) => child.className)).toEqual(['step s1', 'step s2', 'step s3', 'frost', 'wash', 'grain']);
    fixture.componentRef.setInput('curve', 'home');
    fixture.detectChanges();
    expect(Array.from(host.children).map((child) => child.className)).toEqual(['frost', 'grain']);
  });

  // lenzi, 2026-12-15: "i blur sono ancora dei muri"; "abbassa i blur per permetter che si veda l'immagine"
  it('deep: six blurs each twice the last, the last the whole one, each layer coming in on its own window, overlapping', () => {
    const { layers } = lenziDeepFrost({ from: 'top', reach: 0.6, tintFrom: 0, tintReach: 0.6, blur: 38 });
    expect(layers.map((layer) => layer.blur)).toEqual(DEEP_FROST_STEPS.map((step) => Math.round(38 * step * 100) / 100));
    expect(layers.at(-1)!.blur).toBe(38);
    const windows = layers.map((layer) => stopsOf(layer.mask)).map((stops) => [stops[0]!.at, stops.at(-1)!.at]);
    expect(windows[0]![0]).toBe(0);
    expect(windows.at(-1)![1]).toBeCloseTo(60, 1);
    for (let i = 1; i < windows.length; i++) expect(windows[i]![0]).toBeLessThan(windows[i - 1]![1]);
  });

  it('deep: no layer alone has an edge: clear where it starts, whole where it ends, no step bigger than a fifth between', () => {
    const { layers, wash } = lenziDeepFrost({ from: 'top', reach: 0.67, tintFrom: 0.25, tintReach: 0.9, blur: 38 });
    for (const mask of [...layers.map((layer) => layer.mask), wash]) {
      const stops = stopsOf(mask);
      expect(stops[0]!.alpha).toBe(0);
      expect(stops.at(-1)!.alpha).toBe(1);
      // the S curve: flat at both ends, so neither shows as a line
      expect(stops[1]!.alpha).toBeLessThan(0.05);
      expect(1 - stops.at(-2)!.alpha).toBeLessThan(0.05);
      for (let i = 1; i < stops.length; i++) expect(stops[i]!.alpha - stops[i - 1]!.alpha).toBeLessThanOrEqual(0.2);
    }
    expect(stopsOf(wash)[0]!.at).toBe(25);
    expect(stopsOf(wash).at(-1)!.at).toBe(90);
  });

  it('deep round Play: as far out as the others, whole only near Play', () => {
    const mask = lenziFrostMask('play', 0, 0.8);
    expect(mask).toContain('radial-gradient(circle at calc(100% - 30px) calc(100% - 30px)');
    const stops = stopsOf(mask);
    expect(stops[0]).toEqual({ alpha: 1, at: Math.round(PLAY_FROST_REACH * 0.2 * 100) / 100 });
    expect(stops.at(-1)).toEqual({ alpha: 0, at: PLAY_FROST_REACH });
  });

  it('deep: its layers, its tint and grain lighter by its veil; from its right as before', () => {
    const host = open({ curve: 'deep', blur: 38, veil: 0.75, reach: 0.67 });
    expect(Array.from(host.children).map((child) => child.className)).toEqual([
      ...DEEP_FROST_STEPS.slice(0, -1).map(() => 'layer'),
      'layer whole',
      'wash deep-wash',
      'grain deep-grain',
    ]);
    expect(host.style.getPropertyValue('--lenzi-frost-veil')).toBe('0.75');
    expect((host.querySelector('.layer.whole') as HTMLElement).style.getPropertyValue('--lenzi-frost-layer-blur')).toBe('38px');
    expect((host.querySelector('.layer') as HTMLElement).style.maskImage).toContain('linear-gradient');
    const side = open({ curve: 'deep', from: 'right' });
    expect(side.querySelector('.layer')).toBeNull();
    expect(side.querySelector('.frost')).not.toBeNull();
  });

  // lenzi, 2026-12-19: "lagga tutto": each blur a layer drawn again at every frame of a scroll
  it('fewer blurs when asked, from the same lightest to the same whole, evenly; six when not said', () => {
    expect(lenziFrostSteps(6)).toBe(DEEP_FROST_STEPS);
    expect(lenziFrostSteps(1)).toEqual([1]);
    const three = lenziFrostSteps(3);
    expect(three.length).toBe(3);
    expect(three[0]).toBeCloseTo(DEEP_FROST_STEPS[0]!);
    expect(three[2]).toBe(1);
    expect(three[1]! / three[0]!).toBeCloseTo(three[2]! / three[1]!);
    expect(open({ curve: 'deep', blur: 38, reach: 0.67 }).querySelectorAll('.layer').length).toBe(DEEP_FROST_STEPS.length);
    const host = open({ curve: 'deep', blur: 38, reach: 0.67, layers: 3 });
    expect(host.querySelectorAll('.layer').length).toBe(3);
    expect((host.querySelector('.layer.whole') as HTMLElement).style.getPropertyValue('--lenzi-frost-layer-blur')).toBe('38px');
    // one: the whole blur, coming in over the whole way, clear at its top, whole at its reach
    const one = lenziDeepFrost({ from: 'top', reach: 0.67, tintFrom: 0, tintReach: 0.67, blur: 38, steps: lenziFrostSteps(1) });
    expect(one.layers).toEqual([{ blur: 38, mask: lenziFrostMask('top', 0, 0.67) }]);
    expect(open({ curve: 'deep', even: true, blur: 38, reach: 0.8, layers: 2 }).querySelectorAll('.layer').length).toBe(2);
    expect(open({ curve: 'deep', from: 'play', blur: 38, layers: 1 }).querySelectorAll('.layer').length).toBe(1);
  });

  // lenzi, 2026-12-19: "la fine del blur, la sfumatura dello stesso e quanto questa é netta devono essere le stesse, troppo
  // netta, sarebbe da scurire un pelissimo"
  it('even: the blur, the tint and the grain on one curve, from nothing at its top edge to whole at its reach', () => {
    const { layers, wash, curve } = lenziEvenFrost({ from: 'top', reach: 0.8, blur: 38 });
    expect(layers.map((layer) => layer.blur)).toEqual(DEEP_FROST_STEPS.map((step) => Math.round(38 * step * 100) / 100));
    const washStops = stopsOf(wash);
    // all of them start at the same line and are whole at the same depth
    for (const stops of [washStops, ...layers.map((layer) => stopsOf(layer.mask))]) {
      expect(stops[0]).toEqual({ alpha: 0, at: 0 });
      expect(stops.at(-1)).toEqual({ alpha: 1, at: 80 });
    }
    // the smoother S: its start flatter than the deep frost's S, and no step bigger than a tenth
    expect(washStops[1]!.alpha).toBeLessThan(0.005);
    expect(washStops[2]!.alpha).toBeLessThan(0.02);
    for (let i = 1; i < washStops.length; i++) expect(washStops[i]!.alpha - washStops[i - 1]!.alpha).toBeLessThanOrEqual(0.1);
    expect(curve(0.4)).toBeCloseTo(lenziSmootherstep(0.5), 5);
  });

  it('even: the blur as the eye sees it on that curve: each blur comes in where the last is whole, in order', () => {
    const { layers } = lenziEvenFrost({ from: 'top', reach: 0.8, blur: 38 });
    const alphaAt = (mask: string, i: number) => stopsOf(mask)[i]!.alpha;
    for (let stop = 0; stop <= 24; stop++) {
      for (let i = 1; i < layers.length; i++) {
        // a stronger blur is never there before the one under it is whole
        if (alphaAt(layers[i]!.mask, stop) > 0) expect(alphaAt(layers[i - 1]!.mask, stop)).toBe(1);
      }
    }
    // at half the curve about a seventh of the whole blur: the four lightest whole or nearly, the half one barely
    const half = 12;
    expect(alphaAt(layers[2]!.mask, half)).toBe(1);
    expect(alphaAt(layers[4]!.mask, half)).toBe(0);
  });

  it('even: its tint and its grain share the blur’s mask; its tint as strong as its shade; round Play the same curve', () => {
    const host = open({ curve: 'deep', even: true, reach: 0.8, blur: 38, veil: 0.75, shade: 0.19 });
    const wash = host.querySelector<HTMLElement>('.even-wash')!;
    const grain = host.querySelector<HTMLElement>('.deep-grain')!;
    expect(host.querySelectorAll('.layer').length).toBe(DEEP_FROST_STEPS.length);
    expect(wash.style.maskImage).toBe(grain.style.maskImage);
    expect(host.style.getPropertyValue('--lenzi-frost-tint')).toBe('rgb(8 8 14 / 0.19)');
    // round Play: the same curve, round it (jsdom drops a radial mask with calc(), so the function's)
    const round = lenziEvenFrost({ from: 'play', reach: 0.8, blur: 38 });
    expect(round.wash).toContain('radial-gradient(circle at calc(100% - 30px) calc(100% - 30px)');
    expect(stopsOf(round.wash)[0]).toEqual({ alpha: 1, at: Math.round(PLAY_FROST_REACH * 0.2 * 100) / 100 });
    expect(stopsOf(round.wash).at(-1)).toEqual({ alpha: 0, at: PLAY_FROST_REACH });
    // round Play, nothing to measure it with (jsdom has no ResizeObserver): the grain fades as the rest, no specks
    const play = open({ curve: 'deep', even: true, from: 'play', grainIn: 'dissolve' });
    expect(play.querySelector('.deep-grain')).not.toBeNull();
    expect(play.querySelector('.deep-grain.dissolve')).toBeNull();
  });

  // lenzi, 2026-12-20, the Spowk frost cost page: "get the least costing one" (B, one blur), the rule of the fade still
  it('one blur: blur, tint and grain on the very same mask, the same start, softness and end, top and round Play', () => {
    for (const from of ['top', 'play'] as const) {
      const one = lenziEvenFrost({ from, reach: 0.8, blur: 38, steps: lenziFrostSteps(1) });
      expect(one.layers).toEqual([{ blur: 38, mask: one.wash }]);
      // the deep frost with one blur: its blur's mask and its wash the same S too
      const deep = lenziDeepFrost({ from, reach: 0.67, tintFrom: 0, tintReach: 0.67, blur: 38, steps: lenziFrostSteps(1) });
      expect(deep.layers[0]!.mask).toBe(deep.wash);
    }
    // not on the log (clear down to half the way): half the blur's alpha at half the curve, as the tint's
    const stops = stopsOf(lenziEvenFrost({ from: 'top', reach: 0.8, blur: 38, steps: [1] }).layers[0]!.mask);
    expect(stops[12]!.alpha).toBeCloseTo(0.5, 2);
    for (let i = 1; i < stops.length; i++) expect(stops[i]!.alpha - stops[i - 1]!.alpha).toBeLessThanOrEqual(0.1);
    // drawn: one layer, whole and saturated, its mask the tint's and the grain's, with the fade U, V and W's settings
    for (const inputs of [{}, { grainIn: 'dissolve' }, { tint: 'var(--lenzi-album-tint)', shade: 0.5 }]) {
      const host = open({ curve: 'deep', even: true, reach: 0.8, blur: 38, veil: 0.75, shade: 0.19, layers: 1, ...inputs });
      const layers = host.querySelectorAll<HTMLElement>('.layer');
      expect(layers.length).toBe(1);
      expect(layers[0]!.classList).toContain('whole');
      expect(layers[0]!.style.maskImage).toBe(host.querySelector<HTMLElement>('.even-wash')!.style.maskImage);
      if (!('grainIn' in inputs)) expect(layers[0]!.style.maskImage).toBe(host.querySelector<HTMLElement>('.deep-grain')!.style.maskImage);
    }
    // six as before: the log, each blur after the last
    expect(lenziEvenFrost({ from: 'top', reach: 0.8, blur: 38 }).layers[5]!.mask).not.toBe(lenziEvenFrost({ from: 'top', reach: 0.8, blur: 38 }).wash);
  });

  it('even, dissolve: the grain as specks against the same curve; a colour shaded as asked', () => {
    const host = open({ curve: 'deep', even: true, reach: 0.8, grainIn: 'dissolve', tint: 'var(--lenzi-album-tint)', shade: 0.5 });
    const grain = host.querySelector<HTMLElement>('.deep-grain.dissolve')!;
    expect(grain.style.maskImage).toContain('data:image/svg+xml');
    const svg = decodeURIComponent(grain.style.maskImage);
    expect(svg).toContain('feTurbulence');
    expect(svg).toContain('offset="0.8"');
    expect(host.style.getPropertyValue('--lenzi-frost-tint')).toBe('color-mix(in srgb, var(--lenzi-album-tint) 50%, transparent)');
  });

  it('dissolve round Play: the specks’ circle where the blur’s is, 30 px in from the corner, out to its reach', () => {
    const { curve } = lenziEvenFrost({ from: 'play', reach: 0.8, blur: 38 });
    const svg = decodeURIComponent(lenziDissolveMask(curve, 0.8, { width: 150, height: 140 }));
    expect(svg).toContain('<radialGradient id="c" gradientUnits="userSpaceOnUse" cx="120" cy="110"');
    // the farthest corner (0, 0) from (120, 110), at PLAY_FROST_REACH %
    expect(svg).toContain(`r="${Math.round(Math.hypot(120, 110) * PLAY_FROST_REACH) / 100}"`);
    const greys = Array.from(svg.matchAll(/offset="([\d.]+)" stop-color="rgb\((\d+),/g)).map((m) => ({ at: Number(m[1]), grey: Number(m[2]) }));
    // whole at Play, whole out to the last fifth of the way, clear at the circle's edge
    expect(greys[0]).toEqual({ at: 0, grey: 255 });
    expect(greys.find((g) => g.at >= 0.2)!.grey).toBe(255);
    expect(greys.at(-1)).toEqual({ at: 1, grey: 0 });
  });

  it('dissolve round Play: measured, its grain scatters; at another size, drawn again for it', () => {
    let report: ((entries: { contentRect: { width: number; height: number } }[]) => void) | null = null;
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(callback: typeof report) {
        report = callback;
      }
      observe() {
        report!([{ contentRect: { width: 150, height: 140 } }]);
      }
      disconnect() {}
      unobserve() {}
    } as unknown as typeof ResizeObserver;
    try {
      const fixture = TestBed.createComponent(LenziFrost);
      for (const [name, value] of Object.entries({ curve: 'deep', even: true, from: 'play', grainIn: 'dissolve' })) fixture.componentRef.setInput(name, value);
      fixture.detectChanges();
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      const grain = () => host.querySelector<HTMLElement>('.deep-grain')!;
      expect(grain().classList.contains('dissolve')).toBe(true);
      expect(decodeURIComponent(grain().style.maskImage)).toContain('cx="120" cy="110"');
      report!([{ contentRect: { width: 200, height: 200 } }]);
      fixture.detectChanges();
      expect(decodeURIComponent(grain().style.maskImage)).toContain('cx="170" cy="170"');
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  // lenzi, 2026-12-19: "lagga tutto": every blur of a deep frost is a layer of its own, and a home of 48 cards drew them
  // all at every frame, though 8 were on the screen
  it('far from the screen, none of its layers drawn; near it again, all of them', async () => {
    let report: ((entries: { isIntersecting: boolean }[]) => void) | null = null;
    let options: IntersectionObserverInit | undefined;
    const view = window as unknown as Record<string, unknown>;
    const original = view['IntersectionObserver'];
    view['IntersectionObserver'] = class {
      constructor(callback: typeof report, init?: IntersectionObserverInit) {
        report = callback;
        options = init;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    };
    try {
      const fixture = TestBed.createComponent(LenziFrost);
      for (const [name, value] of Object.entries({ curve: 'deep', even: true })) fixture.componentRef.setInput(name, value);
      fixture.detectChanges();
      await fixture.whenStable();
      const host = fixture.nativeElement as HTMLElement;
      expect(options?.rootMargin).toBe(`${LENZI_FROST_NEAR}px`);
      // in a strip of its own it stays drawn much farther (hiding it there while it scrolls cost more)
      expect((options as { scrollMargin?: string } | undefined)?.scrollMargin).toBe(`${LENZI_FROST_NEAR_SCROLLER}px`);
      expect(host.hasAttribute('data-away')).toBe(false);
      report!([{ isIntersecting: false }]);
      expect(host.hasAttribute('data-away')).toBe(true);
      expect(getComputedStyle(host.querySelector('.layer')!).display).toBe('none');
      report!([{ isIntersecting: true }]);
      expect(host.hasAttribute('data-away')).toBe(false);
      expect(getComputedStyle(host.querySelector('.layer')!).display).not.toBe('none');
    } finally {
      view['IntersectionObserver'] = original;
    }
  });
});

/** A px mask's stops: alpha and position, px. */
const pxStopsOf = (mask: string) =>
  Array.from(mask.matchAll(/rgb\(0 0 0 \/ ([\d.]+)\) (-?[\d.]+)px/g)).map((m) => ({ alpha: Number(m[1]), at: Number(m[2]) }));

// lenzi, 2026-12-20: B chosen ("get the least costing one"), then its double seen close up behind the title
describe('LenziFrostLook', () => {
  @Component({
    imports: [LenziFrost, LenziFrostLook],
    template: `<div [lenziFrostLook]="look()">
      <lenzi-frost class="top" curve="deep" [band]="40" [reach]="0.67" [tintReach]="0.67" [blur]="38" [veil]="0.75" [layers]="1" />
      <lenzi-frost class="round" from="play" curve="deep" [reach]="0.67" [blur]="38" [layers]="1" />
    </div>`,
  })
  class Holder {
    readonly look = signal<LenziFrostLookKey | null>(null);
  }

  it('each look: blur, tint and grain on one curve, from nothing at the top edge to whole where the title starts', () => {
    for (const key of Object.keys(LENZI_FROST_LOOKS) as LenziFrostLookKey[]) {
      const plan = LENZI_FROST_LOOKS[key];
      const whole = 40 + plan.past;
      const frost = lenziFrostLookLayers(plan, whole, 38);
      const wash = pxStopsOf(frost.wash);
      expect(wash[0]).toEqual({ alpha: 0, at: 0 });
      expect(wash.at(-1)).toEqual({ alpha: 1, at: whole });
      expect(frost.layers.map((layer) => layer.blur)).toEqual(plan.steps.map((step) => Math.round((plan.blur ?? 38) * step * 100) / 100));
      // every blur starts at the same top edge and is whole by the same depth as the tint and the grain
      for (const layer of frost.layers) {
        const stops = pxStopsOf(layer.mask);
        expect(stops[0]!.at).toBe(0);
        expect(stops.at(-1)).toEqual({ alpha: 1, at: whole });
      }
      // one blur lies on the tint's very curve: no part of it comes in before or after them
      if (frost.layers.length === 1) expect(frost.layers[0]!.mask).toBe(frost.wash);
      expect(frost.under !== null).toBe(plan.under > 0);
    }
  });

  it('soft: one 16 px blur whole where the title starts; early: the whole blur just before, more tint under; two: 6 and 24 px', () => {
    expect(lenziFrostLookLayers(LENZI_FROST_LOOKS.soft, 40, 38).layers.map((layer) => layer.blur)).toEqual([16]);
    expect(LENZI_FROST_LOOKS.soft.past).toBe(0);
    const early = lenziFrostLookLayers(LENZI_FROST_LOOKS.early, 32, 38);
    expect(early.layers.map((layer) => layer.blur)).toEqual([38]);
    // its tint under the title comes in only where all of it is whole, over LENZI_FROST_UNDER_IN px
    const under = pxStopsOf(early.under!);
    expect(under[0]).toEqual({ alpha: 0, at: 32 });
    expect(under.at(-1)).toEqual({ alpha: 1, at: 32 + LENZI_FROST_UNDER_IN });
    const two = lenziFrostLookLayers(LENZI_FROST_LOOKS.two, 48, 38);
    expect(two.layers.map((layer) => layer.blur)).toEqual([6, 24]);
    // the lighter blur is whole before the whole one comes in fully, and the whole one starts after it
    const [light, heavy] = two.layers.map((layer) => pxStopsOf(layer.mask));
    const firstWhole = light!.find((stop) => stop.alpha === 1)!.at;
    expect(firstWhole).toBeLessThan(48);
    expect(heavy!.filter((stop) => stop.at < firstWhole).every((stop) => stop.alpha === 0)).toBe(true);
  });

  it('set round them, the deep frosts from their top take it, a hair darker; round Play and no look as they are', () => {
    const fixture = TestBed.createComponent(Holder);
    fixture.detectChanges();
    const top = () => (fixture.nativeElement as HTMLElement).querySelector('lenzi-frost.top')!;
    const round = () => (fixture.nativeElement as HTMLElement).querySelector('lenzi-frost.round')!;
    const blurs = (frost: Element) => Array.from(frost.querySelectorAll<HTMLElement>('.layer')).map((layer) => layer.style.getPropertyValue('--lenzi-frost-layer-blur'));
    expect(blurs(top())).toEqual(['38px']);
    const roundBefore = round().innerHTML;
    for (const [key, expected] of [['soft', ['16px']], ['early', ['38px']], ['two', ['6px', '24px']]] as const) {
      fixture.componentInstance.look.set(key);
      fixture.detectChanges();
      expect(blurs(top())).toEqual(expected);
      const wash = top().querySelector<HTMLElement>('.wash:not(.under)')!;
      expect(wash.style.background).toContain(String(Math.round((FROST_TINT_ALPHA + LENZI_FROST_LOOKS[key].shade) * 1000) / 1000));
      // as the look's own masks, whole where the title starts (the page writes them its way: compared written alike)
      const probe = document.createElement('span');
      probe.style.maskImage = lenziFrostLookLayers(LENZI_FROST_LOOKS[key], 40 + LENZI_FROST_LOOKS[key].past, 38).wash;
      expect(wash.style.maskImage).toBe(probe.style.maskImage);
      expect(top().querySelector<HTMLElement>('.grain')!.style.maskImage).toBe(wash.style.maskImage);
      expect(top().querySelector('.under') !== null).toBe(key === 'early');
      expect(round().innerHTML).toBe(roundBefore);
    }
    fixture.componentInstance.look.set(null);
    fixture.detectChanges();
    expect(blurs(top())).toEqual(['38px']);
    expect(top().querySelector('.under')).toBeNull();
  });
});

// 2026-12-21, "lagga troppo": a live blur is worked out again at every picture of the page
describe('a frost over a picture that stands still', () => {
  const view = globalThis as unknown as Record<string, unknown>;
  const context = view['CanvasRenderingContext2D'];
  afterEach(() => (view['CanvasRenderingContext2D'] = context));
  const open = (inputs: Record<string, unknown>, blurs = true) => {
    view['CanvasRenderingContext2D'] = blurs ? class { get filter() { return 'none'; } } : class {};
    const fixture = TestBed.createComponent(LenziFrost);
    const picture = { element: document.createElement('div'), draw: () => undefined };
    for (const [name, value] of Object.entries({ curve: 'deep', layers: 1, picture, ...inputs })) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { still: element.querySelectorAll<HTMLElement>('canvas.layer-still'), live: element.querySelectorAll<HTMLElement>('.layer'), wash: element.querySelector<HTMLElement>('.wash')! };
  };

  it('its one blur is drawn once, on the fade’s own mask; nothing blurs live', () => {
    for (const inputs of [{}, { even: true }, { from: 'play' }]) {
      const { still, live, wash } = open(inputs);
      expect(still.length).toBe(1);
      expect(live.length).toBe(0);
      expect(still[0]!.style.maskImage).toBe(wash.style.maskImage);
    }
  });

  it('live as before with no picture, with more blurs, or where a canvas cannot blur', () => {
    for (const [inputs, blurs] of [[{ picture: null }, true], [{ layers: 6 }, true], [{}, false]] as const) {
      const { still, live } = open(inputs, blurs);
      expect(still.length).toBe(0);
      expect(live.length).toBeGreaterThan(0);
    }
  });
});
