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

  it('takes several sources and blobs without breaking where there is no WebGL 2', async () => {
    const fixture = TestBed.createComponent(FluidSpeckle);
    fixture.componentRef.setInput('sources', [
      { x: 0.2, width: 0.05, amount: 1 },
      { x: 0.8, width: 0.05, amount: 0.5 },
    ]);
    fixture.componentRef.setInput('blobs', { blobsDrawn: () => [] });
    fixture.componentRef.setInput('lights', ['#5f00c0', null]);
    await fixture.whenStable();
    expect(fixture.componentInstance.sources().length).toBe(2);
  });
});
