import { TestBed } from '@angular/core/testing';

import { LenziMediaCard } from './media-card';

/**
 * A small low card's title (2026-12-17, Spowk at 390 px: beside Play it had 30 to 90 px). Where it goes is the card's
 * CSS (container queries, measured in a real browser on the catalog's Spowk small titles page); here, that the card says
 * which way on itself, and that its pieces stay the same whichever way.
 */
describe('LenziMediaCard small', () => {
  const open = (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(LenziMediaCard);
    fixture.componentRef.setInput('title', 'Songs for the rain that never stops');
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('beside Play by default, as before', () => {
    expect(open().getAttribute('data-small')).toBe('beside');
  });

  it('says its way on itself; one title, one Play, the dots at the foot with edge E, whichever way', () => {
    for (const small of ['beside', 'corner', 'stacked', 'cramped']) {
      const element = open({ small, edge: 'dots', low: 'slim' });
      expect(element.getAttribute('data-small')).toBe(small);
      expect(element.querySelectorAll('.title').length).toBe(1);
      expect(element.querySelectorAll('.play').length).toBe(1);
      expect(element.querySelectorAll('.foot-wave').length).toBe(1);
    }
  });
});
