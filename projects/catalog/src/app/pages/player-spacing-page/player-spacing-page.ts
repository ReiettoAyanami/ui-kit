import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziFigure, LenziPillOption, LenziPillToggle } from '@lenzi/ui-kit';
import { KNOB_STRONG_LENS, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass } from '@lenzi/ui-kit/backgrounds';
import { LenziSoundWave } from '@lenzi/ui-kit/media';

/** A bar on the page: its layout. Every bar plays, seeks and shows the lyrics' window. */
export interface SpacingMock {
  key: string;
  layout: 'now' | 'h' | 'i' | 'j';
  name: string;
  note: string;
  spec: string[];
}

/**
 * The bar as it is, three ways of spacing it up and down, each its own idea (lenzi, 2026-12-05: "Una variazione alla
 * mia non é una proposta a se"), and the lyrics' window (lenzi, 2026-12-11: "abbiamo sempre problemi di spacing in
 * verticale ora, fammi dei nuovi mockup"; "voglio implementare un effetto hover che apre una finestrella con la linea
 * corrente di testo per le lyrics").
 */
export const SPACING_MOCKS: SpacingMock[] = [
  {
    key: 'now',
    layout: 'now',
    name: 'Now · Menu open’s bar',
    note: 'Three lines: the controls’ middles 34 from the top, the words’ and the end’s 48, the wave’s 72; nothing at the end lines up with the controls beside it. Between play and the wave 4; the knob, 28 in a row of 24, 2 under play and 10 over the foot.',
    spec: [],
  },
  {
    key: 'h',
    layout: 'h',
    name: 'H · Two lines',
    note: 'Everything on two lines. On the first the title and the artist, the controls and the end’s buttons, all their middles at 32; on the second the wave, as wide as all of it, and its times. The cover as tall as both.',
    spec: ['100 tall, 880 wide, corners 24', 'Top 12, the first line 40, 12, the wave 24, foot 12', 'Cover 76, square, corner 12', 'The words a block of 36 in the first line', 'Play 40 (icon 24), the rest 40 (icon 24)', 'The knob 28 on the wave: 10 from play, 10 from the foot'],
  },
  {
    key: 'i',
    layout: 'i',
    name: 'I · One line',
    note: 'Everything on one line, its middle the bar’s: the cover, the words, the controls, the wave between its times, the end’s buttons.',
    spec: ['72 tall, 960 wide, corners 20', '12 over and under everything', 'Cover 48, corner 8', 'Play 44, the rest 40', 'The wave 24 between its times, the knob 28 on it: 10 from the top and the foot'],
  },
  {
    key: 'j',
    layout: 'j',
    name: 'J · The wave on the edge',
    note: 'The wave is the bar’s top edge, half over it; under it everything on one line. Where it is never crowds the controls; its times shown over it with the pointer (the lyrics’ window).',
    spec: ['84 tall, 880 wide, corners 20', 'The wave 24 on the top edge, its middle on it', '12 under the wave’s half, then the line 48, 12 over the foot', 'Cover 48, corner 8', 'Play 44, the rest 40'],
  },
];

/** A made-up song's lines, from the second each starts, the whole song long (not a real song's). */
export const LYRICS: readonly (readonly [number, string])[] = [
  [10, 'Lights on the water, no one awake'],
  [17, 'I keep the night in a glass for your sake'],
  [24, 'Every reflection a door left ajar'],
  [31, 'Every door leading back where you are'],
  [38, 'Hold it up, hold it up to the light'],
  [45, 'Everything bends when it’s held just right'],
  [52, 'Night glass, night glass'],
  [57, 'Show me the shape of what didn’t last'],
  [63, 'Night glass, night glass'],
  [68, 'Turning the future back into the past'],
  [75, '♪'],
  [84, 'Cold on my fingers, warm in my hand'],
  [91, 'A whole little sky I can understand'],
  [98, 'Hold it up, hold it up to the light'],
  [105, 'Everything bends when it’s held just right'],
  [112, 'Night glass, night glass'],
  [117, 'Show me the shape of what didn’t last'],
  [123, 'Night glass, night glass'],
  [128, 'Turning the future back into the past'],
  [135, '♪'],
  [150, 'Somebody somewhere is turning a key'],
  [157, 'Somebody somewhere is looking for me'],
  [164, 'I’ll leave the glass on the sill by the door'],
  [171, 'Full of the night that we came here for'],
  [180, 'Night glass, night glass'],
  [185, 'Show me the shape of what didn’t last'],
  [191, 'Night glass, night glass'],
  [196, 'Turning the future back into the past'],
  [204, '♪'],
];

