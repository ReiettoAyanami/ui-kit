import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziTrack } from '../media';
import { LenziTrackList, lenziTrackBar } from './track-list';

const TRACKS: LenziTrack[] = [
  { id: 'a', title: 'Night Drive', by: 'Lowk', album: 'Violet', duration: 225 },
  { id: 'b', title: 'Glass', by: 'Lowk, Spowk', album: 'Violet', duration: 192 },
  { id: 'c', title: 'Fish', by: 'Spowk', album: 'Tide', duration: 3725 },
];

@Component({
  imports: [LenziTrackList],
  template: '<lenzi-track-list label="Violet" [tracks]="tracks" [current]="current()" [playing]="playing()" [album]="album()" (played)="played.push($event.index)" />',
})
class Host {
  readonly tracks = TRACKS;
  readonly current = signal<string | null>(null);
  readonly playing = signal(false);
  readonly album = signal(true);
  readonly played: number[] = [];
}

describe('LenziTrackList', () => {
  const render = () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  };

  it('a row a track: its number, its title and who made it under it, its album, its length', () => {
    const { element } = render();
    const rows = [...element.querySelectorAll('.row')];
    expect(rows.length).toBe(3);
    expect(rows[1]!.querySelector('.index')?.textContent).toBe('2');
    expect(rows[1]!.querySelector('.title')?.textContent).toBe('Glass');
    expect(rows[1]!.querySelector('.by')?.textContent).toBe('Lowk, Spowk');
    expect(rows[1]!.querySelector('.album-name')?.textContent).toBe('Violet');
    expect(rows[2]!.querySelector('.length')?.textContent).toBe('1:02:05');
  });

  it('a tap plays a row; the one that plays is marked, a moving sign in place of its number', () => {
    const { fixture, element, host } = render();
    element.querySelectorAll<HTMLButtonElement>('.row')[2]!.click();
    expect(host.played).toEqual([2]);
    host.current.set('c');
    host.playing.set(true);
    fixture.detectChanges();
    const row = element.querySelectorAll('.row')[2]!;
    expect(row.getAttribute('aria-current')).toBe('true');
    expect(row.querySelector('.bars')).not.toBeNull();
    host.playing.set(false);
    fixture.detectChanges();
    expect(row.querySelector('.bars')).toBeNull();
    expect(row.classList.contains('current')).toBe(true);
  });

  // 2026-12-22: three bars left to the browser kept it working at every frame of the screen
  it('its moving sign goes on the kit’s clock, 30 times a second, only while it is seen', () => {
    let say: (seen: boolean) => void = () => undefined;
    const original = window.IntersectionObserver;
    window.IntersectionObserver = class {
      constructor(callback: IntersectionObserverCallback) {
        say = (isIntersecting) => callback([{ isIntersecting } as IntersectionObserverEntry], null!);
      }
      observe() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
    vi.useFakeTimers();
    const asked = vi.spyOn(window, 'requestAnimationFrame');
    try {
      const { fixture, element, host } = render();
      host.current.set('c');
      host.playing.set(true);
      fixture.detectChanges();
      const bar = element.querySelector<HTMLElement>('.bars span')!;
      expect(bar.style.animation).toContain('none');
      say(true);
      const first = bar.style.transform;
      asked.mockClear();
      vi.advanceTimersByTime(500);
      expect(bar.style.transform).not.toBe(first);
      expect(asked.mock.calls.length).toBeLessThanOrEqual(17);
      say(false);
      asked.mockClear();
      vi.advanceTimersByTime(1000);
      expect(asked).not.toHaveBeenCalled();
      fixture.destroy();
    } finally {
      asked.mockRestore();
      vi.useRealTimers();
      window.IntersectionObserver = original;
    }
  });

  it('its bars rise and fall between 0.3 and 1, a third of a rise apart', () => {
    expect(lenziTrackBar(0, 0)).toBeCloseTo(0.3);
    expect(lenziTrackBar(0, 900)).toBeCloseTo(1, 2);
    expect(lenziTrackBar(0, 1800)).toBeCloseTo(0.3);
    expect(lenziTrackBar(1, 0)).toBe(lenziTrackBar(0, 300));
    expect(lenziTrackBar(0, 600)).toBe(lenziTrackBar(0, 1200));
  });

  it('without its album column, no album', () => {
    const { fixture, element, host } = render();
    host.album.set(false);
    fixture.detectChanges();
    expect(element.querySelector('.album-name')).toBeNull();
  });
});
