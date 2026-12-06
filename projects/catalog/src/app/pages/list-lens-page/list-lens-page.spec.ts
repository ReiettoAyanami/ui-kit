import { TestBed } from '@angular/core/testing';

import { LIST_LENS_TUNING, ListLensPage, listLensGlass } from './list-lens-page';

describe('ListLensPage', () => {
  async function make() {
    const fixture = TestBed.createComponent(ListLensPage);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('shows the showcase: a slide, the list of every example, the first chosen, its clock under it', async () => {
    const { element } = await make();
    expect(element.querySelectorAll('.entry').length).toBe(6);
    expect(element.querySelector('.entry.chosen')?.textContent).toContain('Glass slider');
    expect(element.querySelector('.entry.chosen .clock')).not.toBeNull();
    expect(element.querySelector('app-usage-example')).not.toBeNull();
  });

  it('held, the lens is over the words and no entry is marked; let go, an entry is chosen again', async () => {
    const { fixture, element } = await make();
    const list = element.querySelector('.list') as HTMLElement;
    list.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, pointerId: 1, button: 0, bubbles: true }));
    fixture.detectChanges();
    expect(list.classList.contains('pressing')).toBe(true);
    list.dispatchEvent(new PointerEvent('pointerup', { clientX: 10, clientY: 10, pointerId: 1, bubbles: true }));
    fixture.detectChanges();
    expect(list.classList.contains('pressing')).toBe(false);
    expect(element.querySelector('.entry.chosen')).not.toBeNull();
  });

  it("its glass is the tab bar's, in the accent, with fringes as tuned", () => {
    const glass = listLensGlass(LIST_LENS_TUNING);
    expect(glass.dome).toBe(false);
    expect(glass.inColour).toBe(true);
    expect(listLensGlass({ ...LIST_LENS_TUNING, aberration: 0 }).chromaticAberration).toBe(0);
  });
});