/** The line sung at a second, and its place; before the first, none. */
export function lineAt(seconds: number): { index: number; text: string } | null {
  let index = -1;
  for (let i = 0; i < LYRICS.length; i++) if (LYRICS[i]![0] <= seconds) index = i;
  return index < 0 ? null : { index, text: LYRICS[index]![1] };
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** What the browser made of a bar up and down: the lines its things stand on, and the room round them. */
export interface Vertical {
  /** The middles things stand on, px from the bar's top (within a px, one). */
  lines: number[];
  /** From the bar's top to the highest thing, and from the lowest to its foot. */
  top: number;
  foot: number;
  /** From play's foot to the wave's knob, px (none when they are side by side). */
  gap: number | null;
}

/** What stands on a line (the cover is as tall as the rows: it stands on none, but has room round it). */
const ON_LINES = '.words, .controls .icon mat-icon, .play, .time, lenzi-sound-wave, .side .icon mat-icon';
const SEEN = `.cover, ${ON_LINES}`;

export function vertical(bar: HTMLElement): Vertical | null {
  const box = bar.getBoundingClientRect();
  const rects = (selector: string) => [...bar.querySelectorAll<HTMLElement>(selector)].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
  const seen = rects(SEEN);
  if (!seen.length || box.height === 0) return null;
  const round = (n: number) => Math.round(n * 2) / 2;
  const lines: number[] = [];
  for (const middle of rects(ON_LINES).map((r) => round(r.top + r.height / 2 - box.top)).sort((a, b) => a - b)) {
    if (!lines.length || middle - lines[lines.length - 1]! > 1) lines.push(middle);
  }
  const knob = bar.querySelector('.seek lenzi-glass-knob .solid')?.getBoundingClientRect();
  const play = bar.querySelector('.play')?.getBoundingClientRect();
  const all = knob ? [...seen, knob] : seen;
  const gap = knob && play && knob.top >= play.bottom - 1 ? round(knob.top - play.bottom) : null;
  return {
    lines,
    top: round(Math.min(...all.map((r) => r.top - box.top))),
    foot: round(Math.min(...all.map((r) => box.bottom - r.bottom))),
    gap,
  };
}

/** A made-up track's loudness (the Player glass page's). */
const PEAKS = Array.from({ length: 240 }, (_, i) => {
  const part = 0.5 + 0.35 * Math.sin(i / 18) * Math.sin(i / 7.3);
  return Math.min(1, Math.max(0.05, part + (i % 4 === 0 ? 0.2 : 0) + 0.1 * Math.sin(i * 12.9898)));
});

const DURATION = 227;

/** The lyrics' window: which bar, what it shows, where (px from the dock's start, its middle). */
interface LyricWindow {
  key: string;
  kind: 'playing' | 'wave';
  x: number;
  seconds: number;
}

@Component({
  selector: 'app-player-spacing-page',
  imports: [LenziFigure, LenziGlassKnob, LenziGlassSlider, LenziLiquidGlass, LenziPillToggle, LenziSoundWave, MatIconModule],
  templateUrl: './player-spacing-page.html',
  styleUrl: './player-spacing-page.css',
})
export class PlayerSpacingPage {
  protected readonly mocks = SPACING_MOCKS;
  protected readonly peaks = PEAKS;
  protected readonly duration = DURATION;
  protected readonly strongLens = KNOB_STRONG_LENS;
  protected readonly item = { title: 'Night Glass', by: 'Lowk, Mira Sol' };
  protected readonly clock = clock;

  protected readonly guides = signal(true);
  protected readonly guideOptions: LenziPillOption<boolean>[] = [
    { value: true, label: 'Lines shown' },
    { value: false, label: 'Lines hidden' },
  ];
  protected readonly measures = signal<Record<string, Vertical | null>>({});

  /** Where the song is, s; it plays from 1:24. */
  protected readonly position = signal(84);
  protected readonly playing = signal(true);
  /** The wave held: where it is follows the finger, not the clock. */
  protected readonly scrubbing = signal(false);
  protected readonly shuffle = signal(true);
  protected readonly repeat = signal<'off' | 'all' | 'one'>('off');
  protected readonly muted = signal(false);
  protected readonly current = computed(() => lineAt(this.position()));
  protected readonly lyric = signal<LyricWindow | null>(null);
  /** The window's lines: the one it shows and the next. */
  protected readonly shown = computed(() => {
    const open = this.lyric();
    if (!open) return null;
    const at = open.kind === 'playing' ? this.position() : open.seconds;
    const line = lineAt(at);
    return { line, next: line && line.index + 1 < LYRICS.length ? LYRICS[line.index + 1]![1] : null, now: !!line && line.index === this.current()?.index };
  });
  private closing: ReturnType<typeof setTimeout> | null = null;
  private opening: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    // it plays: a tenth of a second every tenth; at the end, again from the start (repeating) or stopped
    const playing = setInterval(() => {
      if (!this.playing() || this.scrubbing()) return;
      const next = this.position() + 0.1;
      if (next < DURATION) this.position.set(next);
      else if (this.repeat() === 'off') {
        this.position.set(0);
        this.playing.set(false);
      } else this.position.set(0);
    }, 100);
    const letGo = () => this.scrubbing.set(false);
    host.ownerDocument.addEventListener('pointerup', letGo);
    host.ownerDocument.addEventListener('pointercancel', letGo);
    afterNextRender(() => {
      const update = () => {
        const next: Record<string, Vertical | null> = {};
        for (const bar of host.querySelectorAll<HTMLElement>('[data-bar]')) next[bar.dataset['bar']!] = vertical(bar);
        this.measures.set(next);
      };
      const timer = setTimeout(update, 400);
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
      host.querySelectorAll('[data-bar]').forEach((bar) => observer?.observe(bar));
      destroyRef.onDestroy(() => {
        clearTimeout(timer);
        observer?.disconnect();
      });
    });
    destroyRef.onDestroy(() => {
      clearInterval(playing);
      host.ownerDocument.removeEventListener('pointerup', letGo);
      host.ownerDocument.removeEventListener('pointercancel', letGo);
      this.cancel();
    });
  }

  protected seek(seconds: number): void {
    this.position.set(Math.min(DURATION, Math.max(0, seconds)));
  }

  /** Previous: back to the start (a few seconds in, the start of this song; there is one song here). */
  protected previous(): void {
    this.seek(0);
  }

  /** Next: one song here, so from its start again, playing. */
  protected next(): void {
    this.seek(0);
    this.playing.set(true);
  }

  protected cycleRepeat(): void {
    this.repeat.update((r) => ({ off: 'all', all: 'one', one: 'off' } as const)[r]);
  }

  /** Over what plays: the window opens after a moment (a pointer only passing by opens nothing). */
  protected enterPlaying(key: string): void {
    this.cancel();
    if (this.lyric()?.key === key) return;
    this.opening = setTimeout(() => this.lyric.set({ key, kind: 'playing', x: 0, seconds: 0 }), 120);
  }

  /** Over the wave: the window at once, at the pointer, with the line sung there. */
  protected overWave(key: string, event: PointerEvent): void {
    this.cancel();
    const where = event.currentTarget as HTMLElement;
    const wave = where.querySelector('lenzi-sound-wave')?.getBoundingClientRect() ?? where.getBoundingClientRect();
    const dock = where.closest('.dock')!.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - wave.left) / wave.width));
    this.lyric.set({ key, kind: 'wave', x: event.clientX - dock.left, seconds: share * DURATION });
  }

  /** Away: it closes after a moment (from the cover to the words it stays open). */
  protected leave(): void {
    if (this.opening) clearTimeout(this.opening);
    this.opening = null;
    this.closing = setTimeout(() => this.lyric.set(null), 160);
  }

  private cancel(): void {
    if (this.closing) clearTimeout(this.closing);
    if (this.opening) clearTimeout(this.opening);
    this.closing = this.opening = null;
  }

  protected px(value: number | null | undefined): string {
    return value === null || value === undefined ? '—' : `${value} px`;
  }
}
