import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziCoverHeader } from './cover-header';

@Component({
  imports: [LenziCoverHeader],
  template: `<lenzi-cover-header title="Violet" kind="Album" [lines]="['Lowk', '2026', '12 tracks']" [shape]="shape()">
    <button lenziCoverActions type="button">Play</button>
  </lenzi-cover-header>`,
})
class Host {
  readonly shape = signal<'square' | 'round'>('square');
}

describe('LenziCoverHeader', () => {
  it('the kind, the name as the heading, the facts one a line, the actions under them; a person round', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const header = element.querySelector('lenzi-cover-header')!;
    expect(header.querySelector('.kind')?.textContent).toBe('Album');
    expect(header.querySelector('h1')?.textContent).toBe('Violet');
    expect([...header.querySelectorAll('.line')].map((line) => line.textContent)).toEqual(['Lowk', '2026', '12 tracks']);
    expect(header.querySelector('.actions button')?.textContent).toBe('Play');
    expect(header.classList.contains('round')).toBe(false);
    fixture.componentInstance.shape.set('round');
    fixture.detectChanges();
    expect(header.classList.contains('round')).toBe(true);
  });
});
