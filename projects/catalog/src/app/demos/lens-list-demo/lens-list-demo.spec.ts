import { TestBed } from '@angular/core/testing';

import { LensListDemo } from './lens-list-demo';

describe('LensListDemo', () => {
  it('shows the list with its dots and the chosen entry beside it', () => {
    const fixture = TestBed.createComponent(LensListDemo);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('lenzi-lens-list .entry').length).toBe(4);
    expect(element.querySelectorAll('lenzi-lens-list .dot').length).toBe(4);
    expect(element.querySelector('.shown')?.textContent).toBe('Glass slider');
  });
});
