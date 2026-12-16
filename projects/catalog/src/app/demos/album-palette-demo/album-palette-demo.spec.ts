import { TestBed } from '@angular/core/testing';

import { AlbumPaletteDemo } from './album-palette-demo';

describe('AlbumPaletteDemo', () => {
  it('a cover per palette, each Play reading the album variables', () => {
    const fixture = TestBed.createComponent(AlbumPaletteDemo);
    fixture.detectChanges();
    const figures = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('figure'));
    expect(figures.length).toBe(4);
    for (const figure of figures) {
      expect(figure.style.getPropertyValue('--lenzi-album-on-primary')).toBe('var(--mat-sys-on-tertiary)');
      expect(figure.querySelectorAll('.roles span').length).toBe(5);
    }
  });
});
