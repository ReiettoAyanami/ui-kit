import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziLyricLine, LenziMediaItem, LenziRepeat, lenziCoverColorOf, lenziLyricAt, lenziPlayTime } from '../media';
import { LenziPlayerBar, playerLyricBox, playerVolumeBox } from './player-bar';

@Component({
  imports: [LenziPlayerBar],
  template: `<lenzi-player-bar
    [item]="item()"
    [playing]="playing()"
    [position]="83"
    [duration]="225"
    [(shuffle)]="shuffle"
    [(repeat)]="repeat"
    [(volume)]="volume"
    [lyrics]="lyrics()"
    (seek)="log.push('seek ' + $event)"
    (toggled)="log.push('toggled')"
    (next)="log.push('next')"
    (previous)="log.push('previous')"
    (opened)="log.push('opened')"
  />`,
})
class Host {
  readonly item = signal<LenziMediaItem | null>({ title: 'Night Drive', by: 'Lowk, Spowk', cover: null });
  readonly playing = signal(false);
  readonly shuffle = signal(false);
  readonly repeat = signal<LenziRepeat>('off');
  readonly volume = signal(70);
  readonly lyrics = signal<LenziLyricLine[] | null>(null);
  readonly log: string[] = [];
}

describe('LenziPlayerBar', () => {
  const render = () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const button = (label: string) => element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    return { fixture, element, button, host: fixture.componentInstance };
  };

  it('shows what plays: the title, who made it under it, the times either side', () => {
    const { element } = render();
    expect(element.querySelector('.title')?.textContent).toBe('Night Drive');
    expect(element.querySelector('.by')?.textContent).toBe('Lowk, Spowk');
    expect([...element.querySelectorAll('.time')].map((time) => time.textContent)).toEqual(['1:23', '3:45']);
  });

  it('says what was pressed; play becomes pause while it plays', () => {
    const { fixture, button, host } = render();
    button('Play').click();
    button('Next').click();
    button('Previous').click();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.now')!.click();
    expect(host.log).toEqual(['toggled', 'next', 'previous', 'opened']);
    host.playing.set(true);
    fixture.detectChanges();
    expect(button('Pause')).not.toBeNull();
  });

  it('shuffle switches; repeat goes off, all, one, off; mute keeps the volume to give it back', () => {
    const { fixture, button, host } = render();
    button('Shuffle').click();
    expect(host.shuffle()).toBe(true);
    button('Repeat').click();
    fixture.detectChanges();
    expect(host.repeat()).toBe('all');
    button('Repeat one').click();
    fixture.detectChanges();
    expect(host.repeat()).toBe('one');
    button('Do not repeat').click();
    expect(host.repeat()).toBe('off');
    button('Mute').click();
    fixture.detectChanges();
    expect(host.volume()).toBe(0);
    button('Unmute').click();
    expect(host.volume()).toBe(70);
  });

  it('the volume opens its menu (the button a cross), Escape closes it', () => {
    const { fixture, button } = render();
    button('Volume').click();
    fixture.detectChanges();
    expect(button('Volume').getAttribute('aria-expanded')).toBe('true');
    expect(button('Volume').classList).toContain('x');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(button('Volume').getAttribute('aria-expanded')).toBe('false');
  });

  it('with words, the lyrics button opens their page: the line sung now lit, a line pressed says where; without, no button', () => {
    const { fixture, element, button, host } = render();
    expect(button('Lyrics')).toBeNull();
    host.lyrics.set([
      { at: 10, text: 'First' },
      { at: 80, text: 'Sung now' },
      { at: 120, text: 'To come' },
    ]);
    fixture.detectChanges();
    // the line sung now waits in its box, out of the button on the pointer
    expect(element.querySelector('.lyric .line')?.textContent?.trim()).toBe('Sung now');
    button('Lyrics').click();
    fixture.detectChanges();
    const page = element.querySelector('.layer')!;
    expect(page.classList).toContain('open');
    expect(page.querySelector('.verse.sung-now')?.textContent?.trim()).toBe('Sung now');
    expect(page.querySelector('.verse.gone')?.textContent?.trim()).toBe('First');
    page.querySelectorAll<HTMLButtonElement>('.verse')[2]!.click();
    expect(host.log).toContain('seek 120');
    button('Close lyrics').click();
    fixture.detectChanges();
    expect(page.classList).not.toContain('open');
  });

  it('gives the line sung at a second, and puts the volume menu over the bar\'s end within the window', () => {
    const lines = [{ at: 10, text: 'a' }, { at: 20, text: 'b' }];
    expect(lenziLyricAt(lines, 5)).toBeNull();
    expect(lenziLyricAt(lines, 25)).toEqual({ index: 1, text: 'b' });
    expect(playerVolumeBox({ x: 200, y: 0, width: 880, height: 100 }, { width: 1280 })).toEqual({ x: 880 - 288, y: -64, width: 288, height: 56 });
    // a narrow window: within it, 8 in
    expect(playerVolumeBox({ x: 8, y: 0, width: 300, height: 64 }, { width: 280 })).toEqual({ x: 0, y: -64, width: 264, height: 56 });
    // the lyrics' line: over its button, within the bar, never wider than it
    const button = (x: number) => ({ x, y: 12, width: 40, height: 40 });
    expect(playerLyricBox(button(400), { width: 880 })).toEqual({ x: 210, y: -56, width: 420, height: 48 });
    expect(playerLyricBox(button(828), { width: 880 })).toEqual({ x: 460, y: -56, width: 420, height: 48 });
    expect(playerLyricBox(button(10), { width: 880 })).toEqual({ x: 0, y: -56, width: 420, height: 48 });
    expect(playerLyricBox(button(250), { width: 300 })).toEqual({ x: 0, y: -56, width: 300, height: 48 });
  });

  it("takes a cover's colour, its colourful pixels first, deep enough for white words", () => {
    const rgb = (text: string | null) => text!.match(/\d+/g)!.map(Number);
    // mostly grey with some red: red, deepened
    const pixels = [...Array(30).fill([128, 128, 128, 255]).flat(), ...Array(10).fill([230, 30, 40, 255]).flat()];
    const [r, g, b] = rgb(lenziCoverColorOf(pixels));
    expect(r).toBeGreaterThan(g * 2);
    expect(r).toBeGreaterThan(b * 2);
    expect(Math.max(r, g, b)).toBeLessThan(200);
    // only see-through pixels: none
    expect(lenziCoverColorOf([0, 0, 0, 0])).toBeNull();
  });

  it('with nothing playing, says so and its controls are off', () => {
    const { fixture, element, button, host } = render();
    host.item.set(null);
    fixture.detectChanges();
    expect(element.querySelector('.title')?.textContent).toBe('Nothing is playing');
    expect(button('Play').disabled).toBe(true);
    expect(button('Next').disabled).toBe(true);
  });

  it('writes a time as a player does', () => {
    expect(lenziPlayTime(0)).toBe('0:00');
    expect(lenziPlayTime(65.9)).toBe('1:05');
    expect(lenziPlayTime(3725)).toBe('1:02:05');
    expect(lenziPlayTime(-4)).toBe('0:00');
  });
});
