import { TestBed } from '@angular/core/testing';

import { LiquidSpeckle } from './liquid-speckle';

describe('LiquidSpeckle', () => {
  it('lies behind its box, out of the way of clicks and of screen readers, one canvas', async () => {
    const fixture = TestBed.createComponent(LiquidSpeckle);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelectorAll('canvas').length).toBe(1);
  });

  it('takes a second ink and a column of its own without breaking', async () => {
    const fixture = TestBed.createComponent(LiquidSpeckle);
    fixture.componentRef.setInput('ink2', '#0b8a8a');
    fixture.componentRef.setInput('band', [0.5, 0.3, 0.2]);
    fixture.componentRef.setInput('animate', false);
    await fixture.whenStable();
    expect(fixture.componentInstance.ink2()).toBe('#0b8a8a');
  });
});
