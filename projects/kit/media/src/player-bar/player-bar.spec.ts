import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziMediaItem, LenziRepeat, lenziPlayTime } from '../media';
import { LenziPlayerBar } from './player-bar';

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
