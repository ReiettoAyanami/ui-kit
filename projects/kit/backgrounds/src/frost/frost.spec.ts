import { TestBed } from '@angular/core/testing';

import { FROST_TINT_CSS, HOME_FROST, LenziFrost, staticGrainImage } from './frost';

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
});
