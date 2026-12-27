import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziMediaStripItem } from './media-strip-item';

@Component({
  imports: [LenziMediaStripItem],
  template: `<div lenziMediaStripItem>a card</div>`,
})
class Host {}

describe('LenziMediaStripItem', () => {
  it('a stop of its strip: its start a snap point', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('div')!.style.scrollSnapAlign).toBe('start');
  });
});
