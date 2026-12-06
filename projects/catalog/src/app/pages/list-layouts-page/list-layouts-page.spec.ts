import { TestBed } from '@angular/core/testing';

import { LIST_LAYOUTS, ListLayoutsPage } from './list-layouts-page';

describe('ListLayoutsPage', () => {
  it('shows every layout proposed, each a live list in its panel, each its own layout', async () => {
    const fixture = TestBed.createComponent(ListLayoutsPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const lists = [...element.querySelectorAll('app-lens-list')];
    expect(lists.length).toBe(LIST_LAYOUTS.length);
    expect(lists.map((list) => list.querySelector('.list')?.getAttribute('data-layout'))).toEqual(LIST_LAYOUTS.map((p) => p.layout));
    expect(lists.every((list) => list.classList.contains('panel'))).toBe(true);
  });
});
