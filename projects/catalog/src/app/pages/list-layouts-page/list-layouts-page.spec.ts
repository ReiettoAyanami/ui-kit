import { TestBed } from '@angular/core/testing';

import { LIST_LAYOUTS, LIST_LOOKS, ListLayoutsPage } from './list-layouts-page';

describe('ListLayoutsPage', () => {
  it('shows every layout proposed, each a live list in its panel, each its own layout', async () => {
    const fixture = TestBed.createComponent(ListLayoutsPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const lists = [...element.querySelectorAll('lenzi-lens-list')];
    expect(lists.length).toBe(LIST_LAYOUTS.length + LIST_LOOKS.length);
    expect(lists.slice(0, LIST_LAYOUTS.length).map((list) => list.querySelector('.list')?.getAttribute('data-layout'))).toEqual(LIST_LAYOUTS.map((p) => p.layout));
    expect(lists.slice(LIST_LAYOUTS.length).map((list) => list.querySelector('.list')?.getAttribute('data-look'))).toEqual(LIST_LOOKS.map((p) => p.look));
    expect(lists.every((list) => list.classList.contains('panel'))).toBe(true);
  });
});
