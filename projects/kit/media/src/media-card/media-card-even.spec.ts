// Written by hand (a spec, no schematic makes it): the card's even fades.
import { TestBed } from '@angular/core/testing';
import { LenziFrost } from '@lenzi/ui-kit/backgrounds';
import { By } from '@angular/platform-browser';

import { LenziMediaCard } from './media-card';

/**
 * The even fades (lenzi, 2026-12-19: "la fine del blur, la sfumatura dello stesso e quanto questa é netta devono essere
 * le stesse, troppo netta, sarebbe da scurire un pelissimo"): blur, grain and tint on one curve, both frosts (from the
 * top and round Play) alike. How soft it looks is measured on the catalog's Spowk card fade page; here, what the card
 * asks of its frosts.
 */
describe('LenziMediaCard even fades', () => {
  const open = (fade: string) => {
    const fixture = TestBed.createComponent(LenziMediaCard);
    fixture.componentRef.setInput('title', 'Under the Lens');
    fixture.componentRef.setInput('fade', fade);
    fixture.detectChanges();
    return fixture;
  };
  const frosts = (fade: string) => open(fade).debugElement.queryAll(By.directive(LenziFrost)).map((frost) => frost.componentInstance as LenziFrost);

  it('even, dissolve, haze: both frosts deep and even, whole at four fifths, a hair darker than the deep ones', () => {
    for (const fade of ['even', 'dissolve', 'haze']) {
      const all = frosts(fade);
      expect(all.length).toBe(2);
      for (const frost of all) {
        expect(frost.curve()).toBe('deep');
        expect(frost.even()).toBe(true);
        expect(frost.reach()).toBe(0.8);
        expect(frost.blur()).toBe(38);
        expect(frost.veil()).toBe(0.75);
      }
    }
    expect(frosts('even')[0]!.shade()).toBe(0.19);
    expect(frosts('even')[0]!.tint()).toBeNull();
  });

  it('dissolve: its grain as specks; haze: its tint the album’s own, half of it', () => {
    expect(frosts('dissolve').every((frost) => frost.grainIn() === 'dissolve')).toBe(true);
    expect(frosts('even').every((frost) => frost.grainIn() === 'fade')).toBe(true);
    const haze = frosts('haze');
    expect(haze.every((frost) => frost.tint() === 'var(--lenzi-album-tint, rgb(8 8 14))' && frost.shade() === 0.5)).toBe(true);
  });

  it('the deep ones as they were: not even', () => {
    for (const fade of ['half', 'two-thirds', 'two-thirds-light', 'late-tint']) {
      expect(frosts(fade).every((frost) => !frost.even() && frost.shade() === null)).toBe(true);
    }
  });
});
