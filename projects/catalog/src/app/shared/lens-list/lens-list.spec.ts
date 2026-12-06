import { TestBed } from '@angular/core/testing';

import { BLOB_SHAPE_NAMES, shapeOutline } from '@lenzi/ui-kit/backgrounds';

import { LIST_LENS_TUNING, LensList, barOutline, lensPress, lensTravel, listLensGlass, outlinePath } from './lens-list';

const ITEMS = [
  { name: 'One', caption: 'The first' },
  { name: 'Two', caption: 'The second' },
  { name: 'Three', caption: 'The third' },
];

describe('LensList', () => {
  async function make(layout = 'stacked') {
    const fixture = TestBed.createComponent(LensList);
    fixture.componentRef.setInput('items', ITEMS);
    fixture.componentRef.setInput('layout', layout);
    fixture.componentRef.setInput('spacing', { height: 56, x: 16, gap: 0, inset: 12 });
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('lists every entry, the first chosen with its clock, in a panel', async () => {
    const { element } = await make();
    expect(element.querySelectorAll('.entry').length).toBe(3);
    expect(element.querySelector('.entry.chosen')?.textContent).toContain('One');
    expect(element.querySelector('.entry.chosen .clock')).not.toBeNull();
    expect(element.classList.contains('panel')).toBe(true);
  });

  it('numbered, a number before each entry', async () => {
    const { element } = await make('numbered');
    expect([...element.querySelectorAll('.number')].map((n) => n.textContent)).toEqual(['01', '02', '03']);
  });

  it('held, the lens is over the words; let go, an entry is chosen; the keyboard walks them', async () => {
    const { fixture, element } = await make();
    const list = element.querySelector('.list') as HTMLElement;
    list.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, pointerId: 1, button: 0, bubbles: true }));
    fixture.detectChanges();
    expect(list.classList.contains('pressing')).toBe(true);
    list.dispatchEvent(new PointerEvent('pointerup', { clientX: 10, clientY: 10, pointerId: 1, bubbles: true }));
    fixture.detectChanges();
    expect(list.classList.contains('pressing')).toBe(false);
    (element.querySelector('.entry.chosen') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    expect(element.querySelector('.entry.chosen')?.textContent).toContain('Two');
  });

  it("its glass is the tab bar's, gentler, frosted as tuned", () => {
    const glass = listLensGlass(LIST_LENS_TUNING);
    expect(glass.dome).toBe(false);
    expect(glass.inColour).toBe(true);
    expect(glass.blur).toBe(LIST_LENS_TUNING.frost);
  });

  it("the legend look: each entry its outline, open where its name is; the chosen one's the clock", async () => {
    const { element } = await make('stacked');
    expect(element.querySelectorAll('.outline').length).toBe(0);
    const path = outlinePath(200, 48, 8, 10, 90);
    // from just after the name, round, back to just before it
    expect(path.startsWith('M 90 ')).toBe(true);
    expect(path.endsWith('H 10')).toBe(true);
    expect(path.match(/ A /g)?.length).toBe(4);
    // never rounder than half its height
    expect(outlinePath(200, 10, 8, 10, 90)).toContain('A 5 5');
  });

  it('the lens takes a little longer to go a little: 480 ms from three entries on, more for less', () => {
    expect(lensTravel(3)).toBe(480);
    expect(lensTravel(-5)).toBe(480);
    expect(lensTravel(1)).toBe(530);
    expect(lensTravel(0)).toBe(555);
    expect(lensPress(1)).toBeGreaterThan(lensPress(3));
  });

  it('the bar has as many points as a shape, so a shape goes into it point by point', () => {
    const count = (path: string) => path.split('L').length;
    expect(count(barOutline())).toBe(count(shapeOutline(BLOB_SHAPE_NAMES[1]!, 48)));
    // three times as long as it is tall: its ends 3 out, its sides 1
    expect(barOutline().startsWith('M3.000 0.000')).toBe(true);
    expect(barOutline()).toContain('0.000 1.000');
  });
});
