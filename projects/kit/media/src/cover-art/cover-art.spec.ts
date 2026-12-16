import { TestBed } from '@angular/core/testing';

import { LenziCoverArt, lenziFocusOf, lenziSeedOf, lenziTypeTones } from './cover-art';

describe('LenziCoverArt', () => {
  const open = (inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(LenziCoverArt);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  it('shows the picture when it has one', () => {
    const { element } = open({ name: 'Violet', src: 'covers/violet.jpg' });
    expect(element.querySelector('img')?.getAttribute('src')).toBe('covers/violet.jpg');
    expect(element.querySelector('.type')).toBeNull();
  });

  it('without one, the Type cover with its name', () => {
    const { element } = open({ name: 'Treno', src: '' });
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('.type .name')?.textContent).toBe('Treno');
  });

  it('a picture that does not load becomes the Type cover', () => {
    const { fixture, element } = open({ name: 'Gym', src: 'covers/missing.jpg' });
    element.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('.type')).not.toBeNull();
  });

  it('without its name where a title is beside it', () => {
    const { element } = open({ name: 'Gym', named: false });
    expect(element.querySelector('.type')).not.toBeNull();
    expect(element.querySelector('.name')).toBeNull();
  });

  it('its colours from its id, always the same; round and fill as asked', () => {
    const { element } = open({ name: 'Gym', id: '37i9dQ', round: true });
    expect(element.style.getPropertyValue('--lenzi-cover-a')).toBe(lenziTypeTones('37i9dQ').a);
    expect(element.classList.contains('round')).toBe(true);
    expect(lenziSeedOf('Gym')).toBe(lenziSeedOf('Gym'));
    expect(lenziTypeTones('a')).not.toEqual(lenziTypeTones('b'));
  });

  it('whole: the picture over a blurred copy of itself; center: the picture alone, round its middle', () => {
    const whole = open({ name: 'Violet', src: 'covers/violet.jpg', fit: 'whole' }).element;
    expect(whole.getAttribute('data-fit')).toBe('whole');
    expect(whole.querySelector('img.behind')?.getAttribute('src')).toBe('covers/violet.jpg');
    expect(whole.querySelector('img.picture')?.getAttribute('src')).toBe('covers/violet.jpg');
    const center = open({ name: 'Violet', src: 'covers/violet.jpg' }).element;
    expect(center.querySelector('img.behind')).toBeNull();
    expect(center.querySelector<HTMLElement>('img.picture')!.style.objectPosition).toBe('');
  });

  it('finds where the detail is: a busy corner pulls the focus there, a flat picture keeps its middle', () => {
    const size = 20;
    const flat = new Uint8ClampedArray(size * size * 4).fill(128);
    expect(lenziFocusOf(flat, size)).toEqual({ x: 0.5, y: 0.5 });
    const busy = new Uint8ClampedArray(size * size * 4).fill(128);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) busy.fill((x + y) % 2 ? 255 : 0, (y * size + x) * 4, (y * size + x) * 4 + 3);
    const focus = lenziFocusOf(busy, size);
    expect(focus.x).toBeLessThan(0.3);
    expect(focus.y).toBeLessThan(0.3);
  });

  it('focus: hidden until it knows where to cut, so it never moves once shown; center and whole show at once', () => {
    const focus = open({ name: 'Violet', src: 'covers/violet.jpg', fit: 'focus' }).element;
    expect(focus.querySelector('img.picture')!.classList.contains('waiting')).toBe(true);
    for (const fit of ['center', 'whole']) {
      expect(open({ name: 'Violet', src: 'covers/violet.jpg', fit }).element.querySelector('img.picture')!.classList.contains('waiting')).toBe(false);
    }
  });

  it('a fit turned to focus after the picture loaded still shows it (its detail read as it loaded, whatever the fit)', async () => {
    const { fixture, element } = open({ name: 'Violet', src: 'covers/violet.jpg' });
    const Copy = globalThis.Image;
    globalThis.Image = class {
      crossOrigin = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_: string) {
        queueMicrotask(() => this.onerror?.());
      }
    } as unknown as typeof Image;
    try {
      element.querySelector('img.picture')!.dispatchEvent(new Event('load'));
      await Promise.resolve();
      fixture.componentRef.setInput('fit', 'focus');
      fixture.detectChanges();
      expect(element.querySelector('img.picture')!.classList.contains('waiting')).toBe(false);
    } finally {
      globalThis.Image = Copy;
    }
  });
});

