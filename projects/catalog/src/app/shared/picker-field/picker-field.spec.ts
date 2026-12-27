import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PickerGrid } from '../picker-grid/picker-grid';
import { PickerField } from './picker-field';

@Component({
  imports: [PickerField, PickerGrid],
  template: `<app-picker-grid>
    <app-picker-field label="Fade" page="spowk-fade" about="How the card's frost fades in over the cover, behind its title.">
      <button type="button">the picker</button>
    </app-picker-field>
    <app-picker-field label="Covers" wide about="How a cover fills a wide cell."><span>another</span></app-picker-field>
  </app-picker-grid>`,
})
class Host {}

describe('PickerField', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  it('says the picker: its title, what it does, the page its choice is made on; the picker in its slot', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const [fade, covers] = Array.from(element.querySelectorAll('app-picker-grid > app-picker-field'));
    expect(fade!.getAttribute('role')).toBe('group');
    expect(fade!.getAttribute('aria-label')).toBe('Fade');
    expect(fade!.querySelector('.title')?.textContent).toBe('Fade');
    expect(fade!.querySelector('.about')?.textContent).toContain('behind its title');
    const link = fade!.querySelector('a.page')!;
    expect(link.textContent).toBe('/spowk-fade');
    expect(link.getAttribute('href')).toBe('/spowk-fade');
    expect(fade!.querySelector('.control button')?.textContent).toBe('the picker');
    // no page: no link
    expect(covers!.querySelector('a.page')).toBeNull();
    // many options: two columns on a computer (its CSS)
    expect(covers!.classList.contains('wide')).toBe(true);
    expect(fade!.classList.contains('wide')).toBe(false);
    expect(covers!.querySelector('.control span')?.textContent).toBe('another');
  });
});
