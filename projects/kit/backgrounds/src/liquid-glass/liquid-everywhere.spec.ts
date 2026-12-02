import { TestBed } from '@angular/core/testing';

import { LenziLiquidEverywhere } from './liquid-everywhere';

const frame = () => new Promise<void>((resolve) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => resolve()) : setTimeout(resolve, 20)));

describe('LenziLiquidEverywhere', () => {
  afterEach(() => {
    document.documentElement.classList.remove('reduce-transparency');
    document.body.querySelectorAll('.test-surface').forEach((e) => e.remove());
  });

  function add(className: string): HTMLElement {
    const element = document.createElement('div');
    element.className = `${className} test-surface`;
    document.body.append(element);
    return element;
  }

  it("makes the app's surfaces glass as they come, and lets go of them when they go", async () => {
    const glass = TestBed.inject(LenziLiquidEverywhere);
    const card = add('lenzi-shell-bar');
    const plain = add('mat-mdc-card');
    glass.start({ pages: false });
    await frame();
    expect(card.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    expect(card.classList.contains('lenzi-liquid-glass')).toBe(true);
    expect(plain.classList.contains('lenzi-liquid-everywhere')).toBe(false);
    const dialog = add('mat-mdc-dialog-surface');
    const surface = add('lenzi-floating');
    await frame();
    await frame();
    expect(dialog.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    expect(surface.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    dialog.remove();
    await frame();
    await frame();
    expect(glass.count).toBe(2);
  });

  it('makes the page\'s own surfaces glass too, unless the app says pages: false (lenzi, 2026-11-26: "come i pannelli o altro")', async () => {
    const glass = TestBed.inject(LenziLiquidEverywhere);
    const card = add('mat-mdc-card');
    const panel = add('lenzi-surface');
    glass.start();
    await frame();
    expect(glass.pages).toBe(true);
    expect(card.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    expect(panel.classList.contains('lenzi-liquid-everywhere')).toBe(true);
  });

  it('takes the surfaces given to it (a lit surface) until they are given back; never one kept lit', async () => {
    const glass = TestBed.inject(LenziLiquidEverywhere);
    const given = add('section');
    const kept = add('mat-mdc-card lenzi-lit lenzi-lit-only');
    glass.start();
    expect(glass.on()).toBe(true);
    const giveBack = glass.adopt(given);
    await frame();
    await frame();
    expect(given.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    expect(kept.classList.contains('lenzi-liquid-everywhere')).toBe(false);
    giveBack();
    await frame();
    await frame();
    expect(given.classList.contains('lenzi-liquid-everywhere')).toBe(false);
  });

  it('never puts glass on glass (lenzi, 2026-12-01: "Solo mai vetro su vetro"): a panel in a glass panel is a veil on it', async () => {
    const glass = TestBed.inject(LenziLiquidEverywhere);
    const card = add('mat-mdc-card');
    const preview = document.createElement('div');
    preview.className = 'lenzi-surface test-surface';
    card.append(preview);
    const deeper = document.createElement('div');
    deeper.className = 'mat-expansion-panel';
    preview.append(deeper);
    glass.start();
    await frame();
    // only the outermost glass bends
    expect(card.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    for (const inner of [preview, deeper]) {
      expect(inner.classList.contains('lenzi-liquid-everywhere')).toBe(false);
      expect(inner.classList.contains('lenzi-liquid-glass')).toBe(false);
      expect(inner.classList.contains('lenzi-liquid-inside')).toBe(true);
    }
    expect(glass.count).toBe(1);
    // out of the glass, it is glass again
    document.body.append(preview);
    await frame();
    await frame();
    expect(preview.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    expect(preview.classList.contains('lenzi-liquid-inside')).toBe(false);
    expect(deeper.classList.contains('lenzi-liquid-inside')).toBe(true);
  });

  it('a menu over a window is the kit\'s frosted glass, Liquid Glass again once the window closes (Apple: "avoid ... layering Liquid Glass elements on top of each other")', async () => {
    const glass = TestBed.inject(LenziLiquidEverywhere);
    const menu = add('mat-mdc-menu-panel');
    glass.start();
    await frame();
    expect(menu.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    const dialog = add('mat-mdc-dialog-surface');
    await frame();
    await frame();
    expect(dialog.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    expect(menu.classList.contains('lenzi-liquid-everywhere')).toBe(false);
    expect(menu.classList.contains('lenzi-liquid-inside')).toBe(false);
    dialog.remove();
    await frame();
    await frame();
    expect(menu.classList.contains('lenzi-liquid-everywhere')).toBe(true);
  });

  it('makes every panel glass: the expansion panels, but a flat one', async () => {
    const glass = TestBed.inject(LenziLiquidEverywhere);
    const panel = add('mat-expansion-panel');
    const flat = add('mat-expansion-panel lenzi-flat');
    glass.start();
    await frame();
    expect(panel.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    expect(flat.classList.contains('lenzi-liquid-everywhere')).toBe(false);
  });

  it('turns it all off with Reduce transparency, and on again', async () => {
    const glass = TestBed.inject(LenziLiquidEverywhere);
    const card = add('mat-mdc-dialog-surface');
    glass.start();
    await frame();
    expect(card.classList.contains('lenzi-liquid-everywhere')).toBe(true);
    document.documentElement.classList.add('reduce-transparency');
    await frame();
    await frame();
    expect(card.classList.contains('lenzi-liquid-everywhere')).toBe(false);
    document.documentElement.classList.remove('reduce-transparency');
    await frame();
    await frame();
    expect(card.classList.contains('lenzi-liquid-everywhere')).toBe(true);
  });
});
