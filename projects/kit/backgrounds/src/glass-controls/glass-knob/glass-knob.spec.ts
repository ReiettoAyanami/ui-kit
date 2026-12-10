import { TestBed } from '@angular/core/testing';

import { CAPSULE_SETTINGS, LENS_SETTINGS } from '../lens';
import { KNOB_GLASS, KNOB_GROW, KNOB_SIZES, KNOB_STRONG_LENS, LenziGlassKnob, knobMorphAt, knobMorphRest, knobOutline } from './glass-knob';

describe('LenziGlassKnob', () => {
  function make(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(LenziGlassKnob);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, knob: fixture.componentInstance };
  }

  it('its glass has highlights and no line all round (lenzi, 2026-11-27: "sti cazzo di bordi non sono come ti ho chiesto ieri")', () => {
    // lit by what under it is brighter than round it: the rail it sits on lights nothing, a bright thing under its edge does
    for (const glass of [LENS_SETTINGS, CAPSULE_SETTINGS, KNOB_GLASS]) {
      expect(glass.lightBase).toBe(0);
      expect(glass.lightAround).toBeGreaterThan(glass.lightReach);
    }
  });

  it("its glass is kube.io's slider's: a convex bezel round a flat middle, its rim reaching the rail and showing it (lenzi, 2026-12-01)", () => {
    expect(KNOB_GLASS.dome).toBe(false);
    expect(KNOB_GLASS.surface).toBe('squircle');
    expect(KNOB_GLASS.reachMiddle).toBe(true);
    expect(KNOB_GLASS.reflection).toBe(1);
    expect(KNOB_GLASS.fine).toBe('held');
    // the capsules that slide over words keep their own: no reflection of the words, the limit they were tuned with
    expect(CAPSULE_SETTINGS.reflection).toBe(0);
    expect(CAPSULE_SETTINGS.reachMiddle).toBeFalsy();
  });

  it(`its glass is the kit's, or what the page gives over it: the strong lens a dome that magnifies (lenzi, 2026-12-11: "rendi l'effetto lente molto forte")`, () => {
    expect(make().knob.settings()).toEqual(KNOB_GLASS);
    const { knob } = make({ lensGlass: KNOB_STRONG_LENS });
    expect(knob.settings().dome).toBe(true);
    expect(knob.settings().thickness).toBeGreaterThan(KNOB_GLASS.thickness);
    expect(knob.settings().refraction).toBeGreaterThan(KNOB_GLASS.refraction);
    // a little blurred, a little dispersed: the glass's effects stronger, not its size ("Non cosí grande")
    expect(knob.settings().blur).toBeGreaterThan(KNOB_GLASS.blur);
    expect(knob.settings().blur).toBeLessThanOrEqual(1);
    expect(knob.settings().chromaticAberration).toBeGreaterThan(0);
    expect(knob.lensSize()).toEqual({ width: Math.round(KNOB_SIZES.capsule.width * KNOB_GROW), height: Math.round(KNOB_SIZES.capsule.height * KNOB_GROW) });
    // the rest kept: its highlights, its quality held
    expect(knob.settings().lightBase).toBe(KNOB_GLASS.lightBase);
    expect(knob.settings().fine).toBe('held');
  });

  it('is thin by default, a little taller than a rail (lenzi, 2026-11-26: "i pomelli più fini"), its lens 1.35 times it', () => {
    const { knob, element } = make();
    expect(knob.size()).toEqual(KNOB_SIZES.capsule);
    expect(knob.lensSize()).toEqual({ width: Math.round(32 * KNOB_GROW), height: Math.round(14 * KNOB_GROW) });
    expect(element.style.getPropertyValue('--knob-grow')).toBe(String(KNOB_GROW));
    expect(element.querySelector('span.solid')).not.toBeNull();
  });

  it('takes a blob\'s shape, drawn as its outline; grows as much as asked, never past twice', () => {
    const { knob, element, fixture } = make({ shape: 'flower', grow: 1.5 });
    expect(element.classList.contains('shape-blob')).toBe(true);
    expect(element.querySelector('svg.solid path')?.getAttribute('d')).toMatch(/^M[\d.]+ [\d.]+L/);
    expect(knob.lensSize()).toEqual({ width: 36, height: 36 });
    fixture.componentRef.setInput('grow', 5);
    fixture.detectChanges();
    expect(knob.lensSize().width).toBe(48);
  });

  it('held, it is glass (the class its styles grow it by)', () => {
    const { knob, element, fixture } = make();
    knob.held.set(true);
    fixture.detectChanges();
    expect(element.classList.contains('held')).toBe(true);
  });

  it('turns from one blob shape to another by mixing their radii: halfway between, never torn', () => {
    const start = knobOutline(24, 24, 'circle');
    const end = knobOutline(24, 24, 'flower');
    const half = knobOutline(24, 24, 'circle', 'flower', 0.5);
    expect(half).not.toBe(start);
    expect(half).not.toBe(end);
    const points = (path: string) => path.slice(1, -1).split('L').map((p) => p.split(' ').map(Number));
    // every point of the half way lies between its two ends' (the same angle, the radius mixed)
    const [a, b, h] = [points(start), points(end), points(half)];
    expect(h.length).toBe(a.length);
    for (let i = 0; i < h.length; i++) {
      const r = (p: number[]) => Math.hypot(p[0]! - 12, p[1]! - 12);
      expect(r(h[i]!)).toBeCloseTo((r(a[i]!) + r(b[i]!)) / 2, 1);
    }
  });

  it('told to stop, it rests on a whole shape, never halfway (lenzi, 2026-12-10: "non a metà animazione")', () => {
    const shapes = ['cookie9', 'flower', 'clover4'] as const;
    // holding a shape: it stops where it is
    expect(knobMorphRest(400, 1000)).toBe(400);
    expect(knobMorphAt(400, 1000, shapes).mix).toBe(0);
    // on its way to the next: it ends the turn, and is that one
    expect(knobMorphRest(1700, 1000)).toBe(2000);
    expect(knobMorphAt(1700, 1000, shapes).mix).toBeGreaterThan(0);
    expect(knobMorphAt(2000, 1000, shapes)).toEqual({ from: 'clover4', to: 'cookie9', mix: 0 });
  });
});
