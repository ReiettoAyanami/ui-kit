import { TestBed } from '@angular/core/testing';

import { FluidSpeckle } from './fluid-speckle';

describe('FluidSpeckle', () => {
  it('lies behind its box, out of the way of clicks and of screen readers, one canvas', async () => {
    const fixture = TestBed.createComponent(FluidSpeckle);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelectorAll('canvas').length).toBe(1);
  });

  it('takes every mode without breaking where there is no WebGL 2', async () => {
    const fixture = TestBed.createComponent(FluidSpeckle);
    for (const mode of ['stir', 'pour', 'rise'] as const) {
      fixture.componentRef.setInput('mode', mode);
      await fixture.whenStable();
      expect(fixture.componentInstance.mode()).toBe(mode);
    }
  });
});
