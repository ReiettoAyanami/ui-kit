import { TestBed } from '@angular/core/testing';

import { MediaStripDemo } from './media-strip-demo';

describe('MediaStripDemo', () => {
  it('twelve covers in the kit’s strip, each a stop of it; the page in an album’s colours when asked', () => {
    const fixture = TestBed.createComponent(MediaStripDemo);
    fixture.componentRef.setInput('values', { colours: 'album', tile: 160 });
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('lenzi-media-strip .strip lenzi-cover-art').length).toBe(12);
    expect(element.querySelector<HTMLElement>('lenzi-cover-art')!.style.scrollSnapAlign).toBe('start');
    expect(element.querySelector<HTMLElement>('.page')!.style.getPropertyValue('--tile')).toBe('160px');
  });
});
