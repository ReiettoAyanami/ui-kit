import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LenziLyricLine, LenziMediaItem, LenziRepeat, lenziCoverColorOf, lenziLyricAt, lenziPlayTime } from '../media';
import { SpringState, springStep } from '../spring';
import { LenziPlayerBar, PLAYER_KNOB_SPRING, playerKnobLanded, playerLyricBox, playerVolumeBox } from './player-bar';

@Component({
  imports: [LenziPlayerBar],
  template: `<lenzi-player-bar
    [item]="item()"
    [playing]="playing()"
    [position]="position()"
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
  readonly position = signal(83);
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

  it('its knob, sprung after a jump, lands on a song that plays on: it does not run for as long as it plays', () => {
    let spring: SpringState = { x: 200, v: 0, target: 0 };
    let frames = 0;
    for (; !playerKnobLanded(spring) && frames < 600; frames++) {
      spring = springStep({ ...spring, target: frames / 60 }, 1 / 60, PLAYER_KNOB_SPRING.responseMs / 1000, 1 - PLAYER_KNOB_SPRING.bounce / 100, 0.05);
    }
    expect(frames).toBeGreaterThan(20);
    expect(frames).toBeLessThan(120);
  });

  // lenzi, 2026-12-21: "questo sfondo delle lyrics dev essere leggermente blurrato"
  it('the lyrics’ ground is glass, in the line and in their page: one small blur, the cover’s colour a light tint', () => {
    render();
    const css = Array.from(document.head.querySelectorAll('style'), (style) => style.textContent ?? '').find((text) => text.includes('--lenzi-player-lyrics-blur:'))!;
    const ground = /\.lyric[^{},]*,\s*\.page[^{},]*\{([^}]*)\}/.exec(css)![1]!;
    // the tint at 45 % over what is behind at 0.6 of its light, in one colour
    const [, tint, whole] = /background-color:\s*color-mix\(in srgb, color-mix\(in srgb, var\(--lenzi-player-tint-shown\) ([\d.]+)%, black\) ([\d.]+)%, transparent\)/.exec(ground)!.map(Number);
    expect((tint! / 100) * (whole! / 100)).toBeCloseTo(0.45, 4);
    expect(1 - whole! / 100).toBeCloseTo(0.55 * 0.6, 4);
    // the blur alone (the browser's own prefix is written beside it)
    expect(ground.match(/(?<!-)backdrop-filter:[^;]*/g)!.map((one) => one.replace(/\s/g, ''))).toEqual(['backdrop-filter:blur(var(--lenzi-player-lyrics-blur))']);
    // lenzi, 2026-12-22: 8 px was "troppo poco blur", 20 still ("alto blur di più sulle lyrics")
    expect(parseFloat(/--lenzi-player-lyrics-blur:\s*([\d.]+)px/.exec(css)![1]!)).toBe(40);
    // nothing opaque over it
    expect(css).not.toMatch(/background-color:\s*var\(--lenzi-player-tint-shown\)/);
  });

  // 2026-12-23: each was a shader the GPU made at the first opening, 140-160 ms of lost frames together
  it('the lyrics’ page asks the GPU for no shader of its own: a fade of four stops, the icon fading in its colour', () => {
    render();
    const css = Array.from(document.head.querySelectorAll('style'), (style) => style.textContent ?? '').find((text) => text.includes('--lenzi-player-lyrics-blur:'))!;
    const all = /\.all[^{},]*\{([^}]*mask-image[^}]*)\}/.exec(css)![1]!;
    const stops = /(?<!-)mask-image:\s*linear-gradient\(([^;]*)\);/.exec(all)![1]!;
    // the first and the last at the ends: one placed inside them is one more
    expect(stops.split(/,(?![^(]*\))/).map((stop) => stop.trim())).toEqual(['transparent', '#000 72px', expect.stringMatching(/^#000 calc\(/), 'transparent']);
    const ghost = /\.lyric[^{},]*\.ghost[^{},]*,\s*\.page[^{},]*\.ghost[^{},]*\{([^}]*)\}/.exec(css)![1]!;
    expect(ghost).toMatch(/opacity:\s*1;/);
    expect(ghost).toMatch(/color:\s*rgb\(255 255 255 ?\/ ?var\(--ghost-shown, 1\)\)/);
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

  // 2026-12-22: "il kit chiude la pagina al cambio brano e ripete scrollTo anche quando la riga resta invariata"
  describe('their page open', () => {
    const lines = [
      { at: 10, text: 'First' },
      { at: 80, text: 'Sung now' },
      { at: 120, text: 'To come' },
    ];
    const open = () => {
      const all = render();
      all.host.lyrics.set(lines);
      all.fixture.detectChanges();
      all.button('Lyrics').click();
      all.fixture.detectChanges();
      const scrolls: ScrollToOptions[] = [];
      const list = all.element.querySelector<HTMLElement>('.all')!;
      list.scrollTo = ((options: ScrollToOptions) => scrolls.push(options)) as typeof list.scrollTo;
      const settle = async () => {
        all.fixture.detectChanges();
        await new Promise((resolve) => setTimeout(resolve, 5));
      };
      return { ...all, scrolls, list, settle };
    };

    it('a new song keeps it open: no words yet, then its own, where it is at once; the button stays a ✕', async () => {
      const { element, button, host, scrolls, list, settle } = open();
      await settle();
      scrolls.length = 0;
      host.item.set({ title: 'Glass Over Violet', by: 'Lowk', cover: null });
      host.position.set(0);
      host.lyrics.set(null);
      await settle();
      const layer = element.querySelector('.layer')!;
      expect(layer.classList).toContain('open');
      expect(button('Close lyrics')).not.toBeNull();
      expect(element.querySelector('.verse.quiet.waiting')?.textContent).toContain('No words for this one');
      expect(scrolls).toEqual([{ top: 0, behavior: 'auto' }]);
      host.lyrics.set([{ at: 0, text: 'Another' }, { at: 9, text: 'Song' }]);
      await settle();
      expect(element.querySelector('.layer')).toBe(layer);
      expect(element.querySelector('.all')).toBe(list);
      expect(Array.from(layer.querySelectorAll('.verse'), (verse) => verse.textContent?.trim())).toEqual(['Another', 'Song']);
      expect(layer.querySelector('.verse.sung-now')?.textContent?.trim()).toBe('Another');
      expect(scrolls.map((scroll) => scroll.behavior)).toEqual(['auto', 'auto']);
    });

    it('closed on a song without words, it goes back into its button, then both are gone', async () => {
      const { fixture, element, button, host, settle } = open();
      host.lyrics.set(null);
      await settle();
      button('Close lyrics').click();
      for (let i = 0; i < 200 && element.querySelector('.layer'); i++) {
        await new Promise((resolve) => setTimeout(resolve, 20));
        fixture.detectChanges();
      }
      expect(element.querySelector('.layer')).toBeNull();
      expect(button('Lyrics')).toBeNull();
    });

    it('nothing playing closes it', async () => {
      const { element, host, settle } = open();
      host.item.set(null);
      await settle();
      expect(element.querySelector('.layer')?.classList.contains('open') ?? false).toBe(false);
    });

    it('scrolls once a line: not at each step of the clock, nor for the same words given anew', async () => {
      const { host, scrolls, settle } = open();
      await settle();
      scrolls.length = 0;
      for (const at of [84, 85, 85.3, 90, 119]) {
        host.position.set(at);
        await settle();
      }
      host.lyrics.set(lines.map((line) => ({ ...line })));
      await settle();
      expect(scrolls).toEqual([]);
      host.position.set(120);
      await settle();
      host.position.set(121);
      await settle();
      expect(scrolls.map((scroll) => scroll.behavior)).toEqual(['smooth']);
    });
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

  // lenzi, 2026-12-20: "la prima pagina é ancora tutta impiccata nel centro": as wide as the page's content
  it('wide: the wave grows when not said; gathered or held when asked (its CSS lays it out)', () => {
    const { element } = render();
    expect(element.querySelector('lenzi-player-bar')?.getAttribute('data-wide')).toBe('grow');
    const fixture = TestBed.createComponent(LenziPlayerBar);
    fixture.componentRef.setInput('wide', 'held');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).getAttribute('data-wide')).toBe('held');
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
