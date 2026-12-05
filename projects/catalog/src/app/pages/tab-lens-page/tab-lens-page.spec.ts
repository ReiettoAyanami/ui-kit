import { TestBed } from '@angular/core/testing';

import { LENS_TUNING, TabLensPage, lensSettings } from './tab-lens-page';

describe('TabLensPage', () => {
  async function make() {
    const fixture = TestBed.createComponent(TabLensPage);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it("is a phone's page with the App Store's five tabs, the first the current one, and the glass's measures", async () => {
    const { element } = await make();
    expect(element.querySelectorAll('.bar .tab').length).toBe(5);
    expect(element.querySelector('.tab.current')?.textContent).toContain('Today');
    expect(element.querySelectorAll('lenzi-glass-slider').length).toBe(5);
    expect(element.querySelectorAll('lenzi-glass-switch').length).toBe(2);
  });

  it('held, the lens is over the tabs and no tab is marked; let go, it lands on a tab again', async () => {
    const { fixture, element } = await make();
    const bar = element.querySelector('.bar') as HTMLElement;
    bar.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, pointerId: 1, bubbles: true }));
    fixture.detectChanges();
    expect(bar.classList.contains('held')).toBe(true);
    expect(element.querySelector('.tab.current')).toBeNull();
    bar.dispatchEvent(new PointerEvent('pointerup', { clientX: 10, clientY: 10, pointerId: 1, bubbles: true }));
    fixture.detectChanges();
    expect(bar.classList.contains('held')).toBe(false);
    expect(element.querySelector('.tab.current')).not.toBeNull();
  });

  it("its glass is the App Store's: a capsule with a flat middle, its rim bending, in the accent, with fringes", () => {
    const glass = lensSettings(LENS_TUNING);
    expect(glass.dome).toBe(false);
    expect(glass.inColour).toBe(true);
    expect(glass.chromaticAberration).toBeGreaterThan(0);
    expect(glass.bezel).toBe(LENS_TUNING.bezel);
    expect(lensSettings({ ...LENS_TUNING, inColour: false }).inColour).toBe(false);
  });
});
