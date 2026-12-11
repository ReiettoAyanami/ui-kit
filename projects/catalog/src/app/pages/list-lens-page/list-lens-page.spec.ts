import { TestBed } from '@angular/core/testing';

import { ListLensPage } from './list-lens-page';

describe('ListLensPage', () => {
  it('shows the showcase: a slide, the list of every example, the first chosen; another chosen, its slide shows', async () => {
    const fixture = TestBed.createComponent(ListLensPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('lenzi-lens-list .entry').length).toBe(6);
    expect(element.querySelector('.entry.chosen')?.textContent).toContain('Glass slider');
    expect(element.querySelector('app-usage-example')).not.toBeNull();
    (element.querySelector('.entry.chosen') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(element.querySelector('.entry.chosen')?.textContent).toContain('Glass switch');
  });
});
