import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PickerGrid } from './picker-grid';

@Component({
  imports: [PickerGrid],
  template: `<app-picker-grid><span>first</span><span>second</span></app-picker-grid>`,
})
class Host {}

describe('PickerGrid', () => {
  it('holds the pickers given it, in their order (its CSS lays them out)', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const grid = (fixture.nativeElement as HTMLElement).querySelector('app-picker-grid')!;
    expect(Array.from(grid.children).map((child) => child.textContent)).toEqual(['first', 'second']);
  });
});
